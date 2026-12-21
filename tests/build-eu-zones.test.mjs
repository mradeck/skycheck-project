import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { buildZones, buildZonesFromDir, buildSeZones, SI_LAYERS, buildSkZones, findSkZipUrl } from '../scripts/build-eu-zones.mjs';
import { LU_RAW, NO_RAW, EE_RAW, SE_RAW, BE_RAW } from './fixtures/zones.mjs';

const SCRIPT = new URL('../scripts/build-eu-zones.mjs', import.meta.url).pathname;

test('LU: BOM wird entfernt, features-Wrapper aufgelöst, Zone ohne Geometrie verworfen', () => {
  const z = buildZones('lu', LU_RAW, { min: 1 });
  assert.equal(z.length, 2);
  assert.deepEqual(z.map(x => x.identifier), ['SPECI16', 'P1']);
});

test('LU: befristete applicability wird NICHT gefiltert (nur NO filtert)', () => {
  const z = buildZones('lu', LU_RAW, { min: 1 });
  assert.ok(z.some(x => x.identifier === 'SPECI16'));
});

test('Koordinaten werden auf 5 Nachkommastellen gerundet', () => {
  const z = buildZones('lu', LU_RAW, { min: 1 });
  const p = z[0].geometry[0].horizontalProjection.coordinates[0][0];
  assert.deepEqual(p, [6.15976, 49.87169]);
});

test('aufeinanderfolgende identische Punkte fallen weg, Ring bleibt geschlossen', () => {
  const raw = JSON.stringify([{ identifier: 'D', name: 'D', restriction: 'PROHIBITED', geometry: [{
    horizontalProjection: { type: 'Polygon', coordinates: [[
      [6, 49], [6.000001, 49.000001], [6.1, 49], [6.1, 49.1], [6, 49.1], [6, 49]]] } }] }]);
  const ring = buildZones('lu', raw, { min: 1 })[0].geometry[0].horizontalProjection.coordinates[0];
  assert.equal(ring.length, 5);
  assert.deepEqual(ring[0], ring[ring.length - 1]);
});

test('NO: befristete Zone fällt weg, dauerhafte bleiben', () => {
  const z = buildZones('no', NO_RAW, { min: 1 });
  assert.deepEqual(z.map(x => x.identifier), ['666927C', 'NAT1']);
});

test('EE: Feature → Zone, geometry als Array, reason als Array, Darstellungsfelder weg, hidden verworfen', () => {
  const z = buildZones('ee', EE_RAW, { min: 1 });
  assert.deepEqual(z.map(x => x.identifier), ['EEGZ24S', 'FREE1']);
  const a = z[0];
  assert.ok(Array.isArray(a.geometry) && a.geometry.length === 1);
  assert.equal(a.geometry[0].horizontalProjection.type, 'Polygon');
  assert.deepEqual(a.reason, ['Air traffic']);
  for (const k of ['strokeColor', 'fillColor', 'hidden', 'metaData', 'lower', 'lowerMeters',
    'upper', 'upperMeters', 'airspacetype', 'airspaceclass']) assert.ok(!(k in a), k);
  assert.equal(a.extendedProperties.localizedMessages.length, 2);
});

test('Mindestanzahl: zu wenige Zonen → Fehler', () => {
  assert.throws(() => buildZones('no', NO_RAW, { min: 500 }), /zu wenige Zonen/);
});

test('Standard-Mindestwerte greifen ohne opts', () => {
  assert.throws(() => buildZones('lu', LU_RAW), /zu wenige Zonen/);
});

test('kaputtes JSON und unbekanntes Land → Fehler', () => {
  assert.throws(() => buildZones('lu', '<html>Service unavailable</html>'));
  assert.throws(() => buildZones('xx', '[]'), /unbekanntes Land/);
});

test('CLI: schreibt Ausgabe + .version (SHA-256), Fehlerfall lässt Zieldatei unberührt', () => {
  const dir = mkdtempSync(join(tmpdir(), 'euz-'));
  const inp = join(dir, 'in.json'); const out = join(dir, 'uas-zones-lu.json');
  writeFileSync(inp, LU_RAW);
  execFileSync('node', [SCRIPT, 'lu', inp, out, '--min', '1']);
  const body = readFileSync(out);
  assert.equal(JSON.parse(body).length, 2);
  assert.equal(readFileSync(join(dir, 'uas-zones-lu.version'), 'utf8').trim(),
    createHash('sha256').update(body).digest('hex'));

  writeFileSync(inp, '[]');
  assert.throws(() => execFileSync('node', [SCRIPT, 'lu', inp, out, '--min', '1'], { stdio: 'pipe' }));
  assert.equal(JSON.parse(readFileSync(out)).length, 2, 'alter Snapshot bleibt');
  assert.ok(existsSync(out));
});

// ───────────────────────── Schweden ─────────────────────────
const SE_FILE_NAMES = { RSTA: 'RSTA.json', DNGA: 'DNGA.json', ATZ: 'ATZ.json', TIZ: 'TIZ.json',
  CTR: 'CTR.json', HKP1K: 'HKP1K.json', RWY5K: 'RWY5K.json', ED318: 'uas_zones_ED318.json' };
function seDir(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'se-'));
  for (const [k, f] of Object.entries(SE_FILE_NAMES)) {
    if (overrides[k] === null) continue;                       // Datei fehlt
    writeFileSync(join(dir, f), overrides[k] !== undefined ? overrides[k] : SE_RAW[k]);
  }
  return dir;
}
const seZones = () => buildZonesFromDir('se', seDir(), { min: 1 });
const byId = (zs, id) => zs.find(z => z.identifier === id);
const layerOf = (zs, l) => zs.filter(z => z.typeCode === l);

test('SE: Gesamtzahl und eindeutige, stabile Kennungen SE-<Layer>-<Schlüssel>', () => {
  const z = seZones();
  assert.equal(z.length, 16);                                  // 1+3+1+2+2+2+2+3
  assert.equal(new Set(z.map(x => x.identifier)).size, z.length);
  assert.ok(z.every(x => /^SE-[A-Z0-9]+-\S+$/.test(x.identifier)));
  assert.ok(z.every(x => x.country === 'SWE'));
  assert.deepEqual(z[0].zoneAuthority, [{ name: 'LFV / Transportstyrelsen (CC BY 4.0)', siteURL: 'https://dronechart.lfv.se/' }]);
});

test('SE RSTA: nur LOWER === GND, PROHIBITED, Name = LOCATION, Beschreibung = COMMENT_2', () => {
  const r = layerOf(seZones(), 'RSTA');
  assert.equal(r.length, 1);                                   // ES R129 (400), R210 (FL 95), R204A (3000) fallen weg
  assert.equal(r[0].restriction, 'PROHIBITED');
  assert.equal(r[0].name, 'ES R107 FORSMARK');
  assert.match(r[0].message, /^Kärnkraftverk\./);
  assert.equal(r[0].identifier, 'SE-RSTA-ES_R107');
});

// RSTA mit Genehmigungspflicht nur per NOTAM/AIP SUP bleibt gelb (REQ_AUTHORISATION), alle anderen rot.
const rstaWith = (comment) => {
  const d = JSON.parse(SE_RAW.RSTA); d.features[0].properties.COMMENT_2 = comment;
  return layerOf(buildSe({ RSTA: JSON.stringify(d) }), 'RSTA').find(x => x.identifier === 'SE-RSTA-ES_R107').restriction;
};
test('SE RSTA: schwedischer NOTAM/AIP-SUP-Satz → REQ_AUTHORISATION', () => {
  assert.equal(rstaWith('Tillstånd krävs endast när så tillkännages genom NOTAM eller AIP SUP.\n\nPermission required only when so is promulgated by NOTAM or AIP SUP.'), 'REQ_AUTHORISATION');
});
test('SE RSTA: englischer NOTAM/AIP-SUP-Satz, andere Schreibweise und Zeilenumbrüche → REQ_AUTHORISATION', () => {
  assert.equal(rstaWith('Military area.\nPERMISSION REQUIRED ONLY\n  WHEN   SO IS\nPROMULGATED BY notam or AIP SUP.'), 'REQ_AUTHORISATION');
});
test('SE RSTA: anderer Text mit NOTAM-Erwähnung → PROHIBITED', () => {
  assert.equal(rstaWith('Militär verksamhet. Tillstånd kan erhållas från STOCKHOLM ACC. Aktiveras genom NOTAM.'), 'PROHIBITED');
});
test('SE RSTA: leeres COMMENT_2 → PROHIBITED', () => {
  assert.equal(rstaWith(''), 'PROHIBITED');
  assert.equal(rstaWith(null), 'PROHIBITED');
});

test('SE: Einstufung je Layer (RSTA rot, 5-km-Flughafenbereich genehmigungspflichtig, Rest bedingt)', () => {
  const z = seZones();
  const lv = {};
  for (const x of z.filter(x => !('applicability' in x))) (lv[x.identifier.split('-')[1]] ||= new Set()).add(x.restriction);
  const got = Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, [...v].join(',')]));
  assert.deepEqual(got, { RSTA: 'PROHIBITED', RWY5K: 'REQ_AUTHORISATION', DNGA: 'CONDITIONAL',
    CTR: 'CONDITIONAL', ATZ: 'CONDITIONAL', TIZ: 'CONDITIONAL', HKP1K: 'CONDITIONAL' });
});

test('SE Höhen: GND → 0 AGL; Zahl → Fuß AMSL', () => {
  const g = layerOf(seZones(), 'RSTA')[0].geometry[0];
  assert.deepEqual([g.uomDimensions, g.lowerLimit, g.lowerVerticalReference, g.upperLimit, g.upperVerticalReference],
    ['FT', 0, 'AGL', 2000, 'AMSL']);
});

test('SE Höhen: FL nnn → nnn×100 Fuß, Bezug STD; UNL → kein oberer Wert', () => {
  const d = layerOf(seZones(), 'DNGA');
  const fl = d.find(z => z.name.includes('ES D') && z.geometry[0].upperVerticalReference === 'STD');
  assert.equal(fl.geometry[0].upperLimit, 66000);
  assert.equal(fl.geometry[0].uomDimensions, 'FT');
  const unl = d.find(z => z.geometry[0].upperLimit === undefined);
  assert.ok(unl, 'UNL-Zone ohne upperLimit');
  assert.ok(!('upperVerticalReference' in unl.geometry[0]));
  assert.equal(unl.geometry[0].lowerLimit, 0);
  assert.equal(unl.restriction, 'CONDITIONAL');
});

test('SE DNGA: Beschreibung aus COMMENT_2 (zweisprachig, aus den Daten)', () => {
  const d = layerOf(seZones(), 'DNGA');
  assert.ok(d.every(z => typeof z.message === 'string'));
  assert.ok(d.some(z => /Laser activity/.test(z.message)));
});

test('SE ATZ/CTR: Einträge mit POSITIONINDICATOR ESGP fallen weg, Rest ist CONDITIONAL mit festem Satz', () => {
  const z = seZones();
  const atz = layerOf(z, 'ATZ'), ctr = layerOf(z, 'CTR');
  assert.equal(atz.length, 1);
  assert.equal(ctr.length, 2);
  assert.ok([...atz, ...ctr].every(x => !/GOTEBORG CITY/.test(x.name)));
  assert.ok([...atz, ...ctr].every(x => x.restriction === 'CONDITIONAL'));
  assert.equal(ctr[0].message, 'Control zone. Conditions for drone flights apply — see dronechart.lfv.se and the rules of Transportstyrelsen.');
  assert.match(atz[0].message, /^Aerodrome traffic zone\. /);
  assert.equal(ctr[0].geometry[0].upperLimit, 1500);           // CTR ROENNE: UPPER 1500 ft
});

test('SE TIZ: CONDITIONAL, fester Satz, Höhe aus UPPER', () => {
  const t = layerOf(seZones(), 'TIZ');
  assert.equal(t.length, 2);
  assert.ok(t.every(x => x.restriction === 'CONDITIONAL' && /^Traffic information zone\. /.test(x.message)));
  assert.equal(t[0].name, 'HAGFORS TIZ/RMZ');
  assert.equal(t[0].geometry[0].upperLimit, 2300);
});

test('SE RWY5K/HKP1K: MultiPolygon → ein Volumen je Teilpolygon, ohne Höhen, Namenspräfix', () => {
  const z = seZones();
  const rwy = layerOf(z, 'RWY5K'), hkp = layerOf(z, 'HKP1K');
  assert.equal(rwy[0].name, 'Airport 5 km: STURUP CTR');
  assert.equal(rwy[0].restriction, 'REQ_AUTHORISATION');
  assert.equal(hkp[0].name, 'Heliport 1 km: Kriegers Flak B');
  assert.equal(hkp[0].restriction, 'CONDITIONAL');
  const multi = [...rwy, ...hkp].find(x => x.geometry.length > 1);
  assert.ok(multi, 'mindestens eine Zone mit mehreren Volumen');
  for (const x of [...rwy, ...hkp]) for (const v of x.geometry) {
    assert.equal(v.horizontalProjection.type, 'Polygon');
    assert.ok(!('lowerLimit' in v) && !('upperLimit' in v));
  }
  assert.match(rwy[0].message, /^Airport zone, 5 km/);
  assert.match(hkp[0].message, /^Heliport zone, 1 km/);
});

test('SE ED-318: Kreis (Point + extent), Polygon, Einstufung abgebildet, Sprachfassungen', () => {
  const z = seZones();
  const circle = byId(z, 'SE-ED318-ESU200');
  assert.equal(circle.restriction, 'REQ_AUTHORISATION');       // REQ_AUTHORIZATION → REQ_AUTHORISATION
  assert.equal(circle.name, 'Stornorrforsen hydro power plant');
  const hp = circle.geometry[0].horizontalProjection;
  assert.equal(hp.type, 'Circle');
  assert.equal(hp.radius, 500);
  assert.deepEqual(hp.center, [20.05111, 63.85222]);           // gerundet auf 5 Stellen
  assert.deepEqual([circle.geometry[0].uomDimensions, circle.geometry[0].upperLimit, circle.geometry[0].upperVerticalReference], ['M', 150, 'AGL']);
  assert.match(circle.message, /^Access prohibited/);
  const langs = circle.extendedProperties.localizedMessages.map(m => m.language);
  assert.deepEqual(langs, ['en-GB', 'sv-SE']);
  assert.match(circle.extendedProperties.localizedMessages[1].message, /^Tillträde förbjudet/);
  const poly = byId(z, 'SE-ED318-ESU202');
  assert.equal(poly.geometry[0].horizontalProjection.type, 'Polygon');
  const ft = byId(z, 'SE-ED318-ESU209');
  assert.deepEqual([ft.geometry[0].uomDimensions, ft.geometry[0].upperLimit, ft.geometry[0].upperVerticalReference], ['FT', 1500, 'AMSL']);
});

