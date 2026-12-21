// Prüft den eingecheckten IS-Snapshot (Struktur und Ampel-Zuordnung).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ZONES = JSON.parse(readFileSync(fileURLToPath(new URL('../data/uas-zones-is.json', import.meta.url)), 'utf8'));
const grp = z => z.extendedProperties.group;

test('Gruppen: Summe = Zonenzahl ≥ 100, beide Gruppen belegt', () => {
  const n = {};
  for (const z of ZONES) n[grp(z)] = (n[grp(z)] || 0) + 1;
  assert.ok(ZONES.length >= 100);
  assert.equal(Object.values(n).reduce((a, b) => a + b, 0), ZONES.length);
  assert.deepEqual(Object.keys(n).sort(), ['isAirfield', 'isArea']);
});

test('Ampel: restriction je Gruppe; Flugplatz = Name mit flugvöllur', () => {
  const want = { isAirfield: 'REQ_AUTHORISATION', isArea: 'PROHIBITED' };
  for (const z of ZONES) {
    assert.equal(z.restriction, want[grp(z)], z.identifier);
    assert.equal(/flugvöllur/i.test(z.name), grp(z) === 'isAirfield', z.identifier);
  }
});

test('Kennungen eindeutig mit IS- Präfix, Volumen ab Boden ohne Obergrenze', () => {
  const ids = ZONES.map(z => z.identifier);
  assert.equal(new Set(ids).size, ids.length);
  for (const z of ZONES) {
    assert.ok(z.identifier.startsWith('IS-'), z.identifier);
    assert.ok(z.geometry.length >= 1);
    for (const v of z.geometry) {
      assert.equal(v.lowerLimit, 0);
      assert.equal(v.lowerVerticalReference, 'AGL');
      assert.ok(!('upperLimit' in v));
    }
  }
});
