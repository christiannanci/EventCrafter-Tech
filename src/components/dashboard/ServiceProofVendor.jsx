import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MapPin, Camera, KeyRound, CheckCircle2, Loader2, UserX } from 'lucide-react';
import { base44, supabase } from '@/api/apiClient';
import { UploadFile } from '@/api/integrations';
import { useToast } from '@/components/ui/use-toast';
import CameraCapture from './CameraCapture';
import { MIN_PROOF_PHOTOS, MIN_PROOF_PHOTOS_EXCEPTION, DEADLINES } from '@/config/commerce';
import { computeCancellation, onsiteContestDeadline } from '@/lib/cancellation';
import { commissionRateForContract } from '@/lib/vendorPlan';
import { advancePaidForContract } from '@/lib/advance';

const ACTIVE = ['confirmed', 'in_progress', 'deposit_paid'];

// Cote prestataire : 1) check-in GPS  2) 3 photos prises dans l'application  3) code(s) remis par le client.
export default function ServiceProofVendor({ booking, user, onDone }) {
  const { toast } = useToast();
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [missing, setMissing] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
  const [progress, setProgress] = useState({ total: 0, verified: 0 });
  const [existingCancel, setExistingCancel] = useState(null);

  const load = async () => {
    try {
      const p = await base44.entities.ServiceProof.filter({ booking_id: booking.id });
      setProof(p?.[0] || null);
      const { data } = await supabase.rpc('service_code_progress', { p_booking: booking.id });
      if (data?.[0]) setProgress(data[0]);
      const c = await base44.entities.BookingCancellation.filter({ booking_id: booking.id });
      setExistingCancel((c || []).find((x) => ['onsite_absent', 'code_refused'].includes(x.kind) && x.status !== 'rejected') || null);
    } catch (e) { setMissing(true); }
  };
  useEffect(() => { if (booking && ACTIVE.includes(booking.status)) load(); }, [booking?.id, booking?.status]);

  if (!booking || !ACTIVE.includes(booking.status) || missing) return null;

  const getPos = () => new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), () => resolve(null), { enableHighAccuracy: true, timeout: 15000 });
  });

  const checkin = async () => {
    if (!navigator.geolocation) { toast({ title: 'GPS indisponible', description: "Votre appareil ne permet pas la géolocalisation.", variant: 'destructive' }); return; }
    setBusy(true);
    const c = await getPos();
    if (!c) { setBusy(false); toast({ title: 'Position refusée', description: "Autorisez la localisation pour faire le check-in.", variant: 'destructive' }); return; }
    try {
      // Le serveur fixe l'heure, controle la precision et la distance au lieu : le navigateur ne decide plus.
      const { data: r, error } = await supabase.rpc('record_checkin', { p_booking: booking.id, p_lat: c.latitude, p_lng: c.longitude, p_accuracy: c.accuracy });
      if (error) throw error;
      if (r?.status === 'refused') {
        const msg = {
          precision: `Signal GPS trop faible (${Math.round(r.accuracy || 0)} m de marge). Sortez à l'air libre et réessayez.`,
          distance: `Vous êtes à ${r.distance_m >= 1000 ? (r.distance_m / 1000).toFixed(1).replace('.', ',') + ' km' : r.distance_m + ' m'} du lieu de la prestation. Rendez-vous sur place pour faire le check-in.`,
          window: "Le check-in n'est possible que le jour de l'événement (à partir de 3 h avant).",
          not_allowed: "Vous n'êtes pas le prestataire de cette réservation.",
        }[r.reason] || 'Check-in refusé.';
        toast({ title: 'Check-in refusé', description: msg, variant: 'destructive' });
      } else if (r?.status === 'far') {
        toast({ title: 'Check-in enregistré (position éloignée)', description: `Vous êtes à ${r.distance_m} m du lieu indiqué. L'arbitre en sera informé.` });
      } else if (r?.status === 'unverified') {
        toast({ title: 'Check-in enregistré', description: "Le lieu exact n'est pas renseigné : la position n'a pas pu être vérifiée." });
      } else {
        toast({ title: 'Check-in validé', description: `Votre arrivée est horodatée (à ${r?.distance_m ?? 0} m du lieu).` });
      }
      await load();
    } catch (e) { toast({ title: 'Erreur', description: "Check-in impossible.", variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const addPhoto = async (file) => {
    if (!file || !proof) return;
    setBusy(true);
    try {
      const pos = await getPos();
      const { file_url } = await UploadFile({ file });
      const photos = [...(proof.photos || []), { url: file_url, at: new Date().toISOString(), lat: pos?.latitude ?? null, lng: pos?.longitude ?? null, in_app: true }];
      await base44.entities.ServiceProof.update(proof.id, { photos });
      await load();
    } catch (err) { toast({ title: 'Erreur', description: "Envoi de la photo impossible.", variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const verify = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('verify_service_code', { p_booking: booking.id, p_code: code.trim() });
      if (error) throw error;
      if (data) {
        toast({ title: 'Code valide', description: 'Merci. Le client pourra évaluer la prestation.' });
        setCode('');
        await load();
        onDone && onDone();
      } else {
        toast({ title: 'Code refusé', description: `Vérifiez le code (5 essais maximum). Il faut aussi au moins ${MIN_PROOF_PHOTOS} photos.`, variant: 'destructive' });
      }
    } catch (err) { toast({ title: 'Erreur', description: 'Vérification impossible.', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const declare = async (kind) => {
    setBusy(true);
    try {
      const contracts = await base44.entities.Contract.filter({ booking_id: booking.id });
      const contract = contracts?.[0];
      const total = Number(contract?.contract_amount || booking.total_amount) || 0;
      const paid = Number(booking.paid_amount) || 0;
      const advance = contract ? await advancePaidForContract(contract.id) : 0;
      const rate = contract ? await commissionRateForContract(contract, booking.planner_id) : 0;
      const calc = computeCancellation({ by: 'onsite_absent', total, paid, advance, commissionRate: rate });
      const lastPhoto = (proof?.photos || []).slice(-1).map((p) => p.url);
      const base = {
        booking_id: booking.id, contract_id: contract?.id || null, actor_id: user.id,
        client_id: booking.created_by_id, provider_id: booking.planner_id,
        total, paid, advance, proof_urls: lastPhoto,
      };
      if (kind === 'onsite') {
        await base44.entities.BookingCancellation.create({
          ...base, kind: 'onsite_absent', share: calc.share, retained: calc.retained, refund: calc.refund, commission: calc.commission,
          rule_key: calc.ruleKey, reason: 'Client absent ou annulation sur place (check-in et attente de 30 minutes)',
          status: 'pending_contest', contest_deadline: onsiteContestDeadline(),
        });
        await base44.entities.Notification.create({ user_id: booking.created_by_id, title: 'Prestataire sur place : client absent', message: `Le prestataire déclare votre absence. Vous avez ${DEADLINES.clientAbsentContestHours} h pour contester avec des preuves.`, type: 'dispute', link: `/ClientDashboard?tab=my_bookings&booking=${booking.id}`, is_read: false });
        toast({ title: 'Déclaration envoyée', description: `Le client a ${DEADLINES.clientAbsentContestHours} h pour contester.` });
      } else {
        await base44.entities.BookingCancellation.create({
          ...base, kind: 'code_refused', reason: 'Le client ne donne pas le code du jour J ; check-in et photos fournis.', status: 'pending_admin',
        });
        await base44.entities.Notification.create({ user_id: booking.created_by_id, title: 'Code du jour J demandé', message: "Le prestataire signale que le code n'a pas été donné. L'administrateur va examiner le dossier.", type: 'dispute', link: `/ClientDashboard?tab=my_bookings&booking=${booking.id}`, is_read: false });
        try { const { NotificationService } = await import('@/components/NotificationService'); await NotificationService.sendToAdmins({ title: 'Code du jour J non communiqué', message: `Réservation ${booking.id} : le client ne donne pas le code.`, type: 'dispute', link: '/AdminDashboard?tab=cancellations' }); } catch (e) { /* non bloquant */ }
        toast({ title: 'Signalement envoyé', description: "L'administrateur tranchera à partir du check-in et des photos." });
      }
      await load();
    } catch (e) {
      console.error(e);
      toast({ title: 'Erreur', description: "Déclaration impossible.", variant: 'destructive' });
    } finally { setBusy(false); }
  };

  const requestException = async () => {
    const reason = window.prompt("Pourquoi cette prestation n'est-elle pas photographiable ? (ex. animation, DJ, MC)");
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('request_photo_exception', { p_booking: booking.id, p_reason: reason.trim() });
      if (error || !data) throw error || new Error('refused');
      try { const { NotificationService } = await import('@/components/NotificationService'); await NotificationService.sendToAdmins({ title: 'Exception photos demandée', message: `Réservation ${booking.id} : ${reason.trim()}`, type: 'system', link: '/AdminDashboard?tab=cancellations' }); } catch (e) { /* non bloquant */ }
      toast({ title: 'Demande envoyée', description: "L'administrateur va l'examiner." });
      await load();
    } catch (e) { toast({ title: 'Erreur', description: 'Demande impossible.', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const done = !!proof?.code_verified_at;
  const photosN = (proof?.photos || []).length;
  const exceptionOk = proof?.photo_exception === 'approved';
  const minPhotos = exceptionOk ? MIN_PROOF_PHOTOS_EXCEPTION : MIN_PROOF_PHOTOS;
  const waitedMin = proof?.checkin_at ? (Date.now() - new Date(proof.checkin_at).getTime()) / 60000 : 0;
  const canDeclareAbsent = proof?.checkin_at && !done && !existingCancel && waitedMin >= DEADLINES.clientAbsentWaitMinutes && photosN >= 1;
  const canReportCode = proof?.checkin_at && !done && !existingCancel && photosN >= minPhotos;

  return (
    <div className="rounded-lg border bg-stone-50 p-3 text-sm space-y-2 w-full">
      <p className="font-semibold">Preuve de la prestation</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={checkin} disabled={busy || done}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4 mr-1" />}
          {proof?.checkin_at ? 'Check-in fait' : 'Je suis arrivé (check-in)'}
        </Button>
        <Button size="sm" variant="outline" disabled={!proof || done || busy} onClick={() => setCamOpen(true)}>
          <Camera className="w-4 h-4 mr-1" /> Prendre une photo ({photosN}/{minPhotos})
        </Button>
      </div>
      <CameraCapture open={camOpen} onOpenChange={setCamOpen} onCapture={addPhoto} />
      {proof?.checkin_at && !done && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <KeyRound className="w-4 h-4" />
            <Input inputMode="numeric" maxLength={6} placeholder="Code à 6 chiffres du client" className="w-56 bg-white" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <Button size="sm" onClick={verify} disabled={busy || code.length !== 6 || photosN < minPhotos}>Valider</Button>
          </div>
          {progress.total > 1 && <p className="text-xs text-stone-500">Codes validés : {progress.verified}/{progress.total} (un code par jour ou par étape).</p>}
          {progress.total === 0 && <p className="text-xs text-stone-500">Le client n'a pas encore généré son code.</p>}
          {photosN < minPhotos && <p className="text-xs text-amber-700">Il manque {minPhotos - photosN} photo(s) prises dans l'application avant de valider le code.</p>}
          {!exceptionOk && photosN < MIN_PROOF_PHOTOS && proof?.photo_exception !== 'requested' && (
            <button type="button" className="text-xs underline text-stone-600" onClick={requestException}>Prestation sans lieu ni objet photographiable ? Demander une exception</button>
          )}
          {proof?.photo_exception === 'requested' && <p className="text-xs text-stone-600">Exception demandée : l'administrateur doit l'accorder (1 photo suffira).</p>}
          {proof?.photo_exception === 'rejected' && <p className="text-xs text-red-600">Exception refusée : {MIN_PROOF_PHOTOS} photos sont nécessaires.</p>}
        </div>
      )}
      {done && <p className="text-green-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Prestation confirmée par le code du client.</p>}
      {existingCancel && <p className="text-xs text-amber-700">Déclaration en cours : {existingCancel.kind === 'onsite_absent' ? 'client absent' : 'code non communiqué'} ({existingCancel.status}).</p>}
      {(canDeclareAbsent || canReportCode) && (
        <div className="flex flex-wrap gap-2 pt-1 border-t">
          {canDeclareAbsent && <Button size="sm" variant="outline" disabled={busy} onClick={() => declare('onsite')}><UserX className="w-4 h-4 mr-1" /> Client absent / annulation sur place</Button>}
          {canReportCode && <Button size="sm" variant="outline" disabled={busy} onClick={() => declare('code')}>Le client refuse de donner le code</Button>}
        </div>
      )}
      {proof?.checkin_at && !done && !existingCancel && waitedMin < DEADLINES.clientAbsentWaitMinutes && (
        <p className="text-xs text-stone-500">« Client absent » possible après {DEADLINES.clientAbsentWaitMinutes} minutes d'attente depuis le check-in (essayez de joindre le client par la messagerie).</p>
      )}
    </div>
  );
}