test('SE: unbekannte ED-318-Einstufung → Fehler', () => {
  const bad = JSON.parse(SE_RAW.ED318);
  bad.features[0].properties.type = 'WHATEVER';
  assert.throws(() => buildZonesFromDir('se', seDir({ ED318: JSON.stringify(bad) }), { min: 1 }), /Einstufung/);
});

test('SE: alle Namen, Höhen und Koordinaten sind endlich (kein NaN/undefined)', () => {
  for (const z of seZones()) {
    assert.ok(typeof z.name === 'string' && z.name && !/undefined|NaN/.test(z.name), z.identifier);
    for (const v of z.geometry) {
      for (const k of ['lowerLimit', 'upperLimit']) if (k in v) assert.ok(Number.isFinite(v[k]), z.identifier + k);
      const hp = v.horizontalProjection;
      const pts = hp.type === 'Circle' ? [hp.center] : hp.coordinates.flat();
      assert.ok(pts.every(p => Number.isFinite(p[0]) && Number.isFinite(p[1])), z.identifier);
    }
  }
});

test('SE: fehlende Datei → Abbruch (kein Teil-Snapshot)', () => {
  assert.throws(() => buildZonesFromDir('se', seDir({ CTR: null }), { min: 1 }), /CTR\.json/);
});

test('SE: leere oder unlesbare Datei → Abbruch', () => {
  assert.throws(() => buildZonesFromDir('se', seDir({ TIZ: '' }), { min: 1 }), /TIZ\.json/);
  assert.throws(() => buildZonesFromDir('se', seDir({ RSTA: '<html>502</html>' }), { min: 1 }));
  assert.throws(() => buildZonesFromDir('se', seDir({ DNGA: JSON.stringify({ type: 'FeatureCollection', features: [] }) }), { min: 1 }), /DNGA/);
});

test('SE: Mindestanzahl 250 greift ohne opts; buildZones(se) verlangt ein Verzeichnis', () => {
  assert.throws(() => buildZonesFromDir('se', seDir()), /zu wenige Zonen/);
  assert.throws(() => buildZones('se', '{}', { min: 1 }), /Verzeichnis/);
});

test('SE: Koordinaten gerundet, Ringe ≥ 4 Punkte, MultiPolygon-Teile bleiben Polygone', () => {
  const rwy = layerOf(seZones(), 'RWY5K')[0];
  for (const v of rwy.geometry) for (const ring of v.horizontalProjection.coordinates) {
    assert.ok(ring.length >= 4);
    assert.ok(ring.flat().every(n => Math.round(n * 1e5) / 1e5 === n));
  }
});

test('SE CLI: Verzeichnis → Ausgabe + .version, fehlende Datei lässt Zieldatei unberührt', () => {
  const dir = seDir(); const outDir = mkdtempSync(join(tmpdir(), 'seo-'));
  const out = join(outDir, 'uas-zones-se.json');
  execFileSync('node', [SCRIPT, 'se', dir, out, '--min', '1']);
  const body = readFileSync(out);
  assert.equal(JSON.parse(body).length, 16);
  assert.equal(readFileSync(join(outDir, 'uas-zones-se.version'), 'utf8').trim(),
    createHash('sha256').update(body).digest('hex'));
  const broken = seDir({ HKP1K: null });
  assert.throws(() => execFileSync('node', [SCRIPT, 'se', broken, out, '--min', '1'], { stdio: 'pipe' }));
  assert.equal(JSON.parse(readFileSync(out)).length, 16, 'alter Snapshot bleibt');
});

// ───────────────────────── Belgien ─────────────────────────
const beZones = () => buildZones('be', BE_RAW, { min: 1 });
const beNames = () => beZones().map(z => z.name);

test('BE: TIME_ZONE, NOTAM und TEMPORARY-NO-FLY-ZONE fallen weg', () => {
  const z = beZones();
  assert.ok(z.every(x => !['TIME_ZONE', 'NOTAM', 'TEMPORARY-NO-FLY-ZONE'].includes(x.typeCode)));
  assert.ok(!z.some(x => x.name === 'Europe/Brussels'));
});

test('BE: Zonen, die über 120 m beginnen, fallen weg; fehlender unterer Wert zählt als 0', () => {
  const z = beZones();
  assert.equal(z.length, 4);        // normal, mehrsprachig, Klartext, ohne unteren Wert (>120 m, NOTAM, TEMP, TIME_ZONE raus)
  const nolow = z.find(x => x.name === 'No lower value');
  assert.ok(nolow, 'Zone ohne unteren Wert bleibt');
  assert.equal(nolow.geometry[0].lowerLimit, 0);
  assert.ok(!('upperLimit' in nolow.geometry[0]), 'ohne oberen Wert kein upperLimit');
});

test('BE: Namens-JSON → en, Klartext bleibt; Höhen aus *_meter_agl gerundet, M, AGL', () => {
  const z = beZones();
  const normal = z.find(x => x.name === 'EBMH - MALDEGEM - Huysman (UGZ)');
  assert.ok(normal);
  const v = normal.geometry[0];
  assert.deepEqual([v.uomDimensions, v.lowerLimit, v.lowerVerticalReference, v.upperLimit, v.upperVerticalReference],
    ['M', 0, 'AGL', 1372, 'AGL']);                             // 1371.73 → 1372
  const plain = z.find(x => x.name === 'Plain text name');
  assert.equal(plain.geometry[0].upperLimit, 80);              // 80.4 → 80
  assert.equal(plain.message, 'Plain description');
  assert.ok(!plain.extendedProperties);
});

test('BE: mehrsprachige Beschreibung → message = en, alle Fassungen in localizedMessages', () => {
  const m = beZones().find(x => x.name === 'Police activities');
  assert.equal(m.message, 'No flights');
  assert.deepEqual(m.extendedProperties.localizedMessages.map(l => l.language).sort(), ['de', 'en', 'fr', 'nl']);
  assert.equal(m.extendedProperties.localizedMessages.find(l => l.language === 'de').message, 'Keine Flüge');
});

test('BE: Einstufung, Typ, Behörde, Land, Kennung', () => {
  const z = beZones();
  assert.equal(z.find(x => x.name === 'Police activities').restriction, 'PROHIBITED');
  const normal = z.find(x => x.typeCode === 'CIV_HELISTRIP');
  assert.equal(normal.restriction, 'REQ_AUTHORISATION');
  assert.equal(normal.country, 'BEL');
  assert.equal(normal.message, '');                             // description null
  assert.deepEqual(normal.zoneAuthority, [{ name: 'BCAA / skeyes (Droneguide)', siteURL: 'https://map.droneguide.be/' }]);
  assert.equal(new Set(z.map(x => x.identifier)).size, z.length);
  assert.ok(beNames().every(n => n && !/undefined|NaN/.test(n)));
});

test('BE: Mindestanzahl 300 greift ohne opts', () => {
  assert.throws(() => buildZones('be', BE_RAW), /zu wenige Zonen/);
});

test('BE CLI: Datei → Ausgabe; LU/NO/EE-Aufruf unverändert', () => {
  const dir = mkdtempSync(join(tmpdir(), 'be-'));
  const inp = join(dir, 'in.json'); const out = join(dir, 'uas-zones-be.json');
  writeFileSync(inp, BE_RAW);
  execFileSync('node', [SCRIPT, 'be', inp, out, '--min', '1']);
  assert.equal(JSON.parse(readFileSync(out)).length, 4);
  writeFileSync(inp, NO_RAW);
  execFileSync('node', [SCRIPT, 'no', inp, out, '--min', '1']);
  assert.equal(JSON.parse(readFileSync(out)).length, 2);
});

// ───────────────────────── Fix round 1 ─────────────────────────
const seEd = (mut) => {
  const d = JSON.parse(SE_RAW.ED318);
  mut(d.features);
  return JSON.stringify(d);
};
const buildSe = (over) => buildZonesFromDir('se', seDir(over), { min: 1 });

test('SE ED-318: limitedApplicability → applicability (Start+Ende → permanent NO, schedule unverändert)', () => {
  const sched = [{ day: ['MON'], startTime: '07:00:00Z', endTime: '16:00:00Z' }];
  const z = buildSe({ ED318: seEd(f => {
    f[0].properties.limitedApplicability = [{ startDateTime: '2025-11-10T00:00:00Z', endDateTime: '2027-05-31T23:59:00Z', schedule: sched }];
  }) });
  assert.deepEqual(byId(z, 'SE-ED318-ESU200').applicability,
    [{ startDateTime: '2025-11-10T00:00:00Z', endDateTime: '2027-05-31T23:59:00Z', permanent: 'NO', schedule: sched }]);
});

test('SE ED-318: nur Start → permanent YES ohne endDateTime-Schlüssel; mehrere Fenster je ein Eintrag', () => {
  const z = buildSe({ ED318: seEd(f => {
    f[0].properties.limitedApplicability = [{ startDateTime: '2025-10-27T00:00:00Z' },
      { startDateTime: '2026-01-01T00:00:00Z', endDateTime: '2026-02-01T00:00:00Z' }];
  }) });
  const a = byId(z, 'SE-ED318-ESU200').applicability;
  assert.equal(a.length, 2);
  assert.deepEqual(a[0], { startDateTime: '2025-10-27T00:00:00Z', permanent: 'YES' });
  assert.ok(!('endDateTime' in a[0]) && !('schedule' in a[0]));
  assert.equal(a[1].permanent, 'NO');
});

test('SE ED-318: ohne limitedApplicability kein applicability-Schlüssel; abgelaufene Zone wird nicht verworfen', () => {
  const z = buildSe({ ED318: seEd(f => {
    delete f[0].properties.limitedApplicability;
    f[1].properties.limitedApplicability = [{ startDateTime: '2020-01-01T00:00:00Z', endDateTime: '2020-02-01T00:00:00Z' }];
  }) });
  assert.ok(!('applicability' in byId(z, 'SE-ED318-ESU200')));
  assert.ok(byId(z, 'SE-ED318-ESU202'), 'abgelaufene Zone bleibt');
  assert.ok(layerOf(z, 'RSTA').every(x => !('applicability' in x)), 'nur ED-318 trägt applicability');
});

test('Einstufung: REQ_AUTHORIZATION wird zu REQ_AUTHORISATION, NO_RESTRICTION ist für SE erlaubt', () => {
  const z = buildSe({ ED318: seEd(f => { f[1].properties.type = 'NO_RESTRICTION'; }) });
  assert.equal(byId(z, 'SE-ED318-ESU200').restriction, 'REQ_AUTHORISATION');
  assert.equal(byId(z, 'SE-ED318-ESU202').restriction, 'NO_RESTRICTION');
});

const beWith = (mut) => {
  const d = JSON.parse(BE_RAW);
  mut(d.features);
  return JSON.stringify(d);
};
const beNormal = f => f.find(x => x.properties.unique_identifier && x.properties.type_code === 'CIV_HELISTRIP');

test('BE: US-Schreibweise wird normalisiert; null, leer und unbekannte Einstufung brechen mit Land+Wert ab', () => {
  const ok = buildZones('be', beWith(f => { beNormal(f).properties.restriction = 'REQ_AUTHORIZATION'; }), { min: 1 });
  assert.ok(ok.some(x => x.typeCode === 'CIV_HELISTRIP' && x.restriction === 'REQ_AUTHORISATION'));
  assert.equal(buildZones('be', beWith(f => { beNormal(f).properties.restriction = 'NO_RESTRICTION'; }), { min: 1 })
    .find(x => x.typeCode === 'CIV_HELISTRIP').restriction, 'NO_RESTRICTION');
  assert.throws(() => buildZones('be', beWith(f => { beNormal(f).properties.restriction = null; }), { min: 1 }), /be.*null/);
  assert.throws(() => buildZones('be', beWith(f => { beNormal(f).properties.restriction = ''; }), { min: 1 }), /be/);
  assert.throws(() => buildZones('be', beWith(f => { beNormal(f).properties.restriction = 'MAYBE'; }), { min: 1 }), /be.*MAYBE/);
});

test('SE ED-318: unbekannte Einstufung nennt Land und Wert', () => {
  assert.throws(() => buildSe({ ED318: seEd(f => { f[0].properties.type = 'WHATEVER'; }) }), /se.*WHATEVER/);
});

test('mais-Kennungen hängen nicht an IDNR: Name (RSTA/DNGA/ATZ/TIZ), MSID (CTR), kompakt ohne Leerzeichen', () => {
  const mod = (k, over) => { const d = JSON.parse(SE_RAW[k]); Object.assign(d.features[0].properties, over); return JSON.stringify(d); };
  const a = buildSe({ RSTA: mod('RSTA', { IDNR: 1 }), TIZ: mod('TIZ', { IDNR: 2 }) });
  const b = buildSe({ RSTA: mod('RSTA', { IDNR: 77777 }), TIZ: mod('TIZ', { IDNR: 88888 }) });
  assert.deepEqual(a.map(x => x.identifier), b.map(x => x.identifier));
  assert.ok(byId(a, 'SE-RSTA-ES_R107'));
  assert.ok(byId(a, 'SE-TIZ-HAGFORS_TIZ_RMZ'));
  assert.ok(byId(a, 'SE-ATZ-SKÅ-EDEBY_ATZ'));
  assert.ok(byId(a, 'SE-CTR-4065'));                           // MSID von ROENNE CTR
  assert.ok(a.every(x => !/\s/.test(x.identifier)));
});

test('gemeinsamer Schluss: leerer/undefinierter Name oder Kennung und doppelte Kennungen brechen ab', () => {
  const lfvDup = JSON.parse(SE_RAW.TIZ);
  lfvDup.features[1].properties.NAMEOFAREA = lfvDup.features[0].properties.NAMEOFAREA;
  lfvDup.features[1].properties.LOCATION = 'X';
  assert.throws(() => buildSe({ TIZ: JSON.stringify(lfvDup) }), /nicht eindeutig/);
  const noName = JSON.parse(SE_RAW.TIZ);
  noName.features[0].properties.LOCATION = ''; noName.features[0].properties.NAMEOFAREA = '';
  assert.throws(() => buildSe({ TIZ: JSON.stringify(noName) }), /Name|Kennung/);
  const noId = JSON.parse(SE_RAW.CTR);
  delete noId.features[0].properties.MSID;
  assert.throws(() => buildSe({ CTR: JSON.stringify(noId) }), /Kennung/);
  assert.throws(() => buildZones('be', beWith(f => { f[0].properties.unique_identifier = null; f[0].properties.code = null; }), { min: 1 }), /Kennung/);
  const dupBe = beWith(f => { const k = f.filter(x => x.properties.type_code === 'CIV_PORT'); k[1].properties.unique_identifier = k[0].properties.unique_identifier; });
  assert.throws(() => buildZones('be', dupBe, { min: 1 }), /nicht eindeutig/);
});

