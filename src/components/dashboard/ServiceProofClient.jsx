import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { KeyRound, MapPin, Camera, CheckCircle2 } from 'lucide-react';
import { base44, supabase } from '@/api/apiClient';
import { useToast } from '@/components/ui/use-toast';

const ACTIVE = ['confirmed', 'in_progress', 'deposit_paid'];

// Cote client : code a 6 chiffres du jour J + preuves deposees par le prestataire.
export default function ServiceProofClient({ booking, user }) {
  const { toast } = useToast();
  const [code, setCode] = useState(null);
  const [proof, setProof] = useState(null);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!booking || !ACTIVE.includes(booking.status)) return;
    (async () => {
      try {
        const c = await base44.entities.ServiceCode.filter({ booking_id: booking.id });
        if (c?.[0]) setCode(c[0].code);
        const p = await base44.entities.ServiceProof.filter({ booking_id: booking.id });
        if (p?.[0]) setProof(p[0]);
      } catch (e) { setMissing(true); }
    })();
  }, [booking?.id, booking?.status]);

  if (!booking || !ACTIVE.includes(booking.status) || missing) return null;

  const generate = async () => {
    setLoading(true);
    try {
      const n = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
      const row = await base44.entities.ServiceCode.create({ booking_id: booking.id, client_id: user.id, code: n });
      setCode(row.code || n);
      setShow(true);
    } catch (e) {
      toast({ title: 'Erreur', description: 'Impossible de générer le code.', variant: 'destructive' });
    } finally { setLoading(false); }
  };

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm space-y-2">
      <p className="font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4" /> Code du jour J</p>
      <p className="text-stone-600 text-xs">Donnez ce code au prestataire seulement une fois le service rendu. Ne le communiquez pas avant.</p>
      {!code ? (
        <Button size="sm" onClick={generate} disabled={loading}>Générer mon code</Button>
      ) : (
        <div className="flex items-center gap-3">
          <span className="font-mono text-2xl tracking-widest">{show ? code : '••••••'}</span>
          <Button size="sm" variant="outline" onClick={() => setShow(!show)}>{show ? 'Masquer' : 'Afficher'}</Button>
        </div>
      )}
      {proof && (
        <ul className="text-xs text-stone-700 space-y-1 pt-1 border-t border-amber-200">
          <li className="flex items-center gap-1"><MapPin className="w-3 h-3" /> Check-in : {proof.checkin_at ? new Date(proof.checkin_at).toLocaleString('fr-FR') : 'pas encore'}</li>
          <li className="flex items-center gap-1"><Camera className="w-3 h-3" /> Photos : {(proof.photos || []).length}</li>
          <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Code validé : {proof.code_verified_at ? new Date(proof.code_verified_at).toLocaleString('fr-FR') : 'non'}</li>
        </ul>
      )}
    </div>
  );
}
