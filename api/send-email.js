import { getAuthUser, rateLimit, clientIp } from './_auth.js';

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
// Un visiteur non connecte (formulaire de support) ne peut ecrire qu'a l'equipe.
const PUBLIC_RECIPIENTS = new Set(
  (process.env.PUBLIC_EMAIL_RECIPIENTS || 'support@eventcraftercm.com,eventcraftercm@gmail.com')
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { to, subject, body, attachments } = req.body || {};

  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'Champs requis manquants: to, subject, body' });
  }

  const recipient = String(to).trim().toLowerCase();
  if (!EMAIL_RE.test(recipient) || recipient.length > 254) {
    return res.status(400).json({ error: 'Adresse destinataire invalide' });
  }
  if (String(subject).length > 200 || String(body).length > 100000) {
    return res.status(413).json({ error: 'Message trop long' });
  }

  const user = await getAuthUser(req);
  if (!user) {
    if (!PUBLIC_RECIPIENTS.has(recipient)) {
      return res.status(401).json({ error: 'Connexion requise' });
    }
    if (!await rateLimit(`anon:${clientIp(req)}`, 5, 3600e3)) {
      return res.status(429).json({ error: 'Trop de messages, reessayez plus tard' });
    }
  } else if (!await rateLimit(`user:${user.id}`, 60, 3600e3)) {
    return res.status(429).json({ error: 'Limite d\'envoi atteinte, reessayez plus tard' });
  }

  // Un visiteur non connecte ne peut pas joindre de fichiers.
  const safeAttachments = user && Array.isArray(attachments)
    ? attachments.slice(0, 3).map((a) => ({ filename: String(a.filename || 'document.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 100), content: String(a.content || '') }))
        .filter((a) => a.content.length < 7_000_000)
    : [];

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'EventCrafter <notifications@eventcraftercm.com>',
        to: [recipient],
        subject: String(subject).replace(/[\r\n]+/g, ' '),
        html: body,
        ...(safeAttachments.length ? { attachments: safeAttachments } : {}),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Resend error:', data);
      return res.status(502).json({ error: 'Echec de l\'envoi du message' });
    }

    return res.status(200).json({ success: true, id: data.id });
  } catch (error) {
    console.error('Send email error:', error);
    return res.status(500).json({ error: 'Erreur serveur lors de l\'envoi' });
  }
}
