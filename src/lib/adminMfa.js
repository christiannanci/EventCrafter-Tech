import { supabase } from '@/api/apiClient';

// Verification en deux etapes des admins : code a 6 chiffres recu par e-mail (API api/admin-otp.js).
// La base reconnait la session comme verifiee via la table admin_otp_session (fonction public.admin_otp_verified).

async function call(body) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch('/api/admin-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data?.session?.access_token}` },
    body: JSON.stringify(body),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error || 'Erreur reseau');
  return json;
}

export const sendAdminOtp = () => call({ action: 'send' }); // -> { sent, to }
export const verifyAdminOtp = (code) => call({ action: 'verify', code });

// Vrai si la session a deja saisi un code, depuis moins de `seconds` secondes (12 h par defaut).
export async function isOtpVerified(seconds = 43200) {
  const { data } = await supabase.rpc('admin_otp_verified', { p_seconds: seconds });
  return data === true;
}

// Vrai tant que la session de l'administrateur n'a pas valide son code.
// Les pages admin autonomes l'utilisent pour renvoyer vers /AdminDashboard, qui affiche la saisie du code.
export async function mfaStepRequired() {
  return !(await isOtpVerified());
}
