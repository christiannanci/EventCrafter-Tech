// Verification en deux etapes des administrateurs : code a 6 chiffres envoye par e-mail a l'adresse du compte.
//   POST { action: 'send' }              -> envoie un nouveau code (valable 10 min, 1 envoi / 60 s)
//   POST { action: 'verify', code }      -> verifie le code (5 essais) et marque la SESSION comme verifiee
// La base (public.aal_ok / mfa_recent) lit admin_otp_session ; le navigateur ne peut jamais l'ecrire.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { clientIp, getAuthUser, rateLimit } from './_auth.js';
import { getSupabaseAdminClient } from './_cinetpay-helpers.js';

const TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const hash = (code, uid) => createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY || '').update(`${uid}:${code}`).digest('hex');
const mask = (e) => String(e).replace(/^(.{2}).*(@.*)$/, '$1***$2');

function sessionIdOf(req) {
  try {
    const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).session_id || null; // jeton deja valide par getAuthUser
  } catch { return null; }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getAuthUser(req);
  if (!user || !user.email) return res.status(401).json({ error: 'Unauthorized' });
  const sessionId = sessionIdOf(req);
  if (!sessionId) return res.status(401).json({ error: 'Session invalide' });

  const supabase = await getSupabaseAdminClient();
  const { data: me } = await supabase.from('app_user').select('role').eq('id', user.id).maybeSingle();
  if (me?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

  const action = req.body?.action;
  if (action === 'send') {
    if (!await rateLimit(`otp-send:${user.id}`, 6, 3600e3) || !await rateLimit(`otp-send-ip:${clientIp(req)}`, 20, 3600e3)) {
      return res.status(429).json({ error: 'Trop de demandes. Reessayez plus tard.' });
    }
    const { data: pending } = await supabase.from('admin_email_otp').select('sent_at, expires_at').eq('user_id', user.id).maybeSingle();
    if (pending && Date.now() - new Date(pending.sent_at).getTime() < RESEND_COOLDOWN_MS && new Date(pending.expires_at) > new Date()) {
      return res.status(200).json({ sent: true, to: mask(user.email), cooldown: true });
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const { error } = await supabase.from('admin_email_otp').upsert({
      user_id: user.id, code_hash: hash(code, user.id), expires_at: new Date(Date.now() + TTL_MS).toISOString(), attempts: 0, sent_at: new Date().toISOString(),
    });
    if (error) return res.status(500).json({ error: 'Erreur serveur' });
    const mail = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'EventCrafter <notifications@eventcraftercm.com>',
        to: [user.email],
        subject: `Votre code de connexion administrateur : ${code}`,
        html: `<p>Votre code de verification EventCrafter (administration) :</p>
          <p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
          <p>Il est valable 10 minutes et ne doit etre communique a personne. Si vous n'etes pas a l'origine de cette demande, changez votre mot de passe.</p>`,
      }),
    }).catch(() => null);
    if (!mail?.ok) {
      await supabase.from('admin_email_otp').delete().eq('user_id', user.id);
      return res.status(502).json({ error: "Envoi de l'e-mail impossible" });
    }
    return res.status(200).json({ sent: true, to: mask(user.email) });
  }

  if (action === 'verify') {
    const code = String(req.body?.code || '');
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Code invalide' });
    if (!await rateLimit(`otp-verify:${user.id}`, 20, 3600e3)) return res.status(429).json({ error: 'Trop de tentatives. Reessayez plus tard.' });
    const { data: row } = await supabase.from('admin_email_otp').select('*').eq('user_id', user.id).maybeSingle();
    if (!row || new Date(row.expires_at) < new Date()) return res.status(400).json({ error: 'Code expire. Demandez-en un nouveau.' });
    if (row.attempts >= MAX_ATTEMPTS) {
      await supabase.from('admin_email_otp').delete().eq('user_id', user.id);
      return res.status(429).json({ error: 'Trop d\'essais. Demandez un nouveau code.' });
    }
    const a = Buffer.from(hash(code, user.id)), b = Buffer.from(row.code_hash);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      await supabase.from('admin_email_otp').update({ attempts: row.attempts + 1 }).eq('user_id', user.id);
      return res.status(400).json({ error: 'Code incorrect' });
    }
    await supabase.from('admin_email_otp').delete().eq('user_id', user.id); // usage unique
    const { error } = await supabase.from('admin_otp_session').upsert({ session_id: sessionId, user_id: user.id, verified_at: new Date().toISOString() });
    if (error) return res.status(500).json({ error: 'Erreur serveur' });
    await supabase.from('admin_otp_session').delete().lt('verified_at', new Date(Date.now() - 2 * 86400e3).toISOString()); // menage
    return res.status(200).json({ verified: true });
  }

  return res.status(400).json({ error: 'Action inconnue' });
}
