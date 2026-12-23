import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/apiClient';
import { computeCancellation } from '@/lib/cancellation';
import { commissionRateForContract } from '@/lib/vendorPlan';
import { advancePaidForContract } from '@/lib/advance';
import { PROVIDER_CANCEL_BADGE_LIMIT } from '@/config/commerce';
import { Loader2, AlertTriangle } from 'lucide-react';

const fcfa = (n) => `${Math.round(Number(n) || 0).toLocaleString('fr-FR')} FCFA`;

// Annulation d'une reservation par le client ou par le prestataire, selon la grille de la proposition finale.
export default function CancelBookingDialog({ booking, by, user, open, onOpenChange, onDone }) {
  const { toast } = useToast();
  const [calc, setCalc] = useState(null);
  const [ctx, setCtx] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !booking) return;
    (async () => {
      const contracts = await base44.entities.Contract.filter({ booking_id: booking.id });
      const contract = contracts?.[0] || null;
      const total = Number(contract?.contract_amount || booking.total_amount) || 0;
      const paid = Number(booking.paid_amount) || 0;
      const advance = contract ? await advancePaidForContract(contract.id) : 0;
      const rate = contract ? await commissionRateForContract(contract, booking.planner_id) : 0;
      const eventMs = booking.event_date ? new Date(booking.event_date).getTime() : Date.now() + 30 * 86400000;
      const reqMs = new Date(booking.request_date || booking.created_date || Date.now()).getTime();
      const c = computeCancellation({
        by, total, paid, advance, commissionRate: rate,
        contractSigned: contract?.status === 'signed',
        hoursSinceReservation: (Date.now() - reqMs) / 3600000,
        hoursBeforeEvent: (eventMs - Date.now()) / 3600000,
        express: (eventMs - reqMs) / 86400000 <= 7,
      });
      setCtx({ contract, total, paid, advance });
      setCalc(c);
    })();
  }, [open, booking?.id, by]);

  const confirm = async () => {
    if (by === 'provider' && reason.trim().length < 10) { toast({ title: 'Motif requis', description: "Expliquez la raison de l'annulation.", variant: 'destructive' }); return; }
    setBusy(true);
    try {
      await base44.entities.BookingCancellation.create({
        booking_id: booking.id, contract_id: ctx.contract?.id || null, kind: calc.kind, actor_id: user.id,
        client_id: booking.created_by_id, provider_id: booking.planner_id,
        total: ctx.total, paid: ctx.paid, advance: ctx.advance, share: calc.share,
        retained: calc.retained, refund: calc.refund, commission: calc.commission, rule_key: calc.ruleKey,
        reason: reason.trim() || calc.label, advance_refund_due: calc.advanceToRepay > 0, status: 'pending_admin',
      });
      await base44.entities.Booking.update(booking.id, { status: 'cancelled' });
      const other = by === 'client' ? booking.planner_id : booking.created_by_id;
      await base44.entities.Notification.create({
        user_id: other, title: 'Réservation annulée',
        message: by === 'client' ? 'Le client a annulé la réservation. Le règlement est examiné par EventCrafter.' : "Le prestataire a annulé : vous serez remboursé de 100 % des sommes versées après validation par EventCrafter.",
        type: 'booking', link: by === 'client' ? `/VendorDashboard?tab=dossiers&booking=${booking.id}` : `/ClientDashboard?tab=my_bookings&booking=${booking.id}`, is_read: false,
      });
      try { const { NotificationService } = await import('@/components/NotificationService'); await NotificationService.sendToAdmins({ title: 'Annulation à traiter', message: `${calc.label} : réservation ${booking.id}.`, type: 'payment', link: '/AdminDashboard?tab=cancellations' }); } catch (e) { /* non bloquant */ }
      toast({ title: 'Réservation annulée', description: 'Le règlement sera validé par EventCrafter.' });
      onOpenChange(false);
      onDone && onDone();
    } catch (e) {
      console.error(e);
      toast({ title: 'Erreur', description: "Annulation impossible.", variant: 'destructive' });
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{by === 'client' ? 'Annuler la réservation' : 'Annuler en tant que prestataire'}</DialogTitle>
          <DialogDescription>Grille d'annulation EventCrafter. Celui qui annule supporte le coût.</DialogDescription>
        </DialogHeader>
        {!calc ? <Loader2 className="animate-spin mx-auto my-6" /> : (
          <div className="space-y-3 text-sm">
            <div className="bg-stone-50 border rounded-lg p-3 space-y-1">
              <p className="font-semibold">{calc.label}</p>
              <p>Total du contrat : {fcfa(ctx.total)} · déjà payé : {fcfa(ctx.paid)}</p>
              {ctx.advance > 0 && <p>Avance déjà versée au prestataire : {fcfa(ctx.advance)}</p>}
              <p className="pt-1">Conservé par le prestataire : <b>{fcfa(calc.retained)}</b>{calc.commission > 0 && <span className="text-stone-500"> (dont commission {fcfa(calc.commission)}, à sa charge)</span>}</p>
              <p>Remboursé au client : <b>{fcfa(calc.refund)}</b></p>
              {calc.advanceToRepay > 0 && <p className="text-red-600">Avance à rembourser par le prestataire : {fcfa(calc.advanceToRepay)}</p>}
            </div>
            {by === 'provider' && (
              <>
                <p className="text-xs text-amber-700 flex gap-1"><AlertTriangle className="w-4 h-4 shrink-0" /> Après {PROVIDER_CANCEL_BADGE_LIMIT} annulations, vous perdez le badge « Vérifié ». Si une avance a été versée, votre compte est suspendu jusqu'à son remboursement.</p>
                <Textarea placeholder="Motif de l'annulation (obligatoire)" value={reason} onChange={(e) => setReason(e.target.value)} />
              </>
            )}
            <p className="text-xs text-stone-500">Le règlement est ensuite validé par EventCrafter. Un paiement fait hors plateforme n'est pas couvert.</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Retour</Button>
          <Button variant="destructive" disabled={!calc || busy} onClick={confirm}>{busy ? <Loader2 className="animate-spin w-4 h-4" /> : "Confirmer l'annulation"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
