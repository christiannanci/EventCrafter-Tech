import { Service, VendorProfile, Membership, Notification } from '@/api/entities';
import { base44, supabase } from '@/api/apiClient';
import { SendEmail } from '@/api/integrations';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Notifie les prestataires eligibles (service actif de la famille, abonnement et plafond mensuel du plan gratuit inchanges).
// Le client n'est jamais notifie de sa propre annonce (pas d'auto-attribution). Aucune coordonnee client dans l'e-mail.
export async function notifyVendors({ user, parent, lines }) {
  const [allServices, allVendorProfiles, allMemberships] = await Promise.all([Service.list(), VendorProfile.list(), Membership.list()]);
  let emailByUser = new Map();
  try {
    const allUsers = await base44.entities.User.list();
    emailByUser = new Map((allUsers || []).map((u) => [u.id, u.email]));
  } catch (e) { console.error('Erreur lecture e-mails prestataires:', e); }

  for (const { lead, familyName, familyCode } of lines) {
    const vendorIds = [...new Set(allServices
      .filter((s) => !s.is_hidden && (s.service_type_code === familyCode || s.category === familyName))
      .map((s) => s.planner_id)
      .filter((id) => id && id !== user.id))];
    const leadLink = `/VendorDashboard?tab=leads&lead=${lead.id}`;
    for (const vendorId of vendorIds) {
      const vendorProfile = allVendorProfiles.find((vp) => vp.user_id === vendorId);
      if (!vendorProfile) continue;
      const active = allMemberships.filter((m) => m.user_id === vendorId && m.status === 'active' && new Date(m.end_date) > new Date());
      let plan = ['premium', 'gold'].includes(vendorProfile.plan) ? vendorProfile.plan : 'free';
      if (active.length) {
        const code = active[0].membership_type_code?.toLowerCase() || '';
        if (code.includes('premium')) plan = 'premium'; else if (code.includes('gold')) plan = 'gold';
      }
      // Compteur calcule cote base (les notifications des autres prestataires ne sont pas lisibles).
      const { data: n } = await supabase.rpc('monthly_post_request_count', { p_vendor: vendorId });
      if (plan === 'free' && (Number(n) || 0) >= 10) continue;
      const when = parent.event_date.split('-').reverse().join('/');
      await Notification.create({
        user_id: vendorId,
        title: `Nouvelle demande: ${parent.event_type}${parent.urgent ? ' (urgent)' : ''}`,
        message: `Un client recherche ${familyName} pour un événement le ${when}. Localisation: ${parent.city}`,
        type: 'post_request', link: leadLink, is_read: false,
      });
      const to = emailByUser.get(vendorId);
      if (to) {
        SendEmail({
          to, subject: `Nouvelle demande client : ${parent.event_type} - ${familyName}`,
          body: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto"><h2 style="color:#FF6B35">Nouvelle demande sur EventCrafter</h2><p>Un client recherche un prestataire correspondant à vos services.</p><ul><li><b>Événement :</b> ${esc(parent.event_type)}</li><li><b>Service recherché :</b> ${esc(familyName)}</li><li><b>Date :</b> ${when}${parent.urgent ? ' (urgent)' : ''}</li><li><b>Lieu :</b> ${esc(parent.city)}</li>${lead.budget ? `<li><b>Budget :</b> ${esc(lead.budget)}</li>` : ''}</ul><p><a href="https://www.eventcraftercm.com${leadLink}" style="background:#FF6B35;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Voir la demande</a></p><p style="color:#888;font-size:12px">Répondez au client sous 48 heures. EventCrafter - info@eventcraftercm.com</p></div>`,
        }).catch((e) => console.error('Erreur envoi e-mail:', e));
      }
    }
  }
}