test('SE Höhen: unbekannte Form bricht ab; gnd/unl/fl sind nicht case-sensitiv', () => {
  const mod = (k, i, over) => { const d = JSON.parse(SE_RAW[k]); Object.assign(d.features[i].properties, over); return JSON.stringify(d); };
  assert.throws(() => buildSe({ DNGA: mod('DNGA', 0, { UPPER: '1500 FT AMSL' }) }), /1500 FT AMSL/);
  assert.throws(() => buildSe({ TIZ: mod('TIZ', 0, { LOWER: 'SFC' }) }), /SFC/);
  const z = buildSe({ RSTA: mod('RSTA', 1, { LOWER: 'gnd' }), DNGA: mod('DNGA', 0, { UPPER: 'unl' }),
    TIZ: mod('TIZ', 0, { UPPER: 'fl 95' }) });
  assert.ok(layerOf(z, 'RSTA').some(x => x.identifier === 'SE-RSTA-ES_R129'), 'LOWER "gnd" bleibt im RSTA-Filter');
  assert.ok(!('upperLimit' in layerOf(z, 'DNGA').find(x => x.name === 'ES D182 SATTAVAARA').geometry[0]));
  assert.equal(layerOf(z, 'TIZ')[0].geometry[0].upperLimit, 9500);
  assert.equal(layerOf(z, 'TIZ')[0].geometry[0].upperVerticalReference, 'STD');
});

// ───────────────────────── Fix round 2 ─────────────────────────
test('Namensprüfung (a): CTR mit intakter MSID aber leerem Namen → Namensfehler, nicht Kennungsfehler', () => {
  const d = JSON.parse(SE_RAW.CTR);
  d.features[0].properties.LOCATION = ''; d.features[0].properties.NAMEOFAREA = '';
  assert.throws(() => buildSe({ CTR: JSON.stringify(d) }), err => /Name/.test(err.message) && !/Kennung/.test(err.message));
});

test('Namensprüfung (b): Heliport ohne LOCATION ergäbe "Heliport 1 km: undefined" → Abbruch', () => {
  const d = JSON.parse(SE_RAW.HKP1K);
  delete d.features[0].properties.LOCATION;
  assert.throws(() => buildSe({ HKP1K: JSON.stringify(d) }), err => /Name/.test(err.message));
});

test('Validierung nur auf ganze Tokens: "NaNo" im Wort ist erlaubt, undefined/null als Wort nicht', () => {
  const d = JSON.parse(SE_RAW.HKP1K);
  d.features[0].properties.LOCATION = 'Nanortalik NaNo Park';
  const z = buildSe({ HKP1K: JSON.stringify(d) });
  assert.ok(z.some(x => x.name === 'Heliport 1 km: Nanortalik NaNo Park'));
  const u = JSON.parse(SE_RAW.HKP1K);
  u.features[0].properties.LOCATION = 'undefined';
  assert.throws(() => buildSe({ HKP1K: JSON.stringify(u) }), /Name/);
  const c = JSON.parse(SE_RAW.CTR);
  c.features[0].properties.MSID = 'null';
  assert.throws(() => buildSe({ CTR: JSON.stringify(c) }), /Kennung/);
});

test('Validierung läuft nach dem Geometriefilter: unbrauchbare Zone ohne Namen bricht LU nicht ab', () => {
  const d = JSON.parse(LU_RAW.slice(1));
  d.features.push({ identifier: '', name: '', restriction: 'PROHIBITED', geometry: [] });
  const z = buildZones('lu', JSON.stringify(d), { min: 1 });
  assert.deepEqual(z.map(x => x.identifier), ['SPECI16', 'P1']);
});

// ───────── Niederlande ─────────
import { findNlDownloadUrl } from '../scripts/build-eu-zones.mjs';
import { NL_RAW } from './fixtures/zones.mjs';

const NOW = Date.parse('2026-12-17T12:00:00Z');
const nl = (opts = {}) => buildZones('nl', NL_RAW, { min: 1, now: NOW, ...opts });
const by = (zs, id) => zs.find(z => z.identifier === id);
const nlMut = fn => { const d = JSON.parse(NL_RAW); fn(d); return JSON.stringify(d); };
const nlFail = (fn, re, opts = {}) => assert.throws(() => buildZones('nl', nlMut(fn), { min: 1, now: NOW, ...opts }), re);
const nlOk = (fn) => assert.doesNotThrow(() => buildZones('nl', nlMut(fn), { min: 1, now: NOW }));

const SE_EXPECTED_HASH = '57da3f563889c1b15b2ecf6b54ca7a011335b69be7b85727e32d012e9048ce31';
test('SE: Ergebnis nach dem Umbau des Volumen-Helfers unverändert', () => {
  const h = createHash('sha256').update(JSON.stringify(buildSeZones(SE_RAW, { min: 1 }))).digest('hex');
  assert.equal(h, SE_EXPECTED_HASH);
});

test('NL: Einstufung nach der Bedingung', () => {
  const z = nl();
  assert.equal(z.length, 11);
  for (const id of ['NL-7.108', 'NL-7.109', 'NL-7.110', 'NL-3.x', 'NL-7.28', 'NL-7.82']) assert.equal(by(z, id).restriction, 'PROHIBITED', id);
  for (const id of ['NL-7.111', 'NL-7.93', 'NL-7.112', 'NL-2.a']) assert.equal(by(z, id).restriction, 'CONDITIONAL', id);
  assert.equal(by(z, 'NL-7.31').restriction, 'REQ_AUTHORISATION');
});
test('NL: rote Zonen stehen am Ende', () => {
  const r = nl().map(z => z.restriction === 'PROHIBITED');
  assert.equal(r.indexOf(true), r.lastIndexOf(false) + 1);
});
test('NL: Höhenband und Kreis', () => {
  const z = nl();
  const g = by(z, 'NL-7.110').geometry[0];
  assert.deepEqual([g.lowerLimit, g.upperLimit, g.uomDimensions], [45, 120, 'M']);
  assert.equal(by(z, 'NL-7.112').geometry[0].uomDimensions, 'FT');
  assert.deepEqual(by(z, 'NL-3.x').geometry[0].horizontalProjection, { type: 'Circle', center: [5.67722, 53.45167], radius: 3000 });
});
test('NL: widersprüchlicher Zone-3-Text wird ersetzt, passender bleibt', () => {
  const z = nl();
  assert.match(by(z, 'NL-7.111').message, /^Open and Specific category flights are permitted here/);
  assert.match(by(z, 'NL-7.111').extendedProperties.localizedMessages.find(m => m.language === 'nl-NL').message, /^Vluchten in de OPEN en SPECIFIC categorie zijn hier toegestaan/);
  assert.match(by(z, 'NL-7.93').message, /^Contact the police immediately/);
});
test('NL: Umstufungshinweis nur bei Regel-3-Zonen', () => {
  const z = nl();
  assert.match(by(z, 'NL-7.108').message, /SkyCheck shows this zone in red .* Official classification: conditional\.$/);
  assert.doesNotMatch(by(z, 'NL-7.28').message, /SkyCheck/);
  assert.doesNotMatch(by(z, 'NL-7.112').message, /SkyCheck/);
});
test('NL: Behörde und Rechtslink', () => {
  const z = nl();
  assert.equal(by(z, 'NL-7.108').zoneAuthority[0].siteURL, 'https://e-loket.ilent.nl/x');
  assert.equal(by(z, 'NL-3.x').zoneAuthority[0].siteURL, 'https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart');
  assert.equal(typeof by(z, 'NL-3.x').zoneAuthority[0].name, 'string');
});
test('NL: Gedenktag bekommt drei Jahresfenster', () => {
  assert.deepEqual(by(nl(), 'NL-7.82').applicability.map(a => [a.startDateTime, a.endDateTime, a.permanent]), [
    ['2027-05-03T22:00:00Z', '2027-05-04T22:00:00Z', 'NO'], ['2028-05-03T22:00:00Z', '2028-05-04T22:00:00Z', 'NO'], ['2029-05-03T22:00:00Z', '2029-05-04T22:00:00Z', 'NO']]);
  const during = nl({ now: Date.parse('2027-05-04T10:00:00Z') });
  assert.equal(by(during, 'NL-7.82').applicability[0].startDateTime, '2027-05-03T22:00:00Z');
  const after = nl({ now: Date.parse('2027-05-04T22:00:01Z') });
  assert.equal(by(after, 'NL-7.82').applicability[0].startDateTime, '2028-05-03T22:00:00Z');
});
test('NL: Dauerzonen behalten ihr amtliches Fenster', () => {
  assert.equal(by(nl(), 'NL-7.108').applicability[0].endDateTime.slice(0, 4), '2099');
});
test('NL: Abbrüche und Toleranzen', () => {
  const f0 = d => d.features[0];
  nlFail(d => { f0(d).properties.restrictionConditions = 'UAS_CATEGORY=[OPEN]'; }, /unbekannte Bedingung/);
  nlOk(d => { f0(d).properties.restrictionConditions = '(UAS_CATEGORY=[SPECIFIC,CERTIFIED]   AND   AUTHORIZED)'; });
  nlFail(d => { f0(d).properties.type = 'FOO'; }, /unbekannte Einstufung/);
  nlFail(d => { f0(d).geometry.layer.lowerReference = 'AMSL'; }, /Höhenbezug/);
  nlFail(d => { f0(d).geometry.layer.uom = 'km'; }, /Einheit/);
  nlOk(d => { f0(d).geometry.layer.uom = 'FT'; });
  nlFail(d => { d.metadata.validFrom = '2026-12-19T12:00:01Z'; }, /gilt noch nicht/);
  nlOk(d => { d.metadata.validFrom = '2026-12-18T11:00:00Z'; });
  nlFail(d => { d.metadata.validTo = '2026-12-01T00:00:00Z'; }, /abgelaufen/);
  nlFail(d => { delete d.metadata; }, /metadata/);
  nlFail(d => { f0(d).geometry.coordinates = [[[4.7, 52.3], [4.8, 52.3]]]; }, /Geometrie/);
  assert.throws(() => buildZones('nl', NL_RAW, { now: NOW }), /zu wenige Zonen/);
});

test('NL: findNlDownloadUrl', () => {
  const link = 'https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=1&amp;name=x';
  assert.equal(findNlDownloadUrl(`<a href="${link}">x</a>`), 'https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=1&name=x');
  assert.equal(findNlDownloadUrl(`<a href="${link}">x</a><a href="${link}">y</a>`), 'https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=1&name=x');
  assert.throws(() => findNlDownloadUrl(`<a href="${link}"></a><a href="${link.replace('fileid=1', 'fileid=2')}"></a>`), /genau ein/);
  assert.throws(() => findNlDownloadUrl('<a href="https://example.org/">x</a>'), /genau ein/);
});

test('NL: findNlDownloadUrl erkennt den Link auch in eingebettetem JSON', () => {
  const NL_URL = 'https://www.nieuwsienw.nl/api/documents/downloadfile?sectionid=178144&fileid=1864793&forcedownload=true';
  const attr = '<a href="https://www.nieuwsienw.nl/api/documents/downloadfile?sectionid=178144&amp;fileid=1864793&amp;forcedownload=true">Download</a>';
  // Eingebettetes JSON: \"href\":\"…&…\",\"children\":\"…  (wörtliche Backslashes, & = &)
  const json = (fileid) => '\\"href\\":\\"https://www.nieuwsienw.nl/api/documents/downloadfile?sectionid=178144\\u0026fileid=' + fileid + '\\u0026forcedownload=true\\",\\"children\\":\\"JSON-bestand';
  assert.equal(findNlDownloadUrl(`<p>Seite</p>${attr}<script>var d = {${json(1864793)}};</script>`), NL_URL);
  assert.equal(findNlDownloadUrl(`<script>var d = {${json(1864793)}};</script>`), NL_URL);
  assert.throws(() => findNlDownloadUrl(`${attr}<script>{${json(1864794)}}</script>`), /genau ein/);
  assert.equal(findNlDownloadUrl('Lies https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=7 und mehr Text'),
    'https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=7');
});

test('NL: CLI nl-link und nl', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nl-'));
  const page = join(dir, 'p.html');
  writeFileSync(page, '<a href="https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=1&amp;name=x">x</a>');
  assert.equal(execFileSync('node', [SCRIPT, 'nl-link', page]).toString().trim(), 'https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=1&name=x');
  writeFileSync(page, 'nichts');
  assert.throws(() => execFileSync('node', [SCRIPT, 'nl-link', page], { stdio: 'pipe' }));
  // Die Datei gilt bis 2027-12-31; der CLI-Lauf nutzt die echte Uhr, daher nur Prüfung, wenn sie noch gilt.
  const inp = join(dir, 'in.json'), out = join(dir, 'out.json');
  writeFileSync(inp, nlMut(d => { d.metadata.validTo = '2099-01-01T00:00:00Z'; d.metadata.validFrom = '2020-01-01T00:00:00Z'; }));
  execFileSync('node', [SCRIPT, 'nl', inp, out, '--min', '1']);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 11);
  assert.ok(existsSync(join(dir, 'out.version')));
});

// ───────────── Rumänien (ROMATSA) ─────────────
const roPoly = [[[26.1, 44.4], [26.2, 44.4], [26.2, 44.5], [26.1, 44.4]]];
const roFeat = (over = {}) => ({ type: 'Feature', properties: { zone_id: 'RZ 1001', lower_lim: 'GND', upper_lim: '300 FT AGL',
  contact: 'x', status: 'RESTRICTED', ...over }, geometry: { type: 'Polygon', coordinates: roPoly } });
const roBuild = (feats, opts = { min: 1 }) => buildZones('ro', JSON.stringify({ type: 'FeatureCollection', features: feats }), opts);
const roOne = over => roBuild([roFeat(over)])[0];

