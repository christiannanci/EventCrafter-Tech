import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/apiClient';
import { UploadFile } from '@/api/integrations';
import { computeCancellation } from '@/lib/cancellation';
import { commissionRateForContract } from '@/lib/vendorPlan';
import { advancePaidForContract } from '@/lib/advance';
import { DEADLINES } from '@/config/commerce';
import { Loader2, CloudLightning, Clock } from 'lucide-react';

const fcfa = (n) => `${Math.round(Number(n) || 0).toLocaleString('fr-FR')} FCFA`;
const ACTIVE = ['awaiting_payment', 'awaiting_deposit', 'deposit_paid', 'confirmed', 'in_progress'];

async function loadContext(booking) {
  const contracts = await base44.entities.Contract.filter({ booking_id: booking.id });
  const contract = contracts?.[0] || null;
  const total = Number(contract?.contract_amount || booking.total_amount) || 0;
  const paid = Number(booking.paid_amount) || 0;
  const advance = contract ? await advancePaidForContract(contract.id) : 0;
  const rate = contract ? await commissionRateForContract(contract, booking.planner_id) : 0;
  return { contract, total, paid, advance, rate };
}

const notifyAdmins = async (title, message) => {
  try { const { NotificationService } = await import('@/components/NotificationService'); await NotificationService.sendToAdmins({ title, message, type: 'payment', link: '/AdminDashboard?tab=cancellations' }); } catch (e) { /* non bloquant */ }
};

