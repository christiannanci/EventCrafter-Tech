import { supabase } from '@/api/apiClient';

// Vrai tant que la session de l'administrateur n'a pas passe la double authentification (niveau aal2).
// Les pages admin autonomes l'utilisent pour renvoyer vers /AdminDashboard, qui affiche l'enrolement ou la saisie du code.
export async function mfaStepRequired() {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.currentLevel !== 'aal2';
}