test('RO: Gruppenregel, Groß-/Kleinschreibung, Reihenfolge, Texte', () => {
  const z = roBuild([
    roFeat({ zone_id: 'RZ 1', contact: 'tower@ROMATSA.RO' }),
    roFeat({ zone_id: 'RZ 2', contact: 'Activated By NOTAM, call x' }),
    roFeat({ zone_id: 'RZ 3', contact: '  no access for all' }),
    roFeat({ zone_id: 'RZ 4', contact: 'someone@example.com' }),
  ]);
  const g = Object.fromEntries(z.map(x => [x.name, x]));
  assert.equal(g['RZ 1'].extendedProperties.group, 'ctr');
  assert.equal(g['RZ 1'].restriction, 'REQ_AUTHORISATION');
  assert.equal(g['RZ 1'].message, 'Airport control zone. A flight needs prior approval from the tower: tower@ROMATSA.RO');
  assert.equal(g['RZ 2'].extendedProperties.group, 'notam');
  assert.equal(g['RZ 2'].restriction, 'CONDITIONAL');
  assert.equal(g['RZ 2'].message, 'Military zone. Approval is needed only while the zone is activated by NOTAM. Contact: Activated By NOTAM, call x');
  assert.equal(g['RZ 3'].extendedProperties.group, 'noaccess');
  assert.equal(g['RZ 3'].restriction, 'PROHIBITED');
  assert.equal(g['RZ 3'].message, 'No access. no access for all');
  assert.equal(g['RZ 4'].extendedProperties.group, 'restricted');
  assert.equal(g['RZ 4'].message, 'Restricted zone. A flight needs prior approval from: someone@example.com');
  assert.deepEqual(z.map(x => x.restriction), ['REQ_AUTHORISATION', 'CONDITIONAL', 'PROHIBITED', 'PROHIBITED']);
  assert.ok(!/notification/i.test(z.map(x => x.message).join(' ')));
});

test('RO: Kennung, Name, Behörde, Kontakt-Leerraum, leerer Kontakt', () => {
  const z = roOne({ contact: 'a\r\n  b' });
  assert.equal(z.identifier, 'RO-RZ1001');
  assert.equal(z.name, 'RZ 1001');
  assert.equal(z.country, 'ROU');
  assert.equal(z.type, 'COMMON');
  assert.deepEqual(z.zoneAuthority, [{ name: 'ROMATSA', siteURL: 'https://flightplan.romatsa.ro/init/drones' }]);
  assert.equal(z.extendedProperties.contact, 'a b');
  assert.equal(z.extendedProperties.lowerText, 'GND');
  assert.equal(z.extendedProperties.upperText, '300 FT AGL');
  const n = roOne({ contact: null });
  assert.equal(n.extendedProperties.group, 'restricted');
  assert.equal(n.message, 'Restricted zone. A flight needs prior approval.');
});

test('RO: gemischte Einheiten (m unten, ft oben) → Volumen in FT, Texte amtlich', () => {
  const z = roOne({ lower_lim: '120m AGL', upper_lim: '2500FT AMSL' });
  const g = z.geometry[0];
  assert.equal(g.uomDimensions, 'FT');
  assert.equal(g.lowerLimit, 394);
  assert.equal(g.lowerVerticalReference, 'AGL');
  assert.equal(g.upperLimit, 2500);
  assert.equal(g.upperVerticalReference, 'AMSL');
  assert.equal(z.extendedProperties.lowerText, '120m AGL');
  assert.equal(z.extendedProperties.upperText, '2500FT AMSL');
});

test('RO: Höhentabelle', () => {
  const up = u => roOne({ upper_lim: u }).geometry[0];
  const lo = l => roOne({ lower_lim: l }).geometry[0];
  let g = roOne({ lower_lim: 'GND', upper_lim: '120 m AGL' }).geometry[0];
  assert.deepEqual([g.lowerLimit, g.lowerVerticalReference, g.upperLimit, g.upperVerticalReference, g.uomDimensions], [0, 'AGL', 120, 'AGL', 'M']);
  g = up('120M AGL'); assert.deepEqual([g.upperLimit, g.upperVerticalReference, g.uomDimensions], [120, 'AGL', 'M']);
  g = up('300 FT AGL'); assert.deepEqual([g.upperLimit, g.upperVerticalReference, g.uomDimensions], [300, 'AGL', 'FT']);
  g = up('1500 FT AMSL'); assert.deepEqual([g.upperLimit, g.upperVerticalReference], [1500, 'AMSL']);
  g = up('2000 FT STD'); assert.deepEqual([g.upperLimit, g.upperVerticalReference], [2000, 'AMSL']);
  g = up('2500 FT QNH'); assert.deepEqual([g.upperLimit, g.upperVerticalReference], [2500, 'AMSL']);
  g = up('FL65'); assert.deepEqual([g.upperLimit, g.upperVerticalReference, g.uomDimensions], [6500, 'AMSL', 'FT']);
  g = up('3000ft'); assert.deepEqual([g.upperLimit, g.upperVerticalReference, g.uomDimensions], [3000, 'AMSL', 'FT']);
  g = lo('500 ft amsl'); assert.deepEqual([g.lowerLimit, g.lowerVerticalReference], [500, 'AMSL']);
  g = up('BY NOTAM');
  assert.ok(!('upperLimit' in g) && !('upperVerticalReference' in g));
  assert.equal(roBuild([roFeat({ upper_lim: 'BY NOTAM' })]).length, 1);
});

test('RO: Abbrüche', () => {
  assert.throws(() => roOne({ lower_lim: 'BY NOTAM' }), /ro: unbekannte Höhenangabe/);
  assert.throws(() => roOne({ upper_lim: '12 km' }), /ro: unbekannte Höhenangabe/);
  assert.throws(() => roOne({ status: 'OPEN' }), /ro/);
  const mp = roFeat(); mp.geometry = { type: 'MultiPolygon', coordinates: [roPoly] };
  assert.throws(() => roBuild([mp]), /ro/);
  assert.throws(() => roOne({ zone_id: 'XY 5' }), /ro/);
  assert.throws(() => roBuild([roFeat({ zone_id: 'RZ 1001' }), roFeat({ zone_id: 'RZ1001' })]), /nicht eindeutig/);
  assert.throws(() => roBuild([roFeat(), roFeat({ zone_id: 'RZ 2' }), roFeat({ zone_id: 'RZ 3' })], {}), /zu wenige/);
});

// ───────────── Finnland (Traficom) ─────────────
const fiPoly = [[[25.0, 60.1], [25.1, 60.1], [25.1, 60.2], [25.0, 60.1]]];
const fiGeom = (over = {}) => ({ uomDimensions: 'M', upperVerticalReference: 'AGL', lowerVerticalReference: 'AGL',
  horizontalProjection: { type: 'Polygon', coordinates: fiPoly }, ...over });
const fiZone = (over = {}) => ({ identifier: 'FIN1', country: 'FIN', name: ' UAS zone X ', type: 'COMMON',
  restriction: 'REQ_AUTHORISATION', reason: ['SENSITIVE'],
  applicability: [{ permanent: 'YES', startDateTime: '2020-12-31T00:00:00.00Z', endDateTime: '2027-04-17T21:00:00.00Z',
    schedule: [{ day: ['ANY'], startTime: '00:00:00Z', endTime: '23:59:59Z' }] }],
  zoneAuthority: [{ name: 'Traficom' }], extendedProperties: { exceptionPermit: 'Lupa\n  tarvitaan\t.' },
  geometry: [fiGeom()], ...over });
const fiBuild = (zs, opts = { min: 1 }) => buildZones('fi', JSON.stringify({ title: 't', features: zs }), opts);
const fiOne = over => fiBuild([fiZone(over)])[0];

test('FI: Gruppen, Einstufung, Sätze, Kennung, Behörde', () => {
  const P = 'Prohibited UAS zone. Drone flights are not allowed.';
  const S = 'Restricted UAS zone. A flight needs the prior consent of the body named in the official text.';
  const A = 'Restricted UAS zone around an aerodrome or heliport. A flight needs an agreement with the aerodrome operator or air traffic services, or must follow the published local procedures.';
  const N = 'Permissive UAS zone. It grants special rights to its applicant (for example a model flying club); everyone else flies under the normal open category rules.';
  const z = fiBuild([
    fiZone({ identifier: 'A', restriction: 'PROHIBITED', reason: ['SENSITIVE'] }),
    fiZone({ identifier: 'B' }),
    fiZone({ identifier: 'C', reason: ['AIR_TRAFFIC'] }),
    fiZone({ identifier: 'D', restriction: 'NO_RESTRICTION' }),
  ]);
  const g = Object.fromEntries(z.map(x => [x.identifier, x]));
  assert.deepEqual(Object.keys(g).sort(), ['FI-A', 'FI-B', 'FI-C', 'FI-D']);
  assert.equal(g['FI-A'].extendedProperties.group, 'fiProhibited');
  assert.equal(g['FI-A'].restriction, 'PROHIBITED');
  assert.equal(g['FI-A'].message, `${P} Official text (Finnish): Lupa tarvitaan .`);
  assert.equal(g['FI-B'].extendedProperties.group, 'fiSensitive');
  assert.equal(g['FI-B'].restriction, 'PROHIBITED');
  assert.ok(g['FI-B'].message.startsWith(S + ' Official text (Finnish): '));
  assert.equal(g['FI-C'].extendedProperties.group, 'fiAirfield');
  assert.equal(g['FI-C'].restriction, 'REQ_AUTHORISATION');
  assert.ok(g['FI-C'].message.startsWith(A));
  assert.equal(g['FI-D'].extendedProperties.group, 'fiPermissive');
  assert.equal(g['FI-D'].restriction, 'NO_RESTRICTION');
  assert.ok(g['FI-D'].message.startsWith(N));
  const x = g['FI-B'];
  assert.equal(x.country, 'FIN');
  assert.equal(x.type, 'COMMON');
  assert.equal(x.name, 'UAS zone X');
  assert.equal(x.extendedProperties.official, 'Lupa tarvitaan .');
  assert.deepEqual(x.zoneAuthority, [{ name: 'Traficom', siteURL: 'https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa' }]);
  assert.deepEqual(x.reason, ['SENSITIVE']);
});

test('FI: ohne exceptionPermit kein „Official text“', () => {
  const z = fiOne({ extendedProperties: {} });
  assert.equal(z.extendedProperties.official, '');
  assert.ok(!/Official text/.test(z.message));
  const y = fiOne({ extendedProperties: undefined });
  assert.equal(y.extendedProperties.official, '');
});

test('FI: Untergrenze und Gültigkeit', () => {
  assert.equal(fiOne().geometry[0].lowerLimit, 0);
  assert.equal(fiOne({ geometry: [fiGeom({ lowerLimit: 50 })] }).geometry[0].lowerLimit, 50);
  const am = fiOne({ geometry: [fiGeom({ lowerVerticalReference: 'AMSL', upperVerticalReference: 'AMSL' })] }).geometry[0];
  assert.ok(!('lowerLimit' in am));
  assert.equal(fiOne({ geometry: [fiGeom({ uomDimensions: 'FT' })] }).geometry[0].uomDimensions, 'FT');
  const a = fiOne().applicability;
  assert.equal(a.length, 1);
  assert.deepEqual(Object.keys(a[0]).sort(), ['endDateTime', 'permanent', 'startDateTime']);
  const open = fiOne({ applicability: [{ permanent: 'YES', startDateTime: '2020-12-31T00:00:00.00Z' }] }).applicability[0];
  assert.ok(!('endDateTime' in open));
});

test('FI: rote Zonen stehen am Ende', () => {
  const z = fiBuild([fiZone({ identifier: 'A', restriction: 'PROHIBITED' }), fiZone({ identifier: 'B', reason: ['AIR_TRAFFIC'] }),
    fiZone({ identifier: 'C' })]);
  assert.deepEqual(z.map(x => x.restriction), ['REQ_AUTHORISATION', 'PROHIBITED', 'PROHIBITED']);
});

test('FI: Abbrüche', () => {
  const bad = over => assert.throws(() => fiOne(over), /fi/);
  bad({ restriction: 'CONDITIONAL' });
  bad({ restriction: 'PROHIBITED', reason: ['AIR_TRAFFIC'] });
  bad({ restriction: 'NO_RESTRICTION', reason: ['AIR_TRAFFIC'] });
  bad({ reason: ['SENSITIVE', 'AIR_TRAFFIC'] });
  bad({ reason: [] });
  bad({ reason: ['OTHER'] });
  bad({ geometry: [fiGeom(), fiGeom()] });
  bad({ geometry: [] });
  bad({ geometry: [fiGeom({ horizontalProjection: { type: 'Circle', center: [25, 60], radius: 100 } })] });
  bad({ geometry: [fiGeom({ uomDimensions: 'KM' })] });
  bad({ geometry: [fiGeom({ lowerVerticalReference: 'WGS84' })] });
  bad({ geometry: [fiGeom({ upperVerticalReference: 'WGS84' })] });
  bad({ applicability: [{ permanent: 'YES' }] });
  bad({ applicability: [{ permanent: 'YES', startDateTime: 'gestern' }] });
  bad({ applicability: [] });
  bad({ country: 'SWE' });
  bad({ type: 'CUSTOMIZED' });
  assert.throws(() => fiBuild([fiZone(), fiZone({ identifier: 'B' })], {}), /zu wenige/);
  const lost = fiZone({ identifier: 'LOST', geometry: [fiGeom({ horizontalProjection: { type: 'Polygon', coordinates: [[[1, 1], [1, 1]]] } })] });
  assert.throws(() => fiBuild([fiZone(), lost], { min: 1 }), /verlieren beim Säubern/);
});

test('FI: doppelte amtliche Kennung bekommt -2, -3; mehr als 5 Dubletten brechen ab', () => {
  const z = fiBuild([fiZone({ identifier: 'X' }), fiZone({ identifier: 'X', name: 'zwei' }), fiZone({ identifier: 'X', name: 'drei' })]);
  assert.deepEqual(z.map(x => x.identifier).sort(), ['FI-X', 'FI-X-2', 'FI-X-3']);
  assert.equal(z.find(x => x.identifier === 'FI-X').name, 'UAS zone X');
  assert.equal(z.find(x => x.identifier === 'FI-X-2').name, 'zwei');
  const five = Array.from({ length: 6 }, () => fiZone({ identifier: 'Y' }));
  assert.equal(fiBuild(five).length, 6);
  const six = Array.from({ length: 7 }, () => fiZone({ identifier: 'Y' }));
  assert.throws(() => fiBuild(six), /fi: zu viele doppelte Kennungen/);
});

test('FI: --min unterschreiten bricht ab; CLI-Lauf schreibt Snapshot und Gruppenzeile', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fi-'));
  const inp = join(dir, 'in.json'), out = join(dir, 'out.json');
  writeFileSync(inp, JSON.stringify({ features: [fiZone(), fiZone({ identifier: 'B', reason: ['AIR_TRAFFIC'] })] }));
  assert.throws(() => execFileSync('node', [SCRIPT, 'fi', inp, out, '--min', '3'], { stdio: 'pipe' }));
  const o = execFileSync('node', [SCRIPT, 'fi', inp, out, '--min', '1']).toString();
  assert.match(o, /fi: 2 Zonen/);
  assert.match(o, /fi Gruppen: fiProhibited 0, fiSensitive 1, fiAirfield 1, fiPermissive 0/);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 2);
});

