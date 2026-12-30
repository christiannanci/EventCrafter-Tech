import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/components/LanguageContext';

// Images de l'annuaire : public/directory/manifest.json (derives WebP responsives, alt FR/EN, credits).
// Les images "HOLD" (droits non confirmes) n'ont pas de srcset : un fond neutre les remplace.
let cache = null;
let pending = null;

function load() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch('/directory/manifest.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('manifest introuvable'))))
      .then((d) => { cache = d; return d; })
      .catch(() => { cache = { families: {}, specialties: {}, home: {} }; return cache; });
  }
  return pending;
}

export function useDirectoryAssets() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    let alive = true;
    if (!cache) load().then((d) => alive && setData(d));
    return () => { alive = false; };
  }, []);
  return data;
}

// kind : 'families' | 'specialties' | 'home'. `fallbackLabel` s'affiche sur le fond neutre quand aucune image n'est autorisee.
export function DirImage({ kind, code, sizes, priority = false, className = '', fallbackLabel = '' }) {
  const assets = useDirectoryAssets();
  const { language } = useLanguage();
  const entry = assets?.[kind]?.[code];
  if (!entry?.srcset) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-[#14263C] to-[#A96B26]/70 text-[#F8F4EB] ${className}`} aria-hidden="true">
        <span className="px-3 text-center font-semibold text-sm sm:text-base">{fallbackLabel}</span>
      </div>
    );
  }
  const widths = Object.keys(entry.srcset).map(Number).sort((a, b) => a - b);
  const srcSet = widths.map((w) => `${entry.srcset[w]} ${w}w`).join(', ');
  return (
    <img
      src={entry.srcset[widths[widths.length - 1]]}
      srcSet={srcSet}
      sizes={sizes || '(min-width: 1024px) 25vw, 50vw'}
      width={entry.w}
      height={entry.h}
      alt={(language === 'en' ? entry.alt_en : entry.alt_fr) || ''}
      loading={priority ? 'eager' : 'lazy'}
      // eslint-disable-next-line react/no-unknown-property -- React 18 : l'attribut s'ecrit en minuscules
      fetchpriority={priority ? 'high' : undefined}
      decoding={priority ? 'sync' : 'async'}
      className={className}
    />
  );
}

export function dirCredit(assets, kind, code) {
  const e = assets?.[kind]?.[code];
  return e && e.credit ? e.credit : '';
}
