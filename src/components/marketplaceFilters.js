import { matchesOccasion } from './eventTypes.js';

// Filtres independants du Marche (guide, section 5) : region, quartier, prix, avis, verification, occasion.
// Chaque filtre vide est ignore ; la ville et la categorie restent gerees par la page.
export const EMPTY_EXTRA = { region: 'all', quartier: 'all', occasion: 'all', priceMin: '', priceMax: '', minRating: 0, verifiedOnly: false };

export function matchesExtra(s, f) {
  if (!s) return false;
  if (f.region !== 'all' && s.region !== f.region) return false;
  if (f.quartier !== 'all' && s.neighborhood_code !== f.quartier) return false;
  if (f.occasion !== 'all' && !matchesOccasion(s.supported_event_types, f.occasion)) return false;
  if (f.verifiedOnly && !s.vendor_verified) return false;
  if (f.minRating > 0 && !((s.review_count || 0) > 0 && (s.rating || 0) >= f.minRating)) return false;
  const lo = f.priceMin === '' ? null : Number(f.priceMin);
  const hi = f.priceMax === '' ? null : Number(f.priceMax);
  if (lo !== null || hi !== null) {
    const min = Number(s.price_min);
    if (!(min > 0)) return false; // "sur devis" : pas de prix reel a comparer
    const max = Number(s.price_max) > min ? Number(s.price_max) : min;
    if (hi !== null && min > hi) return false;
    if (lo !== null && max < lo) return false;
  }
  return true;
}