// ───────────── Island (Samgöngustofa, GeoServer-WFS) ─────────────
const isF = (over = {}, geom) => ({ type: 'Feature', geometry: geom || { type: 'MultiPolygon', coordinates: [[[[-21.9, 64.1], [-21.8, 64.1], [-21.8, 64.2], [-21.9, 64.1]]]] },
  properties: { identifier: 'UGZ-1', country: 'ISL', name: 'Akurey', type: 'COMMON', restriction: 'REQ_AUTHORISATION', message: ' No drone flights allowed in this area. ', ...over } });
const isBuild = (fs, opts = { min: 1 }) => buildZones('is', JSON.stringify({ type: 'FeatureCollection', features: fs }), opts);
const isOne = (over, geom) => isBuild([isF(over, geom)])[0];

test('IS: Gruppen, Kennung, Volumen, Texte', () => {
  const a = isOne();
  assert.equal(a.identifier, 'IS-UGZ-1');
  assert.equal(a.country, 'ISL');
  assert.equal(a.restriction, 'PROHIBITED');
  assert.equal(a.extendedProperties.group, 'isArea');
  assert.equal(a.extendedProperties.official, 'No drone flights allowed in this area.');
  assert.equal(a.message, 'UAS geographical zone. Drone flights are not allowed here without the permission of the responsible body. Official text: No drone flights allowed in this area.');
  assert.deepEqual(a.zoneAuthority, [{ name: 'Samgöngustofa', siteURL: 'https://island.is/dronakort' }]);
  assert.equal(a.geometry.length, 1);
  assert.deepEqual([a.geometry[0].uomDimensions, a.geometry[0].lowerLimit, a.geometry[0].lowerVerticalReference], ['M', 0, 'AGL']);
  assert.ok(!('upperLimit' in a.geometry[0]));
  const f = isOne({ name: 'Reykjavíkurflugvöllur' });
  assert.equal(f.extendedProperties.group, 'isAirfield');
  assert.equal(f.restriction, 'REQ_AUTHORISATION');
  assert.match(f.message, /^UAS zone around an aerodrome\. A flight needs the permission of the aerodrome operator or air traffic services\. Official text: /);
  assert.equal(isOne({ name: 'AKUREYRARFLUGVÖLLUR' }).extendedProperties.group, 'isAirfield');
});

test('IS: MultiPolygon → ein Volumen je Teil; Polygon erlaubt', () => {
  const ring = [[-21.9, 64.1], [-21.8, 64.1], [-21.8, 64.2], [-21.9, 64.1]];
  assert.equal(isOne({}, { type: 'MultiPolygon', coordinates: [[ring], [ring], [ring]] }).geometry.length, 3);
  assert.equal(isOne({}, { type: 'Polygon', coordinates: [ring] }).geometry.length, 1);
});

test('IS: rote Zonen stehen am Ende', () => {
  const z = isBuild([isF({ identifier: 'A' }), isF({ identifier: 'B', name: 'X flugvöllur' })]);
  assert.deepEqual(z.map(x => x.restriction), ['REQ_AUTHORISATION', 'PROHIBITED']);
});

test('IS: Abbrüche', () => {
  const bad = (over, g) => assert.throws(() => isOne(over, g), /is:/);
  bad({ country: 'FIN' });
  bad({ type: 'CUSTOMIZED' });
  bad({ restriction: 'PROHIBITED' });
  bad({ name: '' });
  bad({ identifier: '' });
  bad({}, { type: 'Point', coordinates: [1, 2] });
  assert.throws(() => isBuild([isF()], {}), /zu wenige/);
  const lost = isF({ identifier: 'LOST' }, { type: 'Polygon', coordinates: [[[1, 1], [1, 1]]] });
  assert.throws(() => isBuild([isF(), lost], { min: 1 }), /verlieren beim Säubern/);
});

test('IS: CLI-Lauf schreibt Snapshot und Gruppenzeile', () => {
  const dir = mkdtempSync(join(tmpdir(), 'is-'));
  const inp = join(dir, 'in.json'), out = join(dir, 'out.json');
  writeFileSync(inp, JSON.stringify({ features: [isF(), isF({ identifier: 'B', name: 'x flugvöllur' })] }));
  assert.throws(() => execFileSync('node', [SCRIPT, 'is', inp, out, '--min', '3'], { stdio: 'pipe' }));
  const o = execFileSync('node', [SCRIPT, 'is', inp, out, '--min', '1']).toString();
  assert.match(o, /is: 2 Zonen/);
  assert.match(o, /is Gruppen: isAirfield 1, isArea 1/);
});

// ───────────── Bulgarien (CAA Bulgaria + BULATSA, GeoServer-WFS, Verzeichnis-Eingabe) ─────────────
const bgRing = [[23.3, 42.6], [23.4, 42.6], [23.4, 42.7], [23.3, 42.6]];
const bgCaa = (over = {}, geom) => ({ type: 'Feature', geometry: geom || { type: 'Polygon', coordinates: [bgRing] },
  properties: { id: 1, zone_id: 10, name: 'AEC-0000010', zone_type: 'Географска зона', restriction_code: 'REQ_AUTHORISATION',
    is_deleted: false, region: 'BGR', purpose: 'AUTHORIZATION', is_permanent: true,
    contact_name: 'Ivan Ivanov', contact_email: 'ivan@example.bg', contact_phone: '00359 2 000 0000',
    information: 'Identifier: TEST', applicant: 'ГД ГВА',
    message: ' Полети  само след разрешение. ', restriction_conditions: null,
    vertical_min_agl: 0, vertical_max_agl: 120, immediate_period_start: '2025-12-31T22:00:00Z', immediate_period_end: null, ...over } });
const bgAtc = (over = {}, geom) => ({ type: 'Feature', geometry: geom || { type: 'Polygon', coordinates: [bgRing] },
  properties: { id: 5, zone_id: 990, name: 'Bezmer MATZ', zone_type: 'Зона от РВД', is_deleted: false, identifier: 'S2815953',
    activation_status: 'ACTIVE', bflip_vertical_lower: 'GND', bflip_vertical_upper: 'FL105',
    immediate_period_start: '2023-05-12T00:00:00Z', immediate_period_end: '2036-12-31T00:00:00Z', ...over } });
const bgDir = (caa, atc) => {
  const dir = mkdtempSync(join(tmpdir(), 'bg-'));
  writeFileSync(join(dir, 'VGeoCAAZonesPublic.json'), JSON.stringify({ type: 'FeatureCollection', features: caa }));
  writeFileSync(join(dir, 'VGeoBULATSAZonesPublic.json'), JSON.stringify({ type: 'FeatureCollection', features: atc }));
  return dir;
};
const bgBuild = (caa, atc = [], opts = { min: 1 }) => buildZonesFromDir('bg', bgDir(caa, atc), opts);
const bgOne = (over, geom) => bgBuild([bgCaa(over, geom)])[0];

test('BG: Gruppen, Kennung, Volumen, Fenster, Behörde', () => {
  const a = bgOne();
  assert.equal(a.identifier, 'BG-10');
  assert.equal(a.country, 'BGR');
  assert.equal(a.type, 'COMMON');
  assert.equal(a.restriction, 'PROHIBITED');
  assert.equal(a.extendedProperties.group, 'bgAuth');
  assert.deepEqual(a.applicability, [{ permanent: 'YES', startDateTime: '2025-12-31T22:00:00Z' }]);
  assert.deepEqual(a.zoneAuthority, [{ name: 'CAA Bulgaria (ГД ГВА)', siteURL: 'https://uas.caa.bg/' }]);
  assert.equal(a.geometry.length, 1);
  assert.deepEqual([a.geometry[0].uomDimensions, a.geometry[0].lowerLimit, a.geometry[0].upperLimit,
    a.geometry[0].lowerVerticalReference, a.geometry[0].upperVerticalReference], ['M', 0, 120, 'AGL', 'AGL']);
  assert.equal(a.extendedProperties.official, 'Полети само след разрешение.');
  assert.equal(a.message, 'UAS zone requiring authorisation. A flight needs the prior permission of the Bulgarian Civil Aviation Administration; apply several working days ahead. Official text (Bulgarian): Полети само след разрешение.');
  const p = bgOne({ restriction_code: 'PROHIBITED', message: null });
  assert.equal(p.extendedProperties.group, 'bgProhibited');
  assert.equal(p.restriction, 'PROHIBITED');
  assert.equal(p.message, 'Prohibited UAS zone. Drone flights are not allowed.');
  assert.equal(p.extendedProperties.official, '');
  const n = bgOne({ restriction_code: 'CONDITIONAL' });
  assert.equal(n.extendedProperties.group, 'bgNotify');
  assert.equal(n.restriction, 'CONDITIONAL');
  assert.match(n.message, /^UAS zone with a notification duty\. Inform the zone's contact in advance; the contact is shown on the official map at uas\.caa\.bg\./);
  assert.equal(bgOne({ immediate_period_end: '2030-01-01T00:00:00Z' }).applicability[0].endDateTime, '2030-01-01T00:00:00Z');
  assert.equal(bgOne({ vertical_min_agl: 50 }).geometry[0].lowerLimit, 50);
  const h = bgOne({ vertical_min_agl: 50 });
  assert.equal(h.extendedProperties.group, 'bgAuthHigh');
  assert.equal(h.restriction, 'REQ_AUTHORISATION');
  assert.match(h.message, /^UAS zone requiring authorisation above its lower limit\. Below that height the zone does not restrict flights; above it a flight needs the prior permission of the Bulgarian Civil Aviation Administration\. Official text/);
  assert.equal(bgOne({ vertical_min_agl: 50, restriction_code: 'PROHIBITED' }).extendedProperties.group, 'bgProhibited');
  assert.equal(bgOne({ vertical_min_agl: 50, restriction_code: 'CONDITIONAL' }).extendedProperties.group, 'bgNotify');
});

test('BG: official = message + restriction_conditions (ohne Doppelung), keine Kontaktfelder', () => {
  assert.equal(bgOne({ restriction_conditions: 'Extra\n text' }).extendedProperties.official, 'Полети само след разрешение. Extra text');
  assert.equal(bgOne({ restriction_conditions: 'Полети само след разрешение.' }).extendedProperties.official, 'Полети само след разрешение.');
  assert.equal(bgOne({ message: null, restriction_conditions: ' Only this ' }).extendedProperties.official, 'Only this');
  const json = JSON.stringify(bgBuild([bgCaa()]));
  assert.ok(!json.includes('@'));
  assert.ok(!/contact_|ivan|00359|applicant|information|Identifier: /i.test(json));
  assert.equal(bgOne({ message: 'Mail ivan@example.bg bitte' }).extendedProperties.official, 'Mail bitte');
});

test('BG: gelöschte CAA-Zonen entfallen; BULATSA nur ab Boden und nicht gelöscht', () => {
  const z = bgBuild([bgCaa(), bgCaa({ zone_id: 11, name: 'X', is_deleted: true })],
    [bgAtc(), bgAtc({ zone_id: 1, name: 'Del', is_deleted: true }), bgAtc({ zone_id: 2, name: 'High', bflip_vertical_lower: '3000FT AMSL' }),
      bgAtc({ zone_id: 3, name: 'Low gnd', bflip_vertical_lower: 'gnd', bflip_vertical_upper: '1200FT' })]);
  assert.deepEqual(z.map(x => x.identifier), ['BG-ATC-990', 'BG-ATC-3', 'BG-10']);
  const a = z[0];
  assert.equal(a.restriction, 'CONDITIONAL');
  assert.equal(a.extendedProperties.group, 'bgAtc');
  assert.equal(a.extendedProperties.upperText, 'FL105');
  assert.equal(a.extendedProperties.official, '');
  assert.deepEqual(a.applicability, [{ permanent: 'NO', startDateTime: '2023-05-12T00:00:00Z', endDateTime: '2036-12-31T00:00:00Z' }]);
  assert.deepEqual([a.geometry[0].lowerLimit, a.geometry[0].lowerVerticalReference], [0, 'AGL']);
  assert.ok(!('upperLimit' in a.geometry[0]));
  assert.equal(a.message, 'Air traffic services zone. It can be activated at short notice; check the official map and NOTAMs before flying.');
});

test('BG: nicht-rote Zonen zuerst', () => {
  const z = bgBuild([bgCaa({ zone_id: 1, name: 'A', restriction_code: 'PROHIBITED' }), bgCaa({ zone_id: 2, name: 'B', restriction_code: 'CONDITIONAL' }),
    bgCaa({ zone_id: 3, name: 'C' })], [bgAtc()]);
  assert.deepEqual(z.map(x => x.restriction), ['CONDITIONAL', 'CONDITIONAL', 'PROHIBITED', 'PROHIBITED']);
});

test('BG: Abbrüche', () => {
  const bad = (over, geom) => assert.throws(() => bgOne(over, geom), /bg:/);
  bad({ restriction_code: 'NO_RESTRICTION' });
  bad({ restriction_code: null });
  bad({ vertical_max_agl: '120' });
  bad({ vertical_min_agl: null });
  bad({ name: '  ' });
  bad({ zone_id: null });
  bad({ immediate_period_start: null });
  bad({}, { type: 'MultiPolygon', coordinates: [[bgRing]] });
  bad({}, { type: 'Point', coordinates: [1, 2] });
  assert.throws(() => bgBuild([bgCaa(), bgCaa({ name: 'Other' })]), /bg: .*zone_id/);
  assert.throws(() => bgBuild([bgCaa()], [bgAtc({ bflip_vertical_upper: '' })]), /bg:/);
  assert.throws(() => bgBuild([bgCaa()], [bgAtc({ name: '' })]), /bg:/);
  assert.throws(() => bgBuild([bgCaa()], [bgAtc({}, { type: 'MultiPolygon', coordinates: [[bgRing]] })]), /bg:/);
  assert.throws(() => bgBuild([bgCaa()], [], {}), /zu wenige/);
  const lost = bgCaa({ zone_id: 99, name: 'LOST' }, { type: 'Polygon', coordinates: [[]] });
  assert.throws(() => bgBuild([bgCaa(), lost]), /bg: Polygon ohne Koordinaten/);
  assert.throws(() => buildZones('bg', '{}', { min: 1 }), /Verzeichnis/);
  assert.throws(() => buildZonesFromDir('bg', mkdtempSync(join(tmpdir(), 'bg-empty-'))), /fehlt/);
});

test('BG: CLI-Lauf schreibt Snapshot und Gruppenzeile; fehlende Datei lässt Zieldatei unberührt', () => {
  const dir = bgDir([bgCaa(), bgCaa({ zone_id: 11, name: 'B', restriction_code: 'PROHIBITED' }), bgCaa({ zone_id: 12, name: 'C', restriction_code: 'CONDITIONAL' })], [bgAtc()]);
  const out = join(mkdtempSync(join(tmpdir(), 'bgo-')), 'uas-zones-bg.json');
  assert.throws(() => execFileSync('node', [SCRIPT, 'bg', dir, out, '--min', '9'], { stdio: 'pipe' }));
  const o = execFileSync('node', [SCRIPT, 'bg', dir, out, '--min', '1']).toString();
  assert.match(o, /bg: 4 Zonen/);
  assert.match(o, /bg Gruppen: bgProhibited 1, bgAuth 1, bgAuthHigh 0, bgNotify 1, bgAtc 1/);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 4);
  const empty = mkdtempSync(join(tmpdir(), 'bg-none-'));
  assert.throws(() => execFileSync('node', [SCRIPT, 'bg', empty, out, '--min', '1'], { stdio: 'pipe' }));
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 4);
});

