import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/apiClient';
import { UploadFile } from '@/api/integrations';
import PaymentModal from '@/components/PaymentModal';
import CameraCapture from './CameraCapture';
import { Camera, FlaskConical } from 'lucide-react';
import { DEADLINES } from '@/config/commerce';

const fcfa = (n) => `${Math.round(Number(n) || 0).toLocaleString('fr-FR')} FCFA`;

// Echantillon / degustation / table temoin / essai : facultatif, fixe par le prestataire, entre la reservation et le contrat.
// Les photos de l'echantillon valide deviennent la reference de qualite (point 4 de la grille).
export default function SampleManager({ booking, role, user, contractSigned, onChange }) {
  const { toast } = useToast();
  const [sample, setSample] = useState(undefined); // undefined = chargement, null = aucun
  const [price, setPrice] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [cam, setCam] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const daysToEvent = booking?.event_date ? Math.ceil((new Date(booking.event_date).getTime() - Date.now()) / 86400000) : 30;
  const express = daysToEvent <= DEADLINES.expressMaxDays; // pas d'echantillon physique en express

  const load = async () => {
    try {
      const r = await base44.entities.BookingSample.filter({ booking_id: booking.id });
      setSample(r?.[0] || null);
    } catch (e) { setSample('off'); }
  };
  useEffect(() => { if (booking) load(); }, [booking?.id]);

  if (!booking || sample === 'off' || sample === undefined || contractSigned || express || ['completed', 'cancelled', 'disputed'].includes(booking.status)) return null;
  if (!sample && role === 'client') return null;

  const update = async (patch, msg) => {
    setBusy(true);
    try { await base44.entities.BookingSample.update(sample.id, patch); if (msg) toast({ title: msg }); await load(); onChange && onChange(); }
    catch (e) { toast({ title: 'Erreur', description: 'Action impossible.', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const propose = async () => {
    if (desc.trim().length < 5) { toast({ title: 'Description requise', variant: 'destructive' }); return; }
    setBusy(true);
    try {
      await base44.entities.BookingSample.create({ booking_id: booking.id, provider_id: user.id, client_id: booking.created_by_id, price: Number(price) || 0, description: desc.trim(), status: 'proposed' });
      await base44.entities.Notification.create({ user_id: booking.created_by_id, title: 'Échantillon proposé', message: `Le prestataire propose : ${desc.trim()} (${Number(price) > 0 ? fcfa(price) : 'gratuit'}).`, type: 'booking', link: `/ClientDashboard?tab=my_bookings&booking=${booking.id}`, is_read: false });
      await load();
    } catch (e) { toast({ title: 'Erreur', description: "Proposition impossible.", variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const addPhoto = async (file) => {
    setBusy(true);
    try { const { file_url } = await UploadFile({ file }); await update({ photos: [...(sample.photos || []), { url: file_url, at: new Date().toISOString() }] }); }
    finally { setBusy(false); }
  };

  const refuse = async () => {
    setBusy(true);
    try {
      // Refus du client : il perd les frais d'echantillon, mais les 10 % de reservation lui sont rembourses
      const reservation = Math.round((Number(booking.total_amount) || 0) * 0.10);
      await base44.entities.BookingCancellation.create({
        booking_id: booking.id, kind: 'sample_refused', actor_id: user.id, client_id: booking.created_by_id, provider_id: booking.planner_id,
        total: Number(booking.total_amount) || 0, paid: Number(booking.paid_amount) || 0, advance: 0, share: 0, retained: 0,
        refund: Math.min(reservation, Number(booking.paid_amount) || reservation), commission: 0, rule_key: 'sample_refused',
        reason: "Échantillon refusé par le client : frais d'échantillon perdus, remboursement des 10 % de réservation", status: 'pending_admin',
      });
      await base44.entities.BookingSample.update(sample.id, { status: 'refused' });
      await base44.entities.Booking.update(booking.id, { status: 'cancelled' });
      toast({ title: 'Échantillon refusé', description: 'Vos 10 % de réservation seront remboursés après validation.' });
      onChange && onChange(); await load();
    } catch (e) { toast({ title: 'Erreur', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  return (
    <div className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm space-y-2">
      <p className="font-semibold flex items-center gap-2"><FlaskConical className="w-4 h-4" /> Échantillon / dégustation (facultatif)</p>

      {!sample && role === 'provider' && (
        <div className="space-y-2">
          <p className="text-xs text-stone-600">Proposez un échantillon avant le contrat (dégustation, table témoin, essai, mini gâteau). Les frais sont déduits du total si le client signe.</p>
          <Textarea placeholder="Ex : dégustation de 3 plats" value={desc} onChange={(e) => setDesc(e.target.value)} />
          <Input type="number" placeholder="Prix en FCFA (0 = gratuit)" value={price} onChange={(e) => setPrice(e.target.value)} className="w-56 bg-white" />
          <Button size="sm" onClick={propose} disabled={busy}>Proposer</Button>
        </div>
      )}

      {sample && (
        <>
          <p>{sample.description} · <b>{Number(sample.price) > 0 ? fcfa(sample.price) : 'gratuit'}</b> · statut : {sample.status}</p>
          {(sample.photos || []).length > 0 && (
            <div className="flex gap-2 flex-wrap">{sample.photos.map((p) => <a key={p.url} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt="échantillon" className="w-16 h-16 object-cover rounded" /></a>)}</div>
          )}

          {role === 'client' && sample.status === 'proposed' && (
            <div className="flex gap-2 flex-wrap">
              {Number(sample.price) > 0 ? (
                <>
                  <Button size="sm" onClick={() => setPayOpen(true)}>Accepter et payer {fcfa(sample.price)}</Button>
                  <PaymentModal booking={booking} open={payOpen} onOpenChange={setPayOpen} amountOverride={Number(sample.price)} proofPrefix="SAMPLE"
                    onPaymentComplete={() => update({ status: 'accepted' }, "Preuve envoyée : l'échantillon sera lancé après validation du paiement.")} />
                </>
              ) : (
                <Button size="sm" onClick={() => update({ status: 'paid' }, 'Échantillon accepté')}>Accepter (gratuit)</Button>
              )}
              <Button size="sm" variant="outline" onClick={refuse} disabled={busy}>Refuser</Button>
            </div>
          )}

          {role === 'provider' && sample.status === 'paid' && (
            <div className="space-y-2">
              <Button size="sm" variant="outline" onClick={() => setCam(true)} disabled={busy}><Camera className="w-4 h-4 mr-1" /> Photographier l'échantillon ({(sample.photos || []).length})</Button>
              <CameraCapture open={cam} onOpenChange={setCam} onCapture={addPhoto} />
              {(sample.photos || []).length > 0 && <Button size="sm" onClick={() => update({ status: 'done' }, 'Échantillon réalisé : le client va le valider.')} disabled={busy}>Échantillon réalisé</Button>}
            </div>
          )}

          {role === 'client' && sample.status === 'done' && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => update({ status: 'validated' }, "Échantillon validé : ses photos serviront de référence de qualité.")} disabled={busy}>Valider l'échantillon</Button>
              <Button size="sm" variant="outline" onClick={refuse} disabled={busy}>Refuser (perte des frais)</Button>
              <p className="text-xs text-stone-500 self-center">Une retouche est incluse : demandez-la au prestataire par la messagerie.</p>
            </div>
          )}
          {sample.status === 'validated' && <p className="text-green-700">✓ Échantillon validé : ses photos sont la référence de qualité du contrat.</p>}
        </>
      )}
    </div>
  );
}
