import assert from 'node:assert/strict';
import { matchesExtra, EMPTY_EXTRA } from '../src/components/marketplaceFilters.js';
const s = { region: 'Littoral', neighborhood_code: 'Q1', supported_event_types: ['Wedding'], vendor_verified: true, review_count: 3, rating: 4.5, price_min: 50000, price_max: 90000 };
assert.ok(matchesExtra(s, EMPTY_EXTRA));
assert.ok(!matchesExtra(s, { ...EMPTY_EXTRA, region: 'Centre' }));
assert.ok(matchesExtra(s, { ...EMPTY_EXTRA, occasion: 'Wedding', verifiedOnly: true, minRating: 4 }));
assert.ok(!matchesExtra({ ...s, review_count: 0 }, { ...EMPTY_EXTRA, minRating: 1 }));
assert.ok(matchesExtra(s, { ...EMPTY_EXTRA, priceMin: '80000', priceMax: '120000' })); // fourchettes qui se chevauchent
assert.ok(!matchesExtra(s, { ...EMPTY_EXTRA, priceMax: '40000' }));
assert.ok(!matchesExtra({ ...s, price_min: 0 }, { ...EMPTY_EXTRA, priceMax: '40000' })); // sur devis exclu si filtre prix
assert.ok(matchesExtra({ ...s, price_min: 0 }, EMPTY_EXTRA));
assert.ok(matchesExtra({ ...s, supported_event_types: ['Wedding'] }, { ...EMPTY_EXTRA, occasion: 'civil' })); // ancien identifiant
assert.ok(!matchesExtra({ ...s, supported_event_types: ['Funeral'] }, { ...EMPTY_EXTRA, occasion: 'civil' }));
assert.ok(matchesExtra({ ...s, supported_event_types: ['sport'] }, { ...EMPTY_EXTRA, occasion: 'sport' }));
// Les 25 types du formulaire = ceux des Outils.
import { EVENT_TYPES } from '../src/components/eventTypes.js';
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(new URL('../public/planning/Planning_Config.json', import.meta.url)));
assert.deepEqual(EVENT_TYPES.map((x) => x[0]), cfg.templates.map((x) => x.id));
console.log('market filters: ok');