test('IS: verlorener Teil eines MultiPolygons bricht ab', () => {
  const ring = [[-21.9, 64.1], [-21.8, 64.1], [-21.8, 64.2], [-21.9, 64.1]];
  const bad = [[-21.9, 64.1], [-21.9, 64.1]];
  assert.throws(() => isBuild([isF({}, { type: 'MultiPolygon', coordinates: [[ring], [bad]] })]), /verlieren beim Säubern/);
  assert.equal(isBuild([isF({}, { type: 'MultiPolygon', coordinates: [[ring], [ring]] })])[0].geometry.length, 2);
});

// ── BG: flächenlose CAA-Zonen (Punkt/Linie) → Kreis ──
const bgPt = (id, ring) => bgCaa({ zone_id: id, name: `PT-${id}` }, { type: 'Polygon', coordinates: [ring] });
const mKx = Math.cos(43.3 * Math.PI / 180) * 111320;

test('BG: Punkt-Zone → Kreis mit Radius 25, pointGeometry, Satz vor „Official text“', () => {
  const p = [23.5912, 43.3378];
  const z = bgBuild([bgCaa(), bgPt(5, [p, p, p, p, p])]).find(x => x.identifier === 'BG-5');
  const hp = z.geometry[0].horizontalProjection;
  assert.deepEqual(hp, { type: 'Circle', center: [23.5912, 43.3378], radius: 25 });
  assert.equal(z.extendedProperties.pointGeometry, true);
  assert.equal(z.geometry[0].upperLimit, 120);
  assert.match(z.message, /apply several working days ahead\. The official geometry is a point or line; shown as a small circle\. Official text \(Bulgarian\): /);
  const normal = bgBuild([bgCaa()])[0];
  assert.equal(normal.extendedProperties.pointGeometry, undefined);
  assert.equal(normal.geometry[0].horizontalProjection.type, 'Polygon');
});

test('BG: Linien-Zone → Kreis um die Mitte, Radius = halbe Länge (aufgerundet) + 25', () => {
  const a = [23.6095, 43.3486], b = [23.6095, 43.3487];
  const z = bgBuild([bgCaa(), bgPt(6, [b, a, b, b, b])]).find(x => x.identifier === 'BG-6');
  const hp = z.geometry[0].horizontalProjection;
  assert.equal(hp.type, 'Circle');
  assert.deepEqual(hp.center, [23.6095, 43.34865]);
  assert.equal(hp.radius, Math.ceil(0.00005 * 111320) + 25);
  const ew = bgBuild([bgCaa(), bgPt(7, [[23.6124, 43.3383], [23.6125, 43.3383], [23.6125, 43.3383], [23.6124, 43.3383]])]).find(x => x.identifier === 'BG-7');
  assert.equal(ew.geometry[0].horizontalProjection.radius, Math.ceil(0.00005 * mKx) + 25);
});

test('BG: mehr als 30 flächenlose Zonen brechen ab, 30 genügen', () => {
  const p = [23.5, 43.3];
  const many = n => [bgCaa(), ...Array.from({ length: n }, (_, i) => bgPt(100 + i, [p, p, p, p, p]))];
  assert.equal(bgBuild(many(30)).length, 31);
  assert.throws(() => bgBuild(many(31)), /bg: zu viele flächenlose Zonen/);
  assert.throws(() => bgBuild([bgCaa(), bgCaa({ zone_id: 9, name: 'E' }, { type: 'Polygon', coordinates: [[]] })]), /bg:/);
});

test('BG CLI: Zeile „flächenlose Zonen als Kreis“', () => {
  const p = [23.5, 43.3];
  const dir = bgDir([bgCaa(), bgPt(5, [p, p, p, p, p])], []);
  const out = join(mkdtempSync(join(tmpdir(), 'bgc-')), 'o.json');
  const o = execFileSync('node', [SCRIPT, 'bg', dir, out, '--min', '1']).toString();
  assert.match(o, /bg flächenlose Zonen als Kreis: 1/);
});

// ───────────── Slowenien (CAA Slovenia, ArcGIS-FeatureServer, Verzeichnis mit einer Datei je Ebene) ─────────────
const siRing = [[14.5, 46.0], [14.6, 46.0], [14.6, 46.1], [14.5, 46.0]];
// Fixture-Feature je Ebene aus der Ebenentabelle: gültiger Einstufungstext der Gruppe, fiktive Kontaktfelder.
const siFeature = (layer, over = {}, id = 1, geom) => {
  const p = { OBJECTID: id, Kontakt: 'Max Muster, Beispielweg 1, max@example.si', Contact: 'Max Muster, max@example.si' };
  p[layer.name[0]] = `Zone ${layer.key}`;
  if (layer.rs) {
    p[layer.rs] = layer.group === 'siCtr' ? 'dovoljeno do višine 50 m AGL' : layer.group === 'siModel' ? 'dovoljenje za člane' : 'Prepovedano';
    p[layer.re] = layer.group === 'siCtr' ? 'allowed up to a height of 50 m AGL' : layer.group === 'siModel' ? 'permit for members' : 'Forbidden';
  }
  if (layer.es) { p[layer.es] = 'soglasje'; p[layer.ee] = 'approval from operator'; }
  return { type: 'Feature', id, geometry: geom || { type: 'Polygon', coordinates: [siRing] }, properties: { ...p, ...over } };
};
const siDir = (edit = () => {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'si-'));
  for (const l of SI_LAYERS) {
    const d = { type: 'FeatureCollection', features: [siFeature(l)] };
    if (edit(l, d) === 'skip') continue;
    writeFileSync(join(dir, l.file), JSON.stringify(d));
  }
  return dir;
};
const siBuild = (edit, opts = { min: 1 }) => buildZonesFromDir('si', siDir(edit), opts);
const siBy = (z, key) => z.find(x => x.identifier.startsWith(`SI-${key}-`));

test('SI: Ebenentabelle — 18 Ebenen, feste Gruppen, keine Pozidano/FIR2', () => {
  assert.equal(SI_LAYERS.length, 18);
  assert.deepEqual([...new Set(SI_LAYERS.map(l => l.group))].sort(), ['siAirfield', 'siCtr', 'siModel', 'siNotam', 'siProhibited']);
  assert.equal(SI_LAYERS.filter(l => l.group === 'siProhibited').length, 10);
  assert.ok(!SI_LAYERS.some(l => /Pozidano|FIR2/i.test(l.service)));
  assert.equal(new Set(SI_LAYERS.map(l => l.file)).size, 18);
});

test('SI: Gruppen, Ampel-Einstufung, Kennung, Höhen, Behörde, Text', () => {
  const z = siBuild();
  assert.equal(z.length, 18);
  const want = { siProhibited: 'PROHIBITED', siCtr: 'CONDITIONAL', siAirfield: 'REQ_AUTHORISATION', siNotam: 'CONDITIONAL', siModel: 'CONDITIONAL' };
  for (const l of SI_LAYERS) {
    const a = siBy(z, l.key);
    assert.equal(a.identifier, `SI-${l.key}-1`);
    assert.equal(a.extendedProperties.group, l.group);
    assert.equal(a.restriction, want[l.group], l.key);
    assert.equal(a.country, 'SVN');
    assert.equal(a.type, 'COMMON');
    assert.deepEqual(a.zoneAuthority, [{ name: 'CAA Slovenia', siteURL: 'https://caa.si/geografske-omejitve-za-uas.html' }]);
    assert.deepEqual([a.geometry[0].uomDimensions, a.geometry[0].lowerLimit, a.geometry[0].lowerVerticalReference], ['M', 0, 'AGL']);
    assert.equal(a.extendedProperties.lowerText, 'GND');
    assert.equal(a.applicability, undefined);
  }
  const n = siBy(z, 'NUKE');
  assert.equal(n.name, 'Zone NUKE');
  assert.equal(n.extendedProperties.upperText, '—');
  assert.ok(!('upperLimit' in n.geometry[0]));
  assert.equal(n.extendedProperties.official, 'Forbidden. Exceptions: approval from operator');
  assert.match(n.message, /^Prohibited UAS zone\. .* Official text: Forbidden\. Exceptions: approval from operator$/);
  assert.equal(siBy(z, 'CTR').extendedProperties.official, 'allowed up to a height of 50 m AGL. Exceptions: approval from operator');
  assert.equal(siBy(z, 'RSTA').extendedProperties.official, '');
  assert.equal(siBy(z, 'MODEL').extendedProperties.official, 'permit for members');
  assert.equal(siBy(z, 'RSTA').message.includes('Official text'), false);
});

test('SI: nicht-rote Zonen zuerst', () => {
  const z = siBuild();
  const firstRed = z.findIndex(x => x.restriction === 'PROHIBITED');
  assert.ok(firstRed > 0 && z.slice(firstRed).every(x => x.restriction === 'PROHIBITED'));
});

test('SI: englischer Text fehlt → slowenischer; Ausnahme-Rückfall; Name-Rückfall; auf 600 Zeichen gekappt; Kontakt nicht übernommen', () => {
  const l = SI_LAYERS.find(x => x.key === 'ELES');
  const z = siBuild((layer, d) => { if (layer === l) { const p = d.features[0].properties; p.RESTRICT_ = null; p.EXCEPTION = ''; p.NAZIV = ''; p.SUBJECT = ''; } });
  const a = siBy(z, 'ELES');
  assert.equal(a.extendedProperties.official, 'prepovedano. Exceptions: soglasje'.replace('prepovedano', 'Prepovedano'));
  assert.equal(a.name, 'ELES 1');
  const long = siBuild((layer, d) => { if (layer === l) d.features[0].properties.EXCEPTION = 'x'.repeat(900); });
  assert.equal(siBy(long, 'ELES').extendedProperties.official.length, 600);
  const json = JSON.stringify(z);
  assert.ok(!json.includes('@'));
  assert.ok(!/Max Muster|Beispielweg|Kontakt|Contact/.test(json));
  const mail = siBuild((layer, d) => { if (layer === l) d.features[0].properties.EXCEPTION = 'ask max@example.si now'; });
  assert.equal(siBy(mail, 'ELES').extendedProperties.official, 'Forbidden. Exceptions: ask now');
});

test('SI: URSIKS — Obergrenze in Metern AGL, wenn numerisch; sonst Abbruch', () => {
  const l = SI_LAYERS.find(x => x.key === 'URSIKS');
  const z = siBuild((layer, d) => { if (layer === l) d.features[0].properties.Upper = 150; });
  assert.deepEqual([siBy(z, 'URSIKS').geometry[0].upperLimit, siBy(z, 'URSIKS').geometry[0].upperVerticalReference], [150, 'AGL']);
  assert.equal(siBy(z, 'URSIKS').extendedProperties.upperText, undefined);
  assert.equal(siBy(siBuild((layer, d) => { if (layer === l) d.features[0].properties.Upper = '150'; }), 'URSIKS').geometry[0].upperLimit, 150);
  assert.throws(() => siBuild((layer, d) => { if (layer === l) d.features[0].properties.Upper = '150 ft'; }), /si: unbekannte Obergrenze/);
  assert.equal(siBy(siBuild((layer, d) => { if (layer === l) d.features[0].properties.Upper = null; d.features[0].properties.Visina = null; }), 'URSIKS').extendedProperties.upperText, '—');
});

test('SI: MultiPolygon und Löcher bleiben erhalten; Dubletten der Objektnummer brechen ab', () => {
  const l = SI_LAYERS.find(x => x.key === 'KOPER');
  const hole = [[14.52, 46.02], [14.54, 46.02], [14.54, 46.04], [14.52, 46.02]];
  const z = siBuild((layer, d) => { if (layer === l) d.features[0].geometry = { type: 'MultiPolygon', coordinates: [[siRing, hole], [siRing]] }; });
  const a = siBy(z, 'KOPER');
  assert.equal(a.geometry.length, 2);
  assert.equal(a.geometry[0].horizontalProjection.coordinates.length, 2);
  assert.throws(() => siBuild((layer, d) => { if (layer === l) d.features.push(siFeature(l, {}, 1)); }), /Kennung nicht eindeutig/);
});

test('SI: Abbrüche (strenger Bau)', () => {
  const ctr = SI_LAYERS.find(x => x.key === 'CTR'), eles = SI_LAYERS.find(x => x.key === 'ELES'), afld = SI_LAYERS.find(x => x.key === 'AFLD');
  const on = (l, fn) => (layer, d) => { if (layer === l) fn(d); };
  assert.throws(() => siBuild(on(eles, d => { d.features[0].properties.OMEJITEV = 'dovoljeno'; d.features[0].properties.RESTRICT_ = 'allowed'; })), /si: Einstufungstext ohne/);
  assert.throws(() => siBuild(on(afld, d => { d.features[0].properties.UAS_omejit = ''; d.features[0].properties.UAS_restri = 'allowed'; })), /si: Einstufungstext ohne/);
  assert.throws(() => siBuild(on(ctr, d => { d.features[0].properties.OMEJITEV = 'dovoljeno'; d.features[0].properties.UAS_restriction2 = 'allowed up to 120 m'; })), /si: CTR-Einstufungstext ohne „50 m“/);
  assert.throws(() => siBuild(on(eles, d => { d.features = []; })), /si: Ebene eles\.json liefert keine Zonen/);
  assert.throws(() => siBuild((layer) => (layer === eles ? 'skip' : undefined)), /Datei fehlt oder unlesbar: eles\.json/);
  assert.throws(() => siBuild(on(eles, d => { d.features[0].geometry = { type: 'Point', coordinates: [14.5, 46] }; })), /si: Geometrie/);
  assert.throws(() => siBuild(on(eles, d => { d.features[0].geometry = null; })), /si: Feature ohne/);
  assert.throws(() => siBuild(on(eles, d => { d.exceededTransferLimit = true; })), /si: Ebene eles\.json hat das Seitenlimit/);
  assert.throws(() => siBuild(on(eles, d => { d.features = Array.from({ length: 2000 }, (_, i) => siFeature(eles, {}, i + 1)); })), /Seitenlimit/);
  assert.throws(() => siBuild(on(eles, d => { delete d.features[0].id; delete d.features[0].properties.OBJECTID; })), /si: Feature ohne Objektnummer/);
  assert.throws(() => siBuild(on(eles, d => { d.features[0].geometry = { type: 'Polygon', coordinates: [[]] }; })), /si: .*Geometrie|verlieren/);
  assert.throws(() => siBuild(undefined, {}), /zu wenige Zonen für si: 18 < 80/);
  assert.throws(() => buildZones('si', '{}', { min: 1 }), /Verzeichnis/);
  assert.throws(() => buildZonesFromDir('si', mkdtempSync(join(tmpdir(), 'si-empty-'))), /fehlt/);
});

