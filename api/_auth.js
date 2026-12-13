// Helpers de securite partages par les fonctions serverless (fichier prefixe "_" : non expose comme route).

const buckets = new Map();

// Repli local (par instance) utilise si la limitation partagee est indisponible.
function memoryLimit(key, max, windowMs) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { buckets.set(key, arr); return false; }
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > 5000) { for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k); }
  return true;
}

// Limitation de debit PARTAGEE entre toutes les instances (fonction SQL check_rate_limit dans Supabase).
// Si la base est injoignable ou la fonction absente, on retombe sur la limite locale : le service reste disponible.
export async function rateLimit(key, max, windowMs) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.URL_SUPABASE_VITE;
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && svc) {
    try {
      const r = await fetch(`${url}/rest/v1/rpc/check_rate_limit`, {
        method: 'POST',
        headers: { apikey: svc, Authorization: `Bearer ${svc}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_key: String(key).slice(0, 200), p_max: max, p_window_seconds: Math.round(windowMs / 1000) }),
      });
      if (r.ok) return (await r.json()) === true;
    } catch { /* repli local */ }
  }
  return memoryLimit(key, max, windowMs);
}

export function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
}

// Verifie le jeton Supabase (en-tete Authorization: Bearer ...) aupres du serveur d'authentification.
// Retourne l'utilisateur ou null.
export async function getAuthUser(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.URL_SUPABASE_VITE;
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return null;
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anon } });
    if (!r.ok) return null;
    const u = await r.json();
    return u?.id ? u : null;
  } catch { return null; }
}
