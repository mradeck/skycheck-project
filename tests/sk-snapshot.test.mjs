// Prüft den eingecheckten SK-Snapshot (Struktur, Ampel-Zuordnung, Datenschutz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAW = readFileSync(fileURLToPath(new URL('../data/uas-zones-sk.json', import.meta.url)), 'utf8');
const ZONES = JSON.parse(RAW);
const grp = z => z.extendedProperties.group;

test('Gruppen: Summe = Zonenzahl ≥ 150, vier Gruppen belegt (skConditional bleibt für künftige Zonen im Code, heute 0)', () => {
  const n = {};
  for (const z of ZONES) n[grp(z)] = (n[grp(z)] || 0) + 1;
  assert.ok(ZONES.length >= 150);
  assert.equal(Object.values(n).reduce((a, b) => a + b, 0), ZONES.length);
  assert.deepEqual(Object.keys(n).sort(), ['skAuth', 'skHigh', 'skProhibited', 'skSpecific']);
  assert.ok(n.skProhibited >= 1 && n.skSpecific >= 1 && n.skHigh >= 1 && n.skAuth >= 100);
});

test('Ampel: restriction je Gruppe; skSpecific/skAuth/skProhibited rot, skHigh/skConditional gelb', () => {
  const want = { skProhibited: 'PROHIBITED', skSpecific: 'PROHIBITED', skAuth: 'PROHIBITED', skHigh: 'CONDITIONAL', skConditional: 'CONDITIONAL' };
  for (const z of ZONES) assert.equal(z.restriction, want[grp(z)], z.identifier);
});

test('Kennungen eindeutig, Land SVK, Behörde, jede Zone hat Fläche, Name nicht leer', () => {
  const ids = ZONES.map(z => z.identifier);
  assert.equal(new Set(ids).size, ids.length);
  for (const z of ZONES) {
    assert.equal(z.country, 'SVK');
    assert.equal(z.zoneAuthority[0].name, 'Dopravný úrad SR');
    assert.ok(z.name.trim().length > 0);
    assert.ok(z.geometry.length >= 1);
    for (const v of z.geometry) {
      assert.equal(v.horizontalProjection.type, 'Polygon');
      assert.ok(v.horizontalProjection.coordinates[0].length >= 4);
    }
  }
});

test('Höhen: nur drei amtliche Formen; skHigh hat Untergrenze > 0, alle anderen ab Boden', () => {
  for (const z of ZONES) for (const v of z.geometry) {
    assert.ok(v.upperLimit > v.lowerLimit, z.identifier);
    if (grp(z) === 'skHigh') assert.ok(v.lowerLimit > 0, z.identifier); else assert.equal(v.lowerLimit, 0, z.identifier);
    assert.equal(v.lowerVerticalReference, 'AGL');
    if (v.upperVerticalReference === 'AMSL') { assert.equal(v.uomDimensions, 'FT'); assert.match(z.extendedProperties.upperText, /^\d+ ft AMSL$/); }
    else { assert.equal(v.uomDimensions, 'M'); assert.match(z.extendedProperties.upperText, /^\d+ m AGL$/); }
    assert.match(z.extendedProperties.lowerText, /^(GND|\d+ m AGL)$/);
  }
});

test('Zeitfenster: nur befristete Zonen haben applicability (permanent NO, Ende nach Start, UTC)', () => {
  const timed = ZONES.filter(z => z.applicability);
  assert.ok(timed.length >= 1 && timed.length <= 10);
  for (const z of timed) {
    assert.equal(z.applicability.length, 1);
    const a = z.applicability[0];
    assert.equal(a.permanent, 'NO');
    assert.match(a.startDateTime, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.match(a.endDateTime, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.ok(Date.parse(a.endDateTime) > Date.parse(a.startDateTime));
  }
});

test('Texte: skSpecific nennt „specific category“, skProhibited verbietet, official höchstens 600 Zeichen; kein @', () => {
  for (const z of ZONES) {
    const off = z.extendedProperties.official;
    assert.ok(off.length <= 600);
    if (grp(z) === 'skSpecific') assert.match(off, /specific category/i);
    if (grp(z) === 'skProhibited') assert.match(off, /prohibited/i);
    if (grp(z) === 'skAuth') assert.match(off, /permitted only (with|on) the prior (authori[sz]ation|approval) of|subject to (its|the) prior (consent|approval|authori[sz]ation)/i);
    if (grp(z) === 'skConditional') assert.doesNotMatch(off, /permitted only (with|on) the prior (authori[sz]ation|approval) of|subject to (its|the) prior (consent|approval|authori[sz]ation)/i);
  }
  assert.ok(!RAW.includes('@'));
});

test('Nicht-rote Zonen stehen vor den roten; Koordinaten in der Slowakei mit höchstens 5 Nachkommastellen', () => {
  const firstRed = ZONES.findIndex(z => z.restriction === 'PROHIBITED');
  assert.ok(firstRed > 0 && ZONES.slice(firstRed).every(z => z.restriction === 'PROHIBITED'));
  for (const z of ZONES) for (const v of z.geometry) for (const ring of v.horizontalProjection.coordinates) for (const [lon, lat] of ring) {
    assert.ok(lon > 16.8 && lon < 22.6 && lat > 47.7 && lat < 49.7, `${z.identifier} ${lon},${lat}`);
    assert.ok(Math.abs(lon * 1e5 - Math.round(lon * 1e5)) < 1e-6 && Math.abs(lat * 1e5 - Math.round(lat * 1e5)) < 1e-6);
  }
});