test('SI: si-urls — eine Zeile je Ebene: Dateiname und Adresse', () => {
  const out = execFileSync('node', [SCRIPT, 'si-urls']).toString().trim().split('\n');
  assert.equal(out.length, 18);
  for (const line of out) assert.match(line, /^[a-z-]+\.json https:\/\/services6\.arcgis\.com\/1F2lR3M9nMUYDj5l\/arcgis\/rest\/services\/[A-Za-z0-9_]+\/FeatureServer\/\d+\/query\?where=1%3D1&outFields=\*&outSR=4326&f=geojson$/);
  assert.deepEqual(out.map(l => l.split(' ')[0]), SI_LAYERS.map(l => l.file));
  assert.ok(out.includes('ctr.json https://services6.arcgis.com/1F2lR3M9nMUYDj5l/arcgis/rest/services/CTR_WGS_24/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson'));
  assert.ok(out.some(l => l.startsWith('mine.json ') && l.includes('/UAS_GEO_ZONES___March_2022_WFL1/FeatureServer/7/')));
});

test('SI: Flugplatz-Ebenen — Ausnahmetext entscheidet: Betreiber → siAirfield (gelb), nur spezielle Kategorie oder nichts Passendes → siSpecific (rot)', () => {
  const air = SI_LAYERS.filter(l => l.group === 'siAirfield');
  assert.equal(air.length, 4);
  const exc = { IFR: 'specific category: approval SloveniaControl', VFR: 'approval from aerodrome operator (see contact)', AFLD: 'approval from airfield operator', HELI: 'Approval from heliport + valid certificate for subcategory A2' };
  const z = siBuild((l, d) => { if (l.group === 'siAirfield') d.features[0].properties[l.ee] = exc[l.key]; });
  const g = Object.fromEntries(air.map(l => [l.key, siBy(z, l.key)]));
  assert.equal(g.IFR.extendedProperties.group, 'siSpecific');
  assert.equal(g.IFR.restriction, 'PROHIBITED');
  assert.match(g.IFR.message, /^Aerodrome zone for the specific category only\. The open category is not allowed here; flights in the specific category need the approval of air traffic control\. Official text: /);
  assert.equal(g.VFR.extendedProperties.group, 'siAirfield');
  assert.equal(g.VFR.restriction, 'REQ_AUTHORISATION');
  assert.equal(g.AFLD.extendedProperties.group, 'siAirfield');
  assert.equal(g.HELI.extendedProperties.group, 'siAirfield');   // „Approval from heliport“ = Zustimmung des Platzes
  for (const [txt, want] of [['approval from the airport + certificate', 'siAirfield'], ['Approval From Aerodrome', 'siAirfield'], ['approval from airfield manager', 'siAirfield'], ['approval from SloveniaControl', 'siSpecific'], ['approval from heliportX', 'siSpecific']]) {
    const zz = siBuild((l, d) => { if (l.key === 'HELI') d.features[0].properties[l.ee] = txt; });
    assert.equal(siBy(zz, 'HELI').extendedProperties.group, want, txt);
  }
  // ohne englischen Ausnahmetext: der slowenische wird nicht gedeutet → siSpecific; ohne jede Ausnahme ebenso
  let z2 = siBuild((l, d) => { if (l.key === 'VFR') d.features[0].properties[l.ee] = ''; });
  assert.equal(siBy(z2, 'VFR').extendedProperties.group, 'siSpecific');
  z2 = siBuild((l, d) => { if (l.key === 'VFR') { d.features[0].properties[l.ee] = ''; d.features[0].properties[l.es] = ''; } });
  assert.equal(siBy(z2, 'VFR').extendedProperties.group, 'siSpecific');
  // Betreiber und spezielle Kategorie zusammen → Betreiber gewinnt (Zustimmung des Betreibers genügt)
  z2 = siBuild((l, d) => { if (l.key === 'IFR') d.features[0].properties[l.ee] = 'specific category: approval from operator'; });
  assert.equal(siBy(z2, 'IFR').extendedProperties.group, 'siAirfield');
  // die übrigen Gruppen bleiben bei ihrer Ebene
  assert.equal(siBy(z2, 'NUKE').extendedProperties.group, 'siProhibited');
  assert.equal(siBy(z2, 'CTR').extendedProperties.group, 'siCtr');
});

test('SI: CLI-Lauf schreibt Snapshot und Gruppenzeile; fehlende Datei lässt Zieldatei unberührt', () => {
  const dir = siDir();
  const out = join(mkdtempSync(join(tmpdir(), 'sio-')), 'uas-zones-si.json');
  assert.throws(() => execFileSync('node', [SCRIPT, 'si', dir, out, '--min', '99'], { stdio: 'pipe' }));
  const o = execFileSync('node', [SCRIPT, 'si', dir, out, '--min', '1']).toString();
  assert.match(o, /si: 18 Zonen/);
  assert.match(o, /si Gruppen: siProhibited 10, siCtr 1, siAirfield 4, siSpecific 0, siNotam 2, siModel 1/);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 18);
  const empty = mkdtempSync(join(tmpdir(), 'si-none-'));
  assert.throws(() => execFileSync('node', [SCRIPT, 'si', empty, out, '--min', '1'], { stdio: 'pipe' }));
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 18);
});


