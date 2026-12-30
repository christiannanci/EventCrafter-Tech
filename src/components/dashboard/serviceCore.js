// Regles du parcours "Ajouter un service" (sans React ni backend) : testees par scripts/test-service-core.mjs.
export const PRICE_MODES = ['quote', 'fixed', 'from', 'range'];
export const PRICE_UNITS = ['event', 'person', 'hour', 'day', 'item', 'trip'];
// Nouvelles colonnes (migration 20270101) : retirees si la base ne les a pas encore.
export const NEW_COLUMNS = ['price_mode', 'price_unit', 'gallery_urls', 'deposit_note', 'lead_time', 'remote_service', 'zone_cities'];

const toAmount = (v) => (v === '' || v == null ? null : Number(v));
const validAmount = (n) => Number.isSafeInteger(n) && n >= 0;

// Retourne la liste des codes d'erreur de l'etape (vide = ok).
export function validateStep(step, s, { hasSpecialties = false } = {}) {
  const e = [];
  if (step === 1) {
    const t = (s.title || '').trim();
    if (t.length < 5) e.push('title');
    if (t.length > 100) e.push('titleLong');
    if (!s.service_type_code) e.push('family');
    if (hasSpecialties && !(s.function_codes || []).length) e.push('specialty');
    if (!(s.supported_event_types || []).length) e.push('eventTypes');
  }
  if (step === 2) {
    const mode = s.price_mode || 'quote';
    const a = toAmount(s.price_min), b = toAmount(s.price_max);
    if (!PRICE_MODES.includes(mode)) e.push('mode');
    if (mode !== 'quote') {
      if (!validAmount(a)) e.push('priceMin');
      if (!PRICE_UNITS.includes(s.price_unit)) e.push('unit');
    }
    if (mode === 'range' && (!validAmount(b) || (validAmount(a) && b < a))) e.push('priceMax');
    if (!s.remote_service && !(s.city || '').trim() && s.availability_level !== 'country') e.push('zone');
  }
  if (step === 3) {
    const d = (s.description || '').trim();
    if (d.length < 20) e.push('description');
    if (d.length > 1000) e.push('descriptionLong');
  }
  return e;
}

// Champs prix a enregistrer selon le mode (aucun prix fictif : "sur devis" => null).
export function priceFields(s) {
  const mode = s.price_mode || 'quote';
  const a = toAmount(s.price_min), b = toAmount(s.price_max);
  if (mode === 'quote') return { price_mode: mode, price_unit: null, price_min: null, price_max: null };
  return { price_mode: mode, price_unit: s.price_unit, price_min: a, price_max: mode === 'range' ? b : null };
}

// Donnees envoyees a la base. publish=false => brouillon (is_hidden), jamais visible des clients.
export function buildPayload(s, publish) {
  const { price_min, price_max, ...rest } = s;
  void price_min; void price_max;
  return { ...rest, ...priceFields(s), gallery_urls: s.gallery_urls || [], is_hidden: !publish };
}

export function withoutNewColumns(payload) {
  const p = { ...payload };
  for (const k of NEW_COLUMNS) delete p[k];
  return p;
}

// Doublon : meme titre (insensible a la casse/accents) parmi les autres services du prestataire.
const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
export const isDuplicateTitle = (title, services, editingId) =>
  (services || []).some((sv) => sv.id !== editingId && norm(sv.title) === norm(title));

// Etat d'un service pour l'affichage.
export const serviceStatus = (sv) => (sv.is_suspended ? 'suspended' : sv.is_hidden ? 'draft' : 'published');
