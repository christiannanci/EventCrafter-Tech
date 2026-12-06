import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MapPin, Camera, KeyRound, CheckCircle2, Loader2 } from 'lucide-react';
import { base44, supabase } from '@/api/apiClient';
import { UploadFile } from '@/api/integrations';
import { useToast } from '@/components/ui/use-toast';

const ACTIVE = ['confirmed', 'in_progress', 'deposit_paid'];

// Cote prestataire : 1) check-in GPS  2) photos prises dans l'application  3) code a 6 chiffres remis par le client.
export default function ServiceProofVendor({ booking, user, onDone }) {
  const { toast } = useToast();
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [missing, setMissing] = useState(false);

  const load = async () => {
    try {
      const p = await base44.entities.ServiceProof.filter({ booking_id: booking.id });
      setProof(p?.[0] || null);
    } catch (e) { setMissing(true); }
  };
  useEffect(() => { if (booking && ACTIVE.includes(booking.status)) load(); }, [booking?.id, booking?.status]);

  if (!booking || !ACTIVE.includes(booking.status) || missing) return null;

  const checkin = () => {
    if (!navigator.geolocation) { toast({ title: 'GPS indisponible', description: "Votre appareil ne permet pas la géolocalisation.", variant: 'destructive' }); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const data = { checkin_at: new Date().toISOString(), checkin_lat: pos.coords.latitude, checkin_lng: pos.coords.longitude, checkin_accuracy: pos.coords.accuracy };
        if (proof) await base44.entities.ServiceProof.update(proof.id, data);
        else await base44.entities.ServiceProof.create({ booking_id: booking.id, provider_id: user.id, ...data });
        toast({ title: 'Check-in enregistré', description: 'Votre arrivée est horodatée.' });
        await load();
      } catch (e) { toast({ title: 'Erreur', description: "Check-in impossible.", variant: 'destructive' }); }
      finally { setBusy(false); }
    }, () => { setBusy(false); toast({ title: 'Position refusée', description: "Autorisez la localisation pour faire le check-in.", variant: 'destructive' }); }, { enableHighAccuracy: true, timeout: 15000 });
  };

  const addPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !proof) return;
    setBusy(true);
    try {
      const { file_url } = await UploadFile({ file });
      const photos = [...(proof.photos || []), { url: file_url, at: new Date().toISOString() }];
      await base44.entities.ServiceProof.update(proof.id, { photos });
      await load();
    } catch (err) { toast({ title: 'Erreur', description: "Envoi de la photo impossible.", variant: 'destructive' }); }
    finally { setBusy(false); e.target.value = ''; }
  };

  const verify = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('verify_service_code', { p_booking: booking.id, p_code: code.trim() });
      if (error) throw error;
      if (data) {
        toast({ title: 'Code valide', description: 'Prestation confirmée. Le client peut maintenant évaluer.' });
        await load();
        onDone && onDone();
      } else {
        toast({ title: 'Code incorrect', description: '5 essais maximum.', variant: 'destructive' });
      }
    } catch (err) { toast({ title: 'Erreur', description: 'Vérification impossible.', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const done = !!proof?.code_verified_at;
  return (
    <div className="rounded-lg border bg-stone-50 p-3 text-sm space-y-2 w-full">
      <p className="font-semibold">Preuve de la prestation</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={checkin} disabled={busy || done}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4 mr-1" />}
          {proof?.checkin_at ? 'Check-in fait' : "Je suis arrivé (check-in)"}
        </Button>
        <label className={`inline-flex items-center text-sm border rounded-md px-3 py-1.5 ${proof && !done ? 'cursor-pointer bg-white' : 'opacity-50'}`}>
          <Camera className="w-4 h-4 mr-1" /> Photo ({(proof?.photos || []).length})
          <input type="file" accept="image/*" capture="environment" className="hidden" disabled={!proof || done || busy} onChange={addPhoto} />
        </label>
      </div>
      {proof?.checkin_at && !done && (
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          <Input inputMode="numeric" maxLength={6} placeholder="Code à 6 chiffres du client" className="w-56 bg-white" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <Button size="sm" onClick={verify} disabled={busy || code.length !== 6}>Valider</Button>
        </div>
      )}
      {done && <p className="text-green-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Prestation confirmée par le code du client.</p>}
    </div>
  );
}
