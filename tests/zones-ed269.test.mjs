import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { buildZones, buildSeZones } from '../scripts/build-eu-zones.mjs';
import { LU_RAW, NO_RAW, EE_RAW, SE_RAW, BE_RAW, NL_RAW } from './fixtures/zones.mjs';

const require = createRequire(import.meta.url);
let fn;
const call = async (qs) => {
  const r = await fn.handler({ queryStringParameters: qs });
  return { status: r.statusCode, headers: r.headers || {}, body: r.statusCode === 200 ? JSON.parse(r.body) : r.body };
};

before(() => {
  const dir = mkdtempSync(join(tmpdir(), 'ed269-'));
  const circle = { identifier: 'C1', name: 'Circle zone', restriction: 'PROHIBITED',
    geometry: [{ lowerLimit: 0, lowerVerticalReference: 'AGL', upperLimit: 400, upperVerticalReference: 'AMSL',
      uomDimensions: 'FT', horizontalProjection: { type: 'Circle', center: [6.5, 49.9], radius: 500 } }] };
  const holed = { identifier: 'H1', name: 'Holed zone', restriction: 'CONDITIONAL', geometry: [{
    horizontalProjection: { type: 'Polygon', coordinates: [
      [[5.9, 49.5], [6.0, 49.5], [6.0, 49.6], [5.9, 49.6], [5.9, 49.5]],
      [[5.93, 49.53], [5.97, 49.53], [5.97, 49.57], [5.93, 49.57], [5.93, 49.53]]] } }] };
  writeFileSync(join(dir, 'uas-zones-lu.json'), JSON.stringify([...buildZones('lu', LU_RAW, { min: 1 }), circle, holed]));
  writeFileSync(join(dir, 'uas-zones-no.json'), JSON.stringify(buildZones('no', NO_RAW, { min: 1 })));
  writeFileSync(join(dir, 'uas-zones-ee.json'), JSON.stringify(buildZones('ee', EE_RAW, { min: 1 })));
  writeFileSync(join(dir, 'uas-zones-se.json'), JSON.stringify(buildSeZones(SE_RAW, { min: 1 })));
  writeFileSync(join(dir, 'uas-zones-be.json'), JSON.stringify(buildZones('be', BE_RAW, { min: 1 })));
  writeFileSync(join(dir, 'uas-zones-nl.json'), JSON.stringify(buildZones('nl', NL_RAW, { min: 1, now: Date.parse('2026-12-17T12:00:00Z') })));
  const sq = (lon, lat) => [[[lon, lat], [lon + 0.1, lat], [lon + 0.1, lat + 0.1], [lon, lat + 0.1], [lon, lat]]];
  const roZone = (id, lon, group, restriction, lowerLimit, ref, uom, extra = {}) => ({
    identifier: id, country: 'ROU', name: id, type: 'COMMON', restriction, message: `Text ${id}`,
    zoneAuthority: [{ name: 'ROMATSA', siteURL: 'https://flightplan.romatsa.ro/init/drones' }],
    geometry: [{ uomDimensions: uom, lowerLimit, lowerVerticalReference: ref, upperLimit: 394, upperVerticalReference: 'AGL',
      horizontalProjection: { type: 'Polygon', coordinates: sq(lon, 45) } }],
    extendedProperties: { group, contact: `Kontakt ${id}`, ...extra } });
  const RO = [
    roZone('RO-CTR', 25.0, 'ctr', 'REQ_AUTHORISATION', 0, 'AGL', 'M', { lowerText: 'GND', upperText: '120M AGL' }),
    roZone('RO-NOTAM', 25.2, 'notam', 'CONDITIONAL', 0, 'AGL', 'M'),
    roZone('RO-RES', 25.4, 'restricted', 'PROHIBITED', 0, 'AGL', 'M', { lowerText: 'GND', upperText: 'BY NOTAM' }),
    roZone('RO-NOACC', 25.6, 'noaccess', 'PROHIBITED', 0, 'AGL', 'M'),
    roZone('RO-HIGH', 25.8, 'ctr', 'REQ_AUTHORISATION', 120, 'AGL', 'M'),
    roZone('RO-AMSL', 26.0, 'ctr', 'REQ_AUTHORISATION', 6500, 'AMSL', 'FT'),
    roZone('RO-120FT', 26.2, 'ctr', 'REQ_AUTHORISATION', 394, 'AGL', 'FT', { lowerText: '120m AGL', upperText: '2000 FT AMSL' }),
  ];
  RO[0].extendedProperties.contact = '';
  delete RO[1].extendedProperties.contact;
  writeFileSync(join(dir, 'uas-zones-ro.json'), JSON.stringify(RO));
  const fiZone = (id, lon, group, restriction, lowerLimit, official) => ({
    identifier: id, country: 'FIN', name: id, type: 'COMMON', restriction, message: `Text ${id}`,
    zoneAuthority: [{ name: 'Traficom', siteURL: 'https://www.traficom.fi/' }],
    geometry: [{ uomDimensions: 'M', lowerLimit, lowerVerticalReference: 'AGL', upperLimit: 120, upperVerticalReference: 'AGL',
      horizontalProjection: { type: 'Polygon', coordinates: sq(lon, 62) } }],
    extendedProperties: { group, official } });
  writeFileSync(join(dir, 'uas-zones-fi.json'), JSON.stringify([
    fiZone('FI-LOW', 25.0, 'fiAirfield', 'REQ_AUTHORISATION', 0, 'Lupa tornilta'),
    fiZone('FI-D120', 25.2, 'fiAirfield', 'REQ_AUTHORISATION', 120, ''),
    fiZone('FI-D50', 25.4, 'fiSensitive', 'PROHIBITED', 50, 'x'),
    fiZone('FI-OPEN', 25.6, 'fiPermissive', 'NO_RESTRICTION', 0, ''),
  ]));
  const isZone = (id, lon, group, restriction, official) => ({
    identifier: id, country: 'ISL', name: id, type: 'COMMON', restriction, message: `Text ${id}`,
    zoneAuthority: [{ name: 'Samgöngustofa', siteURL: 'https://island.is/dronakort' }],
    geometry: [{ uomDimensions: 'M', lowerLimit: 0, lowerVerticalReference: 'AGL',
      horizontalProjection: { type: 'Polygon', coordinates: sq(lon, 64) } }],
    extendedProperties: { group, official } });
  writeFileSync(join(dir, 'uas-zones-is.json'), JSON.stringify([
    isZone('IS-AREA', -21.0, 'isArea', 'PROHIBITED', 'No drone flights allowed in this area.'),
    isZone('IS-AIR', -20.8, 'isAirfield', 'REQ_AUTHORISATION', ''),
  ]));
  const bgZone = (id, lon, group, restriction, upperText) => ({
    identifier: id, country: 'BGR', name: id, type: 'COMMON', restriction, message: `Text ${id}`,
    zoneAuthority: [{ name: 'CAA Bulgaria (ГД ГВА)', siteURL: 'https://uas.caa.bg/' }],
    geometry: [{ uomDimensions: 'M', lowerLimit: 0, lowerVerticalReference: 'AGL', ...(upperText ? {} : { upperLimit: 120, upperVerticalReference: 'AGL' }),
      horizontalProjection: { type: 'Polygon', coordinates: sq(lon, 42) } }],
    extendedProperties: { group, official: group === 'bgAuth' ? 'Само след разрешение.' : '', ...(upperText ? { upperText } : {}) } });
  writeFileSync(join(dir, 'uas-zones-bg.json'), JSON.stringify([
    bgZone('BG-AUTH', 23.0, 'bgAuth', 'PROHIBITED'),
    bgZone('BG-ATC', 23.2, 'bgAtc', 'CONDITIONAL', 'FL105'),
  ]));
  process.env.SKYCHECK_DATA_DIR = dir;
  fn = require('../netlify/functions/zones-ed269.js');
  fn._test.resetCache();
});