// ───────────────────────── Slowakei ─────────────────────────
const skRow = (sk, en, val) => `<tr>\n<td><div style="font-weight:bold;">${sk}</div><div style="font-size:10px;">${en}</div></td>\n<td style="border:1px solid black;">${val}</td>\n</tr>`;
const skDesc = ({ head = 'PODMIENENÁ PREVÁDZKA UAS', headEn = 'CONDITIONAL UAS OPERATION', id = 'RUAS001M', restr = 'Let UAS povolený iba s povolením / UAS flight permitted only with approval.', valid = '<div>stála</div><div>permanent</div>', height = 'GND - 120m AGL' } = {}) =>
  `<![CDATA[<table style="x"><tr style="background:#ffff00;"><td colspan="2"><div style="font-weight:bold;">${head}</div><div>${headEn}</div></td></tr>
${skRow('Označenie', 'Identification', id)}
${skRow('Obmedzenie', 'Restriction', restr)}
${skRow('Doba platnosti', 'Validity period', valid)}
${skRow('Výška', 'Height', height)}
</table>]]>`;
const skRing = (x, y, d = 0.01) => `<LinearRing><coordinates>\n${x},${y},0 ${x + d},${y},0 ${x + d},${y + d},0 ${x},${y + d},0 ${x},${y},0 \n</coordinates></LinearRing>`;
const skPoly = (x, y, hole) => `<Polygon><outerBoundaryIs>${skRing(x, y, 0.1)}</outerBoundaryIs>${hole ? `<innerBoundaryIs>${skRing(x + 0.03, y + 0.03, 0.02)}</innerBoundaryIs>` : ''}</Polygon>`;
const skPm = (name, desc, geom) => `<Placemark><name>${name}</name><Snippet maxLines="0"></Snippet><description>${desc}</description><styleUrl>#s</styleUrl>${geom}</Placemark>`;
const skKml = folders => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>x.kml</name><Style id="a"><LineStyle><color>1</color></LineStyle></Style><Folder><name>Aktuálne</name>${folders.map(([n, pms]) => `<Folder><name>${n}</name>${pms.join('')}</Folder>`).join('')}</Folder></Document></kml>`;
const SK_ONE = skKml([['Stále', [
  skPm('RUAS001M', skDesc({ id: 'RUAS001M' }), skPoly(17, 48, true)),
  skPm('RUAS002M', skDesc({ id: 'RUAS002M', height: 'GND - 500m AGL', restr: 'Let UAS je povolený iba na základe súhlasu Ministerstva obrany / UAS Flights permitted only on the prior approval of the Ministry of Defence.' }), skPoly(18, 48)),
  skPm('Letisko Test', skDesc({ id: 'RUAS003-D', restr: 'Civilná prevádzka UAS je povolená len v osobitnej kategórii UAS. / Civil UAS operations are permitted only in the specific category of UAS.', valid: 'Počas prevádzkových hodín stanovišťa riadenia letovej prevádzky (TWR) Test<div>During operating hours</div>' }), skPoly(19, 48)),
]], ['CTR', [
  skPm('CTR Test', skDesc({ id: 'RUAS003-CTR-D', height: '30 - 120m AGL', restr: 'Civilná prevádzka UAS je povolená len v osobitnej kategórii UAS s výnimkou atypického vzdušného priestoru. / Civil UAS operations are permitted only in the specific category of UAS, with the exception of atypical airspace.' }), skPoly(20, 48)),
]], ['DÚ', [
  skPm('UAS PUAS001-D', skDesc({ head: 'ZAKÁZANÁ PREVÁDZKA UAS', headEn: 'PROHIBITED UAS OPERATION', id: 'PUAS001-D', restr: 'Zákaz / Civil UAS flights are prohibited.' }), skPoly(21, 48)),
]], ['Dočasné', [
  skPm('PUAS0166M', skDesc({ head: 'ZAKÁZANÁ PREVÁDZKA UAS', headEn: 'PROHIBITED UAS OPERATION', id: 'PUAS0166M', restr: 'Zákaz / Civil UAS flights are prohibited', valid: '23.11.2026 00:00 GMT+1 – 23.11.2026 23:59 GMT+1', height: 'GND - 2500ft AMSL' }), skPoly(22, 48)),
]]]);
const skBuild = (kml = SK_ONE, opts = {}) => buildSkZones(kml, { min: 1, ...opts });
const skBy = (zs, id) => zs.find(z => z.identifier === id);

test('SK: Gruppen, restriction, Kennung, Name, Länderkürzel', () => {
  const zs = skBuild();
  assert.equal(zs.length, 6);
  const g = Object.fromEntries(zs.map(z => [z.identifier, z.extendedProperties.group]));
  assert.equal(g.RUAS002M, 'skAuth'); assert.equal(g.PUAS0166M, 'skProhibited');
  assert.equal(g.RUAS001M, 'skConditional');
  assert.equal(g['RUAS003-D'], 'skSpecific');
  assert.equal(g['RUAS003-CTR-D'], 'skHigh');
  assert.equal(g['PUAS001-D'], 'skProhibited');
  const r = Object.fromEntries(zs.map(z => [z.identifier, z.restriction]));
  assert.equal(r.RUAS001M, 'CONDITIONAL'); assert.equal(r['RUAS003-D'], 'PROHIBITED');
  assert.equal(r['RUAS003-CTR-D'], 'CONDITIONAL'); assert.equal(r['PUAS001-D'], 'PROHIBITED');
  for (const z of zs) { assert.equal(z.country, 'SVK'); assert.equal(z.type, 'COMMON'); assert.equal(z.zoneAuthority[0].name, 'Dopravný úrad SR'); }
  assert.equal(skBy(zs, 'RUAS003-D').name, 'Letisko Test');
});

test('SK: nicht rote Zonen stehen vor den roten', () => {
  const zs = skBuild();
  const first = zs.findIndex(z => z.restriction === 'PROHIBITED');
  assert.ok(first > 0 && zs.slice(first).every(z => z.restriction === 'PROHIBITED'));
});

test('SK: Höhen (AGL, Bereich, AMSL) und amtliche Texte', () => {
  const zs = skBuild();
  let v = skBy(zs, 'RUAS001M').geometry[0];
  assert.deepEqual([v.uomDimensions, v.lowerLimit, v.lowerVerticalReference, v.upperLimit, v.upperVerticalReference], ['M', 0, 'AGL', 120, 'AGL']);
  assert.equal(skBy(zs, 'RUAS001M').extendedProperties.lowerText, 'GND');
  assert.equal(skBy(zs, 'RUAS001M').extendedProperties.upperText, '120 m AGL');
  v = skBy(zs, 'RUAS003-CTR-D').geometry[0];
  assert.deepEqual([v.lowerLimit, v.upperLimit], [30, 120]);
  assert.equal(skBy(zs, 'RUAS003-CTR-D').extendedProperties.lowerText, '30 m AGL');
  v = skBy(zs, 'PUAS0166M').geometry[0];
  assert.deepEqual([v.uomDimensions, v.lowerLimit, v.lowerVerticalReference, v.upperLimit, v.upperVerticalReference], ['FT', 0, 'AGL', 2500, 'AMSL']);
  assert.equal(skBy(zs, 'PUAS0166M').extendedProperties.upperText, '2500 ft AMSL');
});

test('SK: official = englischer Teil, sonst slowakischer; höchstens 600 Zeichen; message mit festem Satz', () => {
  const zs = skBuild();
  assert.equal(skBy(zs, 'RUAS001M').extendedProperties.official, 'UAS flight permitted only with approval.');
  assert.match(skBy(zs, 'RUAS001M').message, /Official text: UAS flight permitted only with approval\.$/);
  const noEn = skKml([['Stále', [skPm('N1', skDesc({ id: 'N1', restr: 'Nur slowakischer Text ohne Schrägstrich.' }), skPoly(17, 48))]]]);
  assert.equal(skBuild(noEn)[0].extendedProperties.official, 'Nur slowakischer Text ohne Schrägstrich.');
  const long = skKml([['Stále', [skPm('N1', skDesc({ id: 'N1', restr: `Text sk / ${'x'.repeat(900)}` }), skPoly(17, 48))]]]);
  assert.equal(skBuild(long)[0].extendedProperties.official.length, 600);
});

test('SK: Löcher werden Innenringe, MultiGeometry ergibt mehrere Volumen, Linien werden gezählt und übersprungen', () => {
  const multi = skPm('M1', skDesc({ id: 'M1', restr: 'a / b' }), `<MultiGeometry>${skPoly(17, 48)}${skPoly(18, 48, true)}<LineString><coordinates>17,48,0 17.1,48.1,0</coordinates></LineString></MultiGeometry>`);
  const line = skPm('L1', skDesc({ id: 'L1', restr: 'a / b' }), '<LineString><coordinates>17,48,0 17.1,48.1,0</coordinates></LineString>');
  const logs = [];
  const zs = skBuild(skKml([['Stále', [multi, line, skPm('P1', skDesc({ id: 'P1', restr: 'a / b' }), skPoly(19, 48, true))]]]), { log: m => logs.push(m) });
  assert.equal(zs.length, 2);
  assert.equal(skBy(zs, 'M1').geometry.length, 2);
  assert.equal(skBy(zs, 'M1').geometry[1].horizontalProjection.coordinates.length, 2);   // Außenring + Loch
  assert.equal(skBy(zs, 'P1').geometry[0].horizontalProjection.coordinates.length, 2);
  assert.ok(logs.includes('sk übersprungene Linien: 1'));
});

test('SK: mehr als 20 übersprungene Linien → Abbruch', () => {
  const line = i => skPm(`L${i}`, skDesc({ id: `L${i}`, restr: 'a / b' }), '<LineString><coordinates>17,48,0 17.1,48.1,0</coordinates></LineString>');
  const ok = skKml([['Stále', [skPm('P1', skDesc({ id: 'P1', restr: 'a / b' }), skPoly(19, 48)), ...Array.from({ length: 20 }, (_, i) => line(i))]]]);
  assert.equal(skBuild(ok).length, 1);
  const bad = skKml([['Stále', [skPm('P1', skDesc({ id: 'P1', restr: 'a / b' }), skPoly(19, 48)), ...Array.from({ length: 21 }, (_, i) => line(i))]]]);
  assert.throws(() => skBuild(bad), /sk: zu viele Placemarks ohne Fläche/);
});

test('SK: Gültigkeit — Datumsfenster in UTC, Betriebszeiten und „stála“ dauerhaft, Unlesbares dauerhaft mit Zählung', () => {
  const logs = [];
  const zs = skBuild(skKml([['Stále', [
    skPm('V1', skDesc({ id: 'V1', restr: 'a / b', valid: '23.11.2026 12:00 GMT+1 – 23.11.2026 24:00 GMT+1' }), skPoly(17, 48)),
    skPm('V2', skDesc({ id: 'V2', restr: 'a / b', valid: '01.06.2026 08:00 GMT+2 – 02.06.2026 10:30 GMT+2' }), skPoly(18, 48)),
    skPm('V3', skDesc({ id: 'V3', restr: 'a / b', valid: 'irgendwann im Herbst' }), skPoly(19, 48)),
    skPm('V4', skDesc({ id: 'V4', restr: 'a / b', valid: '<div>Stála</div><div>permanent</div>' }), skPoly(20, 48)),
  ]]]), { log: m => logs.push(m) });
  assert.deepEqual(skBy(zs, 'V1').applicability, [{ permanent: 'NO', startDateTime: '2026-11-23T11:00:00Z', endDateTime: '2026-11-23T23:00:00Z' }]);   // 24:00 = Ende des Tages
  assert.deepEqual(skBy(zs, 'V2').applicability, [{ permanent: 'NO', startDateTime: '2026-06-01T06:00:00Z', endDateTime: '2026-06-02T08:30:00Z' }]);
  for (const id of ['V3', 'V4']) assert.ok(!('applicability' in skBy(zs, id)), id);
  assert.ok(logs.includes('sk Gültigkeit nicht lesbar: 1'));
});

test('SK: skSpecific nur bei Untergrenze 0 und eindeutigem englischem Text; sonst skConditional/skHigh', () => {
  const mk = (id, restr, height) => skPm(id, skDesc({ id, restr, height }), skPoly(17, 48));
  const zs = skBuild(skKml([['Stále', [
    mk('A', 'x / Civil UAS operations are permitted only in the specific category of UAS.', 'GND - 120m AGL'),
    mk('B', 'x / Civil UAS operations are permitted only in the specific category of UAS', 'GND - 120m AGL'),
    mk('C', 'x / Civil UAS operations are permitted only in the specific category of UAS, with the exception of atypical airspace.', 'GND - 120m AGL'),
    mk('D', 'x / Civil UAS operations are permitted only in the specific category of UAS.', '30 - 120m AGL'),
    mk('E', 'x / Flight permitted in the open and specific category.', 'GND - 120m AGL'),
  ]]]));
  const g = Object.fromEntries(zs.map(z => [z.identifier, z.extendedProperties.group]));
  assert.deepEqual(g, { A: 'skSpecific', B: 'skSpecific', C: 'skConditional', D: 'skHigh', E: 'skConditional' });
});

test('SK: skAuth — „permitted only with/on the prior authorization/approval of“ ab Boden rot; Reihenfolge verboten → High → Specific → Auth → Conditional', () => {
  const mk = (id, restr, height = 'GND - 120m AGL', head) => skPm(id, skDesc({ id, restr, height, ...(head ? { head, headEn: 'PROHIBITED UAS OPERATION' } : {}) }), skPoly(17, 48));
  const zs = skBuild(skKml([['Stále', [
    mk('A', 'x / Flight permitted only with the prior authorization of the critical entity.'),
    mk('B', 'x / UAS Flights permitted only on the prior approval of the Ministry of Defence.'),
    mk('C', 'x / UAS flight permitted only with the Prior Authorisation of the operator'),
    mk('D', 'x / Flight permitted only with the prior authorization of the critical entity.', '30 - 120m AGL'),
    mk('E', 'x / Flight permitted with prior approval of the operator.'),
    mk('F', 'x / Flight permitted only with the prior approval of the operator.', 'GND - 120m AGL', 'ZAKÁZANÁ PREVÁDZKA UAS'),
    mk('G', 'x / Civil UAS operations are permitted only in the specific category of UAS.'),
    mk('H', 'x / Civil UAS operations within the zone are permitted only for flights of the Zoo and subject to its prior consent, regardless of the operator'),
    mk('I', 'x / Flight is subject to the prior authorisation of the owner.'),
    mk('J', 'x / Flight is subject to a prior consent of the owner.'),
    // kein Trenner „ / “: Muster gelten für den ganzen Text
    mk('K', 'Let povolený iba s predchádzajúcim povolením. Flight permitted only with the prior authorization of the critical entity.'),
    mk('L', 'Civilná prevádzka UAS je povolená len v osobitnej kategórii UAS. Civil UAS operations are permitted only in the specific category of UAS.'),
    mk('M', 'Civilná prevádzka UAS je povolená len v osobitnej kategórii UAS s výnimkou. Civil UAS operations are permitted only in the specific category of UAS, with the exception of atypical airspace.'),
  ]]]));
  const g = Object.fromEntries(zs.map(z => [z.identifier, z.extendedProperties.group]));
  assert.deepEqual(g, { A: 'skAuth', B: 'skAuth', C: 'skAuth', D: 'skHigh', E: 'skConditional', F: 'skProhibited', G: 'skSpecific', H: 'skAuth', I: 'skAuth', J: 'skConditional', K: 'skAuth', L: 'skSpecific', M: 'skConditional' });
  for (const z of zs) assert.equal(z.restriction, ['skAuth', 'skSpecific', 'skProhibited'].includes(g[z.identifier]) ? 'PROHIBITED' : 'CONDITIONAL');
  assert.match(skBy(zs, 'A').message, /^Zone requiring prior consent\. A flight is allowed only with the prior approval of the body named in the official text\. Official text: /);
});

test('SK: Ordner-<name> muss nicht direkt nach <Folder> stehen', () => {
  const pm = skPm('P1', skDesc({ id: 'P1', restr: 'a / b' }), skPoly(17, 48));
  const kml = `<kml><Document><Folder><open>1</open><Snippet>x</Snippet><name>Stále</name>${pm}</Folder><Folder><Style id="q"><LineStyle><color>1</color></LineStyle></Style><name>CTR</name>${skPm('P2', skDesc({ id: 'P2', restr: 'a / b' }), skPoly(18, 48))}</Folder><Folder>${skPm('P3', skDesc({ id: 'P3', restr: 'a / b' }), skPoly(19, 48))}</Folder></Document></kml>`;
  const zs = skBuild(kml);
  assert.deepEqual(zs.map(z => [z.identifier, z.extendedProperties.folder]).sort(), [['P1', 'Stále'], ['P2', 'CTR'], ['P3', '']]);
});

test('SK: Dubletten bekommen -2, -3; mehr als 5 Dubletten → Abbruch; Kennung ohne amtliche Kennung = Name', () => {
  const dup = n => skKml([['Stále', Array.from({ length: n }, (_, i) => skPm('Z', skDesc({ id: 'DUP', restr: 'a / b' }), skPoly(17 + i * 0.2, 48)))]]);
  assert.deepEqual(skBuild(dup(3)).map(z => z.identifier).sort(), ['DUP', 'DUP-2', 'DUP-3']);
  assert.throws(() => skBuild(dup(7)), /sk: .*Dublet/);
  const noId = skKml([['Stále', [skPm('Nur Name', skDesc({ id: '', restr: 'a / b' }), skPoly(17, 48))]]]);
  assert.equal(skBuild(noId)[0].identifier, 'Nur Name');
});

test('SK: Abbrüche — unbekannte Überschrift, unbekannte Höhe, fehlende Höhe, keine Beschreibung, unbekannte Einheit', () => {
  const one = d => skKml([['Stále', [skPm('X', d, skPoly(17, 48))]]]);
  assert.throws(() => skBuild(one(skDesc({ head: 'NEZNÁMA', headEn: 'UNKNOWN' }))), /sk: unbekannte Einstufung bei X/);
  for (const h of ['GND - 120 AGL', '0 - 120m AMSL', 'FL100', '', 'GND - 120m']) assert.throws(() => skBuild(one(skDesc({ height: h }))), /sk: unbekannte Höhe/, h);
  assert.throws(() => skBuild(one('')), /sk: Beschreibung fehlt bei X/);
  assert.throws(() => skBuild(one(skDesc({ height: '10 - 5m AGL' }))), /sk: unbekannte Höhe/);
});

test('SK: Höhen in Schreibvarianten (Leerzeichen, Groß-/Kleinschreibung) werden gelesen', () => {
  const mk = (id, h) => skPm(id, skDesc({ id, restr: 'a / b', height: h }), skPoly(17, 48));
  const zs = skBuild(skKml([['Stále', [mk('A', 'gnd-120M agl'), mk('B', '30 - 120 m AGL'), mk('C', 'GND - 5000 ft AMSL')]]]));
  assert.equal(skBy(zs, 'A').geometry[0].upperLimit, 120);
  assert.equal(skBy(zs, 'B').geometry[0].lowerLimit, 30);
  assert.equal(skBy(zs, 'C').geometry[0].upperVerticalReference, 'AMSL');
});

test('SK: Entities und HTML in Beschreibung werden bereinigt; kein @ im Ergebnis', () => {
  const d = skDesc({ id: 'E1', restr: 'Let &amp; <b>Test</b> &lt;x&gt; / Flight &amp; <i>test</i>. Kontakt a@b.sk' });
  const z = skBuild(skKml([['Stále', [skPm('E1', d, skPoly(17, 48))]]]))[0];
  assert.equal(z.extendedProperties.official, 'Flight & test. Kontakt');
  assert.ok(!JSON.stringify(z).includes('@'));
});

test('SK: Zonenzahl unter Mindestzahl, Polygon ohne Außenring, fehlendes Fläche-Volumen → Abbruch', () => {
  assert.throws(() => buildSkZones(SK_ONE), /zu wenige Zonen für sk: 6 < 150/);
  const bad = skKml([['Stále', [skPm('X', skDesc({ restr: 'a / b' }), '<Polygon><outerBoundaryIs><LinearRing><coordinates>17,48,0 17.1,48,0</coordinates></LinearRing></outerBoundaryIs></Polygon>')]]]);
  assert.throws(() => skBuild(bad), /sk: /);
  assert.throws(() => skBuild('<kml><Document></Document></kml>'), /sk: /);
});

test('SK: sk-link — genau eine ZIP-Adresse, https, Nicht-ASCII kodiert', () => {
  const page = '<a href="http://letectvo.nsat.sk/wp-content/uploads/sites/2/2026/11/Aktuálne-19.11.2026.zip">Stiahnuť</a> <a href="/x.pdf">pdf</a>';
  assert.equal(findSkZipUrl(page), 'https://letectvo.nsat.sk/wp-content/uploads/sites/2/2026/11/Aktu%C3%A1lne-19.11.2026.zip');
  assert.equal(findSkZipUrl(page + page), 'https://letectvo.nsat.sk/wp-content/uploads/sites/2/2026/11/Aktu%C3%A1lne-19.11.2026.zip');
  assert.equal(findSkZipUrl('<a href="/wp-content/a.zip">x</a>', 'https://letectvo.nsat.sk'), 'https://letectvo.nsat.sk/wp-content/a.zip');
  assert.throws(() => findSkZipUrl('<a href="x.pdf">x</a>'), /sk-link: genau eine/);
  assert.throws(() => findSkZipUrl('<a href="https://a.sk/1.zip">a</a><a href="https://a.sk/2.zip">b</a>'), /sk-link: genau eine/);
});

test('SK: CLI sk-link und sk (KML-Datei) mit Konsolenzeilen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sk-'));
  const page = join(dir, 'p.html');
  writeFileSync(page, '<a href="https://letectvo.nsat.sk/a/B%C3%A1.zip">z</a>');
  assert.equal(execFileSync('node', [SCRIPT, 'sk-link', page]).toString().trim(), 'https://letectvo.nsat.sk/a/B%C3%A1.zip');
  writeFileSync(page, '<p>nichts</p>');
  assert.throws(() => execFileSync('node', [SCRIPT, 'sk-link', page], { stdio: 'pipe' }));
  const kml = join(dir, 'a.kml'), out = join(dir, 'o.json');
  writeFileSync(kml, SK_ONE);
  const log = execFileSync('node', [SCRIPT, 'sk', kml, out, '--min', '1']).toString();
  assert.match(log, /sk: 6 Zonen → /);
  assert.match(log, /sk Gruppen: skProhibited 2, skSpecific 1, skAuth 1, skHigh 1, skConditional 1/);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).length, 6);
  assert.equal(readFileSync(out.replace(/\.json$/, '') + '.version', 'utf8').trim(), createHash('sha256').update(readFileSync(out)).digest('hex'));
});
