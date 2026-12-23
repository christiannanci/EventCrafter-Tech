import { supabase } from '@/api/apiClient';

// Duree pendant laquelle un code 2FA reste "recent" cote application (la base accepte 15 min : marge de securite).
const FRESH_SECONDS = 570;

function lastTotpAt(accessToken) {
  try {
    const payload = JSON.parse(atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Math.max(0, ...(payload.amr || []).filter((a) => a.method === 'totp').map((a) => a.timestamp || 0));
  } catch {
    return 0;
  }
}

// A appeler avant une action admin a risque (valider une preuve, approuver un versement ou un remboursement).
// Retourne true si l'action peut continuer. Ouvre la fenetre de saisie du code (StepUpHost) si besoin.
export async function requireStepUp() {
  const { data: list } = await supabase.auth.mfa.listFactors();
  const factor = list?.totp?.[0];
  if (!factor) return true; // periode de transition : pas encore de 2FA enregistree
  const { data } = await supabase.auth.getSession();
  if (data?.session && Date.now() / 1000 - lastTotpAt(data.session.access_token) < FRESH_SECONDS) return true;
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent('admin-step-up', { detail: { factorId: factor.id, resolve } }));
  });
}