test('unbekanntes oder fehlendes Land → 400', async () => {
  assert.equal((await call({ country: 'xx', lat: '1', lon: '1' })).status, 400);
  assert.equal((await call({ lat: '1', lon: '1' })).status, 400);
  assert.equal((await call({ country: '../at', lat: '1', lon: '1' })).status, 400);
});

test('fehlende oder unsinnige Koordinaten → 400', async () => {
  assert.equal((await call({ country: 'lu' })).status, 400);
  assert.equal((await call({ country: 'lu', lat: 'abc', lon: '6' })).status, 400);
  assert.equal((await call({ country: 'lu', lat: '95', lon: '6' })).status, 400);
});

test('Punkt im Polygon trifft; Form und Namenswahl (name vor message)', async () => {
  const r = await call({ country: 'lu', lat: '49.875', lon: '6.165', radius: '100' });
  assert.equal(r.status, 200);
  assert.equal(r.body.country, 'LU');
  const z = r.body.zones.find(x => x.name === 'EL-UAS-S16');
  assert.ok(z, 'Zone gefunden, Name = name-Feld (nicht der message-Langtext)');
  assert.equal(z.type, 'REQ_AUTHORISATION');
  assert.equal(z.color, '#f59e0b');
  assert.equal(z.lower, 'GND');
  assert.equal(z.upper, '120 m AGL');
  assert.equal(z.legal, 'Armée Luxembourgeoise');
  assert.equal(z.legalUrl, '');
  assert.equal(z.desc, 'Please consult https://g-o.lu/uas');
  assert.equal(z.geometry[0].type, 'Polygon');
  assert.ok(!('info' in z));
  assert.equal(r.headers['Access-Control-Allow-Origin'], '*');
});

