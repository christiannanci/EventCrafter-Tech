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
console.log('market filters: ok');
