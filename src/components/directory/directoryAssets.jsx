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

// Nature de l'image d'apres le manifeste : 'ai' | 'kemayou' | 'cc' | 'stock'.
export function imageKind(e) {
  const src = e?.source || '';
  if (/^AI/i.test(src)) return 'ai';
  if (/Kemayou/i.test(src)) return 'kemayou';
  if (/Wikimedia/i.test(src)) return 'cc';
  if (/Pexels/i.test(src)) return 'stock';
  return '';
}

function licenseName(e) {
  const u = e?.license || '';
  if (/by-sa\/4/.test(u)) return 'CC BY-SA 4.0';
  if (/zero\/1/.test(u)) return 'CC0';
  if (/pexels/.test(u)) return 'Pexels';
  return '';
}

// Texte court affiche sur l'image (illustration IA, credit Kemayou, credit CC/Pexels).
export function badgeText(e, en) {
  const k = imageKind(e);
  if (k === 'ai') return en ? 'AI illustration' : 'Illustration IA';
  if (k === 'kemayou') {
    const mailli = /Mailli/i.test(`${e.source} ${e.credit}`);
    return `${en ? 'Photo:' : 'Photo :'} Kemayou Events${mailli ? ' · Serge Mailli' : ''}`;
  }
  if (k === 'cc' || k === 'stock') return `${en ? 'Photo:' : 'Photo :'} ${e.credit}`;
  return '';
}

// Pastille posee en bas a gauche d'une image : le parent doit etre en position relative.
export function DirBadge({ kind, code }) {
  const assets = useDirectoryAssets();
  const { language } = useLanguage();
  const e = assets?.[kind]?.[code];
  if (!e?.srcset) return null;
  const txt = badgeText(e, language === 'en');
  if (!txt) return null;
  return (
    <span className="pointer-events-none absolute left-2 bottom-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-[#14263C]/80 px-2 py-0.5 text-[11px] leading-4 text-[#F8F4EB]">
      {txt}
    </span>
  );
}

// Credits complets (auteur, licence, lien source, mention de modification) pour les images sous licence ou stock.
export function DirCredits({ kind, codes }) {
  const assets = useDirectoryAssets();
  const { language } = useLanguage();
  const en = language === 'en';
  const rows = (codes || [])
    .map((c) => [c, assets?.[kind]?.[c]])
    .filter(([, e]) => e?.srcset && ['cc', 'stock', 'kemayou'].includes(imageKind(e)));
  if (rows.length === 0) return null;
  return (
    <details className="mt-4 text-xs text-stone-600">
      <summary className="cursor-pointer min-h-[32px] flex items-center font-medium text-[#14263C]">{en ? 'Photo credits' : 'Crédits photo'}</summary>
      <ul className="mt-2 space-y-1">
        {rows.map(([c, e]) => {
          const k = imageKind(e);
          const lic = licenseName(e);
          return (
            <li key={c}>
              <span className="font-medium">{c}</span> — {k === 'kemayou' ? 'Kemayou Events' : e.credit}
              {lic ? ` · ${lic}` : ''}
              {e.asset_page ? <> · <a href={e.asset_page} target="_blank" rel="noopener noreferrer" className="underline">source</a></> : null}
              {e.license && /^https?:/.test(e.license) ? <> · <a href={e.license} target="_blank" rel="noopener noreferrer" className="underline">{en ? 'license' : 'licence'}</a></> : null}
              {k === 'cc' ? (en ? ' · resized and converted to WebP' : ' · redimensionnée et convertie en WebP') : ''}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
