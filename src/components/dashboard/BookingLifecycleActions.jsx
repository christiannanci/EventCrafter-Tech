import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/apiClient';
import { UploadFile } from '@/api/integrations';
import CancelBookingDialog from './CancelBookingDialog';
import SampleManager from './SampleManager';
import ExceptionalCaseActions from './ExceptionalCaseActions';
import { DEADLINES } from '@/config/commerce';
import { XCircle, Scale } from 'lucide-react';

const CANCELLABLE = ['pending', 'awaiting_payment', 'awaiting_deposit', 'deposit_paid', 'confirmed'];

// Regroupe : echantillon, annulation (client ou prestataire), contestation de la grille par le prestataire (48 h).
export default function BookingLifecycleActions({ booking, role, user, onChange }) {
  const { toast } = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [contract, setContract] = useState(null);
  const [reception, setReception] = useState(null);
  const [note, setNote] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!booking) return;
    (async () => {
      try {
        const c = await base44.entities.Contract.filter({ booking_id: booking.id });
        setContract(c?.[0] || null);
        if (role === 'provider' && booking.status === 'completed') {
          const r = await base44.entities.ServiceReception.filter({ booking_id: booking.id });
          setReception(r?.[0] || null);
        }
      } catch (e) { /* silencieux */ }
    })();
  }, [booking?.id, booking?.status]);

  if (!booking) return null;
  const signed = contract?.status === 'signed';
  const canCancel = CANCELLABLE.includes(booking.status) && (role === 'client' || booking.status !== 'pending');
  const lowScore = reception && Number(reception.payment_quota) < 100 && String(reception.observations || '').includes('Grille');
  const hoursSince = reception ? (Date.now() - new Date(reception.reception_date || reception.created_date).getTime()) / 3600000 : 999;
  const canContest = role === 'provider' && lowScore && hoursSince <= DEADLINES.vendorContestHours;

  const contest = async () => {
    if (note.trim().length < 10) { toast({ title: 'Preuves requises', description: 'Expliquez votre contestation (photos, check-in, code du jour J).', variant: 'destructive' }); return; }
    setBusy(true);
    try {
      let url = '';
      if (file) url = (await UploadFile({ file })).file_url;
      await base44.entities.Dispute.create({
        dispute_code: `LIT-${Date.now()}`, booking_id: booking.id, contract_id: contract?.id, reception_id: reception.id,
        nature: 'provider_contest', initiator: 'provider',
        description: `Contestation du prestataire sous ${DEADLINES.vendorContestHours} h : ${note.trim()} ${url}`.trim(),
        is_resolved: false, is_closed: false,
      });
      await base44.entities.Booking.update(booking.id, { status: 'disputed' });
      toast({ title: 'Contestation envoyée', description: "L'administrateur tranche (constat de terrain possible)." });
      onChange && onChange();
    } catch (e) { toast({ title: 'Erreur', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-2 w-full">
      <SampleManager booking={booking} role={role} user={user} contractSigned={signed} onChange={onChange} />
      {canContest && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm space-y-2">
          <p className="font-semibold flex items-center gap-2"><Scale className="w-4 h-4" /> Le client a noté la prestation en dessous de 100 %</p>
          <p className="text-xs text-stone-600">Vous pouvez contester sous {DEADLINES.vendorContestHours} h avec vos preuves (photos, check-in GPS, code du jour J).</p>
          <Textarea placeholder="Vos preuves et explications..." value={note} onChange={(e) => setNote(e.target.value)} />
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          <Button size="sm" onClick={contest} disabled={busy}>Contester la note</Button>
        </div>
      )}
      <ExceptionalCaseActions booking={booking} role={role} user={user} onChange={onChange} />
      {canCancel && (
        <>
          <Button size="sm" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => setCancelOpen(true)}>
            <XCircle className="w-4 h-4 mr-1" /> {role === 'client' ? 'Annuler la réservation' : 'Annuler (prestataire)'}
          </Button>
          <CancelBookingDialog booking={booking} by={role === 'client' ? 'client' : 'provider'} user={user} open={cancelOpen} onOpenChange={setCancelOpen} onDone={onChange} />
        </>
      )}
    </div>
  );
}