test('Punkt in der Bounding-Box, aber außerhalb der Fläche und des Radius → kein Treffer', async () => {
  // Hardangervidda-Fixture ist L-förmig; (60.8, 7.8) liegt in der leeren Ecke der Bounding-Box.
  const r = await call({ country: 'no', lat: '60.8', lon: '7.8', radius: '100' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.zones, []);
});

test('Punkt knapp außerhalb, aber innerhalb des Suchradius → Treffer', async () => {
  // 60.2005 liegt ~55 m nördlich der Kante lat 60.2 (zwischen lon 7.2 und 8.0).
  const near = await call({ country: 'no', lat: '60.2005', lon: '7.6', radius: '100' });
  assert.equal(near.body.zones.length, 1);
  const far = await call({ country: 'no', lat: '60.2005', lon: '7.6', radius: '20' });
  assert.equal(far.body.zones.length, 0);
});

test('Punkt im Loch eines Polygons → kein Treffer, außer der Lochrand liegt im Radius', async () => {
  const inHole = await call({ country: 'lu', lat: '49.55', lon: '5.95', radius: '100' });
  assert.ok(!inHole.body.zones.some(z => z.name === 'Holed zone'));
  const nearEdge = await call({ country: 'lu', lat: '49.5305', lon: '5.95', radius: '100' });
  assert.ok(nearEdge.body.zones.some(z => z.name === 'Holed zone'));
});

test('Kreis-Geometrie: Treffer innerhalb Radius + Suchradius, Höhe in ft', async () => {
  const hit = await call({ country: 'lu', lat: '49.905', lon: '6.5', radius: '100' }); // ~556 m vom Zentrum
  const z = hit.body.zones.find(x => x.name === 'Circle zone');
  assert.ok(z);
  assert.equal(z.upper, '400 ft AMSL');
  assert.deepEqual(z.geometry[0], { type: 'Circle', center: [6.5, 49.9], radius: 500 });
  const miss = await call({ country: 'lu', lat: '49.91', lon: '6.5', radius: '100' }); // ~1113 m
  assert.ok(!miss.body.zones.some(x => x.name === 'Circle zone'));
});

test('Radius wird auf 1…5000 m begrenzt', async () => {
  const neg = await call({ country: 'no', lat: '60.2005', lon: '7.6', radius: '-5' });
  assert.equal(neg.status, 200);
  assert.equal(neg.body.zones.length, 0);
  // 60.8/7.8 liegt ~33 km von der nächsten Kante: auch radius=999999 darf nicht treffen.
  const huge = await call({ country: 'no', lat: '60.8', lon: '7.8', radius: '999999' });
  assert.equal(huge.body.zones.length, 0);
});

test('EE: lokalisierte Meldung nach lang, Fallback en; NO_RESTRICTION ist eine gewöhnliche blaue Zone', async () => {
  const et = await call({ country: 'ee', lat: '59.405', lon: '24.705', lang: 'et' });
  assert.equal(et.body.zones[0].desc, 'Lennud kõrgemal kui 50 meetrit vajavad luba.');
  const de = await call({ country: 'ee', lat: '59.405', lon: '24.705', lang: 'de' });
  assert.equal(de.body.zones[0].desc, 'Operations higher than 50 metres require authorisation.');
  assert.equal(de.body.zones[0].lower, '51 m AGL');
  assert.equal(de.body.zones[0].legalUrl, 'https://transpordiamet.ee/en/flying');
  const free = await call({ country: 'ee', lat: '58.505', lon: '26.005' });
  assert.ok(!('info' in free.body.zones[0]));
  assert.equal(free.body.zones[0].type, 'NO_RESTRICTION');
  assert.equal(free.body.zones[0].color, '#3b82f6');
});

test('NO_RESTRICTION zählt als einschränkend: Reihenfolge bleibt die der Daten', async () => {
  const dir = process.env.SKYCHECK_DATA_DIR;
  const mk = (id, restriction) => ({ identifier: id, name: id, restriction, geometry: [{
    horizontalProjection: { type: 'Polygon', coordinates: [[[24, 59], [24.1, 59], [24.1, 59.1], [24, 59.1], [24, 59]]] } }] });
  writeFileSync(join(dir, 'uas-zones-ee.json'), JSON.stringify([mk('A', 'NO_RESTRICTION'), mk('B', 'PROHIBITED')]));
  fn._test.resetCache();
  const r = await call({ country: 'ee', lat: '59.05', lon: '24.05' });
  assert.deepEqual(r.body.zones.map(z => z.name), ['A', 'B']);
});

test('all=1 liefert alle Zonen in schlanker Form', async () => {
  const r = await call({ country: 'no', all: '1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.all, true);
  assert.equal(r.body.zones.length, 2);
  assert.deepEqual(Object.keys(r.body.zones[0]).sort(), ['color', 'geometry', 'name', 'type']);
  assert.match(r.headers['Cache-Control'], /max-age=3600/);
});

test('unlesbare/korrupte Datendatei → 500', async () => {
  const keep = process.env.SKYCHECK_DATA_DIR;
  try {
    const bad = mkdtempSync(join(tmpdir(), 'corrupt-'));
    writeFileSync(join(bad, 'uas-zones-lu.json'), '{not json');
    process.env.SKYCHECK_DATA_DIR = bad;
    fn._test.resetCache();
    const r = await call({ country: 'lu', lat: '49.6', lon: '6.1' });
    assert.equal(r.status, 500);
  } finally {
    process.env.SKYCHECK_DATA_DIR = keep;
    fn._test.resetCache();
  }
});

// ── Inaktive Zonen (abgelaufene Aktivierungsfenster) ───────────────────────
const WINDOW = { startDateTime: '2026-10-07T09:40:00+02:00', endDateTime: '2026-10-07T19:00:00+02:00', permanent: 'NO' };
const mkZone = (id, restriction, applicability, extra = {}) => ({
  identifier: id, name: id, restriction, ...(applicability ? { applicability } : {}), ...extra,
  geometry: [{ horizontalProjection: { type: 'Polygon',
    coordinates: [[[24, 59], [24.1, 59], [24.1, 59.1], [24, 59.1], [24, 59]]] } }],
});
const useEeZones = (zones) => {
  writeFileSync(join(process.env.SKYCHECK_DATA_DIR, 'uas-zones-ee.json'), JSON.stringify(zones));
  fn._test.resetCache();
};
const at = (iso) => fn._test.setNow(Date.parse(iso));
const Q = { country: 'ee', lat: '59.05', lon: '24.05' };

test('abgelaufenes Aktivierungsfenster → inactive, grau, Hinweis mit Enddatum', async () => {
  try {
    useEeZones([mkZone('T1', 'PROHIBITED', [WINDOW], { message: 'Drone ban.' })]);
    at('2026-10-09T12:00:00Z');
    const z = (await call(Q)).body.zones[0];
    assert.equal(z.inactive, true);
    assert.equal(z.type, 'TEMPORARY_INACTIVE');
    assert.equal(z.color, '#64748b');
    assert.ok(z.desc.startsWith('Activation window ended 2026-10-07. May be reactivated — check the official source.'));
    assert.ok(z.desc.endsWith(' Drone ban.'));
    assert.ok(!('info' in z));
  } finally { fn._test.setNow(null); }
});

test('innerhalb des Aktivierungsfensters → nicht inactive, Originaltyp', async () => {
  try {
    useEeZones([mkZone('T1', 'PROHIBITED', [WINDOW])]);
    at('2026-10-07T10:00:00Z');
    const z = (await call(Q)).body.zones[0];
    assert.ok(!('inactive' in z));
    assert.equal(z.type, 'PROHIBITED');
    assert.equal(z.color, '#ef4444');
  } finally { fn._test.setNow(null); }
});

test('ein vergangenes und ein künftiges Fenster → inactive (Regel seit v118: noch nicht begonnen zählt wie beendet)', async () => {
  try {
    const future = { startDateTime: '2026-11-01T00:00:00Z', endDateTime: '2026-11-02T00:00:00Z', permanent: 'NO' };
    useEeZones([mkZone('T1', 'PROHIBITED', [WINDOW, future])]);
    at('2026-10-09T12:00:00Z');
    const z = (await call(Q)).body.zones[0];
    assert.equal(z.inactive, true);
    assert.equal(z.type, 'TEMPORARY_INACTIVE');
  } finally { fn._test.setNow(null); }
});

test('Fenster ohne oder mit unlesbarem Ende → nicht inactive', async () => {
  try {
    useEeZones([mkZone('N1', 'PROHIBITED', [{ permanent: 'YES' }]),
      mkZone('N2', 'PROHIBITED', [WINDOW, { endDateTime: 'kaputt' }]),
      mkZone('N3', 'PROHIBITED', [])]);
    at('2026-10-09T12:00:00Z');
    const zs = (await call(Q)).body.zones;
    assert.equal(zs.length, 3);
    assert.ok(zs.every(z => !z.inactive && z.type === 'PROHIBITED'));
  } finally { fn._test.setNow(null); }
});

test('LU-Fixture SPECI16 (Fenster 2023–2031) ist am 2026-10-09 nicht inactive', async () => {
  try {
    at('2026-10-09T12:00:00Z');
    const z = (await call({ country: 'lu', lat: '49.875', lon: '6.165', radius: '100' }))
      .body.zones.find(x => x.name === 'EL-UAS-S16');
    assert.ok(z);
    assert.ok(!('inactive' in z));
    assert.equal(z.type, 'REQ_AUTHORISATION');
  } finally { fn._test.setNow(null); }
});

test('Reihenfolge: einschränkend (inkl. NO_RESTRICTION) → inaktiv', async () => {
  try {
    useEeZones([mkZone('OLD', 'PROHIBITED', [WINDOW]), mkZone('FREE', 'NO_RESTRICTION'), mkZone('LIVE', 'REQ_AUTHORISATION')]);
    at('2026-10-09T12:00:00Z');
    assert.deepEqual((await call(Q)).body.zones.map(z => z.name), ['FREE', 'LIVE', 'OLD']);
  } finally { fn._test.setNow(null); }
});

test('inaktive NO_RESTRICTION-Zone ist inaktiv und grau', async () => {
  try {
    useEeZones([mkZone('OLDFREE', 'NO_RESTRICTION', [WINDOW])]);
    at('2026-10-09T12:00:00Z');
    const z = (await call(Q)).body.zones[0];
    assert.equal(z.inactive, true);
    assert.equal(z.type, 'TEMPORARY_INACTIVE');
    assert.equal(z.color, '#64748b');
    assert.ok(!('info' in z));
  } finally { fn._test.setNow(null); }
});

test('EE: realistische NO_RESTRICTION-Genehmigungszone (EER44FAUNA) ist gewöhnlich, blau und vor inaktiven', async () => {
  try {
    useEeZones([
      mkZone('OLD', 'PROHIBITED', [WINDOW]),
      mkZone('EER44FAUNA', 'NO_RESTRICTION', undefined, { reason: ['Nature'],
        message: 'Permission from the Estonian Environmental Board required' }),
    ]);
    at('2026-10-09T12:00:00Z');
    const zs = (await call(Q)).body.zones;
    assert.deepEqual(zs.map(z => z.name), ['EER44FAUNA', 'OLD']);
    assert.ok(!('info' in zs[0]));
    assert.equal(zs[0].type, 'NO_RESTRICTION');
    assert.equal(zs[0].color, '#3b82f6');
    assert.equal(zs[0].desc, 'Permission from the Estonian Environmental Board required');
  } finally { fn._test.setNow(null); }
});

test('all=1 liefert die inaktive Zone mit inactive:true und grauer Farbe', async () => {
  try {
    useEeZones([mkZone('T1', 'PROHIBITED', [WINDOW])]);
    at('2026-10-09T12:00:00Z');
    const r = await call({ country: 'ee', all: '1' });
    assert.equal(r.body.zones[0].inactive, true);
    assert.equal(r.body.zones[0].color, '#64748b');
    assert.equal(r.body.zones[0].type, 'TEMPORARY_INACTIVE');
  } finally { fn._test.setNow(null); }
});

// ── Schweden und Belgien ───────────────────────────────────────────────────
test('SE: Punkt an der Ecke einer RSTA-Zone trifft; Form, Höhen in ft, Behörde', async () => {
  try {
    at('2026-10-09T12:00:00Z');
    const r = await call({ country: 'se', lat: '60.3867', lon: '18.175', radius: '100' });
    assert.equal(r.status, 200);
    assert.equal(r.body.country, 'SE');
    const z = r.body.zones.find(x => x.name === 'ES R107 FORSMARK');
    assert.ok(z);
    assert.equal(z.type, 'PROHIBITED');
    assert.equal(z.color, '#ef4444');
    assert.equal(z.lower, 'GND');
    assert.equal(z.upper, '2000 ft AMSL');
    assert.match(z.legal, /LFV/);
    assert.match(z.legalUrl, /^https:\/\/dronechart\.lfv\.se/);
  } finally { fn._test.setNow(null); }
});

test('SE: echter Snapshot — ES R21 (Genehmigung nur per NOTAM/AIP SUP) ist gelb, nicht rot', async () => {
  const snap = readFileSync(new URL('../data/uas-zones-se.json', import.meta.url), 'utf8');
  const ring = JSON.parse(snap).find(x => x.name.startsWith('ES R21 ')).geometry[0].horizontalProjection.coordinates[0];
  const lon = ring.reduce((a, c) => a + c[0], 0) / ring.length;          // Eckenmittel liegt im (nahezu konvexen) Polygon
  const lat = ring.reduce((a, c) => a + c[1], 0) / ring.length;
  const prev = process.env.SKYCHECK_DATA_DIR;
  const dir = mkdtempSync(join(tmpdir(), 'ed269-real-'));
  writeFileSync(join(dir, 'uas-zones-se.json'), snap);
  process.env.SKYCHECK_DATA_DIR = dir; fn._test.resetCache();
  try {
    at('2026-10-09T12:00:00Z');
    const r = await call({ country: 'se', lat: String(lat), lon: String(lon), radius: '5' });
    const z = r.body.zones.find(x => x.name === 'ES R21 SOUTHERN PART OF THE STOCKHOLM ARCHIPELAGO');
    assert.ok(z, 'Punkt im Polygon trifft ES R21');
    assert.equal(z.type, 'REQ_AUTHORISATION');
    assert.notEqual(z.color, '#ef4444');
  } finally { fn._test.setNow(null); process.env.SKYCHECK_DATA_DIR = prev; fn._test.resetCache(); }
});

test('SE: Kreis-Zone aus ED-318 (Point + extent) trifft im Radius, nicht außerhalb', async () => {
  try {
    at('2026-10-09T12:00:00Z');
    const hit = await call({ country: 'se', lat: '63.8545', lon: '20.0511', radius: '100' }); // ~250 m vom Zentrum
    const z = hit.body.zones.find(x => x.name === 'Stornorrforsen hydro power plant');
    assert.ok(z);
    assert.deepEqual(z.geometry[0], { type: 'Circle', center: [20.05111, 63.85222], radius: 500 });
    assert.ok(!('inactive' in z));
    const miss = await call({ country: 'se', lat: '63.8650', lon: '20.0511', radius: '100' }); // ~1,4 km
    assert.ok(!miss.body.zones.some(x => x.name === 'Stornorrforsen hydro power plant'));
  } finally { fn._test.setNow(null); }
});

test('SE: all=1 liefert alle Zonen schlank', async () => {
  const r = await call({ country: 'se', all: '1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.country, 'SE');
  assert.equal(r.body.zones.length, 16);
  assert.ok(r.body.zones.every(z => ['color', 'geometry', 'name', 'type'].every(k => k in z)));
});

test('BE: Punkt trifft; Beschreibung aus den Daten, Höhen in m AGL', async () => {
  const r = await call({ country: 'be', lat: '51.2537', lon: '3.3704', radius: '100' });
  assert.equal(r.status, 200);
  assert.equal(r.body.country, 'BE');
  const z = r.body.zones.find(x => x.name === 'Plain text name');
  assert.ok(z);
  assert.equal(z.desc, 'Plain description');
  assert.equal(z.type, 'CONDITIONAL');
  assert.equal(z.lower, 'GND');
  assert.equal(z.upper, '80 m AGL');
});

test('BE: ohne Beschreibung → lesbarer Zonenart-Code als Beschreibung (Unterstrich → Leerzeichen)', async () => {
  const r = await call({ country: 'be', lat: '51.2537', lon: '3.3704', radius: '100' });
  const z = r.body.zones.find(x => x.name === 'EBMH - MALDEGEM - Huysman (UGZ)');
  assert.ok(z);
  assert.equal(z.desc, 'CIV HELISTRIP');
});

test('Beschreibung bleibt unverändert, wenn vorhanden oder kein typeCode da ist', async () => {
  try {
    useEeZones([mkZone('A', 'PROHIBITED', undefined, { message: 'Text.', typeCode: 'CIV_PORT' }),
      mkZone('B', 'PROHIBITED')]);
    const zs = (await call(Q)).body.zones;
    assert.equal(zs.find(z => z.name === 'A').desc, 'Text.');
    assert.equal(zs.find(z => z.name === 'B').desc, '');
  } finally { fn._test.setNow(null); }
});

// ── Fenster, die noch nicht begonnen haben ─────────────────────────────────
const FUTURE = { startDateTime: '2026-11-01T00:00:00Z', endDateTime: '2026-11-02T00:00:00Z', permanent: 'NO' };

test('nur ein künftiges Fenster → inactive mit „Not yet active"-Hinweis und Startdatum', async () => {
  try {
    useEeZones([mkZone('F1', 'PROHIBITED', [FUTURE], { message: 'Drone ban.' })]);
    at('2026-10-09T12:00:00Z');
    const z = (await call(Q)).body.zones[0];
    assert.equal(z.inactive, true);
    assert.equal(z.type, 'TEMPORARY_INACTIVE');
    assert.equal(z.color, '#64748b');
    assert.equal(z.desc, 'Not yet active — starts 2026-11-01 00:00 UTC. May change — check the official source. Drone ban.');
  } finally { fn._test.setNow(null); }
});

test('künftiges Fenster ohne Beschreibung → Hinweis ohne Anhang', async () => {
  try {
    useEeZones([mkZone('F1', 'PROHIBITED', [FUTURE])]);
    at('2026-10-09T12:00:00Z');
    assert.equal((await call(Q)).body.zones[0].desc, 'Not yet active — starts 2026-11-01 00:00 UTC. May change — check the official source.');
  } finally { fn._test.setNow(null); }
});

test('ein beendetes und ein künftiges Fenster → inactive mit dem Zukunftshinweis', async () => {
  try {
    useEeZones([mkZone('F1', 'PROHIBITED', [WINDOW, FUTURE])]);
    at('2026-10-09T12:00:00Z');
    const z = (await call(Q)).body.zones[0];
    assert.equal(z.inactive, true);
    assert.ok(z.desc.startsWith('Not yet active — starts 2026-11-01 00:00 UTC.'));
  } finally { fn._test.setNow(null); }
});

test('mehrere künftige Fenster → frühester Start gewinnt', async () => {
  try {
    const later = { startDateTime: '2026-12-01T00:00:00Z', permanent: 'NO' };
    useEeZones([mkZone('F1', 'PROHIBITED', [later, FUTURE])]);
    at('2026-10-09T12:00:00Z');
    assert.ok((await call(Q)).body.zones[0].desc.startsWith('Not yet active — starts 2026-11-01 00:00 UTC.'));
  } finally { fn._test.setNow(null); }
});

// ── 24-Stunden-Regel (SOON_MS): bald beginnende Fenster gelten als laufend ──
test('Start in 23 h → aktiv; Start in 25 h → inaktiv mit Uhrzeit im Hinweis', async () => {
  try {
    at('2026-10-09T12:00:00Z');
    useEeZones([mkZone('S1', 'PROHIBITED', [{ startDateTime: '2026-10-10T11:00:00Z', endDateTime: '2026-10-11T00:00:00Z' }]),
      mkZone('S2', 'PROHIBITED', [{ startDateTime: '2026-10-10T13:00:00Z', endDateTime: '2026-10-11T00:00:00Z' }])]);
    const zs = (await call(Q)).body.zones;
    const a = zs.find(z => z.name === 'S1'), b = zs.find(z => z.name === 'S2');
    assert.ok(!('inactive' in a));
    assert.equal(a.type, 'PROHIBITED');
    assert.equal(b.inactive, true);
    assert.ok(b.desc.startsWith('Not yet active — starts 2026-10-10 13:00 UTC. May change'));
  } finally { fn._test.setNow(null); }
});

test('beendetes Fenster + Start in 2 h → aktiv', async () => {
  try {
    at('2026-10-09T12:00:00Z');
    useEeZones([mkZone('S1', 'PROHIBITED', [WINDOW, { startDateTime: '2026-10-09T14:00:00Z', endDateTime: '2026-10-09T18:00:00Z' }])]);
    const z = (await call(Q)).body.zones[0];
    assert.ok(!('inactive' in z));
    assert.equal(z.type, 'PROHIBITED');
  } finally { fn._test.setNow(null); }
});

test('ein laufendes und ein künftiges Fenster → aktiv', async () => {
  try {
    useEeZones([mkZone('F1', 'PROHIBITED', [WINDOW, FUTURE])]);
    at('2026-10-07T10:00:00Z'); // innerhalb von WINDOW
    const z = (await call(Q)).body.zones[0];
    assert.ok(!('inactive' in z));
    assert.equal(z.type, 'PROHIBITED');
  } finally { fn._test.setNow(null); }
});

test('Start in der Zukunft, Ende unlesbar oder fehlend → inactive (der Start entscheidet)', async () => {
  try {
    useEeZones([mkZone('F1', 'PROHIBITED', [{ startDateTime: '2026-11-01T00:00:00Z', endDateTime: 'kaputt' }]),
      mkZone('F2', 'PROHIBITED', [{ startDateTime: '2026-11-01T00:00:00Z', permanent: 'YES' }])]);
    at('2026-10-09T12:00:00Z');
    const zs = (await call(Q)).body.zones;
    assert.equal(zs.length, 2);
    assert.ok(zs.every(z => z.inactive === true && z.desc.startsWith('Not yet active — starts 2026-11-01 00:00 UTC.')));
  } finally { fn._test.setNow(null); }
});

test('Fenster mit unlesbarem Start und ohne Ende → aktiv; begonnenes Fenster ohne Ende → aktiv', async () => {
  try {
    useEeZones([mkZone('G1', 'PROHIBITED', [{ startDateTime: 'kaputt' }]),
      mkZone('G2', 'PROHIBITED', [{ startDateTime: '2026-10-01T00:00:00Z', permanent: 'YES' }])]);
    at('2026-10-09T12:00:00Z');
    const zs = (await call(Q)).body.zones;
    assert.ok(zs.every(z => !z.inactive && z.type === 'PROHIBITED'));
  } finally { fn._test.setNow(null); }
});

test('all=1 trägt inactive für eine Zone mit nur künftigem Fenster', async () => {
  try {
    useEeZones([mkZone('F1', 'PROHIBITED', [FUTURE])]);
    at('2026-10-09T12:00:00Z');
    const z = (await call({ country: 'ee', all: '1' })).body.zones[0];
    assert.equal(z.inactive, true);
    assert.equal(z.type, 'TEMPORARY_INACTIVE');
    assert.equal(z.color, '#64748b');
  } finally { fn._test.setNow(null); }
});

test('D1: Uhr springt zwischen zwei Lesungen über den Start eines Fensters → Antwort 200, kein Wurf', async () => {
  try {
    useEeZones([mkZone('S1', 'PROHIBITED', [{ startDateTime: '2026-10-09T12:00:00.500Z', endDateTime: '2026-10-10T00:00:00Z' }])]);
    const base = Date.parse('2026-10-09T12:00:00Z');
    let reads = 0;
    // erste Lesung vor dem Start (inaktiv), alle weiteren danach (aktiv)
    fn._test.setNow(() => base + (reads++ === 0 ? 0 : 5000));
    const r = await call(Q);
    assert.equal(r.status, 200);
    assert.equal(r.body.zones.length, 1);
  } finally { fn._test.setNow(null); }
});

// ── Niederlande (amtliche ED-318-Datei, Ministerie van IenW, CC0) ──────────────
const NL_NOW = '2026-12-17T12:00:00Z';
const nlCall = async (qs, iso = NL_NOW) => {
  at(iso);
  try { return await call({ country: 'nl', radius: '100', ...qs }); }
  finally { fn._test.setNow(null); }
};

test('NL: Punkt in Zone 1 liefert rote Zone und Zone 4', async () => {
  const r = await nlCall({ lat: '52.32', lon: '4.77' });
  assert.equal(r.status, 200);
  assert.equal(r.body.country, 'NL');
  const z1 = r.body.zones.find(z => z.name === 'CTR Zone 1 Schiphol');
  assert.equal(z1.type, 'PROHIBITED'); assert.equal(z1.color, '#ef4444');
  assert.equal(z1.upper, '120 m AGL'); assert.equal(z1.lower, 'GND');
  assert.ok(r.body.zones.some(z => z.name === 'CTR Zone 4 Schiphol' && z.type === 'CONDITIONAL'));
});

test('NL: Zone 2 liefert 2A und 2B mit ihren Höhenbändern', async () => {
  const r = await nlCall({ lat: '52.31', lon: '4.87' });
  const a = r.body.zones.find(z => z.name === 'CTR Zone 2A Schiphol');
  const b = r.body.zones.find(z => z.name === 'CTR Zone 2B Schiphol');
  assert.ok(a && b);
  assert.equal(a.lower, 'GND'); assert.equal(a.upper, '45 m AGL');
  assert.equal(b.lower, '45 m AGL'); assert.equal(b.upper, '120 m AGL');
});

test('NL: Zone 3 ist bedingt und trägt den korrigierten Text', async () => {
  const r = await nlCall({ lat: '52.41', lon: '4.91' });
  const z = r.body.zones.find(x => x.name === 'CTR Zone 3 Schiphol');
  assert.ok(z);
  assert.equal(z.type, 'CONDITIONAL');
  assert.ok(z.desc.startsWith('Open and Specific'), z.desc);
});

test('NL: Sprache ohne eigenen Text fällt auf Englisch', async () => {
  const q = { lat: '52.32', lon: '4.77' };
  const desc = async lang => (await nlCall({ ...q, lang })).body.zones.find(z => z.name === 'CTR Zone 1 Schiphol').desc;
  const en = await desc('en');
  assert.ok(en);
  assert.equal(await desc('de'), en);
  assert.equal(await desc('pl'), en);
  const nl = await desc('nl');
  assert.ok(nl && nl !== en);
});

test('NL: Gedenktag-Gebiet ist außerhalb des 4. Mai inaktiv, am 4. Mai rot', async () => {
  const q = { lat: '52.3731', lon: '4.8932' };
  const off = (await nlCall(q)).body.zones.find(z => z.name.startsWith('Verboden gebied tijdens Dodenherdenking'));
  assert.equal(off.inactive, true);
  assert.equal(off.type, 'TEMPORARY_INACTIVE');
  assert.ok(off.desc.startsWith('Not yet active — starts 2027-05-03 22:00 UTC'), off.desc);
  const on = (await nlCall(q, '2027-05-03T10:00:00Z')).body.zones.find(z => z.name.startsWith('Verboden gebied tijdens Dodenherdenking'));
  assert.equal(on.type, 'PROHIBITED');
  assert.ok(!on.inactive);
});

test('NL: all=1 enthält Zone 4 nicht, die übrigen schon', async () => {
  const r = await nlCall({ all: '1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.zones.length, 10);
  assert.ok(!r.body.zones.some(z => z.name === 'CTR Zone 4 Schiphol'));
});

test('all=1 anderer Länder bleibt vollständig', async () => {
  const snap = JSON.parse(readFileSync(join(process.env.SKYCHECK_DATA_DIR, 'uas-zones-se.json'), 'utf8'));
  const r = await call({ country: 'se', all: '1' });
  assert.equal(r.body.zones.length, snap.length);
});

// ── RO ─────────────────────────────────────────────────────────────────────
const roAt = async lon => (await call({ country: 'ro', lat: '45.05', lon: String(lon), radius: '10' })).body;
test('RO: Zonenart, Farbe, Gruppe, Kontakt, Höhen aus den Textfeldern', async () => {
  const r = await roAt(25.45);
  assert.equal(r.country, 'RO');
  const z = r.zones.find(x => x.name === 'RO-RES');
  assert.equal(z.type, 'PROHIBITED');
  assert.equal(z.color, '#ef4444');
  assert.equal(z.group, 'restricted');
  assert.equal(z.contact, 'Kontakt RO-RES');
  assert.equal(z.lower, 'GND');
  assert.equal(z.upper, 'BY NOTAM');
  const c = (await roAt(25.05)).zones.find(x => x.name === 'RO-CTR');
  assert.equal(c.type, 'REQ_AUTHORISATION');
  assert.equal(c.group, 'ctr');
  assert.equal(c.upper, '120M AGL');
  assert.equal('contact' in c, false, 'leerer Kontakt entfällt');
  const n = (await roAt(25.25)).zones.find(x => x.name === 'RO-NOTAM');
  assert.equal(n.type, 'CONDITIONAL');
  assert.equal(n.group, 'notam');
  assert.equal(n.lower, 'GND', 'ohne Textfeld wie bisher');
  assert.equal(n.upper, '394 m AGL');
  assert.equal((await roAt(25.65)).zones.find(x => x.name === 'RO-NOACC').group, 'noaccess');
});
test('RO: Zone ohne Textfelder/Gruppe in anderen Ländern bekommt kein group', async () => {
  const r = await call({ country: 'lu', lat: '49.875', lon: '6.165', radius: '100' });
  assert.ok(r.body.zones.every(z => !('group' in z) && !('contact' in z)));
});
test('RO: all=1 behält nur Volumen ab Boden (0, AGL)', async () => {
  const r = await call({ country: 'ro', all: '1' });
  const names = r.body.zones.map(z => z.name).sort();
  assert.deepEqual(names, ['RO-CTR', 'RO-NOACC', 'RO-NOTAM', 'RO-RES']);
  assert.ok(r.body.zones.every(z => !('group' in z) && z.geometry.length === 1));
});
test('RO: Punktabfrage liefert auch Zonen über Boden, obwohl sie im Overlay fehlen', async () => {
  const overlay = (await call({ country: 'ro', all: '1' })).body.zones.map(z => z.name);
  for (const [lon, name] of [[26.25, 'RO-120FT'], [25.85, 'RO-HIGH']]) {
    assert.ok(!overlay.includes(name), `${name} nicht im Overlay`);
    const hit = (await roAt(lon)).zones.map(z => z.name);
    assert.ok(hit.includes(name), `${name} in der Punktantwort`);
  }
});
test('RO: NL-Overlay-Regel bleibt (Meterschwelle 120)', async () => {
  const r = await call({ country: 'nl', all: '1' });
  assert.ok(r.body.zones.every(z => z.geometry.length > 0));
});

// ── FI ─────────────────────────────────────────────────────────────────────
const fiAt = async lon => (await call({ country: 'fi', lat: '62.05', lon: String(lon), radius: '10' })).body;
test('FI: Land, Gruppe und amtlicher Text werden durchgereicht, leerer Text entfällt', async () => {
  const r = await fiAt(25.05);
  assert.equal(r.country, 'FI');
  const z = r.zones.find(x => x.name === 'FI-LOW');
  assert.equal(z.group, 'fiAirfield');
  assert.equal(z.official, 'Lupa tornilta');
  const d = (await fiAt(25.25)).zones.find(x => x.name === 'FI-D120');
  assert.equal(d.group, 'fiAirfield');
  assert.equal('official' in d, false, 'leerer official entfällt');
  assert.equal((await fiAt(25.65)).zones.find(x => x.name === 'FI-OPEN').group, 'fiPermissive');
});
test('FI: all=1 lässt Volumen ab 120 m weg, die Punktabfrage behält sie', async () => {
  const r = await call({ country: 'fi', all: '1' });
  assert.deepEqual(r.body.zones.map(z => z.name).sort(), ['FI-D50', 'FI-LOW', 'FI-OPEN']);
  assert.ok((await fiAt(25.25)).zones.some(z => z.name === 'FI-D120'));
});
test('official erscheint nur bei Ländern, die es liefern', async () => {
  const r = await call({ country: 'lu', lat: '49.875', lon: '6.165', radius: '100' });
  assert.ok(r.body.zones.every(z => !('official' in z)));
});

// ── IS ─────────────────────────────────────────────────────────────────────
const isAt = async lon => (await call({ country: 'is', lat: '64.05', lon: String(lon), radius: '10' })).body;
test('IS: Land, Gruppe und amtlicher Text werden durchgereicht, leerer Text entfällt', async () => {
  const r = await isAt(-20.95);
  assert.equal(r.country, 'IS');
  const z = r.zones.find(x => x.name === 'IS-AREA');
  assert.equal(z.group, 'isArea');
  assert.equal(z.official, 'No drone flights allowed in this area.');
  const a = (await isAt(-20.75)).zones.find(x => x.name === 'IS-AIR');
  assert.equal(a.group, 'isAirfield');
  assert.equal('official' in a, false);
});
test('IS: all=1 liefert beide Zonen (alle ab Boden)', async () => {
  const r = await call({ country: 'is', all: '1' });
  assert.deepEqual(r.body.zones.map(z => z.name).sort(), ['IS-AIR', 'IS-AREA']);
});

// ── BG: Kreis-Zone (Punktgeometrie) ───────────────────────────────────────
test('BG: Kreis-Zone wird bei 50 m Abstand und 100 m Suchradius getroffen, bei 500 m nicht', async () => {
  const fs = require('node:fs');
  const dir = process.env.SKYCHECK_DATA_DIR;
  const file = require('node:path').join(dir, 'uas-zones-bg.json');
  const zones = JSON.parse(fs.readFileSync(file, 'utf8'));
  zones.push({ identifier: 'BG-CIRCLE', country: 'BGR', name: 'BG-CIRCLE', type: 'COMMON', restriction: 'PROHIBITED', message: 'x',
    zoneAuthority: [{ name: 'CAA', siteURL: 'https://uas.caa.bg/' }],
    geometry: [{ uomDimensions: 'M', lowerLimit: 0, upperLimit: 120, lowerVerticalReference: 'AGL', upperVerticalReference: 'AGL',
      horizontalProjection: { type: 'Circle', center: [24.5, 43.0], radius: 25 } }],
    extendedProperties: { group: 'bgAuth', official: '', pointGeometry: true } });
  fs.writeFileSync(file, JSON.stringify(zones));
  fn._test.resetCache();
  const at = async dLat => (await call({ country: 'bg', lat: String(43.0 + dLat), lon: '24.5', radius: '100' })).body.zones.map(z => z.name);
  assert.ok((await at(50 / 111320)).includes('BG-CIRCLE'));
  const hit = (await call({ country: 'bg', lat: String(43.0 + 50 / 111320), lon: '24.5', radius: '100' })).body.zones.find(z => z.name === 'BG-CIRCLE');
  assert.equal(hit.pointGeometry, true);
  assert.equal('pointGeometry' in (await call({ country: 'bg', lat: '42.05', lon: '23.05', radius: '10' })).body.zones[0], false);
  assert.ok(!(await at(500 / 111320)).includes('BG-CIRCLE'));
});
