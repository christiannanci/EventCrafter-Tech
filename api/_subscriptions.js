// Gestion des abonnements Premium / Gold et e-mail de fin d'abonnement.
import { commissionRateForPlan, formatPercent } from '../src/config/commerce.js';

const DAY = 86400000;
const REMINDER_DAYS = [7, 3, 1];
const dayStart = (value) => {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

async function sendSubscriptionEndedEmail(supabase, vendor, planLabel, endDateLabel) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('RESEND_API_KEY absent des variables Vercel');

  const { data: account, error: accountError } = await supabase
    .from('app_user')
    .select('email, full_name')
    .eq('id', vendor.user_id)
    .maybeSingle();

  if (accountError) throw accountError;
  const email = String(account?.email || '').trim();
  if (!email) throw new Error('Aucune adresse e-mail trouvée pour ce compte');

  const name = account?.full_name || vendor.business_name || 'Prestataire';
  const basicRate = formatPercent(commissionRateForPlan('basic'));
  const appUrl = process.env.APP_URL || process.env.VITE_APP_URL;
  const pricingUrl = appUrl ? new URL('/Pricing', appUrl).toString() : null;
  const button = pricingUrl
    ? `<p style="margin:28px 0"><a href="${escapeHtml(pricingUrl)}" style="background:#7c3aed;color:#fff;padding:13px 22px;border-radius:8px;text-decoration:none;font-weight:600">Renouveler mon abonnement</a></p>`
    : '<p>Connectez-vous à votre espace EventCrafter pour consulter les offres et renouveler votre abonnement.</p>';

  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#f5f5f7;font-family:Arial,sans-serif;color:#202124">
  <div style="max-width:600px;margin:32px auto;background:#fff;border-radius:14px;padding:32px">
    <p style="color:#7c3aed;font-weight:700;letter-spacing:.04em">EVENTCRAFTER</p>
    <h1 style="font-size:24px">Votre abonnement ${escapeHtml(planLabel)} est arrivé à échéance</h1>
    <p>Bonjour ${escapeHtml(name)},</p>
    <p>Nous vous informons que votre abonnement <strong>${escapeHtml(planLabel)}</strong> a pris fin le <strong>${escapeHtml(endDateLabel)}</strong>.</p>
    <p>Votre compte est automatiquement repassé au plan <strong>Basic</strong>. Le taux de commission applicable aux nouveaux contrats est désormais de <strong>${escapeHtml(basicRate)}</strong>.</p>
    <p>Vos contrats déjà signés conservent le taux de commission qui avait été fixé au moment de leur signature.</p>
    ${button}
    <p style="font-size:13px;color:#6b7280">Si vous avez déjà renouvelé votre abonnement, vous pouvez ignorer cet e-mail.</p>
    <hr style="border:0;border-top:1px solid #eee;margin:28px 0">
    <p style="font-size:12px;color:#9ca3af">Cet e-mail automatique vous est adressé par EventCrafter.</p>
  </div>
</body></html>`;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'EventCrafter <notifications@eventcraftercm.com>',
      to: [email],
      subject: `Fin de votre abonnement ${planLabel} - EventCrafter`,
      html,
    }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result?.message || result?.error || `Resend HTTP ${response.status}`);
  }
  return result;
}

export async function processSubscriptions(supabase, notify, summary, now = Date.now()) {
  const { data: subs, error } = await supabase.from('vendor_profile')
    .select('id, user_id, business_name, plan, subscription_status, subscription_end_date')
    .in('plan', ['premium', 'gold'])
    .not('subscription_end_date', 'is', null);

  if (error) {
    summary.errors.push(`abonnements: ${error.message}`);
    return;
  }

  for (const vendor of subs || []) {
    try {
      const end = new Date(vendor.subscription_end_date).getTime();
      if (!Number.isFinite(end)) continue;

      const label = vendor.plan === 'gold' ? 'Gold' : 'Premium';
      const dateLabel = new Date(end).toLocaleDateString('fr-FR', { timeZone: 'Africa/Douala' });

      if (end <= now) {
        const { error: profileError } = await supabase.from('vendor_profile')
          .update({ plan: 'free', subscription_status: 'inactive' })
          .eq('id', vendor.id);
        if (profileError) throw profileError;

        const nowIso = new Date(now).toISOString();
        let membershipUpdate = await supabase.from('membership')
          .update({ status: 'expired' })
          .eq('user_id', vendor.user_id)
          .eq('status', 'active')
          .lte('end_date', nowIso);

        if (membershipUpdate.error) {
          membershipUpdate = await supabase.from('membership')
            .update({ status: 'cancelled' })
            .eq('user_id', vendor.user_id)
            .eq('status', 'active')
            .lte('end_date', nowIso);
        }
        if (membershipUpdate.error) {
          summary.errors.push(`membership ${vendor.user_id}: ${membershipUpdate.error.message}`);
        }

        await notify(
          supabase,
          vendor.user_id,
          `Votre abonnement ${label} est terminé`,
          `Votre abonnement ${label} a pris fin le ${dateLabel}. Votre compte est repassé au plan Basic (commission de ${formatPercent(commissionRateForPlan('basic'))}). Renouvelez votre abonnement pour retrouver vos avantages.`,
          '/Pricing'
        );

        // L'e-mail est envoyé en plus de la notification dans l'application.
        try {
          const emailResult = await sendSubscriptionEndedEmail(supabase, vendor, label, dateLabel);
          summary.subscriptionEmailsSent = (summary.subscriptionEmailsSent || 0) + 1;
          if (emailResult?.id) summary.lastSubscriptionEmailId = emailResult.id;
        } catch (emailError) {
          summary.errors.push(`e-mail abonnement ${vendor.user_id}: ${emailError.message}`);
        }

        summary.subscriptionsExpired = (summary.subscriptionsExpired || 0) + 1;
      } else {
        const days = Math.round((dayStart(end) - dayStart(now)) / DAY);
        if (REMINDER_DAYS.includes(days)) {
          await notify(
            supabase,
            vendor.user_id,
            `Votre abonnement ${label} se termine ${days === 1 ? 'demain' : `dans ${days} jours`}`,
            `Votre abonnement ${label} prend fin le ${dateLabel}. Sans renouvellement, votre compte repassera automatiquement au plan Basic (commission de ${formatPercent(commissionRateForPlan('basic'))}).`,
            '/Pricing'
          );
          summary.subscriptionReminders = (summary.subscriptionReminders || 0) + 1;
        }
      }
    } catch (error) {
      summary.errors.push(`abonnement ${vendor.id}: ${error.message}`);
    }
  }
}
