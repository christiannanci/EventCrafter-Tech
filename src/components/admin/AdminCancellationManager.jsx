import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/apiClient';
import { PROVIDER_CANCEL_BADGE_LIMIT, commissionAmount } from '@/config/commerce';
import { commissionRateForContract } from '@/lib/vendorPlan';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { supabase } from '@/api/apiClient';
import { getWithdrawalFee, setWithdrawalFee } from '@/lib/platformSettings';
import { Loader2 } from 'lucide-react';

const fcfa = (n) => `${Math.round(Number(n) || 0).toLocaleString('fr-FR')} FCFA`;
const KIND = { client_cancel: 'Annulation client', provider_cancel: 'Annulation prestataire', onsite_absent: 'Client absent sur place', sample_refused: 'Échantillon refusé', code_refused: 'Code non communiqué', balance_unpaid: 'Solde non payé à J-3', force_majeure: 'Force majeure', dispute_client_win: 'Litige gagné par le client : avance à récupérer' };
const STATUS = { pending_admin: 'À traiter', pending_contest: 'Délai de contestation (24 h)', contested: 'Contesté', approved: 'Approuvé', rejected: 'Rejeté', settled: 'Réglé' };


// ---- Exceptions "3 photos minimum" demandees par les prestataires ----
function PhotoExceptions() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const load = async () => {
    try { const r = await base44.entities.ServiceProof.list(); setRows((r || []).filter((x) => x.photo_exception === 'requested')); } catch (e) { setRows([]); }
  };
  useEffect(() => { load(); }, []);
  const decide = async (r, approve) => {
    const { data, error } = await supabase.rpc('decide_photo_exception', { p_booking: r.booking_id, p_approve: approve });
    if (error || !data) { toast({ title: 'Erreur', variant: 'destructive' }); return; }
    await base44.entities.Notification.create({ user_id: r.provider_id, title: approve ? 'Exception photos accordée' : 'Exception photos refusée', message: approve ? '1 photo suffit pour cette prestation.' : '3 photos sont nécessaires.', type: 'system', link: '/VendorDashboard', is_read: false }).catch(() => {});
    toast({ title: approve ? 'Exception accordée' : 'Exception refusée' });
    load();
  };
  if (!rows.length) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Exceptions au minimum de 3 photos</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="border rounded-lg p-3 text-sm flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-semibold">Réservation {String(r.booking_id).slice(0, 8)}</p><p className="text-stone-600">{r.photo_exception_reason}</p></div>
            <div className="flex gap-2"><Button size="sm" onClick={() => decide(r, true)}>Accorder (1 photo)</Button><Button size="sm" variant="outline" onClick={() => decide(r, false)}>Refuser</Button></div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ---- Frais de retrait (apres le retrait gratuit du mois) ----
function WithdrawalFeeSetting() {
  const { toast } = useToast();
  const [fee, setFee] = useState('');
  useEffect(() => { getWithdrawalFee().then((v) => setFee(String(v))); }, []);
  const save = async () => {
    try { await setWithdrawalFee(Number(fee)); toast({ title: 'Frais de retrait enregistrés' }); }
    catch (e) { toast({ title: 'Erreur', description: 'La migration SQL du lot 7 est-elle exécutée ?', variant: 'destructive' }); }
  };
  return (
    <Card>
      <CardHeader><CardTitle>Frais de retrait (après le retrait gratuit du mois)</CardTitle></CardHeader>
      <CardContent className="flex items-center gap-2">
        <Input type="number" min="0" className="w-40" value={fee} onChange={(e) => setFee(e.target.value)} /> <span className="text-sm">FCFA</span>
        <Button size="sm" onClick={save}>Enregistrer</Button>
      </CardContent>
    </Card>
  );
}

