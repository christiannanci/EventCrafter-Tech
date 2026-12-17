// Credit automatique d'un versement au solde du prestataire (cote serveur, cron).
// Meme regle que l'approbation admin (AdminPayouts) : l'avance a rembourser est prelevee en premier.
// Le retrait vers Mobile Money / banque reste valide par l'admin.
import { planAdvanceRecovery } from '../src/lib/advanceRecovery.js';

export async function creditPayoutAuto(supabase, payout, voucher = 'AUTO-72H') {
  const id = crypto.randomUUID();
  const { error: iErr } = await supabase.from('provider_payout').insert({ ...payout, id, transaction_status: 'pending_approval' });
  if (iErr) throw iErr;
  // Si une etape suivante echoue, le versement reste « en attente » : l'admin peut l'approuver a la main.
  const { data: vps, error: vErr } = await supabase.from('vendor_profile').select('id, account_balance').eq('user_id', payout.provider_id).limit(1);
  if (vErr || !vps || !vps[0]) return { id, credited: false, deducted: 0 };
  const vp = vps[0];
  const { data: debts } = await supabase.from('booking_cancellation').select('id, advance, advance_recovered, advance_refunded')
    .eq('provider_id', payout.provider_id).eq('advance_refund_due', true).order('created_date', { ascending: true });
  const open = (debts || []).filter((d) => !d.advance_refunded);
  const plan = planAdvanceRecovery(open, payout.amount_paid);
  const balance = (Number(vp.account_balance) || 0) + plan.credit;
  const { error: bErr } = await supabase.from('vendor_profile').update({ account_balance: balance }).eq('id', vp.id);
  if (bErr) return { id, credited: false, deducted: 0 };
  for (const t of plan.takes) {
    await supabase.from('booking_cancellation').update({ advance_recovered: t.recovered, ...(t.done ? { advance_refunded: true, advance_refund_due: false } : {}) }).eq('id', t.id);
  }
  if (open.length && plan.takes.filter((t) => t.done).length === open.length) {
    await supabase.from('vendor_profile').update({ account_suspended: false }).eq('id', vp.id);
  }
  await supabase.from('provider_payout').update({ transaction_status: 'approved', cash_voucher_number: voucher, payment_date: new Date().toISOString() }).eq('id', id);
  return { id, credited: true, deducted: plan.total };
}
