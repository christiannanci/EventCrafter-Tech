// Alerte e-mail pour les actions admin critiques (connexion admin, validation de paiement, versement, changement de role...).
// Envoie par e-mail les lignes critiques non encore notifiees du journal admin_audit_log, puis les marque "alerted".
// Appel autorise pour : un administrateur connecte (Bearer <jeton>), ou le serveur (Bearer <CRON_SECRET> : cron Vercel
// quotidien de secours, ou webhook Supabase "INSERT sur admin_audit_log" pour une alerte immediate).
import { getAuthUser, rateLimit } from './_auth.js';
import { getSupabaseAdminClient } from './_cinetpay-helpers.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const secret = process.env.CRON_SECRET;
  const isServer = !!secret && req.headers.authorization === `Bearer ${secret}`;
  const supabase = await getSupabaseAdminClient();

  if (!isServer) {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    const { data: me } = await supabase.from('app_user').select('role').eq('id', user.id).maybeSingle();
    if (me?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    if (!await rateLimit(`admin-alert:${user.id}`, 20, 3600e3)) return res.status(429).json({ error: 'Too many requests' });
  }

  const { data: rows, error } = await supabase.from('admin_audit_log')
    .select('id, created_at, admin_email, action, table_name, row_id, details, ip')
    .eq('critical', true).eq('alerted', false).order('id').limit(50);
  if (error) return res.status(500).json({ error: 'Lecture du journal impossible' });
  if (!rows?.length) return res.status(200).json({ sent: 0 });

  const lines = rows.map((r) => `<tr>
    <td>${esc(new Date(r.created_at).toLocaleString('fr-FR', { timeZone: 'Africa/Douala' }))}</td>
    <td>${esc(r.admin_email)}</td><td>${esc(r.action)} ${esc(r.table_name || '')} ${esc(r.row_id || '')}</td>
    <td>${esc(r.ip || '?')}</td><td><code>${esc(JSON.stringify(r.details || {}))}</code></td></tr>`).join('');
  const html = `<p>Actions administrateur a verifier sur EventCrafter :</p>
    <table border="1" cellpadding="6" style="border-collapse:collapse;font-size:13px">
    <tr><th>Date (Cameroun)</th><th>Admin</th><th>Action</th><th>IP</th><th>Details</th></tr>${lines}</table>
    <p>Si vous ne reconnaissez pas une action : changez les mots de passe admin et retirez leur 2FA depuis Supabase.</p>`;

  const send = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'EventCrafter <notifications@eventcraftercm.com>',
      to: [process.env.ADMIN_ALERT_EMAIL || 'christiannanci49@gmail.com'],
      subject: `Alerte admin EventCrafter : ${rows.length} action(s)`,
      html,
    }),
  });
  if (!send.ok) return res.status(502).json({ error: 'Envoi impossible' }); // non marque : reessaye au prochain appel

  await supabase.from('admin_audit_log').update({ alerted: true }).in('id', rows.map((r) => r.id));
  return res.status(200).json({ sent: rows.length });
}
