import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/apiClient';
import { PROVIDER_CANCEL_BADGE_LIMIT, commissionAmount } from '@/config/commerce';
import { commissionRateForContract } from '@/lib/vendorPlan';
import { Loader2 } from 'lucide-react';

const fcfa = (n) => `${Math.round(Number(n) || 0).toLocaleString('fr-FR')} FCFA`;
const KIND = { client_cancel: 'Annulation client', provider_cancel: 'Annulation prestataire', onsite_absent: 'Client absent sur place', sample_refused: 'Échantillon refusé', code_refused: 'Code non communiqué' };
const STATUS = { pending_admin: 'À traiter', pending_contest: 'Délai de contestation (24 h)', contested: 'Contesté', approved: 'Approuvé', rejected: 'Rejeté', settled: 'Réglé' };

// Annulations, client absent, litiges de code : decision de l'administrateur + creation des paiements/remboursements.
export default function AdminCancellationManager() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await base44.entities.BookingCancellation.list();
      setRows((r || []).sort((a, b) => new Date(b.created_date) - new Date(a.created_date)));
    } catch (e) { toast({ title: 'Erreur', description: 'Chargement impossible (la migration SQL a-t-elle été exécutée ?).', variant: 'destructive' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const notify = (user_id, title, message) => base44.entities.Notification.create({ user_id, title, message, type: 'payment', link: '/Dashboard', is_read: false }).catch(() => {});

  const refundClient = (c, amount, reason) => amount > 0 && base44.entities.ClientRefund.create({
    refund_code: `RFD-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`, booking_id: c.booking_id, client_id: c.client_id,
    amount_refunded: amount, commission_retained: 0, penalty_amount: 0, reason, status: 'pending_approval', processed_date: null,
    transaction_reference: `CXL-${c.id.slice(0, 8)}`,
  });

  const payProvider = (c, amount, commission, reason) => amount > 0 && base44.entities.ProviderPayout.create({
    payment_code: `PAY-${Date.now()}`, invoice_id: 'INV-MISSING', contract_id: c.contract_id, provider_id: c.provider_id,
    payment_nature: 'partial', amount_paid: amount, admin_fee: commission, remaining_amount: 0,
    payment_date: new Date().toISOString(), transaction_status: 'pending_approval',
  });

  const setVendor = async (providerId, patch) => {
    const vp = await base44.entities.VendorProfile.filter({ user_id: providerId });
    if (vp?.[0]) await base44.entities.VendorProfile.update(vp[0].id, patch);
  };

  // Le prestataire est en faute : client rembourse a 100 %, avance a rendre, compte suspendu, badge retire apres 2 annulations
  const providerFault = async (c, why) => {
    await refundClient(c, c.paid, why);
    if (Number(c.advance) > 0) {
      await base44.entities.BookingCancellation.update(c.id, { advance_refund_due: true });
      await setVendor(c.provider_id, { account_suspended: true });
      await notify(c.provider_id, 'Avance à rembourser', `Votre compte est suspendu jusqu'au remboursement de l'avance (${fcfa(c.advance)}).`);
    }
    const mine = rows.filter((x) => x.provider_id === c.provider_id && x.kind === 'provider_cancel' && ['approved', 'settled'].includes(x.status)).length + 1;
    if (c.kind === 'provider_cancel' && mine >= PROVIDER_CANCEL_BADGE_LIMIT) {
      await setVendor(c.provider_id, { verification_status: 'unverified' });
      await notify(c.provider_id, 'Badge « Vérifié » retiré', `Après ${PROVIDER_CANCEL_BADGE_LIMIT} annulations, le badge est retiré.`);
    }
    await notify(c.client_id, 'Remboursement en cours', `Vous serez remboursé de ${fcfa(c.paid)}. L'équipe peut vous proposer un remplaçant.`);
  };

  // Le client (ou son absence) est en cause : le prestataire garde sa part, commission a sa charge, solde des avances deja versees
  const keepForProvider = async (c) => {
    const net = Math.max(0, Number(c.retained) - Number(c.commission) - Number(c.advance));
    await payProvider(c, net, c.commission);
    await refundClient(c, c.refund, `${KIND[c.kind]} : part non conservée par le prestataire`);
    await notify(c.provider_id, 'Règlement validé', `Part conservée : ${fcfa(c.retained)} (commission ${fcfa(c.commission)}).`);
    await notify(c.client_id, 'Annulation réglée', `Remboursement : ${fcfa(c.refund)}.`);
  };

  const decide = async (c, action) => {
    setBusy(c.id + action);
    try {
      if (action === 'approve') {
        if (c.kind === 'provider_cancel') await providerFault(c, 'Annulation par le prestataire : remboursement intégral');
        else if (c.kind === 'client_cancel' || c.kind === 'onsite_absent') await keepForProvider(c);
        else if (c.kind === 'code_refused') {
          const contracts = c.contract_id ? await base44.entities.Contract.filter({ id: c.contract_id }) : [];
          const rate = await commissionRateForContract(contracts?.[0], c.provider_id);
          const commission = commissionAmount(c.total, rate);
          const net = Math.max(0, Number(c.total) - commission - Number(c.advance));
          await payProvider(c, net, commission);
          await base44.entities.Booking.update(c.booking_id, { status: 'completed' });
        }
        await base44.entities.BookingCancellation.update(c.id, { status: 'approved' });
      } else if (action === 'provider_fault') {
        await providerFault(c, 'Contestation du client acceptée : prestataire en faute');
        await base44.entities.BookingCancellation.update(c.id, { status: 'approved', admin_note: 'Contestation du client acceptée' });
      } else if (action === 'reject') {
        await base44.entities.BookingCancellation.update(c.id, { status: 'rejected' });
      } else if (action === 'advance_refunded') {
        await base44.entities.BookingCancellation.update(c.id, { advance_refunded: true, advance_refund_due: false });
        await setVendor(c.provider_id, { account_suspended: false });
      } else if (action === 'settle') {
        await base44.entities.BookingCancellation.update(c.id, { status: 'settled', settled_at: new Date().toISOString() });
      }
      toast({ title: 'Décision enregistrée' });
      await load();
    } catch (e) { console.error(e); toast({ title: 'Erreur', description: "Action impossible.", variant: 'destructive' }); }
    finally { setBusy(null); }
  };

  if (loading) return <Loader2 className="animate-spin mx-auto my-8" />;
  return (
    <Card>
      <CardHeader><CardTitle>Annulations et déclarations « client absent »</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 && <p className="text-sm text-stone-500">Aucune annulation.</p>}
        {rows.map((c) => (
          <div key={c.id} className="border rounded-lg p-3 text-sm space-y-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="font-semibold">{KIND[c.kind] || c.kind} · réservation {c.booking_id?.slice(0, 8)}</p>
              <Badge variant="outline">{STATUS[c.status] || c.status}</Badge>
            </div>
            <p>Total {fcfa(c.total)} · payé {fcfa(c.paid)} · avance versée {fcfa(c.advance)}</p>
            <p>Conservé par le prestataire : <b>{fcfa(c.retained)}</b> (commission {fcfa(c.commission)}) · remboursé au client : <b>{fcfa(c.refund)}</b></p>
            {c.reason && <p className="text-stone-600">Motif : {c.reason}</p>}
            {c.contest_note && <p className="text-red-700">Contestation du client : {c.contest_note}</p>}
            {(c.proof_urls || []).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-blue-600 underline mr-2">preuve</a>)}
            {c.advance_refund_due && !c.advance_refunded && <p className="text-red-600">Avance à rembourser : {fcfa(c.advance)} (compte prestataire suspendu).</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {['pending_admin', 'pending_contest', 'contested'].includes(c.status) && (
                <>
                  <Button size="sm" disabled={!!busy} onClick={() => decide(c, 'approve')}>{c.kind === 'code_refused' ? 'Valider la prestation' : c.kind === 'provider_cancel' ? 'Approuver (rembourser le client)' : 'Approuver (règlement prestataire)'}</Button>
                  {c.status === 'contested' && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'provider_fault')}>Donner raison au client</Button>}
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'reject')}>Rejeter</Button>
                </>
              )}
              {c.advance_refund_due && !c.advance_refunded && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'advance_refunded')}>Avance remboursée (lever la suspension)</Button>}
              {c.status === 'approved' && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'settle')}>Marquer comme réglé</Button>}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
