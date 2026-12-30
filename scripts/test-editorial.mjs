// Controle du calendrier editorial (guide, section 7) : ordre des regions, vendredis, statuts, champs requis.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const s = JSON.parse(readFileSync(new URL('../public/inspiration/series.json', import.meta.url)));
const ORDER = ['Centre', 'Est', 'Sud', 'Adamaoua', 'Littoral', 'Nord-Ouest', 'Nord', 'Sud-Ouest', 'Extrême-Nord', 'Ouest'];
const REQUIRED = ['title_fr', 'title_en', 'summary_fr', 'summary_en', 'body_fr', 'body_en', 'category', 'regions', 'communities', 'hero_image', 'inner_images', 'caption', 'credit', 'source_url', 'license', 'validation_status'];
REQUIRED.forEach((f) => assert.ok(s.champs_editoriaux.includes(f), `champ manquant : ${f}`));
s.calendar.forEach((c, i) => {
  assert.equal(c.region, ORDER[i % 10], `semaine ${c.week} : region`);
  assert.equal(new Date(c.publish_at).getUTCDay(), 5, `semaine ${c.week} : pas un vendredi`);
  assert.ok(s.statuts.includes(c.status), `semaine ${c.week} : statut`);
});
console.log('editorial: ok');
