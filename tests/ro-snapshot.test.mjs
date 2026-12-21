// Prüft den eingecheckten RO-Snapshot über die Function (Punktabfragen, Overlay).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const DATA_DIR = fileURLToPath(new URL('../data', import.meta.url));
const require = createRequire(import.meta.url);
const ZONES = JSON.parse(readFileSync(`${DATA_DIR}/uas-zones-ro.json`, 'utf8'));
let fn;
before(() => {
  process.env.SKYCHECK_DATA_DIR = DATA_DIR;
  fn = require('../netlify/functions/zones-ed269.js');
  fn._test.resetCache();
});
after(() => fn._test.resetCache());

const isGround = g => Number(g.lowerLimit) === 0 && g.lowerVerticalReference === 'AGL';
const groundZone = z => z.geometry.some(isGround);
const grp = z => z.extendedProperties.group;

test('Gruppen: Summe = Zonenzahl ≥ 900, jede Hauptgruppe belegt', () => {
  const n = {};
  for (const z of ZONES) n[grp(z)] = (n[grp(z)] || 0) + 1;
  assert.ok(ZONES.length >= 900);
  assert.equal(Object.values(n).reduce((a, b) => a + b, 0), ZONES.length);
  for (const g of ['ctr', 'notam', 'restricted']) assert.ok(n[g] > 0, g);
});

test('Overlay enthält genau die Zonen mit Boden-Untergrenze', async () => {
  const r = await fn.handler({ queryStringParameters: { country: 'ro', all: '1' } });
  assert.equal(r.statusCode, 200);
  const body = JSON.parse(r.body);
  assert.equal(body.country, 'RO');
  const expected = ZONES.filter(groundZone).length;
  assert.ok(expected < ZONES.length, 'es gibt Nicht-Boden-Zonen');
  assert.equal(body.zones.length, expected);
});

// Innenpunkt: Schwerpunkt des ersten Rings; sonst erster Eckpunkt mit Radius 50
function probe(z) {
  const ring = z.geometry[0].horizontalProjection.coordinates[0];
  const pts = ring.slice(0, -1);
  const c = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
  const inside = (lon, lat) => { let i0 = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) i0 = !i0; } return i0; };
  return inside(c[0], c[1]) ? { lon: c[0], lat: c[1], radius: '5' } : { lon: ring[0][0], lat: ring[0][1], radius: '50' };
}
async function hit(z) {
  const p = probe(z);
  const r = await fn.handler({ queryStringParameters: { country: 'ro', lat: String(p.lat), lon: String(p.lon), radius: p.radius } });
  assert.equal(r.statusCode, 200);
  return JSON.parse(r.body).zones.filter(x => x.name === z.name);
}
test('erste ctr-Zone ab Boden → REQ_AUTHORISATION, erste restricted-Zone → PROHIBITED', async () => {
  const c = ZONES.find(z => grp(z) === 'ctr' && groundZone(z));
  const h1 = await hit(c);
  assert.ok(h1.length && h1.every(x => x.type === 'REQ_AUTHORISATION' && x.group === 'ctr'));
  const rz = ZONES.find(z => grp(z) === 'restricted');
  const h2 = await hit(rz);
  assert.ok(h2.length && h2.every(x => x.type === 'PROHIBITED' && x.group === 'restricted'));
});