// 1) Prestataire : solde non paye a J-3 -> il conserve ce qui a ete paye (calcul automatique, commission sur la part conservee)
// 2) Client ou prestataire : declaration de force majeure (deces, catastrophe) avec preuve -> decision de l'administrateur
export default function ExceptionalCaseActions({ booking, role, user, onChange }) {
  const { toast } = useToast();
  const [mode, setMode] = useState(null); // 'balance' | 'fm'
  const [ctx, setCtx] = useState(null);
  const [reason, setReason] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);

  const daysLeft = booking?.event_date ? Math.ceil((new Date(booking.event_date).getTime() - Date.now()) / 86400000) : 999;

  useEffect(() => {
    if (!booking) return;
    base44.entities.BookingCancellation.filter({ booking_id: booking.id })
      .then((rows) => setPending((rows || []).find((r) => r.kind === 'force_majeure' && ['pending_admin', 'contested'].includes(r.status)) || null))
      .catch(() => {});
  }, [booking?.id]);

  useEffect(() => {
    if (!mode || !booking) return;
    setCtx(null);
    loadContext(booking).then(setCtx).catch(() => setCtx({ total: 0, paid: 0, advance: 0, rate: 0 }));
  }, [mode, booking?.id]);

  if (!booking || !ACTIVE.includes(booking.status)) return null;

  const paid = Number(booking.paid_amount) || 0;
  const total = Number(booking.total_amount) || 0;
  const balanceUnpaid = total > 0 && paid < total - 1;
  const canBalance = role === 'provider' && balanceUnpaid && daysLeft <= DEADLINES.vendorMayCancelDaysBefore && daysLeft >= 0 && paid > 0;
  const calc = ctx && mode === 'balance' ? computeCancellation({ by: 'balance_unpaid', total: ctx.total, paid: ctx.paid, advance: ctx.advance, commissionRate: ctx.rate }) : null;

  const base = () => ({
    booking_id: booking.id, contract_id: ctx.contract?.id || null, actor_id: user.id,
    client_id: booking.created_by_id, provider_id: booking.planner_id,
    total: ctx.total, paid: ctx.paid, advance: ctx.advance,
  });

  const submitBalance = async () => {
    setBusy(true);
    try {
      await base44.entities.BookingCancellation.create({
        ...base(), kind: 'balance_unpaid', share: calc.share, retained: calc.retained, refund: 0, commission: calc.commission,
        rule_key: 'balance_unpaid', reason: reason.trim() || calc.label, status: 'pending_admin',
      });
      await base44.entities.Booking.update(booking.id, { status: 'cancelled' });
      await base44.entities.Notification.create({
        user_id: booking.created_by_id, title: 'Réservation annulée : solde non payé',
        message: `Le solde n'a pas été payé à J-${DEADLINES.vendorMayCancelDaysBefore}. Le prestataire conserve les sommes déjà versées (${fcfa(ctx.paid)}).`,
        type: 'booking', link: `/ClientDashboard?tab=my_bookings&booking=${booking.id}`, is_read: false,
      });
      await notifyAdmins('Solde non payé à J-3', `Réservation ${booking.id} : le prestataire conserve ${fcfa(calc.retained)}.`);
      toast({ title: 'Réservation annulée', description: 'Le règlement est validé par EventCrafter.' });
      setMode(null); onChange && onChange();
    } catch (e) { console.error(e); toast({ title: 'Erreur', description: 'Annulation impossible.', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const submitFM = async () => {
    if (reason.trim().length < 15) { toast({ title: 'Motif requis', description: "Décrivez l'événement (décès, catastrophe...) et joignez une preuve.", variant: 'destructive' }); return; }
    setBusy(true);
    try {
      const proof_urls = file ? [(await UploadFile({ file })).file_url] : [];
      await base44.entities.BookingCancellation.create({
        ...base(), kind: 'force_majeure', share: 0, retained: 0, refund: 0, commission: 0, rule_key: 'force_majeure',
        reason: reason.trim(), proof_urls, status: 'pending_admin',
      });
      const other = role === 'client' ? booking.planner_id : booking.created_by_id;
      await base44.entities.Notification.create({
        user_id: other, title: 'Force majeure déclarée',
        message: "L'autre partie a déclaré un cas de force majeure. EventCrafter examine la preuve : report sans frais, ou à défaut le prestataire conserve uniquement l'avance.",
        type: 'booking', link: `/ClientDashboard?tab=my_bookings&booking=${booking.id}`, is_read: false,
      });
      await notifyAdmins('Force majeure à examiner', `Réservation ${booking.id} : ${reason.trim().slice(0, 120)}`);
      toast({ title: 'Déclaration envoyée', description: "L'administrateur examine la preuve." });
      setMode(null); setReason(''); setFile(null); onChange && onChange();
    } catch (e) { console.error(e); toast({ title: 'Erreur', description: 'Envoi impossible.', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canBalance && (
          <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-50" onClick={() => { setReason(''); setMode('balance'); }}>
            <Clock className="w-4 h-4 mr-1" /> Annuler : solde non payé (J-{DEADLINES.vendorMayCancelDaysBefore})
          </Button>
        )}
        {pending
          ? <p className="text-xs text-amber-700">Force majeure déclarée : en cours d'examen par EventCrafter.</p>
          : <Button size="sm" variant="outline" onClick={() => { setReason(''); setFile(null); setMode('fm'); }}><CloudLightning className="w-4 h-4 mr-1" /> Force majeure</Button>}
      </div>

      <Dialog open={!!mode} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent className="sm:max-w-md">
          {mode === 'balance' && (
            <>
              <DialogHeader>
                <DialogTitle>Solde non payé à J-{DEADLINES.vendorMayCancelDaysBefore}</DialogTitle>
                <DialogDescription>Le client n'a pas payé le solde : vous pouvez annuler et conserver ce qui a déjà été payé.</DialogDescription>
              </DialogHeader>
              {!calc ? <Loader2 className="animate-spin mx-auto my-6" /> : (
                <div className="bg-stone-50 border rounded-lg p-3 text-sm space-y-1">
                  <p>Total : {fcfa(ctx.total)} · déjà payé : {fcfa(ctx.paid)}</p>
                  <p>Conservé par vous : <b>{fcfa(calc.retained)}</b> <span className="text-stone-500">(commission {fcfa(calc.commission)} sur cette part)</span></p>
                  <p>Remboursé au client : <b>{fcfa(0)}</b></p>
                  {ctx.advance > 0 && <p className="text-xs text-stone-500">L'avance déjà versée ({fcfa(ctx.advance)}) est déduite de votre versement.</p>}
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setMode(null)}>Retour</Button>
                <Button variant="destructive" disabled={!calc || busy} onClick={submitBalance}>{busy ? <Loader2 className="animate-spin w-4 h-4" /> : "Confirmer l'annulation"}</Button>
              </DialogFooter>
            </>
          )}
          {mode === 'fm' && (
            <>
              <DialogHeader>
                <DialogTitle>Déclarer une force majeure</DialogTitle>
                <DialogDescription>Décès, catastrophe... Avec preuve. Report sans frais ; à défaut, le prestataire conserve uniquement l'avance. Aucune commission.</DialogDescription>
              </DialogHeader>
              <Textarea placeholder="Décrivez la situation..." value={reason} onChange={(e) => setReason(e.target.value)} />
              <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
              <DialogFooter>
                <Button variant="outline" onClick={() => setMode(null)}>Retour</Button>
                <Button disabled={busy || !ctx} onClick={submitFM}>{busy ? <Loader2 className="animate-spin w-4 h-4" /> : 'Envoyer à EventCrafter'}</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
