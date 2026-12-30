import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as p from '../src/components/planning/planningCore.js';
const c = JSON.parse(fs.readFileSync(new URL('../public/planning/Planning_Config.json', import.meta.url)));
assert.equal(c.families.length, 18); assert.equal(c.specialties.length, 134); assert.equal(c.templates.length, 25);
assert.equal(p.deadline('2028-03-01', 1), '2028-02-29'); assert.equal(p.deadline('2027-03-01', 1), '2027-02-28'); assert.equal(p.day('2027-02-30'), null);
assert.equal(p.daysUntil('2027-01-01', '2026-12-31'), 1); assert.equal(p.bucket('2026-12-21', '2026-12-22', false), 'overdue'); assert.equal(p.bucket('2026-12-21', '2026-12-22', true), 'done');
const t = c.templates[0], a = p.createPlan('a', t), b = p.createPlan('b', t); a.date = '2027-08-28'; a.booked.F02 = true; assert.equal(b.booked.F02, undefined);
const task = p.planTasks(a, t, c).find((x) => x.family === 'F02'); assert.equal(task.due, p.deadline(a.date, t.recommended.find((x) => x.id === 'F02').days)); assert.equal(task.done, true);
const rows = [{ estimate: 100000, agreed: 120000, paid: 20000, status: 'booked' }, { estimate: 50000, agreed: '', paid: 0, status: 'find' }, { estimate: 30000, agreed: 0, paid: 0, status: 'paid' }];
assert.deepEqual(p.totals(200000, rows), { planned: 180000, confirmed: 120000, paid: 20000, forecast: 170000, remaining: 150000, available: 30000 });
assert.equal(p.totals('', rows).available, null); assert.equal(p.totals(100000, rows).available, -70000);
assert.throws(() => p.rowValues({ estimate: 1000, agreed: 500, paid: 600, status: 'booked' }));
assert.throws(() => p.rowValues({ estimate: 1000, agreed: 500, paid: 100, status: 'paid' }));
assert.throws(() => p.amount(-1)); assert.throws(() => p.amount(1.5));
// F15 est reservee : aucun modele ne doit la recommander une fois filtree
const active = new Set(c.families.map((f) => f.id).filter((id) => id !== 'F15'));
assert.ok(c.templates.every((tt) => tt.recommended.filter((r) => active.has(r.id)).length > 0));
console.log('PASS planning-core');
