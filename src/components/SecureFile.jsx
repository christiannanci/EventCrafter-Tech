import React from 'react';
import { isPrivateUrl, resolveFileUrl, useSignedUrl } from '@/lib/signedUrl';

// Lien vers un document : les fichiers prives (prefixe "private:") sont ouverts via un lien signe temporaire.
export function SecureLink({ href, onClick, children, ...props }) {
  const handleClick = async (e) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || !isPrivateUrl(href)) return;
    e.preventDefault();
    const url = await resolveFileUrl(href);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };
  return (
    <a {...props} href={isPrivateUrl(href) ? '#' : href} onClick={handleClick}>
      {children}
    </a>
  );
}

// Image : meme principe, le lien signe est demande au chargement.
export function SecureImg({ src, alt = '', ...props }) {
  const resolved = useSignedUrl(src);
  if (!resolved) return null;
  return <img src={resolved} alt={alt} {...props} />;
}
