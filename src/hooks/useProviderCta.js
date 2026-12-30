import { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';
import { vendorSignupUrl } from '@/config/recruitment';

// Visiteur : inscription. Deja connecte : on reutilise le compte (ProfileSelection ajoute le role prestataire
// ou redirige vers l'espace existant), sans creer de doublon.
export default function useProviderCta() {
  const [href, setHref] = useState(vendorSignupUrl());
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive && data?.session) setHref('/ProfileSelection'); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return href;
}
