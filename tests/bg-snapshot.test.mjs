// Prüft den eingecheckten BG-Snapshot (Struktur, Ampel-Zuordnung, Datenschutz). Nach tests/ kopieren, sobald data/uas-zones-bg.json existiert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('../data/uas-zones-bg.json', import.meta.url));
const RAW = readFileSync(path, 'utf8');
const ZONES = JSON.parse(RAW);
const grp = z => z.extendedProperties.group;

test('Gruppen: Summe = Zonenzahl ≥ 500, alle fünf Gruppen belegt, bgAtc ≤ 4', () => {
  const n = {};
  for (const z of ZONES) n[grp(z)] = (n[grp(z)] || 0) + 1;
  assert.ok(ZONES.length >= 500);
  assert.equal(Object.values(n).reduce((a, b) => a + b, 0), ZONES.length);
  assert.deepEqual(Object.keys(n).sort(), ['bgAtc', 'bgAuth', 'bgAuthHigh', 'bgNotify', 'bgProhibited']);
  assert.ok(n.bgAtc >= 1 && n.bgAtc <= 4);
});

test('Ampel: restriction je Gruppe; Kennungen eindeutig mit Präfix; Volumen in Metern AGL', () => {
  const want = { bgProhibited: 'PROHIBITED', bgAuth: 'PROHIBITED', bgAuthHigh: 'REQ_AUTHORISATION', bgNotify: 'CONDITIONAL', bgAtc: 'CONDITIONAL' };
  const ids = ZONES.map(z => z.identifier);
  assert.equal(new Set(ids).size, ids.length);
  for (const z of ZONES) {
    assert.equal(z.restriction, want[grp(z)], z.identifier);
    assert.ok(z.identifier.startsWith(grp(z) === 'bgAtc' ? 'BG-ATC-' : 'BG-'), z.identifier);
    for (const v of z.geometry) {
      assert.equal(v.uomDimensions, 'M');
      assert.equal(v.lowerVerticalReference, 'AGL');
      if (grp(z) === 'bgAtc') { assert.ok(!('upperLimit' in v)); assert.ok(z.extendedProperties.upperText); }
      else assert.ok(Number.isFinite(v.upperLimit));
    }
  }
});

test('Datenschutz: kein @ und kein Schlüssel contact_ im Snapshot, keine Kontaktfelder in den Zonen', () => {
  assert.ok(!RAW.includes('@'));
  assert.ok(!RAW.includes('contact_'));
  for (const z of ZONES) for (const k of ['contact_name', 'contact_email', 'contact_phone', 'information', 'applicant']) {
    assert.ok(!(k in z) && !(k in z.extendedProperties), k);
  }
});

test('Nicht-rote Zonen stehen vor den roten', () => {
  const firstRed = ZONES.findIndex(z => z.restriction === 'PROHIBITED');
  assert.ok(ZONES.slice(firstRed).every(z => z.restriction === 'PROHIBITED'));
});

test('Flächenlose Zonen: 11 Kreise mit pointGeometry, Radius ≥ 25 m, Satz in der message', () => {
  const pts = ZONES.filter(z => z.extendedProperties.pointGeometry);
  assert.equal(pts.length, 11);
  for (const z of pts) {
    const hp = z.geometry[0].horizontalProjection;
    assert.equal(hp.type, 'Circle');
    assert.ok(hp.radius >= 25 && hp.radius < 200, z.identifier);
    assert.ok(z.message.includes('The official geometry is a point or line; shown as a small circle.'));
  }
  assert.equal(ZONES.filter(z => z.geometry.some(v => v.horizontalProjection.type === 'Circle')).length, 11);
});

test('bgAuthHigh: genau die REQ_AUTHORISATION-Zonen mit Untergrenze > 0 (31), bgAuth nur ab Boden', () => {
  const low = z => z.geometry[0].lowerLimit;
  const high = ZONES.filter(z => grp(z) === 'bgAuthHigh');
  assert.equal(high.length, 31);
  assert.ok(high.every(z => low(z) > 0));
  assert.ok(ZONES.filter(z => grp(z) === 'bgAuth').every(z => low(z) === 0));
  assert.ok(ZONES.filter(z => grp(z) === 'bgProhibited' || grp(z) === 'bgNotify').every(z => low(z) === 0), 'heute keine PROHIBITED/CONDITIONAL mit Untergrenze');
});
