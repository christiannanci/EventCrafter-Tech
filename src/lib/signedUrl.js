import { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';

// Les documents sensibles sont stockes dans le bucket prive "private-uploads" et enregistres sous la forme
// "private:<dossier-proprietaire>/<fichier>". On les affiche via un lien signe temporaire (1 h).
// Les anciennes URL publiques (https://...) restent inchangees.
export const PRIVATE_PREFIX = 'private:';
const TTL_SECONDS = 3600;
const cache = new Map(); // url -> { signed, expires }

export const isPrivateUrl = (url) => typeof url === 'string' && url.startsWith(PRIVATE_PREFIX);

export async function resolveFileUrl(url) {
  if (!isPrivateUrl(url)) return url;
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.signed;
  const { data, error } = await supabase.storage.from('private-uploads').createSignedUrl(url.slice(PRIVATE_PREFIX.length), TTL_SECONDS);
  if (error || !data?.signedUrl) return null;
  cache.set(url, { signed: data.signedUrl, expires: Date.now() + (TTL_SECONDS - 60) * 1000 });
  return data.signedUrl;
}

export function useSignedUrl(url) {
  const [resolved, setResolved] = useState(isPrivateUrl(url) ? null : url);
  useEffect(() => {
    let cancelled = false;
    if (!isPrivateUrl(url)) { setResolved(url); return undefined; }
    setResolved(null);
    resolveFileUrl(url).then((u) => { if (!cancelled) setResolved(u); });
    return () => { cancelled = true; };
  }, [url]);
  return resolved;
}
