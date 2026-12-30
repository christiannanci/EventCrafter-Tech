import assert from 'node:assert/strict';
import { validateStep, priceFields, buildPayload, withoutNewColumns, isDuplicateTitle, serviceStatus } from '../src/components/dashboard/serviceCore.js';

const base = { title: 'Traiteur mariage', service_type_code: 'F02', function_codes: ['F02-S01'], supported_event_types: ['Wedding'], price_mode: 'quote', city: 'Douala', description: 'Buffet complet pour vos mariages et réceptions.' };
assert.deepEqual(validateStep(1, base, { hasSpecialties: true }), []);
assert.deepEqual(validateStep(1, { ...base, title: 'ab', function_codes: [] }, { hasSpecialties: true }), ['title', 'specialty']);
assert.deepEqual(validateStep(2, base), []);                                  // sur devis : pas de prix requis
assert.deepEqual(validateStep(2, { ...base, price_mode: 'fixed', price_min: '5000' }), ['unit']);
assert.deepEqual(validateStep(2, { ...base, price_mode: 'range', price_min: '9000', price_max: '5000', price_unit: 'person' }), ['priceMax']);
assert.deepEqual(validateStep(2, { ...base, price_mode: 'from', price_min: '-1', price_unit: 'hour' }), ['priceMin']);
assert.deepEqual(validateStep(2, { ...base, price_mode: 'from', price_min: '1.5', price_unit: 'hour' }), ['priceMin']);
assert.deepEqual(validateStep(2, { ...base, city: '' }), ['zone']);
assert.deepEqual(validateStep(2, { ...base, city: '', remote_service: true }), []);
assert.deepEqual(validateStep(3, { ...base, description: 'court' }), ['description']);
assert.deepEqual(priceFields({ price_mode: 'quote', price_min: '999' }), { price_mode: 'quote', price_unit: null, price_min: null, price_max: null });
assert.equal(priceFields({ price_mode: 'range', price_min: '1000', price_max: '2000', price_unit: 'day' }).price_max, 2000);
assert.equal(priceFields({ price_mode: 'fixed', price_min: '1000', price_max: '2000', price_unit: 'day' }).price_max, null);
assert.equal(buildPayload(base, false).is_hidden, true);
assert.equal(buildPayload(base, true).is_hidden, false);
assert.ok(!('price_mode' in withoutNewColumns(buildPayload(base, true))));
assert.ok(isDuplicateTitle('  traiteur MARIAGE ', [{ id: 1, title: 'Traiteur mariage' }], 2));
assert.ok(!isDuplicateTitle('Traiteur mariage', [{ id: 1, title: 'Traiteur mariage' }], 1));
assert.equal(serviceStatus({ is_hidden: true }), 'draft');
console.log('service core: ok');