// ---- Proposer un remplaçant au client (prestataire défaillant) ----
function ReplacementPicker({ c, onClose }) {
  const { toast } = useToast();
  const [list, setList] = useState(null);
  const [picked, setPicked] = useState([]);
  useEffect(() => {
    (async () => {
      try {
        const b = (await base44.entities.Booking.filter({ id: c.booking_id }))?.[0];
        const svc = b?.service_id ? (await base44.entities.Service.filter({ id: b.service_id }))?.[0] : null;
        const all = await base44.entities.Service.list('-created_date', 500);
        setList((all || []).filter((x) => x && !x.is_hidden && !x.is_suspended && x.planner_id !== c.provider_id && (!svc?.category || x.category === svc.category)).slice(0, 30));
      } catch (e) { setList([]); }
    })();
  }, [c.id]);
  const send = async () => {
    const chosen = list.filter((x) => picked.includes(x.id));
    if (!chosen.length) return;
    await base44.entities.Notification.create({
      user_id: c.client_id, title: 'Prestataires de remplacement proposés',
      message: `EventCrafter vous propose : ${chosen.map((x) => x.title).join(', ')}. Ouvrez la marketplace pour réserver.`,
      type: 'booking', link: `/ServiceDetails?id=${chosen[0].id}`, is_read: false,
    });
    await base44.entities.BookingCancellation.update(c.id, { admin_note: `Remplaçants proposés : ${chosen.map((x) => x.title).join(', ')}` });
    toast({ title: 'Proposition envoyée au client' });
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Proposer un remplaçant</DialogTitle></DialogHeader>
        {!list ? <Loader2 className="animate-spin mx-auto my-6" /> : (
          <div className="max-h-80 overflow-y-auto space-y-1 text-sm">
            {list.length === 0 && <p className="text-stone-500">Aucun service de la même catégorie.</p>}
            {list.map((x) => (
              <label key={x.id} className="flex items-center gap-2 border rounded p-2 cursor-pointer">
                <input type="checkbox" checked={picked.includes(x.id)} onChange={() => setPicked((p) => (p.includes(x.id) ? p.filter((i) => i !== x.id) : p.length < 3 ? [...p, x.id] : p))} />
                <span>{x.title}</span><span className="text-stone-500 ml-auto">{x.category}</span>
              </label>
            ))}
          </div>
        )}
        <DialogFooter><Button variant="outline" onClick={onClose}>Fermer</Button><Button onClick={send} disabled={!picked.length}>Envoyer au client (max 3)</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Annulations, client absent, litiges de code : decision de l'administrateur + creation des paiements/remboursements.
export default function AdminCancellationManager() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [fmDate, setFmDate] = useState({});
  const [replFor, setReplFor] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await base44.entities.BookingCancellation.list();
      setRows((r || []).sort((a, b) => new Date(b.created_date) - new Date(a.created_date)));
    } catch (e) { toast({ title: 'Erreur', description: 'Chargement impossible (la migration SQL a-t-elle été exécutée ?).', variant: 'destructive' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const notify = (user_id, title, message) => base44.entities.Notification.create({ user_id, title, message, type: 'payment', link: '/ClientDashboard?tab=my_bookings', is_read: false }).catch(() => {});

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
        else if (c.kind === 'client_cancel' || c.kind === 'onsite_absent' || c.kind === 'balance_unpaid') await keepForProvider(c);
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
      } else if (action === 'fm_postpone') {
        const d = fmDate[c.id];
        if (!d) { toast({ title: 'Date requise', description: 'Choisissez la nouvelle date.', variant: 'destructive' }); setBusy(null); return; }
        await base44.entities.Booking.update(c.booking_id, { event_date: new Date(d).toISOString() });
        await base44.entities.BookingCancellation.update(c.id, { status: 'approved', resolution: 'postpone', new_date: new Date(d).toISOString(), admin_note: 'Report sans frais (force majeure)' });
        await notify(c.client_id, 'Événement reporté sans frais', `Force majeure reconnue : nouvelle date ${new Date(d).toLocaleDateString('fr-FR')}.`);
        await notify(c.provider_id, 'Événement reporté sans frais', `Force majeure reconnue : nouvelle date ${new Date(d).toLocaleDateString('fr-FR')}.`);
      } else if (action === 'fm_advance_only') {
        // A defaut de report : le prestataire conserve uniquement l'avance, le reste est rembourse, aucune commission
        const refund = Math.max(0, Number(c.paid) - Number(c.advance));
        await refundClient(c, refund, 'Force majeure : remboursement hors avance conservée par le prestataire');
        await base44.entities.Booking.update(c.booking_id, { status: 'cancelled' });
        await base44.entities.BookingCancellation.update(c.id, { status: 'approved', resolution: 'advance_only', admin_note: `Force majeure sans report : avance conservée, ${fcfa(refund)} remboursés` });
        await notify(c.client_id, 'Force majeure : remboursement', `Vous serez remboursé de ${fcfa(refund)} (l'avance de ${fcfa(c.advance)} reste au prestataire).`);
        await notify(c.provider_id, 'Force majeure : avance conservée', `Vous conservez uniquement l'avance (${fcfa(c.advance)}). Aucune commission.`);
      } else if (action === 'advance_deduct') {
        const vp = (await base44.entities.VendorProfile.filter({ user_id: c.provider_id }))?.[0];
        const due = Number(c.advance) - Number(c.advance_recovered || 0);
        const take = Math.max(0, Math.min(Number(vp?.account_balance) || 0, due));
        if (take <= 0) { toast({ title: 'Portefeuille vide', description: "Rien à prélever pour l'instant.", variant: 'destructive' }); setBusy(null); return; }
        await base44.entities.VendorProfile.update(vp.id, { account_balance: (Number(vp.account_balance) || 0) - take });
        const done = take >= due - 1;
        await base44.entities.BookingCancellation.update(c.id, { advance_recovered: Number(c.advance_recovered || 0) + take, ...(done ? { advance_refunded: true, advance_refund_due: false } : {}) });
        if (done) await setVendor(c.provider_id, { account_suspended: false });
        await notify(c.provider_id, done ? 'Avance remboursée' : 'Avance partiellement prélevée', `${fcfa(take)} ont été prélevés sur votre portefeuille${done ? ' : votre compte est réactivé.' : ` ; reste ${fcfa(due - take)}.`}`);
        toast({ title: `${fcfa(take)} prélevés` });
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
    <div className="space-y-4">
    <PhotoExceptions />
    <WithdrawalFeeSetting />
    {replFor && <ReplacementPicker c={replFor} onClose={() => setReplFor(null)} />}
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
            {c.advance_refund_due && !c.advance_refunded && <p className="text-red-600">Avance à rembourser : {fcfa(Number(c.advance) - Number(c.advance_recovered || 0))} (compte prestataire suspendu).</p>}
            {c.resolution && <p className="text-green-700">Décision : {c.resolution === 'postpone' ? `report sans frais au ${c.new_date ? new Date(c.new_date).toLocaleDateString('fr-FR') : ''}` : 'avance conservée, reste remboursé'}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {c.kind === 'force_majeure' && ['pending_admin', 'contested'].includes(c.status) && (
                <>
                  <Input type="date" className="w-40 h-8" value={fmDate[c.id] || ''} onChange={(e) => setFmDate((d) => ({ ...d, [c.id]: e.target.value }))} />
                  <Button size="sm" disabled={!!busy} onClick={() => decide(c, 'fm_postpone')}>Reporter sans frais</Button>
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'fm_advance_only')}>Pas de report : avance seulement</Button>
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'reject')}>Rejeter</Button>
                </>
              )}
              {c.kind !== 'force_majeure' && ['pending_admin', 'pending_contest', 'contested'].includes(c.status) && (
                <>
                  <Button size="sm" disabled={!!busy} onClick={() => decide(c, 'approve')}>{c.kind === 'code_refused' ? 'Valider la prestation' : c.kind === 'provider_cancel' ? 'Approuver (rembourser le client)' : 'Approuver (règlement prestataire)'}</Button>
                  {c.status === 'contested' && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'provider_fault')}>Donner raison au client</Button>}
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'reject')}>Rejeter</Button>
                </>
              )}
              {c.advance_refund_due && !c.advance_refunded && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'advance_deduct')}>Prélever sur le portefeuille</Button>}
              {c.advance_refund_due && !c.advance_refunded && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'advance_refunded')}>Avance remboursée (lever la suspension)</Button>}
              {['provider_cancel', 'dispute_client_win'].includes(c.kind) && <Button size="sm" variant="outline" onClick={() => setReplFor(c)}>Proposer un remplaçant</Button>}
              {c.status === 'approved' && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decide(c, 'settle')}>Marquer comme réglé</Button>}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
    </div>
  );
}
