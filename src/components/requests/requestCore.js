// Regles du formulaire "Publier une demande" (sans dependance React/backend) : testees par scripts/test-request-core.mjs.
import { day, daysUntil } from '../planning/planningCore.js';

const MAX_LINES = 12;
const toAmount = (v) => (v === '' || v == null ? null : Number(v));
const validAmount = (n) => n === null || (Number.isSafeInteger(n) && n >= 0);

export const emptyDraft = () => ({ type: '', date: '', city: '', guests: '', urgent: false, lines: [], budgetMode: 'discuss', globalMin: '', globalMax: '', description: '', consent: false });

// Retourne la liste des codes d'erreur de l'etape (vide = ok).
export function validateStep(step, d, today) {
  const e = [];
  if (step === 1) {
    if (!d.type) e.push('type');
    if (day(d.date) === null) e.push('date');
    else if (daysUntil(d.date, today) < 0) e.push('past');
    if (!d.city?.trim()) e.push('city');
    if (d.guests !== '' && !(Number.isInteger(Number(d.guests)) && Number(d.guests) >= 0)) e.push('guests');
  }
  if (step === 2) {
    if (!d.lines.length) e.push('lines');
    if (d.lines.length > MAX_LINES) e.push('tooMany');
    if (d.budgetMode === 'global') {
      const a = toAmount(d.globalMin), b = toAmount(d.globalMax);
      if (!validAmount(a) || !validAmount(b) || (a === null && b === null) || (a !== null && b !== null && b < a)) e.push('budget');
    }
    if (d.budgetMode === 'per_service') {
      for (const l of d.lines) {
        const a = toAmount(l.min), b = toAmount(l.max);
        if (!validAmount(a) || !validAmount(b) || (a !== null && b !== null && b < a)) { e.push('budget'); break; }
      }
    }
    if (!d.description?.trim()) e.push('description');
  }
  if (step === 3 && !d.consent) e.push('consent');
  return e;
}

const range = (a, b) => (a === null && b === null ? '' : a !== null && b !== null && a !== b ? `${a} – ${b} FCFA` : `${a ?? b} FCFA`);

// Parent + lignes enfants prets a etre inseres. Les lignes sans budget propre n'heritent jamais du budget global.
export function buildRequest(d) {
  const gMin = toAmount(d.globalMin), gMax = toAmount(d.globalMax);
  const parent = {
    event_type: d.type, event_date: d.date, city: d.city.trim(), guest_count: d.guests === '' ? null : String(d.guests),
    budget_mode: d.budgetMode, budget_min: d.budgetMode === 'global' ? gMin : null, budget_max: d.budgetMode === 'global' ? gMax : null,
    urgent: !!d.urgent, description: d.description.trim(),
  };
  const children = d.lines.map((l) => {
    const min = d.budgetMode === 'per_service' ? toAmount(l.min) : null, max = d.budgetMode === 'per_service' ? toAmount(l.max) : null;
    return { family_code: l.family, specialty_code: l.specialty || null, budget_min: min, budget_max: max, budget: d.budgetMode === 'per_service' ? range(min, max) : d.budgetMode === 'global' ? range(gMin, gMax) : '' };
  });
  return { parent, children };
}

// Meme client + meme evenement + meme famille/specialite deja ouverte : on ne recree pas la ligne.
export const isDuplicate = (existing, parent, child, clientId) => existing.some((x) => x.created_by_id === clientId && x.status === 'open' && x.event_type === parent.event_type && String(x.event_date).slice(0, 10) === parent.event_date && x.family_code === child.family_code && (x.specialty_code || null) === child.specialty_code);
