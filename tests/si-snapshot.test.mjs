// Prüft den eingecheckten SI-Snapshot (Struktur, Ampel-Zuordnung, Datenschutz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAW = readFileSync(fileURLToPath(new URL('../data/uas-zones-si.json', import.meta.url)), 'utf8');
const ZONES = JSON.parse(RAW);
const grp = z => z.extendedProperties.group;

test('Gruppen: Summe = Zonenzahl ≥ 80, alle fünf Gruppen belegt', () => {
  const n = {};
  for (const z of ZONES) n[grp(z)] = (n[grp(z)] || 0) + 1;
  assert.ok(ZONES.length >= 80);
  assert.equal(Object.values(n).reduce((a, b) => a + b, 0), ZONES.length);
  assert.deepEqual(Object.keys(n).sort(), ['siAirfield', 'siCtr', 'siModel', 'siNotam', 'siProhibited', 'siSpecific']);
  assert.ok(n.siCtr >= 1 && n.siModel >= 1 && n.siNotam >= 1 && n.siAirfield >= 10 && n.siSpecific >= 4 && n.siProhibited >= 30);
});

test('Ampel: restriction je Gruppe; Kennungen eindeutig mit SI- Präfix; jede Zone hat Fläche', () => {
  const want = { siProhibited: 'PROHIBITED', siCtr: 'CONDITIONAL', siAirfield: 'REQ_AUTHORISATION', siSpecific: 'PROHIBITED', siNotam: 'CONDITIONAL', siModel: 'CONDITIONAL' };
  const ids = ZONES.map(z => z.identifier);
  assert.equal(new Set(ids).size, ids.length);
  for (const z of ZONES) {
    assert.equal(z.restriction, want[grp(z)], z.identifier);
    assert.ok(z.identifier.startsWith('SI-'), z.identifier);
    assert.equal(z.country, 'SVN');
    assert.ok(z.name.trim().length > 0 && z.geometry.length >= 1, z.identifier);
    for (const v of z.geometry) {
      assert.equal(v.horizontalProjection.type, 'Polygon');
      assert.ok(v.horizontalProjection.coordinates[0].length >= 4);
      assert.equal(v.uomDimensions, 'M');
      assert.equal(v.lowerLimit, 0);
      assert.equal(v.lowerVerticalReference, 'AGL');
    }
    assert.equal(z.extendedProperties.lowerText, 'GND');
  }
});

test('Höhen: nur URSIKS hat eine Obergrenze (150 m AGL), alle anderen „—“', () => {
  for (const z of ZONES) {
    const ursiks = z.identifier.startsWith('SI-URSIKS-');
    for (const v of z.geometry) {
      if (ursiks) { assert.equal(v.upperLimit, 150); assert.equal(v.upperVerticalReference, 'AGL'); }
      else assert.ok(!('upperLimit' in v));
    }
    assert.equal(z.extendedProperties.upperText, ursiks ? undefined : '—', z.identifier);
  }
  assert.equal(ZONES.filter(z => z.identifier.startsWith('SI-URSIKS-')).length, 14);
});

test('Flugplatz-Ebenen: IFR-Flughäfen rot (siSpecific, nur spezielle Kategorie), Zustimmung von Betreiber oder Platz gelb', () => {
  for (const z of ZONES.filter(x => /^SI-(IFR|VFR|AFLD|HELI)-/.test(x.identifier))) {
    const operator = /\boperator\b|\bapproval from (the )?(heliport|aerodrome|airfield|airport)\b/i.test(z.extendedProperties.official.split('Exceptions:')[1] || '');
    assert.equal(grp(z), operator ? 'siAirfield' : 'siSpecific', z.identifier);
  }
  const ifr = ZONES.filter(z => z.identifier.startsWith('SI-IFR-'));
  assert.equal(ifr.length, 4);
  for (const z of ifr) { assert.equal(grp(z), 'siSpecific'); assert.match(z.extendedProperties.official, /specific category: approval SloveniaControl/); }
});

test('Texte: verbotene Ebenen nennen Verbot im amtlichen Text, CTR „50 m“, Modellflug hat Text, NOTAM-Gebiete keinen', () => {
  for (const z of ZONES) {
    const off = z.extendedProperties.official;
    if (grp(z) === 'siProhibited' || grp(z) === 'siAirfield' || grp(z) === 'siSpecific') assert.match(off, /prohibited|forbidden|prepovedano/i, z.identifier);
    if (grp(z) === 'siCtr') assert.match(off, /50 m/, z.identifier);
    if (grp(z) === 'siNotam') assert.equal(off, '');
    if (grp(z) === 'siModel') assert.ok(off.length > 5);
    assert.ok(off.length <= 600);
  }
});

test('Datenschutz: kein @ im Snapshot, keine Kontaktschlüssel, keine Namen aus den Kontaktfeldern', () => {
  assert.ok(!RAW.includes('@'));
  assert.ok(!/"(Kontakt|Contact|kontakt)"|Cerovšek|Jamšek|David Marc|Sašo/.test(RAW));   // „(see contact)“ steht im amtlichen Ausnahmetext einiger Flugplätze
});

test('Nicht-rote Zonen stehen vor den roten', () => {
  const firstRed = ZONES.findIndex(z => z.restriction === 'PROHIBITED');
  assert.ok(firstRed > 0);
  assert.ok(ZONES.slice(firstRed).every(z => z.restriction === 'PROHIBITED'));
});

test('Koordinaten haben höchstens 5 Nachkommastellen und liegen in Slowenien', () => {
  for (const z of ZONES) for (const v of z.geometry) for (const ring of v.horizontalProjection.coordinates) for (const [lon, lat] of ring) {
    assert.ok(lon > 13.3 && lon < 16.7 && lat > 45.3 && lat < 47, `${z.identifier} ${lon},${lat}`);
    assert.ok(Math.abs(lon * 1e5 - Math.round(lon * 1e5)) < 1e-6 && Math.abs(lat * 1e5 - Math.round(lat * 1e5)) < 1e-6);
  }
});
