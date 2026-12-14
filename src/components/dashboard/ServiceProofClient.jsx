import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { KeyRound, MapPin, Camera, CheckCircle2, AlertTriangle } from 'lucide-react';
import { base44, supabase } from '@/api/apiClient';
import { UploadFile } from '@/api/integrations';
import { useToast } from '@/components/ui/use-toast';
import { MIN_PROOF_PHOTOS } from '@/config/commerce';

const ACTIVE = ['confirmed', 'in_progress', 'deposit_paid'];

// Cote client : code(s) du jour J (un par jour ou par etape cle), preuves du prestataire, contestation "client absent".
export default function ServiceProofClient({ booking, user }) {
  const { toast } = useToast();
  const [codes, setCodes] = useState([]);
  const [proof, setProof] = useState(null);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);
  const [absent, setAbsent] = useState(null);
  const [contestNote, setContestNote] = useState('');
  const [contestFile, setContestFile] = useState(null);

  const load = async () => {
    try {
      const c = await base44.entities.ServiceCode.filter({ booking_id: booking.id });
      setCodes((c || []).sort((a, b) => (a.day || 1) - (b.day || 1)));
      const p = await base44.entities.ServiceProof.filter({ booking_id: booking.id });
      setProof(p?.[0] || null);
      const cx = await base44.entities.BookingCancellation.filter({ booking_id: booking.id });
      setAbsent((cx || []).find((x) => x.kind === 'onsite_absent' && x.status === 'pending_contest') || null);
    } catch (e) { setMissing(true); }
  };
  useEffect(() => { if (booking && (ACTIVE.includes(booking.status))) load(); }, [booking?.id, booking?.status]);

  if (!booking || !ACTIVE.includes(booking.status) || missing) return null;

  const generate = async () => {
    setLoading(true);
    try {
      const n = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
      const day = (codes.reduce((m, c) => Math.max(m, c.day || 1), 0)) + 1;
      await base44.entities.ServiceCode.create({ booking_id: booking.id, client_id: user.id, code: n, day });
      setShow(true);
      await load();
    } catch (e) {
      toast({ title: 'Erreur', description: 'Impossible de générer le code.', variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const contest = async () => {
    if (contestNote.trim().length < 10) { toast({ title: 'Explication requise', description: 'Décrivez votre contestation (retard du prestataire, mauvaise adresse...).', variant: 'destructive' }); return; }
    setLoading(true);
    try {
      let url = null;
      if (contestFile) url = (await UploadFile({ file: contestFile })).file_url;
      const { data, error } = await supabase.rpc('contest_cancellation', { p_id: absent.id, p_note: contestNote.trim(), p_proof: url });
      if (error) throw error;
      toast({ title: data ? 'Contestation envoyée' : 'Délai dépassé', description: data ? "L'administrateur examinera vos preuves." : 'Les 24 h sont écoulées.' , variant: data ? undefined : 'destructive' });
      await load();
    } catch (e) { toast({ title: 'Erreur', description: 'Contestation impossible.', variant: 'destructive' }); }
    finally { setLoading(false); }
  };

  const photosN = (proof?.photos || []).length;
  const hoursLeft = absent?.contest_deadline ? Math.max(0, Math.round((new Date(absent.contest_deadline).getTime() - Date.now()) / 3600000)) : 0;

  return (
    <div className="space-y-2">
      {absent && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm space-y-2">
          <p className="font-semibold flex items-center gap-2 text-red-700"><AlertTriangle className="w-4 h-4" /> Le prestataire déclare que vous étiez absent sur place</p>
          <p className="text-xs text-stone-700">Sans contestation fondée sous {hoursLeft} h, 100 % du prix est dû au prestataire. Vous pouvez contester avec des preuves (retard du prestataire de plus de 30 minutes, mauvaise adresse).</p>
          <Textarea placeholder="Votre explication..." value={contestNote} onChange={(e) => setContestNote(e.target.value)} />
          <input type="file" accept="image/*" onChange={(e) => setContestFile(e.target.files?.[0] || null)} className="text-xs" />
          <Button size="sm" variant="destructive" onClick={contest} disabled={loading}>Contester</Button>
        </div>
      )}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm space-y-2">
        <p className="font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4" /> Code du jour J</p>
        <p className="text-stone-600 text-xs">Donnez ce code au prestataire seulement une fois le service rendu. Livraison sans présence (gâteau, location) : donnez-le à la personne qui réceptionne. Prestation sur plusieurs jours : un code par jour.</p>
        {codes.length === 0 ? (
          <Button size="sm" onClick={generate} disabled={loading}>Générer mon code</Button>
        ) : (
          <div className="space-y-1">
            {codes.map((c) => (
              <div key={c.id} className="flex items-center gap-3">
                <span className="text-xs text-stone-500 w-12">Jour {c.day || 1}</span>
                <span className="font-mono text-xl tracking-widest">{show ? c.code : '••••••'}</span>
                {c.verified_at && <span className="text-xs text-green-700">✓ validé</span>}
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <Button size="sm" variant="outline" onClick={() => setShow(!show)}>{show ? 'Masquer' : 'Afficher'}</Button>
              {!proof?.code_verified_at && <Button size="sm" variant="outline" onClick={generate} disabled={loading}>+ Code pour un autre jour</Button>}
            </div>
          </div>
        )}
        {proof && (
          <ul className="text-xs text-stone-700 space-y-1 pt-1 border-t border-amber-200">
            <li className="flex items-center gap-1"><MapPin className="w-3 h-3" /> Check-in : {proof.checkin_at ? new Date(proof.checkin_at).toLocaleString('fr-FR') : 'pas encore'}{proof.checkin_at && proof.checkin_status === 'ok' ? ' - sur place (' + (proof.checkin_distance_m ?? 0) + ' m du lieu)' : ''}{proof.checkin_status === 'far' ? ' - position éloignée (' + proof.checkin_distance_m + ' m du lieu)' : ''}{proof.checkin_at && proof.checkin_status === 'unverified' ? ' - position non vérifiée (lieu non placé sur la carte)' : ''}</li>
            <li className="flex items-center gap-1"><Camera className="w-3 h-3" /> Photos : {photosN} (minimum {MIN_PROOF_PHOTOS})</li>
            <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Code validé : {proof.code_verified_at ? new Date(proof.code_verified_at).toLocaleString('fr-FR') : 'non'}</li>
          </ul>
        )}
      </div>
    </div>
  );
}
