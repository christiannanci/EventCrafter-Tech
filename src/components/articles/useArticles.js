import { useEffect, useState } from 'react';
import { ASSETS } from '@/config/recruitment';

// Charge public/article-assets/articles.json une seule fois et le garde en mémoire.
let cache = null;
let pending = null;

// Série hebdomadaire : un article peut porter `publish_at` (AAAA-MM-JJ, date locale) et n'apparaît qu'à partir de ce jour.
// Les 25 articles existants n'ont pas ce champ : ils restent visibles. Calendrier prévu : public/inspiration/series.json.
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// Un article de la serie ne sort que s'il est valide (champ `validation_status` : valide ou publie) ; les 25 existants n'en ont pas.
const VALIDATED = ['valide', 'publie'];
export const isPublished = (w) => (!w.validation_status || VALIDATED.includes(w.validation_status)) && (!w.publish_at || String(w.publish_at) <= localToday());

export function loadArticles() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch(`${ASSETS}/articles.json`)
      .then((r) => {
        if (!r.ok) throw new Error('articles.json introuvable');
        return r.json();
      })
      .then((d) => { cache = { ...d, widgets: (d.widgets || []).filter(isPublished) }; return cache; })
      .catch((e) => { pending = null; throw e; });
  }
  return pending;
}

export function useArticles() {
  const [data, setData] = useState(cache);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    if (!cache) {
      loadArticles().then((d) => alive && setData(d)).catch((e) => alive && setError(e));
    }
    return () => { alive = false; };
  }, []);
  return { data, error, loading: !data && !error };
}

export const pad2 = (n) => String(n).padStart(2, '0');

// L'adresse peut être « article-NN », le numéro seul ou l'identifiant long de l'article.
export function findWidget(data, slug) {
  if (!data || !slug) return null;
  const m = String(slug).match(/^(?:article-)?(\d{1,2})$/);
  if (m) return data.widgets.find((w) => w.number === Number(m[1])) || null;
  return data.widgets.find((w) => w.id === slug) || null;
}

export const imageUrl = (kind, lang, n) => `${ASSETS}/images/${kind}/${lang}/article-${pad2(n)}.png`;
