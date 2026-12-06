// Tache planifiee quotidienne (voir vercel.json) :
//  1) rappels de paiement du solde a J-7 et J-5 (client) ;
//  2) alerte prestataire a J-3 si le solde n'est pas paye (droit d'annuler, article 6) ;
//  3) liberation automatique : 72 h apres la validation du code du jour J, sans evaluation ni litige,
//     le score est de 100 % -> demande de paiement creee pour approbation admin.
// Securite : exige l'en-tete "Authorization: Bearer <CRON_SECRET>" (Vercel l'envoie si CRON_SECRET est defini).
import { getSupabaseAdminClient } from './_cinetpay-helpers.js';
import { DEADLINES, commissionRateForPlan, commissionAmount } from '../src/config/commerce.js';

const DAY = 86400000;
const PAID = ['paid', 'fully_paid'];

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

async function notify(supabase, userId, title, message, link) {
  if (!userId) return;
  await supabase.from('notification').insert({ user_id: userId, title, message, type: 'payment', link, is_read: false });
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const summary = { reminders: 0, vendorAlerts: 0, released: 0, errors: [] };
  try {
    const supabase = await getSupabaseAdminClient();
    const now = Date.now();

    // 1) et 2) rappels selon la date de l'evenement
    const { data: upcoming } = await supabase
      .from('booking')
      .select('id, planner_id, created_by_id, event_date, status, payment_status, client_name')
      .in('status', ['confirmed', 'awaiting_payment', 'deposit_paid'])
      .gte('event_date', dayKey(now))
      .lte('event_date', dayKey(now + 8 * DAY));
    for (const b of upcoming || []) {
      if (PAID.includes(b.payment_status)) continue;
      const days = Math.round((new Date(dayKey(b.event_date)).getTime() - new Date(dayKey(now)).getTime()) / DAY);
      try {
        if (DEADLINES.reminderDaysBefore.includes(days)) {
          await notify(supabase, b.created_by_id, 'Rappel de paiement',
            `Votre evenement a lieu dans ${days} jours : pensez a regler le solde (au plus tard ${DEADLINES.balanceDueDaysBefore} jours avant).`, '/ClientDashboard?tab=my_bookings');
          summary.reminders++;
        }
        if (days === DEADLINES.vendorMayCancelDaysBefore) {
          await notify(supabase, b.planner_id, 'Solde non paye a J-3',
            `Le client ${b.client_name || ''} n'a pas paye le solde. Vous pouvez annuler la reservation ; l'avance reste acquise.`, '/VendorDashboard?tab=bookings_received');
          summary.vendorAlerts++;
        }
      } catch (e) { summary.errors.push(`rappel ${b.id}: ${e.message}`); }
    }

    // 3) liberation automatique apres 72 h
    const limit = new Date(now - DEADLINES.autoReleaseHours * 3600000).toISOString();
    const { data: proofs } = await supabase
      .from('service_proof').select('booking_id, provider_id').not('code_verified_at', 'is', null).lte('code_verified_at', limit);
    for (const p of proofs || []) {
      try {
        const { data: recs } = await supabase.from('service_reception').select('id').eq('booking_id', p.booking_id).limit(1);
        if (recs && recs.length) continue; // evaluation deja faite
        const { data: bks } = await supabase.from('booking').select('id, planner_id, created_by_id, status, total_amount').eq('id', p.booking_id).limit(1);
        const booking = bks && bks[0];
        if (!booking || ['completed', 'disputed', 'cancelled'].includes(booking.status)) continue;
        const { data: cts } = await supabase.from('contract').select('id, contract_amount, commission_rate, plan_code, contract_number').eq('booking_id', booking.id).limit(1);
        const contract = cts && cts[0];
        if (!contract) continue;
        const total = Number(contract.contract_amount || booking.total_amount || 0);
        const rate = contract.commission_rate ?? commissionRateForPlan(contract.plan_code);
        const commission = commissionAmount(total, rate);

        const { data: reception, error: rErr } = await supabase.from('service_reception').insert({
          id: crypto.randomUUID(),
          contract_id: contract.id,
          booking_id: booking.id,
          reception_date: new Date().toISOString(),
          reception_type: 'complete',
          client_satisfied: true,
          observations: `Liberation automatique : aucune evaluation du client sous ${DEADLINES.autoReleaseHours} h (score 100 %, article 4).`,
          payment_authorized: true,
          payment_quota: 100,
          dispute_opened: false,
        }).select().single();
        if (rErr) throw rErr;

        const { data: invs } = await supabase.from('invoice').select('id').eq('booking_id', booking.id).limit(1);
        await supabase.from('booking').update({ status: 'completed' }).eq('id', booking.id);
        await supabase.from('provider_payout').insert({
          id: crypto.randomUUID(),
          payment_code: `PAY-${Date.now()}`,
          invoice_id: invs && invs[0] ? invs[0].id : 'INV-MISSING',
          reception_id: reception.id,
          contract_id: contract.id,
          provider_id: booking.planner_id,
          payment_nature: 'total',
          amount_paid: total - commission,
          admin_fee: commission,
          remaining_amount: 0,
          payment_date: new Date().toISOString(),
          transaction_status: 'pending_approval',
        });
        await notify(supabase, booking.planner_id, 'Paiement libere', 'Sans evaluation du client sous 72 h, votre prestation est validee a 100 %. Le paiement est en cours d\'approbation.', '/VendorDashboard?tab=bookings_received');
        await notify(supabase, booking.created_by_id, 'Prestation validee automatiquement', `Faute d'evaluation sous ${DEADLINES.autoReleaseHours} h, la prestation a ete validee a 100 %.`, '/ClientDashboard?tab=my_bookings');
        summary.released++;
      } catch (e) { summary.errors.push(`liberation ${p.booking_id}: ${e.message}`); }
    }
    return res.status(200).json(summary);
  } catch (e) {
    console.error('cron-services', e);
    return res.status(500).json({ error: e.message, ...summary });
  }
}
