import { getCinetpayAccessToken, getSupabaseAdminClient } from './_cinetpay-helpers.js';
import { getAuthUser, rateLimit } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  try {
    // Securite : connexion obligatoire ; le montant est relu en base, jamais pris tel quel du navigateur.
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Connexion requise' });
    if (!await rateLimit(`pay:${user.id}`, 20, 3600e3)) return res.status(429).json({ error: 'Trop de tentatives, reessayez plus tard' });

    const {
      amount: _clientAmount,
      currency = 'XAF',
      description,
      client_email,
      client_first_name,
      client_last_name,
      client_phone_number,
      booking_id,
      invoice_id
    } = req.body || {};

    const idOk = (v) => v == null || /^[A-Za-z0-9_-]{1,64}$/.test(String(v));
    if (!idOk(booking_id) || !idOk(invoice_id) || (!booking_id && !invoice_id)) {
      return res.status(400).json({ error: 'Reference de paiement invalide' });
    }

    const admin = await getSupabaseAdminClient();
    let amount = 0;
    if (booking_id) {
      const { data: b } = await admin.from('booking').select('*').eq('id', booking_id).maybeSingle();
      if (!b || (b.created_by !== user.id && b.client_id !== user.id)) return res.status(403).json({ error: 'Reservation introuvable ou non autorisee' });
      amount = Number(b.total_amount);
    } else {
      const { data: inv } = await admin.from('invoice').select('*').eq('id', invoice_id).maybeSingle();
      const ownerOk = inv && [inv.created_by, inv.user_id, inv.vendor_id, inv.planner_id, inv.client_id].some((v) => v && v === user.id);
      if (!ownerOk) return res.status(403).json({ error: 'Facture introuvable ou non autorisee' });
      amount = Number(inv.amount ?? inv.total_amount ?? inv.amount_due);
    }
    if (!Number.isFinite(amount) || amount <= 0) return res.status(422).json({ error: 'Montant a payer indisponible' });

    if (!client_email || !client_first_name || !client_last_name) {
      return res.status(400).json({ error: 'Champs requis manquants (amount, client_email, client_first_name, client_last_name)' });
    }

    // On encode le type et l'id dans le merchant_transaction_id (limite 30 caracteres)
    // pour que le webhook sache quoi mettre a jour, sans avoir a interroger une base de correspondance.
    const prefix = booking_id ? 'BK' : 'INV';
    const refId = String(booking_id || invoice_id || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
    const shortTimestamp = Date.now().toString().slice(-6);
    const merchantTransactionId = `${prefix}-${refId}-${shortTimestamp}`.slice(0, 30);

    const siteUrl = process.env.SITE_URL || 'https://www.eventcraftercm.com';
    const baseUrl = process.env.CINETPAY_BASE_URL || 'https://api.cinetpay.net';

    const accessToken = await getCinetpayAccessToken();

    const paymentBody = {
      currency,
      merchant_transaction_id: merchantTransactionId,
      amount: Math.round(Number(amount)),
      lang: 'fr',
      designation: description || 'Paiement EventCrafter',
      client_email,
      client_first_name,
      client_last_name,
      success_url: `${siteUrl}/PaymentReturn?status=success&tx=${merchantTransactionId}`,
      failed_url: `${siteUrl}/PaymentReturn?status=failed&tx=${merchantTransactionId}`,
      notify_url: `${siteUrl}/api/cinetpay-notify`
    };

    if (client_phone_number) {
      paymentBody.client_phone_number = client_phone_number;
    }

    const response = await fetch(`${baseUrl}/v1/payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(paymentBody)
    });

    const data = await response.json();

    if (!response.ok || data.status !== 'OK' || !data.payment_url) {
      console.error('Echec initialisation CinetPay:', data);
      return res.status(422).json({ error: 'Impossible d\'initialiser le paiement', details: data });
    }

    return res.status(200).json({
      payment_url: data.payment_url,
      transaction_id: data.transaction_id,
      merchant_transaction_id: merchantTransactionId
    });

  } catch (error) {
    console.error('Erreur cinetpay-init:', error);
    return res.status(500).json({ error: 'Erreur serveur lors de l\'initialisation du paiement' });
  }
}
