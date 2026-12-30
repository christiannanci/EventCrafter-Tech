import React, { useEffect, useState } from 'react';

// Visuels des articles : public/inspiration/manifest.json (derives WebP 640/1200, alt FR/EN, legendes, credits).
// Les illustrations IA portent toujours une mention visible ; les photos libres un credit et un lien de licence.
let cache = null;
let pending = null;
const load = () => {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch('/inspiration/manifest.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('manifest introuvable'))))
      .then((d) => { cache = d.articles || {}; return cache; })
      .catch(() => { cache = {}; return cache; });
  }
  return pending;
};

export function useArticleMedia(number) {
  const [all, setAll] = useState(cache);
  useEffect(() => {
    let alive = true;
    if (!cache) load().then((d) => alive && setAll(d));
    return () => { alive = false; };
  }, []);
  return all?.[String(number)] || null;
}

const pick = (e, lang, k) => (lang === 'en' ? e[`${k}_en`] : e[`${k}_fr`]) || e[`${k}_fr`] || '';

export function ArticleImg({ entry, lang, sizes, priority = false, className = '' }) {
  if (!entry?.srcset) return null;
  const ws = Object.keys(entry.srcset).map(Number).sort((a, b) => a - b);
  return (
    <img
      src={entry.srcset[ws[ws.length - 1]]}
      srcSet={ws.map((w) => `${entry.srcset[w]} ${w}w`).join(', ')}
      sizes={sizes || '(min-width:1024px) 800px, 100vw'}
      width={entry.w}
      height={entry.h}
      alt={pick(entry, lang, 'alt')}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      className={className}
    />
  );
}

export function Credit({ entry, lang }) {
  if (entry.ai) return <span className="font-semibold">{lang === 'en' ? 'AI illustration' : 'Illustration IA'}</span>;
  return (
    <span>
      {entry.credit}
      {entry.license_url && <> · <a href={entry.license_url} target="_blank" rel="noopener noreferrer" className="underline">{lang === 'en' ? 'license' : 'licence'}</a></>}
      {entry.source && <> · <a href={entry.source} target="_blank" rel="noopener noreferrer" className="underline">{lang === 'en' ? 'source' : 'source'}</a></>}
      {' · '}{lang === 'en' ? 'resized and converted to WebP' : 'redimensionnée et convertie en WebP'}
    </span>
  );
}

export function ArticleFigure({ entry, lang, ratio = 'aspect-[4/3]', className = '', narrow = false }) {
  if (!entry) return null;
  return (
    <figure className={`my-6 ${narrow ? 'max-w-sm mx-auto' : ''} ${className}`}>
      {ratio === 'natural' ? (
        // Objet documentaire : proportions d'origine, jamais recadre (guide, section 6).
        <ArticleImg entry={entry} lang={lang} className="w-full h-auto object-contain rounded-2xl bg-stone-200" />
      ) : (
        <ArticleImg entry={entry} lang={lang} className={`w-full ${ratio} object-cover rounded-2xl bg-stone-200`} />
      )}
      <figcaption className="mt-2 text-sm text-stone-600">
        {pick(entry, lang, 'caption')}
        <span className="block text-xs text-stone-500 mt-0.5"><Credit entry={entry} lang={lang} /></span>
      </figcaption>
    </figure>
  );
}

export function RegionalGallery({ items, lang }) {
  if (!items?.length) return null;
  return (
    <section className="my-8" aria-label={lang === 'en' ? 'Regional attire' : 'Tenues régionales'}>
      <h3 className="font-semibold text-lg mb-3" style={{ fontFamily: 'Lora, serif' }}>{lang === 'en' ? 'Regional attire' : 'Tenues régionales'}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {items.map((e, i) => (
          <ArticleFigure key={i} entry={e} lang={lang} ratio="aspect-[3/4]" className="!my-0" />
        ))}
      </div>
    </section>
  );
}
