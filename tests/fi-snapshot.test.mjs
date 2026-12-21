// Prüft den eingecheckten FI-Snapshot (Struktur und Ampel-Zuordnung).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ZONES = JSON.parse(readFileSync(fileURLToPath(new URL('../data/uas-zones-fi.json', import.meta.url)), 'utf8'));
const grp = z => z.extendedProperties.group;

test('Gruppen: Summe = Zonenzahl ≥ 500, alle vier Gruppen belegt', () => {
  const n = {};
  for (const z of ZONES) n[grp(z)] = (n[grp(z)] || 0) + 1;
  assert.ok(ZONES.length >= 500);
  assert.equal(Object.values(n).reduce((a, b) => a + b, 0), ZONES.length);
  assert.deepEqual(Object.keys(n).sort(), ['fiAirfield', 'fiPermissive', 'fiProhibited', 'fiSensitive']);
  for (const g of Object.keys(n)) assert.ok(n[g] > 0, g);
});

test('Ampel: restriction je Gruppe laut Spec', () => {
  const want = { fiSensitive: 'PROHIBITED', fiProhibited: 'PROHIBITED', fiAirfield: 'REQ_AUTHORISATION', fiPermissive: 'NO_RESTRICTION' };
  for (const z of ZONES) assert.equal(z.restriction, want[grp(z)], `${z.identifier} ${grp(z)}`);
});

test('Kennungen eindeutig und mit FI- Präfix', () => {
  const ids = ZONES.map(z => z.identifier);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(id.startsWith('FI-'), id);
});
