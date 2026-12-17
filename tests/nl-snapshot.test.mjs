// Prüft den eingecheckten NL-Snapshot gegen feste Erfolgskriterien (Punktabfragen über die Function).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const DATA_DIR = fileURLToPath(new URL('../data', import.meta.url));
const require = createRequire(import.meta.url);
let fn;
const T0 = Date.parse('2026-12-17T12:00:00Z');

before(() => {
  process.env.SKYCHECK_DATA_DIR = DATA_DIR;
  fn = require('../netlify/functions/zones-ed269.js');
  fn._test.resetCache();
  fn._test.setNow(T0);
});
after(() => { fn._test.setNow(Date.now()); fn._test.resetCache(); });

const query = async (lat, lon, now = T0) => {
  fn._test.setNow(now);
  const r = await fn.handler({ queryStringParameters: { country: 'nl', lat: String(lat), lon: String(lon), radius: '100' } });
  assert.equal(r.statusCode, 200);
  return JSON.parse(r.body).zones;
};
// 'nogo' bei aktiver gesperrter Zone, 'warn' bei irgendeiner Zone, sonst 'go'
const lvl = zones => zones.some(z => !z.inactive && z.type === 'PROHIBITED') ? 'nogo' : zones.length ? 'warn' : 'go';
const has = (zones, ...parts) => zones.some(z => parts.every(p => z.name.includes(p)));

const cases = [
  ['Flughafen Schiphol', 52.3086, 4.7634, [['Zone 1', 'Schiphol'], ['Zone 4', 'Schiphol']], 'nogo'],
  ['Amstelveen', 52.30, 4.86, [['Zone 2A', 'Schiphol'], ['Zone 2B', 'Schiphol']], 'nogo'],
  ['Amsterdam Noord', 52.401, 4.895, [['Zone 3', 'Schiphol']], 'warn', true],
  ['Flughafen Rotterdam', 51.9569, 4.4379, [['Zone 1', 'Rotterdam']], 'nogo', true],
  ['Rotterdam Zentrum', 51.9225, 4.4792, [['Zone 2A', 'Rotterdam'], ['Zone 2B', 'Rotterdam']], 'nogo'],
  ['Delft', 52.011, 4.357, [['Zone 3', 'Rotterdam']], 'warn'],
  ['Amsterdam IJburg', 52.355, 4.97, [], 'go'],
];
for (const [label, lat, lon, names, level, zone4 = false] of cases) {
  test(`${label}: Zonen und Ampel`, async () => {
    const zones = await query(lat, lon);
    for (const parts of names) assert.ok(has(zones, 'CTR', ...parts), `${parts.join(' ')} fehlt: ${zones.map(z => z.name).join(' | ')}`);
    if (zone4) assert.ok(zones.some(z => /zone 4/i.test(z.name)), `Zone 4 fehlt: ${zones.map(z => z.name).join(' | ')}`);
    if (!names.length) assert.equal(zones.length, 0);
    assert.equal(lvl(zones), level);
  });
}

test('Amsterdam Dam am 17.12.: Zone 3 und inaktives Gedenktag-Gebiet → warn', async () => {
  const zones = await query(52.3731, 4.8932);
  assert.ok(has(zones, 'CTR', 'Zone 3', 'Schiphol'));
  assert.ok(zones.some(z => z.name.includes('Dodenherdenking') && z.inactive === true));
  assert.equal(lvl(zones), 'warn');
});

test('Amsterdam Dam am 4. Mai 2027 → nogo', async () => {
  assert.equal(lvl(await query(52.3731, 4.8932, Date.parse('2027-05-04T10:00:00Z'))), 'nogo');
});

const snapshot = () => JSON.parse(readFileSync(`${DATA_DIR}/uas-zones-nl.json`, 'utf8'));

test('Zone 3 ist überall bedingt erlaubt', () => {
  const z3 = snapshot().filter(z => z.name.includes('CTR Zone 3'));
  assert.ok(z3.length >= 2);
  for (const z of z3) {
    assert.equal(z.restriction, 'CONDITIONAL', z.name);
    assert.ok(!String(z.message || '').includes('not allowed'), z.name);
  }
});

test('Snapshot: jede CTR Zone 1, 2A und 2B ist gesperrt', () => {
  const zs = snapshot().filter(z => /CTR Zone (1|2A|2B)\b/i.test(z.name));
  assert.ok(zs.length >= 15, `nur ${zs.length} Zonen gefunden`);
  for (const z of zs) assert.equal(z.restriction, 'PROHIBITED', z.name);
});

test('Grenzfall: Eckpunkt von Zone 2A Schiphol → nogo', async () => {
  const z = snapshot().find(x => x.identifier === 'NL-7.109');
  assert.ok(z && z.name.includes('Zone 2A') && z.name.includes('Schiphol'));
  const [lon, lat] = z.geometry[0].horizontalProjection.coordinates[0][0];
  assert.equal(lvl(await query(lat, lon)), 'nogo');
});

test('Zählung: 761 Zonen, davon 674 PROHIBITED', () => {
  const s = snapshot();
  assert.equal(s.length, 761);
  assert.equal(s.filter(z => z.restriction === 'PROHIBITED').length, 674);
});
