import { isOtpVerified } from '@/lib/adminMfa';

// Duree pendant laquelle un code reste "recent" cote application (la base accepte 15 min : marge de securite).
const FRESH_SECONDS = 570;

// A appeler avant une action admin a risque (valider une preuve, approuver un versement ou un remboursement).
// Retourne true si l'action peut continuer. Ouvre la fenetre de saisie du code (StepUpHost) si besoin.
export async function requireStepUp() {
  if (await isOtpVerified(FRESH_SECONDS)) return true;
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent('admin-step-up', { detail: { resolve } }));
  });
}
