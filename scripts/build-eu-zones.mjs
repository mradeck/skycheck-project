#!/usr/bin/env node
// SkyCheck — amtliche UAS-Geozonen (LU/NO/EE/SE/BE/NL/RO/FI/IS/BG/SI/SK) → kanonisches ED-269-Array.
// Reine Transformation, kein Netzwerkzugriff. Aufruf:
//   node scripts/build-eu-zones.mjs <lu|no|ee|be> <eingabedatei> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs se <eingabeverzeichnis> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs nl <eingabedatei> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs ro <eingabedatei> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs fi <eingabedatei> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs is <eingabedatei> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs bg <eingabeverzeichnis> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs si <eingabeverzeichnis> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs sk <eingabe.kml> <ausgabe.json> [--min N]
//   node scripts/build-eu-zones.mjs nl-link <seite.html>   (gibt die Download-Adresse aus)
//   node scripts/build-eu-zones.mjs si-urls                (je Zeile: <dateiname> <adresse>)
//   node scripts/build-eu-zones.mjs sk-link <seite.html>   (gibt die ZIP-Adresse aus)
// Schreibt <ausgabe.json> und daneben <ausgabe>.version (SHA-256 der Ausgabe).
// Bei jedem Fehler: Exit-Code 1, die Ausgabedatei bleibt unverändert.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

// Schutz gegen abgeschnittene Downloads (echte Größen 2026-10: LU 43, NO 1390, EE 241, SE ~390, BE 582).
const MIN_ZONES = { lu: 20, no: 500, ee: 100, se: 250, be: 300, nl: 500, ro: 900, fi: 500, is: 100, bg: 500, si: 80, sk: 150 };
// Reine Darstellungs-/Doppelfelder der EANS-Karte, die SkyCheck nicht braucht.
const EE_DROP = ['strokeColor', 'fillColor', 'hidden', 'metaData', 'lower', 'lowerMeters',
  'upper', 'upperMeters', 'airspacetype', 'airspaceclass'];

const r5 = n => Math.round(n * 1e5) / 1e5;

function cleanRing(ring) {
  const out = [];
  for (const p of ring || []) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const q = [r5(p[0]), r5(p[1])];
    const last = out[out.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  return out.length >= 4 ? out : null;   // geschlossener Ring braucht ≥ 4 Punkte
}

function cleanVolume(g) {
  const hp = g && g.horizontalProjection;
  if (!hp) return null;
  if (hp.type === 'Polygon') {
    const rings = (hp.coordinates || []).map(cleanRing);
    if (!rings[0]) return null;            // ohne Außenring keine Fläche
    return { ...g, horizontalProjection: { type: 'Polygon', coordinates: rings.filter(Boolean) } };
  }
  if (hp.type === 'Circle' && Array.isArray(hp.center)
      && Number.isFinite(hp.center[0]) && Number.isFinite(hp.center[1])) {
    return { ...g, horizontalProjection: { ...hp, center: [r5(hp.center[0]), r5(hp.center[1])] } };
  }
  return null;
}

function toZones(country, data) {
  if (country === 'ee') {
    return (data.features || [])
      .filter(f => f && f.properties && f.properties.hidden !== true)
      .map(f => {
        const p = { ...f.properties };
        p.geometry = Array.isArray(p.geometry) ? p.geometry : (p.geometry ? [p.geometry] : []);
        if (typeof p.reason === 'string') p.reason = [p.reason];
        for (const k of EE_DROP) delete p[k];
        return p;
      });
  }
  return Array.isArray(data) ? data : (data.features || data.UASZoneVersion || data.zones || []);
}

// ───────────────────────── Schweden (LFV / Transportstyrelsen, CC BY 4.0) ─────────────────────────
// Eingabe: Verzeichnis mit diesen Dateien (WFS-GeoJSON bzw. die ED-318-Datei).
export const SE_FILES = ['RSTA.json', 'DNGA.json', 'ATZ.json', 'TIZ.json', 'CTR.json',
  'HKP1K.json', 'RWY5K.json', 'uas_zones_ED318.json'];
const SE_AUTHORITY = [{ name: 'LFV / Transportstyrelsen (CC BY 4.0)', siteURL: 'https://dronechart.lfv.se/' }];
const SE_RULES = 'Conditions for drone flights apply — see dronechart.lfv.se and the rules of Transportstyrelsen.';
// Feste neutrale Sätze für Layer ohne eigenen Beschreibungstext (kein eigener Regeltext).
const SE_TEXT = {
  CTR: `Control zone. ${SE_RULES}`,
  ATZ: `Aerodrome traffic zone. ${SE_RULES}`,
  TIZ: `Traffic information zone. ${SE_RULES}`,
  RWY5K: `Airport zone, 5 km around an airport. ${SE_RULES}`,
  HKP1K: `Heliport zone, 1 km around a heliport. ${SE_RULES}`,
};
const SE_RESTRICTION = { RSTA: 'PROHIBITED', RWY5K: 'REQ_AUTHORISATION',
  DNGA: 'CONDITIONAL', CTR: 'CONDITIONAL', ATZ: 'CONDITIONAL', TIZ: 'CONDITIONAL', HKP1K: 'CONDITIONAL' };

// Höhe aus den LFV-Textfeldern: 'GND' → 0 AGL; Zahl → Fuß AMSL; 'FL nnn' → nnn×100 Fuß, Bezug STD;
// 'UNL'/leer → kein Wert; jede andere Form → Abbruch (nie stillschweigend „keine Grenze").
function parseSeAlt(v) {
  const t = String(v == null ? '' : v).trim();
  if (t === '' || /^UNL$/i.test(t)) return null;
  if (/^GND$/i.test(t)) return { value: 0, ref: 'AGL' };
  if (/^\d+(\.\d+)?$/.test(t)) return { value: Number(t), ref: 'AMSL' };
  const fl = /^FL\s*(\d+)$/i.exec(t);
  if (fl) return { value: Number(fl[1]) * 100, ref: 'STD' };
  throw new Error(`se: unbekannte Höhenangabe "${t}"`);
}

// Einstufung prüfen: US-Schreibweise normalisieren, alles Unbekannte (auch null/leer) bricht ab.
const RESTRICTIONS = ['PROHIBITED', 'REQ_AUTHORISATION', 'CONDITIONAL', 'NO_RESTRICTION'];
function normRestriction(country, value, what) {
  const r = value === 'REQ_AUTHORIZATION' ? 'REQ_AUTHORISATION' : value;
  if (!RESTRICTIONS.includes(r)) throw new Error(`${country}: unbekannte Einstufung ${JSON.stringify(value)} bei ${what}`);
  return r;
}

// GeoJSON-Geometrie → Liste horizontaler Projektionen (MultiPolygon: je Teilpolygon eine).
function projectionsOf(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') return [{ type: 'Polygon', coordinates: geom.coordinates }];
  if (geom.type === 'MultiPolygon') {
    return (geom.coordinates || []).map(c => ({ type: 'Polygon', coordinates: c }));
  }
  return [];
}

function polygonVolumes(geom, limits) {
  return projectionsOf(geom).map(hp => ({ ...limits, horizontalProjection: hp }));
}

function seLfvLimits(p, withHeights) {
  if (!withHeights) return { uomDimensions: 'M' };
  const lo = parseSeAlt(p.LOWER), up = parseSeAlt(p.UPPER);
  const o = { uomDimensions: 'FT' };
  if (lo) { o.lowerLimit = lo.value; o.lowerVerticalReference = lo.ref; }
  if (up) { o.upperLimit = up.value; o.upperVerticalReference = up.ref; }
  return o;
}

function seZone(layer, key, name, message, geometry, restriction) {
  return { identifier: `SE-${layer}-${key}`, country: 'SWE', name, type: 'COMMON', restriction,
    typeCode: layer, message, zoneAuthority: SE_AUTHORITY, geometry };
}

// Kompakter, stabiler Kennungsteil: Leerraum/Sonderzeichen → '_'; leer bleibt leer (finish() bricht ab).
const idPart = v => (v == null ? '' : String(v)).trim().replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^_+|_+$/g, '');

const seFeatures = (text, file) => {
  const d = JSON.parse(String(text).replace(/^\uFEFF/, ''));
  if (!d || !Array.isArray(d.features) || !d.features.length) throw new Error(`${file}: keine Features`);
  return d.features.filter(f => f && f.properties && f.geometry);
};

const enText = arr => {
  const a = Array.isArray(arr) ? arr.filter(x => x && typeof x.text === 'string' && x.text) : [];
  const en = a.find(x => String(x.lang || '').toLowerCase().startsWith('en'));
  return { a, best: (en || a[0] || {}).text || '' };
};

// limitedApplicability → applicability: je Fenster permanent 'NO' (mit Ende) bzw. 'YES' (offen).
function seApplicability(windows) {
  if (!Array.isArray(windows) || !windows.length) return null;
  const out = windows.filter(w => w && w.startDateTime).map(w => {
    const a = { startDateTime: w.startDateTime };
    if (w.endDateTime) a.endDateTime = w.endDateTime;
    a.permanent = w.endDateTime ? 'NO' : 'YES';
    if (w.schedule !== undefined) a.schedule = w.schedule;
    return a;
  });
  return out.length ? out : null;
}

// ED-318-Geometrie (Kreis oder Polygon) plus `layer` → Liste von Volumen. Gemeinsam für SE und NL;
// die länderspezifischen Prüfungen (Höhenbezug, Einheit) liegen bewusst nicht hier.
function ed318Volumes(g) {
  const L = g.layer || {};
  const uom = String(L.uom || '').toLowerCase() === 'ft' ? 'FT' : 'M';
  const limits = { uomDimensions: uom };
  if (Number.isFinite(L.lower)) { limits.lowerLimit = L.lower; limits.lowerVerticalReference = L.lowerReference; }
  if (Number.isFinite(L.upper)) { limits.upperLimit = L.upper; limits.upperVerticalReference = L.upperReference; }
  if (g.type === 'Point' && g.extent && g.extent.subType === 'Circle' && Number.isFinite(g.extent.radius)) {
    return [{ ...limits, horizontalProjection: { type: 'Circle', center: g.coordinates, radius: g.extent.radius } }];
  }
  return polygonVolumes(g, limits);
}

function seEd318(f) {
  const p = f.properties, g = f.geometry;
  const geometry = ed318Volumes(g);
  const restriction = normRestriction('se', p.type, `ED-318 ${p.identifier}`);
  const name = enText(p.name).best || p.identifier;
  const msgs = enText(p.message);
  const z = seZone('ED318', idPart(p.identifier), name, msgs.best, geometry, restriction);
  if (Array.isArray(p.reason)) z.reason = p.reason;
  const app = seApplicability(p.limitedApplicability);
  if (app) z.applicability = app;
  if (msgs.a.length > 1) {
    z.extendedProperties = { localizedMessages: msgs.a.map(m => ({ language: m.lang, message: m.text })) };
  }
  return z;
}

export function buildSeZones(files, opts = {}) {
  const out = [];
  const lfv = (layer, keyOf, nameOf, msgOf, { withHeights = true, keep = () => true, level = () => SE_RESTRICTION[layer] } = {}) => {
    for (const f of seFeatures(files[layer], layer)) {
      const p = f.properties;
      if (!keep(p)) continue;
      out.push(seZone(layer, keyOf(p), nameOf(p), msgOf(p),
        polygonVolumes(f.geometry, seLfvLimits(p, withHeights)), level(p)));
    }
  };
  const loc = p => p.LOCATION || p.NAMEOFAREA;
  const byName = p => idPart(p.NAMEOFAREA);
  const byMsid = p => idPart(p.MSID);
  // Genehmigung laut Beschreibung nur bei Bekanntgabe per NOTAM/AIP SUP → gelb statt rot (Aktivierung zeigt der Live-Knopf rot).
  const SE_NOTAM_ONLY = /(?:endast\s+när\s+så\s+tillkännages|only\s+when\s+so\s+is\s+promulgated)\s+(?:genom|by)\s+NOTAM/i;
  lfv('RSTA', byName, loc, p => p.COMMENT_2 || '', { keep: p => /^GND$/i.test(String(p.LOWER).trim()),
    level: p => SE_NOTAM_ONLY.test(String(p.COMMENT_2 || '')) ? 'REQ_AUTHORISATION' : SE_RESTRICTION.RSTA });
  lfv('DNGA', byName, loc, p => p.COMMENT_2 || '');
  lfv('CTR', byMsid, loc, () => SE_TEXT.CTR, { keep: p => p.POSITIONINDICATOR !== 'ESGP' });
  lfv('ATZ', byName, loc, () => SE_TEXT.ATZ, { keep: p => p.POSITIONINDICATOR !== 'ESGP' });
  lfv('TIZ', byName, loc, () => SE_TEXT.TIZ);
  lfv('RWY5K', p => idPart(p.POSITIONIN), p => `Airport 5 km: ${p.NAMEOFAREA}`, () => SE_TEXT.RWY5K, { withHeights: false });
  lfv('HKP1K', p => idPart(p.POSITIONIN), p => `Heliport 1 km: ${p.LOCATION}`, () => SE_TEXT.HKP1K, { withHeights: false });
  for (const f of seFeatures(files.ED318, 'uas_zones_ED318')) out.push(seEd318(f));
  return finish('se', out, opts);
}

// Liest die Dateien; fehlt eine oder ist sie leer/unlesbar → Abbruch (kein Teil-Snapshot).
export function buildZonesFromDir(country, dir, opts = {}) {
  if (country !== 'se' && country !== 'bg' && country !== 'si') throw new Error(`Verzeichnis-Eingabe nur für se, bg und si, nicht ${country}`);
  const names = country === 'se' ? SE_FILES : country === 'si' ? SI_FILES : BG_FILES;
  const files = {};
  for (const name of names) {
    let text;
    try { text = readFileSync(join(dir, name), 'utf8'); }
    catch (e) { throw new Error(`Datei fehlt oder unlesbar: ${name}`); }
    if (!text.trim()) throw new Error(`Datei leer: ${name}`);
    files[country === 'si' ? name : name.replace(/\.json$/, '').replace('uas_zones_ED318', 'ED318')] = text;
  }
  if (country === 'si') return buildSiZones(files, opts);
  if (country === 'bg') return buildBgZones({ caa: files.VGeoCAAZonesPublic, atc: files.VGeoBULATSAZonesPublic }, opts);
  return buildSeZones(files, opts);
}

// ───────────────────────── Belgien (BCAA / skeyes Droneguide) ─────────────────────────
const BE_DROP_TYPES = new Set(['TIME_ZONE', 'NOTAM', 'TEMPORARY-NO-FLY-ZONE']);
const BE_AUTHORITY = [{ name: 'BCAA / skeyes (Droneguide)', siteURL: 'https://map.droneguide.be/' }];
const BE_LANGS = ['en', 'nl', 'fr'];

// Feld ist entweder ein JSON-String {"en":…,"nl":…} oder Klartext → { best, all: {lang: text} | null }
function beText(v) {
  if (v == null) return { best: '', all: null };
  const s = String(v);
  if (s.trim().startsWith('{')) {
    try {
      const o = JSON.parse(s);
      if (o && typeof o === 'object' && !Array.isArray(o)) {
        const vals = Object.entries(o).filter(([, t]) => typeof t === 'string' && t);
        const best = BE_LANGS.map(l => o[l]).find(t => typeof t === 'string' && t) || (vals[0] && vals[0][1]) || '';
        return { best, all: vals.length > 1 ? Object.fromEntries(vals) : null };
      }
    } catch { /* kein JSON → Klartext */ }
  }
  return { best: s, all: null };
}

function buildBeZones(data, opts) {
  const out = [];
  for (const f of data.features || []) {
    const p = f && f.properties;
    if (!p || !f.geometry || BE_DROP_TYPES.has(p.type_code)) continue;
    const lowRaw = Number.isFinite(p.lower_limit_altitude_meter_agl) ? p.lower_limit_altitude_meter_agl : 0;
    if (lowRaw > 120) continue;                       // wie die Standardansicht der amtlichen Karte
    const limits = { uomDimensions: 'M', lowerLimit: Math.round(lowRaw), lowerVerticalReference: 'AGL' };
    if (Number.isFinite(p.upper_limit_altitude_meter_agl)) {
      limits.upperLimit = Math.round(p.upper_limit_altitude_meter_agl);
      limits.upperVerticalReference = 'AGL';
    }
    const id = p.unique_identifier || p.code;
    const desc = beText(p.description);
    const z = { identifier: id == null ? '' : String(id), country: 'BEL', name: beText(p.name).best || String(p.code || id || ''),
      type: 'COMMON', restriction: normRestriction('be', p.restriction, `Zone ${id}`), typeCode: p.type_code,
      message: desc.best, zoneAuthority: BE_AUTHORITY, geometry: polygonVolumes(f.geometry, limits) };
    if (desc.all) {
      z.extendedProperties = { localizedMessages: Object.entries(desc.all).map(([language, message]) => ({ language, message })) };
    }
    out.push(z);
  }
  return finish('be', out, opts);
}

// ───────────────────────── Niederlande (Ministerie van IenW, ED-318) ─────────────────────────
const NL_SITE = 'https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart';
const NL_AUTHORITY_NAME = 'Ministerie van Infrastructuur en Waterstaat';
// Bekannte Bedingungsformen (Vergleich nach Entfernen aller Leerzeichen); alles andere bricht ab.
const NL_FORMS = {
  '(UAS_CATEGORY=[SPECIFIC,CERTIFIED]ANDAUTHORIZED)': 'SPEC_AUTH',
  'UAS_CATEGORY=[SPECIFIC,CERTIFIED]': 'SPEC',
  'AUTHORIZED': 'AUTH',
  '(UAS_CATEGORY=[SPECIFIC,CERTIFIED]OR((UAS_CATEGORY=OPEN)AND(UAS_CLASS=[C0,C1,C2])))': 'OPEN_CLASS',
  'SPECIALOPERATION': 'SPECIAL',
  '(UAS_CATEGORY=[OPEN,SPECIFIC,CERTIFIED]ANDAUTHORIZED)': 'OPEN_OK',
};
const NL_OPEN_OK = {
  en: 'Open and Specific category flights are permitted here up to the upper limit of this zone without prior contact with air traffic control. Contact the police immediately in the event of loss of control over the unmanned aircraft.',
  nl: 'Vluchten in de OPEN en SPECIFIC categorie zijn hier toegestaan tot de bovengrens van deze zone, zonder voorafgaand contact met de luchtverkeersleiding. Neem direct contact op met de politie bij verlies van controle over het onbemande luchtvaartuig.',
};
const NL_RED_NOTE = {
  en: 'SkyCheck shows this zone in red because the open category is not permitted here. Official classification: conditional.',
  nl: 'SkyCheck toont deze zone rood omdat de open categorie hier niet is toegestaan. Officiële classificatie: voorwaardelijk.',
};
const DAY_MS = 86400000;

function nlCheckMetadata(data, now) {
  const m = data && data.metadata;
  if (!m || typeof m !== 'object') throw new Error('nl: metadata fehlt');
  const from = Date.parse(m.validFrom), to = Date.parse(m.validTo);
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('nl: metadata.validFrom/validTo unlesbar');
  if (from > now + DAY_MS) throw new Error(`nl: Datei gilt noch nicht (validFrom ${m.validFrom})`);
  if (to < now) throw new Error(`nl: Datei abgelaufen (validTo ${m.validTo})`);
}

// Gedenktag (4. Mai, 22:00 UTC am Vortag bis 22:00 UTC): drei Jahresfenster ab dem ersten noch nicht beendeten.
function nlMemorialWindows(now) {
  let y = new Date(now).getUTCFullYear();
  if (Date.parse(`${y}-05-04T22:00:00Z`) <= now) y += 1;
  return [0, 1, 2].map(i => ({ startDateTime: `${y + i}-05-03T22:00:00Z`, endDateTime: `${y + i}-05-04T22:00:00Z`, permanent: 'NO' }));
}

function nlZone(f, now) {
  const p = f && f.properties, g = f && f.geometry;
  if (!p || !g) throw new Error('nl: Feature ohne properties oder geometry');
  const id = p.identifier;
  const form = NL_FORMS[String(p.restrictionConditions == null ? '' : p.restrictionConditions).replace(/\s+/g, '')];
  if (!form) throw new Error(`nl: unbekannte Bedingung ${JSON.stringify(p.restrictionConditions)} bei Zone ${id}`);
  const official = normRestriction('nl', p.type, `Zone ${id}`);
  const L = g.layer || {};
  if (L.lowerReference !== 'AGL' || L.upperReference !== 'AGL') throw new Error(`nl: unbekannter Höhenbezug bei Zone ${id}`);
  const uom = String(L.uom || '').toLowerCase();
  if (uom !== 'm' && uom !== 'ft') throw new Error(`nl: unbekannte Einheit ${JSON.stringify(L.uom)} bei Zone ${id}`);
  if (!Number.isFinite(L.lower) || !Number.isFinite(L.upper)) throw new Error(`nl: Höhengrenze keine Zahl bei Zone ${id}`);
  const lowerM = Math.round(L.lower * (uom === 'ft' ? 0.3048 : 1));
  // Reihenfolge: amtlich gesperrt → Untergrenze ab 120 m → Spezifisch-Bedingung (open verboten → rot) → amtlich.
  let restriction = official, downgraded = false;
  if (official !== 'PROHIBITED' && lowerM < 120 && (form === 'SPEC_AUTH' || form === 'SPEC')) {
    restriction = 'PROHIBITED';
    downgraded = true;
  }

  const nlEntry = (Array.isArray(p.message) ? p.message : []).find(x => x && typeof x.text === 'string' && String(x.lang || '').toLowerCase().startsWith('nl'));
  let texts = { en: enText(p.message).best, nl: nlEntry ? nlEntry.text : '' };
  // Der Text mancher Zone-3-Flächen behauptet das Gegenteil der Bedingung (open erlaubt) → durch den festen Satz ersetzen.
  if (form === 'OPEN_OK' && (/OPEN cat\.?[^.]*not allowed/i.test(texts.en) || /OPEN cat\.?[^.]*verboden/i.test(texts.nl))) {
    texts = { ...NL_OPEN_OK };
  }
  if (downgraded) texts = { en: `${texts.en} ${NL_RED_NOTE.en}`, nl: `${texts.nl} ${NL_RED_NOTE.nl}` };

  const auth = (Array.isArray(p.zoneAuthority) ? p.zoneAuthority : [])[0] || {};
  const z = {
    identifier: `NL-${idPart(id)}`, country: 'NLD',
    name: (Array.isArray(p.name) && p.name[0] && p.name[0].text) || String(id),
    type: 'COMMON', restriction, typeCode: Array.isArray(p.reason) ? p.reason[0] : undefined, message: texts.en,
    zoneAuthority: [{ name: (Array.isArray(auth.name) && auth.name[0] && auth.name[0].text) || NL_AUTHORITY_NAME,
      siteURL: typeof auth.siteURL === 'string' && auth.siteURL.startsWith('https://') ? auth.siteURL : NL_SITE }],
    geometry: ed318Volumes(g),
  };
  if (Array.isArray(p.reason)) z.reason = p.reason;
  const app = /Dodenherdenking 4 mei/i.test(z.name) ? nlMemorialWindows(now) : seApplicability(p.limitedApplicability);
  if (app) z.applicability = app;
  const loc = [];
  if (texts.nl) loc.push({ language: 'nl-NL', message: texts.nl });
  if (texts.en) loc.push({ language: 'en-GB', message: texts.en });
  z.extendedProperties = { localizedMessages: loc };
  return z;
}

function buildNlZones(data, opts) {
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  nlCheckMetadata(data, now);
  const features = Array.isArray(data.features) ? data.features : [];
  const zones = finish('nl', features.map(f => nlZone(f, now)), opts);
  if (zones.length < features.length) throw new Error(`nl: ${features.length - zones.length} Zone(n) verlieren beim Säubern ihre Geometrie`);
  // Stabil: rote Zonen ans Ende, damit sie bei Überlagerung oben liegen.
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// ───────────────────────── Rumänien (ROMATSA, GeoJSON) ─────────────────────────
const RO_AUTHORITY = [{ name: 'ROMATSA', siteURL: 'https://flightplan.romatsa.ro/init/drones' }];

// Amtliche Höhenschreibweise → { value, ref, uom }; „BY NOTAM“ nur als Obergrenze (dann ohne value).
export function roLimit(text, which) {
  const t = String(text == null ? '' : text).trim();
  let m;
  if (/^gnd$/i.test(t)) return { value: 0, ref: 'AGL', uom: 'M' };
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*m\s*agl$/i))) return { value: Number(m[1]), ref: 'AGL', uom: 'M' };
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*ft\s*agl$/i))) return { value: Number(m[1]), ref: 'AGL', uom: 'FT' };
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*ft\s*(?:amsl|std|qnh)$/i))) return { value: Number(m[1]), ref: 'AMSL', uom: 'FT' };
  if ((m = t.match(/^fl\s*(\d+)$/i))) return { value: Number(m[1]) * 100, ref: 'AMSL', uom: 'FT' };
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*ft$/i))) return { value: Number(m[1]), ref: 'AMSL', uom: 'FT' };
  if (which === 'upper' && /^by\s+notam$/i.test(t)) return { ref: null, uom: null };
  throw new Error(`ro: unbekannte Höhenangabe ${JSON.stringify(text)} (${which})`);
}

function roGroup(contact) {
  const c = contact.toLowerCase();
  if (c.includes('@romatsa.ro')) return 'ctr';
  if (c.includes('activated by notam')) return 'notam';
  if (/^no access/i.test(contact)) return 'noaccess';
  return 'restricted';
}
const RO_RESTRICTION = { ctr: 'REQ_AUTHORISATION', notam: 'CONDITIONAL', noaccess: 'PROHIBITED', restricted: 'PROHIBITED' };

function roMessage(group, c) {
  const tail = c ? ` ${c}` : '';
  if (group === 'ctr') return `Airport control zone. A flight needs prior approval from the tower:${tail}`;
  if (group === 'notam') return `Military zone. Approval is needed only while the zone is activated by NOTAM. Contact:${tail}`;
  if (group === 'noaccess') return `No access.${tail}`;
  return c ? `Restricted zone. A flight needs prior approval from: ${c}` : 'Restricted zone. A flight needs prior approval.';
}

function roZone(f) {
  const p = f && f.properties, g = f && f.geometry;
  if (!p || !g) throw new Error('ro: Feature ohne properties oder geometry');
  const rawId = String(p.zone_id == null ? '' : p.zone_id).trim();
  if (!/^RZ\s*\d+$/i.test(rawId)) throw new Error(`ro: unbekannte Zonenkennung ${JSON.stringify(p.zone_id)}`);
  if (p.status !== 'RESTRICTED') throw new Error(`ro: unbekannter Status ${JSON.stringify(p.status)} bei ${rawId}`);
  if (g.type !== 'Polygon') throw new Error(`ro: Geometrie ${JSON.stringify(g.type)} statt Polygon bei ${rawId}`);
  const num = rawId.replace(/^RZ\s*/i, '');
  const contact = String(p.contact == null ? '' : p.contact).replace(/\s+/g, ' ').trim();
  const group = roGroup(contact);
  const lowerText = String(p.lower_lim == null ? '' : p.lower_lim).trim();
  const upperText = String(p.upper_lim == null ? '' : p.upper_lim).trim();
  const lo = roLimit(lowerText, 'lower'), up = roLimit(upperText, 'upper');
  const vol = { uomDimensions: lo.uom, lowerLimit: lo.value, lowerVerticalReference: lo.ref };
  if (up.value !== undefined) {
    if (up.uom !== lo.uom) {   // gemischte Einheiten: beide in Fuß ausdrücken, damit eine Einheit gilt
      const ft = x => (x.uom === 'M' ? Math.round(x.value / 0.3048) : x.value);
      vol.uomDimensions = 'FT'; vol.lowerLimit = ft(lo);
      vol.upperLimit = ft(up);
    } else vol.upperLimit = up.value;
    vol.upperVerticalReference = up.ref;
  }
  vol.horizontalProjection = { type: 'Polygon', coordinates: g.coordinates };
  return {
    identifier: `RO-RZ${num}`, country: 'ROU', name: `RZ ${num}`, type: 'COMMON',
    restriction: RO_RESTRICTION[group], message: roMessage(group, contact),
    zoneAuthority: RO_AUTHORITY, geometry: [vol],
    extendedProperties: { group, contact, lowerText, upperText },
  };
}

function buildRoZones(data, opts) {
  const features = Array.isArray(data && data.features) ? data.features : [];
  const zones = finish('ro', features.map(roZone), opts);
  if (zones.length < features.length) throw new Error(`ro: ${features.length - zones.length} Zone(n) verlieren beim Säubern ihre Geometrie`);
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// ───────────────────────── Finnland (Traficom, ED-269-Datei) ─────────────────────────
const FI_AUTHORITY = [{ name: 'Traficom', siteURL: 'https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa' }];
const FI_TEXT = {
  fiProhibited: 'Prohibited UAS zone. Drone flights are not allowed.',
  fiSensitive: 'Restricted UAS zone. A flight needs the prior consent of the body named in the official text.',
  fiAirfield: 'Restricted UAS zone around an aerodrome or heliport. A flight needs an agreement with the aerodrome operator or air traffic services, or must follow the published local procedures.',
  fiPermissive: 'Permissive UAS zone. It grants special rights to its applicant (for example a model flying club); everyone else flies under the normal open category rules.',
};
const FI_RESTRICTION = { fiProhibited: 'PROHIBITED', fiSensitive: 'PROHIBITED', fiAirfield: 'REQ_AUTHORISATION', fiPermissive: 'NO_RESTRICTION' };

function fiGroup(restriction, reason, id) {
  const r = reason[0];
  if (restriction === 'PROHIBITED' && r === 'SENSITIVE') return 'fiProhibited';
  if (restriction === 'REQ_AUTHORISATION' && r === 'SENSITIVE') return 'fiSensitive';
  if (restriction === 'REQ_AUTHORISATION' && r === 'AIR_TRAFFIC') return 'fiAirfield';
  if (restriction === 'NO_RESTRICTION' && r === 'SENSITIVE') return 'fiPermissive';
  throw new Error(`fi: unbekannte Kombination ${JSON.stringify(restriction)}/${JSON.stringify(r)} bei ${id}`);
}

function fiZone(f) {
  const id = f && typeof f.identifier === 'string' ? f.identifier.trim() : '';
  if (!id) throw new Error('fi: Zone ohne Kennung');
  if (f.country !== 'FIN') throw new Error(`fi: Land ${JSON.stringify(f.country)} statt FIN bei ${id}`);
  if (f.type !== 'COMMON') throw new Error(`fi: Typ ${JSON.stringify(f.type)} statt COMMON bei ${id}`);
  if (!Array.isArray(f.reason) || f.reason.length !== 1) throw new Error(`fi: reason nicht genau ein Eintrag bei ${id}`);
  const group = fiGroup(f.restriction, f.reason, id);
  if (!Array.isArray(f.geometry) || f.geometry.length !== 1) throw new Error(`fi: nicht genau ein Geometrie-Volumen bei ${id}`);
  const g = f.geometry[0];
  if (!g || !g.horizontalProjection || g.horizontalProjection.type !== 'Polygon') throw new Error(`fi: Projektion nicht Polygon bei ${id}`);
  if (!['M', 'FT'].includes(g.uomDimensions)) throw new Error(`fi: unbekannte Einheit ${JSON.stringify(g.uomDimensions)} bei ${id}`);
  for (const k of ['lowerVerticalReference', 'upperVerticalReference']) {
    if (!['AGL', 'AMSL'].includes(g[k])) throw new Error(`fi: unbekannter Höhenbezug ${JSON.stringify(g[k])} (${k}) bei ${id}`);
  }
  const ap = Array.isArray(f.applicability) && f.applicability.length === 1 ? f.applicability[0] : null;
  if (!ap || typeof ap.startDateTime !== 'string' || !Number.isFinite(Date.parse(ap.startDateTime))) {
    throw new Error(`fi: applicability nicht genau ein Fenster mit lesbarem Start bei ${id}`);
  }
  const applicability = { permanent: ap.permanent, startDateTime: ap.startDateTime };
  if (ap.endDateTime) applicability.endDateTime = ap.endDateTime;
  const vol = { ...g };
  if (!('lowerLimit' in vol) && vol.lowerVerticalReference === 'AGL') vol.lowerLimit = 0;
  const ext = f.extendedProperties && typeof f.extendedProperties === 'object' ? f.extendedProperties : {};
  const official = typeof ext.exceptionPermit === 'string' ? ext.exceptionPermit.replace(/\s+/g, ' ').trim() : '';
  return {
    identifier: `FI-${id}`, country: 'FIN', name: String(f.name == null ? '' : f.name).trim(), type: 'COMMON',
    restriction: FI_RESTRICTION[group], reason: f.reason, applicability: [applicability],
    zoneAuthority: FI_AUTHORITY, geometry: [vol],
    extendedProperties: { group, official },
    message: official ? `${FI_TEXT[group]} Official text (Finnish): ${official}` : FI_TEXT[group],
  };
}

function buildFiZones(data, opts) {
  const features = Array.isArray(data && data.features) ? data.features : [];
  const mapped = features.map(fiZone);
  // Doppelte amtliche Kennung: erstes Vorkommen bleibt, weitere bekommen -2, -3, … (Reihenfolge der Datei).
  const count = new Map();
  let dups = 0;
  for (const z of mapped) {
    const n = (count.get(z.identifier) || 0) + 1;
    count.set(z.identifier, n);
    if (n > 1) { dups++; z.identifier = `${z.identifier}-${n}`; }
  }
  if (dups > 5) throw new Error(`fi: zu viele doppelte Kennungen (${dups})`);
  const zones = finish('fi', mapped, opts);
  if (zones.length < features.length) throw new Error(`fi: ${features.length - zones.length} Zone(n) verlieren beim Säubern ihre Geometrie`);
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// ───────────────────────── Island (Samgöngustofa, GeoServer-WFS) ─────────────────────────
const IS_AUTHORITY = [{ name: 'Samgöngustofa', siteURL: 'https://island.is/dronakort' }];
const IS_TEXT = {
  isAirfield: 'UAS zone around an aerodrome. A flight needs the permission of the aerodrome operator or air traffic services.',
  isArea: 'UAS geographical zone. Drone flights are not allowed here without the permission of the responsible body.',
};
const IS_RESTRICTION = { isAirfield: 'REQ_AUTHORISATION', isArea: 'PROHIBITED' };

function isZone(f) {
  const p = f && f.properties, g = f && f.geometry;
  if (!p || !g) throw new Error('is: Feature ohne properties oder geometry');
  const id = typeof p.identifier === 'string' ? p.identifier.trim() : '';
  if (!id) throw new Error('is: Zone ohne Kennung');
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  if (!name) throw new Error(`is: Zone ohne Namen bei ${id}`);
  if (p.country !== 'ISL') throw new Error(`is: Land ${JSON.stringify(p.country)} statt ISL bei ${id}`);
  if (p.type !== 'COMMON') throw new Error(`is: Typ ${JSON.stringify(p.type)} statt COMMON bei ${id}`);
  if (p.restriction !== 'REQ_AUTHORISATION') throw new Error(`is: unbekannte Einstufung ${JSON.stringify(p.restriction)} bei ${id}`);
  let parts;
  if (g.type === 'Polygon') parts = [g.coordinates];
  else if (g.type === 'MultiPolygon') parts = g.coordinates;
  else throw new Error(`is: Geometrie ${JSON.stringify(g.type)} statt Polygon/MultiPolygon bei ${id}`);
  if (!Array.isArray(parts) || !parts.length) throw new Error(`is: leere Geometrie bei ${id}`);
  const group = /flugvöllur/i.test(name) ? 'isAirfield' : 'isArea';
  const official = typeof p.message === 'string' ? p.message.replace(/\s+/g, ' ').trim() : '';
  return {
    identifier: `IS-${id}`, country: 'ISL', name, type: 'COMMON',
    restriction: IS_RESTRICTION[group], zoneAuthority: IS_AUTHORITY,
    geometry: parts.map(c => ({ uomDimensions: 'M', lowerLimit: 0, lowerVerticalReference: 'AGL',
      horizontalProjection: { type: 'Polygon', coordinates: c } })),
    extendedProperties: { group, official },
    message: official ? `${IS_TEXT[group]} Official text: ${official}` : IS_TEXT[group],
  };
}

function buildIsZones(data, opts) {
  const features = Array.isArray(data && data.features) ? data.features : [];
  const mapped = features.map(isZone);
  const zones = finish('is', mapped, opts);
  const before = mapped.reduce((n, z) => n + z.geometry.length, 0);
  const after = zones.reduce((n, z) => n + z.geometry.length, 0);
  if (zones.length < features.length || after < before) throw new Error(`is: ${zones.length < features.length ? `${features.length - zones.length} Zone(n)` : `${before - after} Teil(e) von Zonen`} verlieren beim Säubern ihre Geometrie`);
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// ───────────────────────── Bulgarien (CAA Bulgaria + BULATSA, GeoServer-WFS) ─────────────────────────
// Eingabe: Verzeichnis mit VGeoCAAZonesPublic.json und VGeoBULATSAZonesPublic.json.
// Kontaktangaben (contact_*, information, applicant) werden bewusst nicht übernommen.
export const BG_FILES = ['VGeoCAAZonesPublic.json', 'VGeoBULATSAZonesPublic.json'];
const BG_AUTHORITY = [{ name: 'CAA Bulgaria (ГД ГВА)', siteURL: 'https://uas.caa.bg/' }];
const BG_TEXT = {
  bgProhibited: 'Prohibited UAS zone. Drone flights are not allowed.',
  bgAuth: 'UAS zone requiring authorisation. A flight needs the prior permission of the Bulgarian Civil Aviation Administration; apply several working days ahead.',
  bgAuthHigh: 'UAS zone requiring authorisation above its lower limit. Below that height the zone does not restrict flights; above it a flight needs the prior permission of the Bulgarian Civil Aviation Administration.',
  bgNotify: "UAS zone with a notification duty. Inform the zone's contact in advance; the contact is shown on the official map at uas.caa.bg.",
  bgAtc: 'Air traffic services zone. It can be activated at short notice; check the official map and NOTAMs before flying.',
};
const BG_GROUP = { PROHIBITED: 'bgProhibited', REQ_AUTHORISATION: 'bgAuth', CONDITIONAL: 'bgNotify' };
const BG_RESTRICTION = { bgProhibited: 'PROHIBITED', bgAuth: 'PROHIBITED', bgAuthHigh: 'REQ_AUTHORISATION', bgNotify: 'CONDITIONAL', bgAtc: 'CONDITIONAL' };

function bgPolygon(g, id) {
  if (!g || g.type !== 'Polygon' || !Array.isArray(g.coordinates) || !g.coordinates.length) {
    throw new Error(`bg: Geometrie ${JSON.stringify(g && g.type)} statt Polygon bei ${id}`);
  }
  return g.coordinates;
}

const BG_POINT_NOTE = ' The official geometry is a point or line; shown as a small circle.';
function bgText(group, official, pointGeometry = false) {
  const base = BG_TEXT[group] + (pointGeometry ? BG_POINT_NOTE : '');
  return official ? `${base} Official text (Bulgarian): ${official}` : base;
}

// Flächenlose Außenringe (nach dem Säubern < 4 Punkte, d. h. Punkt oder Linie) → Kreis um den Mittelpunkt der
// verschiedenen Punkte; Radius = größter Abstand (m, aufgerundet) + 25 m. null, wenn der Ring eine Fläche hat.
const BG_CIRCLE_MARGIN_M = 25;
const BG_MAX_POINT_ZONES = 30;
function bgCircleOf(ring, name) {
  if (cleanRing(ring)) return null;
  const pts = [];
  for (const p of ring || []) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const q = [r5(p[0]), r5(p[1])];
    if (!pts.some(x => x[0] === q[0] && x[1] === q[1])) pts.push(q);
  }
  if (!pts.length) throw new Error(`bg: Polygon ohne Koordinaten bei ${name}`);
  const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length, cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
  const kx = Math.cos(cy * Math.PI / 180) * 111320;
  const far = Math.max(...pts.map(p => Math.hypot((p[0] - cx) * kx, (p[1] - cy) * 111320)));
  return { type: 'Circle', center: [cx, cy], radius: Math.ceil(far - 1e-6) + BG_CIRCLE_MARGIN_M };
}

// Nur Leerraum normalisieren; E-Mail-Adressen im amtlichen Text würden den Datenschutz verletzen und werden entfernt.
const bgClean = v => (typeof v === 'string' ? v : '').replace(/[^\s@]+@[^\s@]+/g, '').replace(/\s+/g, ' ').trim();

function bgCommon(p, prefix) {
  const zid = p.zone_id;
  if (zid == null || zid === '' || (typeof zid !== 'number' && typeof zid !== 'string')) throw new Error(`bg: Zone ohne zone_id (${JSON.stringify(p.name)})`);
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  if (!name) throw new Error(`bg: Zone ohne Namen bei zone_id ${zid}`);
  const start = p.immediate_period_start;
  if (typeof start !== 'string' || !Number.isFinite(Date.parse(start))) throw new Error(`bg: Beginn des Zeitfensters fehlt oder unlesbar bei ${name}`);
  const end = p.immediate_period_end;
  if (end != null && end !== '' && (typeof end !== 'string' || !Number.isFinite(Date.parse(end)))) throw new Error(`bg: Ende des Zeitfensters unlesbar bei ${name}`);
  return { id: `${prefix}${zid}`, zid: String(zid), name, start, end: end ? end : null };
}

function bgCaaZone(f) {
  const p = f && f.properties;
  if (!p || !f.geometry) throw new Error('bg: Feature ohne properties oder geometry');
  const c = bgCommon(p, 'BG-');
  let group = BG_GROUP[p.restriction_code];
  if (!group) throw new Error(`bg: unbekannter restriction_code ${JSON.stringify(p.restriction_code)} bei ${c.name}`);
  const parts = bgPolygon(f.geometry, c.name);
  const circle = bgCircleOf(parts[0], c.name);
  for (const k of ['vertical_min_agl', 'vertical_max_agl']) {
    if (typeof p[k] !== 'number' || !Number.isFinite(p[k])) throw new Error(`bg: ${k} nicht numerisch bei ${c.name}`);
  }
  // Genehmigungspflicht erst oberhalb der Untergrenze: unterhalb gilt keine Einschränkung → gelb statt rot.
  if (group === 'bgAuth' && p.vertical_min_agl > 0) group = 'bgAuthHigh';
  const msg = bgClean(p.message), cond = bgClean(p.restriction_conditions);
  const official = cond && cond !== msg ? (msg ? `${msg} ${cond}` : cond) : msg;
  const applicability = { permanent: 'YES', startDateTime: c.start };
  if (c.end) applicability.endDateTime = c.end;
  return { zid: c.zid, zone: {
    identifier: c.id, country: 'BGR', name: c.name, type: 'COMMON', restriction: BG_RESTRICTION[group],
    applicability: [applicability], zoneAuthority: BG_AUTHORITY,
    geometry: [{ uomDimensions: 'M', lowerLimit: p.vertical_min_agl, upperLimit: p.vertical_max_agl,
      lowerVerticalReference: 'AGL', upperVerticalReference: 'AGL', horizontalProjection: circle || { type: 'Polygon', coordinates: parts } }],
    extendedProperties: circle ? { group, official, pointGeometry: true } : { group, official }, message: bgText(group, official, !!circle),
  } };
}

function bgAtcZone(f) {
  const p = f && f.properties;
  if (!p || !f.geometry) throw new Error('bg: BULATSA-Feature ohne properties oder geometry');
  const c = bgCommon(p, 'BG-ATC-');
  const parts = bgPolygon(f.geometry, c.name);
  const upper = typeof p.bflip_vertical_upper === 'string' ? p.bflip_vertical_upper.trim() : '';
  if (!upper) throw new Error(`bg: BULATSA-Obergrenze fehlt bei ${c.name}`);
  const applicability = { permanent: c.end ? 'NO' : 'YES', startDateTime: c.start };
  if (c.end) applicability.endDateTime = c.end;
  return {
    identifier: c.id, country: 'BGR', name: c.name, type: 'COMMON', restriction: BG_RESTRICTION.bgAtc,
    applicability: [applicability], zoneAuthority: BG_AUTHORITY,
    geometry: [{ uomDimensions: 'M', lowerLimit: 0, lowerVerticalReference: 'AGL',
      horizontalProjection: { type: 'Polygon', coordinates: parts } }],
    extendedProperties: { group: 'bgAtc', official: '', upperText: upper }, message: BG_TEXT.bgAtc,
  };
}

export function buildBgZones(files, opts = {}) {
  const features = t => {
    const d = JSON.parse(t);
    return Array.isArray(d && d.features) ? d.features : [];
  };
  const caa = features(files.caa).filter(f => !(f && f.properties && f.properties.is_deleted === true));
  const atc = features(files.atc).filter(f => !(f && f.properties && f.properties.is_deleted === true)
    && f.properties && /^GND$/i.test(String(f.properties.bflip_vertical_lower == null ? '' : f.properties.bflip_vertical_lower).trim()));
  const seen = new Set();
  const mapped = caa.map(f => {
    const r = bgCaaZone(f);
    if (seen.has(r.zid)) throw new Error(`bg: zone_id nicht eindeutig: ${r.zid}`);
    seen.add(r.zid);
    return r.zone;
  });
  const pointZones = mapped.filter(z => z.extendedProperties.pointGeometry).length;
  if (pointZones > BG_MAX_POINT_ZONES) throw new Error(`bg: zu viele flächenlose Zonen (${pointZones} > ${BG_MAX_POINT_ZONES})`);
  mapped.push(...atc.map(bgAtcZone));
  const zones = finish('bg', mapped, opts);
  if (zones.length < mapped.length) throw new Error(`bg: ${mapped.length - zones.length} Zone(n) verlieren beim Säubern ihre Geometrie`);
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// ───────────────────────── Slowenien (CAA Slovenia, ArcGIS-FeatureServer) ─────────────────────────
// Eingabe: Verzeichnis mit einer GeoJSON-Datei je Ebene (Dateinamen siehe SI_LAYERS). Die Ebenenliste ist fest
// (Webmap „UAS GEO ZONES - May 2026“); „Pozidano“ (bebautes Gebiet, 189 789 Flächen) und FIR2 werden nicht geladen.
// Kontaktfelder der Quelle (Personennamen, E-Mail, Telefon) werden bewusst nicht übernommen.
const SI_BASE = 'https://services6.arcgis.com/1F2lR3M9nMUYDj5l/arcgis/rest/services/';
const SI_QUERY = 'query?where=1%3D1&outFields=*&outSR=4326&f=geojson';
const SI_WFL = 'UAS_GEO_ZONES___March_2022_WFL1';
const SI_AUTHORITY = [{ name: 'CAA Slovenia', siteURL: 'https://caa.si/geografske-omejitve-za-uas.html' }];
const SI_MAX_FEATURES = 2000;   // Seitenlimit des Dienstes: ein Treffer darüber hieße abgeschnittene Daten
// Felder: name = Namensfelder (erstes nicht leeres), rs/re = Einstufungstext slowenisch/englisch,
// es/ee = Ausnahme slowenisch/englisch, upper = Obergrenze in Metern AGL.
export const SI_LAYERS = [
  { key: 'NUKE', file: 'nuclear.json', service: SI_WFL, layer: 0, group: 'siProhibited', name: ['Naziv', 'Zone'], rs: 'UAS_omejitve', re: 'UAS_restrictions', es: 'Izjeme_posebna', ee: 'Exceptions_specific' },
  { key: 'TES', file: 'tes.json', service: SI_WFL, layer: 8, group: 'siProhibited', name: ['Naziv', 'Subject'], rs: 'Omejitev', re: 'Restrict_', es: 'Izjema', ee: 'Exception' },
  { key: 'MINE', file: 'mine.json', service: SI_WFL, layer: 7, group: 'siProhibited', name: ['Naziv', 'Subject'], rs: 'Omejitev', re: 'Restrict_', es: 'Izjema', ee: 'Exception' },
  { key: 'TNP', file: 'triglav.json', service: SI_WFL, layer: 12, group: 'siProhibited', name: ['IME_ZNAMEN', 'Subject'], rs: 'UAS_omejitve', re: 'UAS_restriction', es: 'Izjeme_odprta_posebna_kat', ee: 'Exceptions_open_specific_cat' },
  { key: 'ELES', file: 'eles.json', service: 'ELES_2023', layer: 0, group: 'siProhibited', name: ['NAZIV', 'SUBJECT'], rs: 'OMEJITEV', re: 'RESTRICT_', es: 'IZJEMA', ee: 'EXCEPTION' },
  { key: 'KOPER', file: 'koper.json', service: 'Luka_Koper_25', layer: 0, group: 'siProhibited', name: ['Naziv', 'Subject'], rs: 'omejitev', re: 'Restric', es: 'Izjema', ee: 'Exempt' },
  { key: 'SERMIN', file: 'sermin.json', service: 'GO_07_SERMIN', layer: 0, group: 'siProhibited', name: ['NAME', 'Naziv', 'Subject'], rs: 'omejitev', re: 'Restrict_', es: 'Izjema', ee: 'Exception' },
  { key: 'SND', file: 'snd.json', service: 'GO_09_SND', layer: 0, group: 'siProhibited', name: ['NAZIV', 'SUBJECT'], rs: 'Omejitev', re: 'Restrict_', es: 'Izjema', ee: 'Exception' },
  { key: 'URSIKS', file: 'ursiks.json', service: 'UAS_URSIKS', layer: 0, group: 'siProhibited', name: ['naziv', 'subject'], rs: 'omejitev', re: 'Restrict_', es: 'Izjema', ee: 'Exception', upper: ['Upper', 'Visina'] },
  { key: 'PIS', file: 'pis.json', service: 'PIS_feb_23', layer: 0, group: 'siProhibited', name: ['Naziv', 'Subject'], rs: 'UAS_omejit', re: 'UAS_restri', es: 'Izjeme_za', ee: 'Exceptions' },
  { key: 'CTR', file: 'ctr.json', service: 'CTR_WGS_24', layer: 0, group: 'siCtr', name: ['OBMOCJE', 'Subject'], rs: 'OMEJITEV', re: 'UAS_restriction2', es: 'Izjeme_obratuje', ee: 'Exceptions_oper' },
  { key: 'IFR', file: 'airports-ifr.json', service: 'letalisca_IFR_jan23', layer: 0, group: 'siAirfield', name: ['LETALISCE', 'Subject'], rs: 'UAS_omejitve', re: 'UAS_restriction', es: 'Izjeme_deluje', ee: 'Exceptionsopen' },
  { key: 'VFR', file: 'airports-vfr.json', service: 'letalisca_VFR_jan2023', layer: 0, group: 'siAirfield', name: ['letalisce', 'Subject'], rs: 'UAS_omejitve', re: 'UAS_restriction', es: 'Izjeme_odprta_posebna', ee: 'Exceptions_open_specific' },
  { key: 'AFLD', file: 'airfields.json', service: 'airfields_WGS_jan23', layer: 0, group: 'siAirfield', name: ['Ime'], rs: 'UAS_omejit', re: 'UAS_restri', es: 'izjeme', ee: 'exceptions' },
  { key: 'HELI', file: 'heliports.json', service: 'Heliports_May_24', layer: 0, group: 'siAirfield', name: ['Obmocje'], rs: 'UAS_omejitve', re: 'UAS_restriction', es: 'Izjeme', ee: 'Exceptions' },
  { key: 'RSTA', file: 'restricted.json', service: SI_WFL, layer: 11, group: 'siNotam', name: ['IME'] },
  { key: 'DNGR', file: 'danger.json', service: SI_WFL, layer: 10, group: 'siNotam', name: ['Naziv'] },
  { key: 'MODEL', file: 'model.json', service: 'ModelarskeCone', layer: 0, group: 'siModel', name: ['Obmocje', 'Subject'], rs: 'Omejitve', re: 'Restrict_' },
];
export const SI_FILES = SI_LAYERS.map(l => l.file);
const SI_LABEL = { NUKE: 'Nuclear power plant', TES: 'TEŠ power plant', MINE: 'Coal mine', TNP: 'National park', ELES: 'ELES', KOPER: 'Port of Koper', SERMIN: 'Petrol', SND: 'SND', URSIKS: 'URSIKS',
  PIS: 'Public interest', CTR: 'CTR', IFR: 'Aerodrome', VFR: 'Aerodrome', AFLD: 'Airfield', HELI: 'Heliport', RSTA: 'Restricted area', DNGR: 'Danger area', MODEL: 'Model flying' };
const SI_TEXT = {
  siProhibited: 'Prohibited UAS zone. Flights are forbidden unless the exception in the official text applies (usually the prior approval of the operator).',
  siCtr: 'Control zone. Drone flights are allowed up to 50 m above ground; above that only with the approval of air traffic control (specific category).',
  siAirfield: 'Aerodrome zone. Flights are forbidden without the approval of the aerodrome operator.',
  siSpecific: 'Aerodrome zone for the specific category only. The open category is not allowed here; flights in the specific category need the approval of air traffic control.',
  siNotam: 'Restricted or danger area. It closes the airspace only when activated by NOTAM; check the NOTAMs before flying.',
  siModel: 'Model-flying zone. Conditions apply; see the official text.',
};
const SI_RESTRICTION = { siProhibited: 'PROHIBITED', siCtr: 'CONDITIONAL', siAirfield: 'REQ_AUTHORISATION', siSpecific: 'PROHIBITED', siNotam: 'CONDITIONAL', siModel: 'CONDITIONAL' };
const SI_FORBIDDEN = /prepovedan|forbidden|prohibited/i;
// Flugplatz-Ebenen: der englische Ausnahmetext je Zone entscheidet. Zustimmung des Betreibers → gelb; sonst (nur spezielle Kategorie oder nichts Passendes) → rot.
const SI_OPERATOR = /\boperator\b|\bapproval from (?:the )?(?:heliport|aerodrome|airfield|airport)\b/i;

export function siUrls() {
  return SI_LAYERS.map(l => `${l.file} ${SI_BASE}${l.service}/FeatureServer/${l.layer}/${SI_QUERY}`);
}

// Leerraum normalisieren, E-Mail-Adressen entfernen (Datenschutz).
const cleanText = v => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '').replace(/[^\s@]+@[^\s@]+/g, '').replace(/\s+/g, ' ').trim();
const firstText = (p, keys) => { for (const k of keys || []) { const t = cleanText(p[k]); if (t) return t; } return ''; };

function siZones(layer, text) {
  let d;
  try { d = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`si: ${layer.file} ist kein JSON`); }
  const feats = Array.isArray(d && d.features) ? d.features : null;
  if (!feats || !feats.length) throw new Error(`si: Ebene ${layer.file} liefert keine Zonen`);
  if (feats.length >= SI_MAX_FEATURES || d.exceededTransferLimit === true || (d.properties && d.properties.exceededTransferLimit === true)) {
    throw new Error(`si: Ebene ${layer.file} hat das Seitenlimit erreicht (${feats.length} Treffer)`);
  }
  const out = [];
  feats.forEach((f, i) => {
    const p = f && f.properties, g = f && f.geometry;
    if (!p || !g) throw new Error(`si: Feature ohne properties oder geometry in ${layer.file}`);
    const oid = f.id != null ? f.id : (p.OBJECTID != null ? p.OBJECTID : p.FID);
    if (oid == null || oid === '') throw new Error(`si: Feature ohne Objektnummer in ${layer.file}`);
    const parts = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : null;
    if (!parts || !parts.length || parts.some(c => !Array.isArray(c) || !c.length)) throw new Error(`si: Geometrie ${JSON.stringify(g.type)} statt Polygon bei ${layer.file} ${oid}`);
    const rs = firstText(p, [layer.rs]), re = firstText(p, [layer.re]);
    const label = `${layer.file} ${oid}`;
    if (layer.group === 'siProhibited' || layer.group === 'siAirfield') {
      if (!SI_FORBIDDEN.test(`${rs} ${re}`)) throw new Error(`si: Einstufungstext ohne „Prepovedano/Forbidden/Prohibited“ bei ${label}: ${JSON.stringify(rs || re)}`);
    }
    if (layer.group === 'siCtr' && !/50\s*m\b/i.test(`${rs} ${re}`)) throw new Error(`si: CTR-Einstufungstext ohne „50 m“ bei ${label}: ${JSON.stringify(rs || re)}`);
    let upper = null;
    if (layer.upper) {
      const raw = firstText(p, layer.upper);
      if (raw) {
        const n = Number(raw);
        if (!Number.isFinite(n) || n <= 0) throw new Error(`si: unbekannte Obergrenze ${JSON.stringify(raw)} bei ${label}`);
        upper = n;
      }
    }
    const name = firstText(p, layer.name) || `${SI_LABEL[layer.key]} ${i + 1}`;
    const excEn = firstText(p, [layer.ee]);
    const exc = excEn || firstText(p, [layer.es]);
    const group = layer.group === 'siAirfield' && !SI_OPERATOR.test(excEn) ? 'siSpecific' : layer.group;
    let official = re || rs;
    if (exc) official = `${official ? official.replace(/[.\s]+$/, '') + '. ' : ''}Exceptions: ${exc}`;
    official = official.slice(0, 600);
    const vol = { uomDimensions: 'M', lowerLimit: 0, lowerVerticalReference: 'AGL' };
    if (upper !== null) { vol.upperLimit = upper; vol.upperVerticalReference = 'AGL'; }
    out.push({
      identifier: `SI-${layer.key}-${idPart(oid)}`, country: 'SVN', name, type: 'COMMON', restriction: SI_RESTRICTION[group],
      zoneAuthority: SI_AUTHORITY,
      geometry: parts.map(c => ({ ...vol, horizontalProjection: { type: 'Polygon', coordinates: c } })),
      extendedProperties: { group, official, lowerText: 'GND', ...(upper === null ? { upperText: '—' } : {}) },
      message: SI_TEXT[group] + (official ? ` Official text: ${official}` : ''),
    });
  });
  return out;
}

export function buildSiZones(files, opts = {}) {
  const mapped = [];
  for (const layer of SI_LAYERS) {
    if (typeof files[layer.file] !== 'string') throw new Error(`si: Datei fehlt: ${layer.file}`);
    mapped.push(...siZones(layer, files[layer.file]));
  }
  const zones = finish('si', mapped, opts);
  const before = mapped.reduce((n, z) => n + z.geometry.length, 0);
  const after = zones.reduce((n, z) => n + z.geometry.length, 0);
  if (zones.length < mapped.length || after < before) throw new Error(`si: ${zones.length < mapped.length ? `${mapped.length - zones.length} Zone(n)` : `${before - after} Teil(e) von Zonen`} verlieren beim Säubern ihre Geometrie`);
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// ───────────────────────── Slowakei (Dopravný úrad SR, KML) ─────────────────────────
// Eingabe: die eine KML-Datei aus dem ZIP der Seite des Verkehrsamts. Gelesen wird ohne XML-Bibliothek (die Datei
// nutzt ein ungebundenes xsi:-Präfix). Kontaktdaten nimmt die Datei nicht auf; E-Mail-Adressen würden trotzdem entfernt.
const SK_PAGE = 'https://letectvo.nsat.sk/bezpilotne-letectvo/zemepisne-oblasti-uas/';
const SK_AUTHORITY = [{ name: 'Dopravný úrad SR', siteURL: SK_PAGE }];
const SK_RESTRICTION = { skProhibited: 'PROHIBITED', skSpecific: 'PROHIBITED', skAuth: 'PROHIBITED', skHigh: 'CONDITIONAL', skConditional: 'CONDITIONAL' };
const SK_TEXT = {
  skProhibited: 'Prohibited UAS zone. Civil UAS flights are not allowed.',
  skSpecific: 'Zone for the specific category only. Open category flights are not allowed.',
  skAuth: 'Zone requiring prior consent. A flight is allowed only with the prior approval of the body named in the official text.',
  skHigh: 'Conditional UAS zone. It applies only from the lower limit shown.',
  skConditional: 'Conditional UAS zone. The conditions are given in the official text.',
};
const SK_MAX_SKIPPED = 20;
const SK_MAX_DUPES = 5;
// Eng: nur der amtliche englische Satz, der die offene Kategorie eindeutig ausschließt; alles andere bleibt bedingt.
// Flug nur mit vorheriger Zustimmung/Genehmigung einer Stelle → rot (Entscheidung des Auftraggebers, wie fiSensitive/bgAuth).
const SK_AUTH = /permitted only (?:with|on) the prior (?:authori[sz]ation|approval) of|subject to (?:its|the) prior (?:consent|approval|authori[sz]ation)/i;
const SK_SPECIFIC = /\bcivil uas operations are permitted only in the specific category(?: of uas)?\.?$/i;   // am Textende: „… with the exception of …“ passt nicht

const skDecode = s => String(s)
  .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// Blockgrenzen werden zu Zeilenumbrüchen, übrige Tags entfallen; danach Entities.
const skText = html => skDecode(String(html).replace(/<\s*(?:br|\/div|\/p|\/td|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''));
const skOne = s => cleanText(String(s).replace(/\s+/g, ' '));

function skRows(desc) {
  const rows = {};
  for (const r of desc.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const tds = [...r[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (tds.length !== 2) continue;
    const label = skOne(skText(tds[0])).toLowerCase();
    const key = /ozna[čc]enie|identification/.test(label) ? 'id' : /obmedzenie|restriction/.test(label) ? 'restr'
      : /doba platnosti|validity/.test(label) ? 'valid' : /výška|height/.test(label) ? 'height' : '';
    if (key && !(key in rows)) rows[key] = tds[1];
  }
  return rows;
}

function skHeight(text, name) {
  const t = skOne(text);
  let m;
  if ((m = /^GND\s*-\s*(\d+)\s*m\s*AGL$/i.exec(t))) return { uom: 'M', lo: 0, up: Number(m[1]), upRef: 'AGL', loText: 'GND', upText: `${m[1]} m AGL` };
  if ((m = /^(\d+)\s*-\s*(\d+)\s*m\s*AGL$/i.exec(t)) && Number(m[1]) < Number(m[2])) return { uom: 'M', lo: Number(m[1]), up: Number(m[2]), upRef: 'AGL', loText: `${m[1]} m AGL`, upText: `${m[2]} m AGL` };
  if ((m = /^GND\s*-\s*(\d+)\s*ft\s*AMSL$/i.exec(t))) return { uom: 'FT', lo: 0, up: Number(m[1]), upRef: 'AMSL', loText: 'GND', upText: `${m[1]} ft AMSL` };
  throw new Error(`sk: unbekannte Höhe bei ${name}: "${t.slice(0, 60)}"`);
}

// "TT.MM.JJJJ HH:MM GMT+n – TT.MM.JJJJ HH:MM GMT+n" → { start, end } in UTC; sonst null
const SK_STAMP = '(\\d{2})\\.(\\d{2})\\.(\\d{4})\\s+(\\d{2}):(\\d{2})\\s*GMT\\s*([+-]\\d{1,2})';
function skWindow(t) {
  const m = new RegExp(`^${SK_STAMP}\\s*[–—-]\\s*${SK_STAMP}$`).exec(t);
  if (!m) return null;
  const at = a => {
    const [d, mo, y, h, mi, off] = a.map(Number);
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 24 || mi > 59 || (h === 24 && mi !== 0) || Math.abs(off) > 14) return NaN;
    return Date.UTC(y, mo - 1, d, h, mi) - off * 3600000;
  };
  const s = at(m.slice(1, 7)), e = at(m.slice(7, 13));
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
  const iso = ms => new Date(ms).toISOString().replace('.000Z', 'Z');
  return { start: iso(s), end: iso(e) };
}

function skCoords(text, name) {
  const pts = String(text).trim().split(/\s+/).filter(Boolean).map(p => p.split(',').map(Number));
  if (!pts.length || pts.some(p => p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) throw new Error(`sk: Koordinaten nicht lesbar bei ${name}`);
  return pts.map(p => [p[0], p[1]]);
}
function skPolygons(pm, name) {
  const out = [];
  for (const pg of pm.matchAll(/<Polygon\b[^>]*>([\s\S]*?)<\/Polygon>/g)) {
    const ring = tag => [...pg[1].matchAll(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<coordinates>([\\s\\S]*?)</coordinates>[\\s\\S]*?</${tag}>`, 'g'))].map(m => skCoords(m[1], name));
    const outer = ring('outerBoundaryIs');
    if (outer.length !== 1) throw new Error(`sk: Polygon ohne genau einen Außenring bei ${name}`);
    out.push([...outer, ...ring('innerBoundaryIs')]);
  }
  return out;
}

export function buildSkZones(kmlText, opts = {}) {
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  let text = String(kmlText);
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const folders = [];
  let skipped = 0, unreadable = 0, dupes = 0;
  const seen = new Map();
  const mapped = [];
  for (const tok of text.matchAll(/<Folder\b[^>]*>((?:(?!<Folder\b|<\/Folder>|<Placemark\b)[\s\S])*)|<\/Folder>|<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/g)) {
    if (tok[0].startsWith('<Folder')) { const fn = /<name>([\s\S]*?)<\/name>/.exec(tok[1]); folders.push(fn ? cleanText(skDecode(fn[1])) : ''); continue; }
    if (tok[0] === '</Folder>') { folders.pop(); continue; }
    const pm = tok[2];
    const nm = /<name>([\s\S]*?)<\/name>/.exec(pm);
    const name = nm ? cleanText(skDecode(nm[1].replace(/<!\[CDATA\[|\]\]>/g, ''))) : '';
    const polys = skPolygons(pm, name || '(ohne Namen)');
    if (!polys.length) { skipped++; if (skipped > SK_MAX_SKIPPED) throw new Error(`sk: zu viele Placemarks ohne Fläche (${skipped} > ${SK_MAX_SKIPPED})`); continue; }
    const dm = /<description>([\s\S]*?)<\/description>/.exec(pm);
    let raw = dm ? dm[1].trim() : '';
    raw = /^<!\[CDATA\[/.test(raw) ? raw.replace(/^<!\[CDATA\[|\]\]>$/g, '') : skDecode(raw);
    if (!raw.trim()) throw new Error(`sk: Beschreibung fehlt bei ${name}`);
    const rows = skRows(raw);
    const firstRow = /<tr\b[^>]*>([\s\S]*?)<\/tr>/i.exec(raw);
    const head = firstRow ? skOne(skText(firstRow[1])).toUpperCase() : '';
    const prohibited = /ZAKÁZAN|PROHIBITED/.test(head);
    if (!prohibited && !/PODMIENEN|CONDITIONAL/.test(head)) throw new Error(`sk: unbekannte Einstufung bei ${name}: "${head.slice(0, 60)}"`);
    if (!rows.height) throw new Error(`sk: unbekannte Höhe bei ${name}: ""`);
    const h = skHeight(skText(rows.height), name);
    // Einschränkungstext: erst slowakisch, nach dem ersten „ / “ englisch.
    const restr = skOne(skText(rows.restr || ''));
    const cut = /\s*\/\s+/.exec(restr);
    const sk = cut ? restr.slice(0, cut.index) : restr, en = cut ? restr.slice(cut.index + cut[0].length) : '';
    const official = (en || sk).slice(0, 600).trim();
    // Gültigkeit
    let applicability;
    const vt = skOne(skText(rows.valid || ''));
    const win = skWindow(vt);
    if (win) applicability = [{ permanent: 'NO', startDateTime: win.start, endDateTime: win.end }];
    else if (!/^(stála|permanent)\b/i.test(vt) && !/^počas prevádzkových hodín/i.test(vt)) unreadable++;
    const group = prohibited ? 'skProhibited' : h.lo > 0 ? 'skHigh' : SK_SPECIFIC.test(restr) ? 'skSpecific' : SK_AUTH.test(restr) ? 'skAuth' : 'skConditional';
    let id = skOne(skText(rows.id || '')) || name;
    const n = (seen.get(id) || 0) + 1;
    seen.set(id, n);
    if (n > 1) { dupes++; if (dupes > SK_MAX_DUPES) throw new Error(`sk: mehr als ${SK_MAX_DUPES} Dubletten (zuletzt ${id})`); id = `${id}-${n}`; }
    const volume = ring => ({
      uomDimensions: h.uom, lowerLimit: h.lo, lowerVerticalReference: 'AGL', upperLimit: h.up, upperVerticalReference: h.upRef,
      horizontalProjection: { type: 'Polygon', coordinates: ring },
    });
    const z = {
      identifier: id, country: 'SVK', name, type: 'COMMON', restriction: SK_RESTRICTION[group], zoneAuthority: SK_AUTHORITY,
      geometry: polys.map(volume),
      extendedProperties: { group, official, lowerText: h.loText, upperText: h.upText, folder: folders[folders.length - 1] || '' },
      message: SK_TEXT[group] + (official ? ` Official text: ${official}` : ''),
    };
    if (applicability) z.applicability = applicability;
    mapped.push(z);
  }
  if (skipped) log(`sk übersprungene Linien: ${skipped}`);
  if (unreadable) log(`sk Gültigkeit nicht lesbar: ${unreadable}`);
  const zones = finish('sk', mapped, opts);
  const before = mapped.reduce((a, z) => a + z.geometry.length, 0);
  const after = zones.reduce((a, z) => a + z.geometry.length, 0);
  if (zones.length < mapped.length || after < before) throw new Error(`sk: ${zones.length < mapped.length ? `${mapped.length - zones.length} Zone(n)` : `${before - after} Teil(e) von Zonen`} verlieren beim Säubern ihre Geometrie`);
  return [...zones.filter(z => z.restriction !== 'PROHIBITED'), ...zones.filter(z => z.restriction === 'PROHIBITED')];
}

// Adresse der ZIP-Datei auf der Seite des Verkehrsamts; muss genau eine sein (absolut, https, Nicht-ASCII kodiert).
export function findSkZipUrl(html, base = 'https://letectvo.nsat.sk') {
  const hrefs = [...String(html).matchAll(/href\s*=\s*["']([^"']+?\.zip)(?:[?#][^"']*)?["']/gi)].map(m => skDecode(m[1]));
  const urls = [...new Set(hrefs.map(h => { try { const u = new URL(h, base); u.protocol = 'https:'; return u.href; } catch { return ''; } }).filter(Boolean))];
  if (urls.length !== 1) throw new Error(`sk-link: genau eine ZIP-Adresse erwartet, gefunden: ${urls.length}`);
  if (!/(^|\.)nsat\.sk$/.test(new URL(urls[0]).hostname)) throw new Error(`sk-link: unerwarteter Host ${new URL(urls[0]).hostname}`);
  return urls[0];
}

// Download-Adresse der Zonendatei aus der Webseite des Ministeriums; muss genau eine sein.
export function findNlDownloadUrl(html) {
  // Die Adresse endet vor Anführungszeichen, Backslash, Leerraum, <, >.
  // Ausnahme: die Sequenz & (im eingebetteten JSON für &) gehört zur Adresse.
  const found = String(html).match(/https:\/\/www\.nieuwsienw\.nl\/api\/documents\/downloadfile\?(?:\\u0026|[^"'\\\s<>])*/g) || [];
  const urls = [...new Set(found.map(u => u.replace(/\\u0026/g, '&').replace(/&amp;/g, '&')))];
  if (urls.length !== 1) throw new Error(`nl-link: genau eine Download-Adresse erwartet, gefunden: ${urls.length}`);
  return urls[0];
}

// Nur was der eigene Code versehentlich erzeugen kann: ganze Wörter undefined/null/NaN.
const BAD_TOKEN = /\b(undefined|null|NaN)\b/;

function finish(country, zones, opts = {}) {
  // Erst unbrauchbare Geometrie verwerfen (wie bisher still), dann nur die übrigen prüfen.
  zones = zones
    .map(z => ({ ...z, geometry: (Array.isArray(z.geometry) ? z.geometry : []).map(cleanVolume).filter(Boolean) }))
    .filter(z => z.geometry.length > 0);
  const seen = new Set();
  for (const z of zones) {
    const id = z.identifier, name = z.name;
    if (typeof id !== 'string' || !id || BAD_TOKEN.test(id) || /-$/.test(id)) throw new Error(`${country}: leere oder ungültige Kennung bei "${name}"`);
    if (typeof name !== 'string' || !name.trim() || BAD_TOKEN.test(name)) throw new Error(`${country}: leerer oder ungültiger Name bei Zone ${id}`);
    if (seen.has(id)) throw new Error(`${country}: Kennung nicht eindeutig: ${id}`);
    seen.add(id);
  }
  const min = Number.isFinite(opts.min) ? opts.min : MIN_ZONES[country];
  if (zones.length < min) throw new Error(`zu wenige Zonen für ${country}: ${zones.length} < ${min}`);
  return zones;
}

const isTemporary = z => (z.applicability || []).some(a => a && a.permanent === 'NO');

export function buildZones(country, rawText, opts = {}) {
  if (!(country in MIN_ZONES)) throw new Error(`unbekanntes Land: ${country}`);
  let text = String(rawText);
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  if (country === 'se' || country === 'bg' || country === 'si') throw new Error(`${country} braucht ein Verzeichnis: buildZonesFromDir`);
  if (country === 'be') return buildBeZones(JSON.parse(text), opts);
  if (country === 'nl') return buildNlZones(JSON.parse(text), opts);
  if (country === 'ro') return buildRoZones(JSON.parse(text), opts);
  if (country === 'fi') return buildFiZones(JSON.parse(text), opts);
  if (country === 'is') return buildIsZones(JSON.parse(text), opts);
  if (country === 'sk') return buildSkZones(text, opts);
  let zones = toZones(country, JSON.parse(text));
  if (country === 'no') zones = zones.filter(z => !isTemporary(z));
  return finish(country, zones, opts);
}

function main(argv) {
  const [country, inFile, outFile, ...rest] = argv;
  if (country === 'nl-link' && inFile) {
    console.log(findNlDownloadUrl(readFileSync(inFile, 'utf8')));
    return;
  }
  if (country === 'sk-link' && inFile) {
    console.log(findSkZipUrl(readFileSync(inFile, 'utf8')));
    return;
  }
  if (country === 'si-urls') {
    console.log(siUrls().join('\n'));
    return;
  }
  if (!country || !inFile || !outFile) {
    console.error('Aufruf: build-eu-zones.mjs <lu|no|ee|be|se|nl|ro|fi|is|bg|si|sk> <eingabe> <ausgabe.json> [--min N] | nl-link <seite.html> | si-urls | sk-link <seite.html>');
    process.exit(2);
  }
  const i = rest.indexOf('--min');
  const opts = i >= 0 ? { min: Number(rest[i + 1]) } : {};
  if (country === 'sk') opts.log = console.log;
  const zones = (country === 'se' || country === 'bg' || country === 'si') && statSync(inFile).isDirectory()
    ? buildZonesFromDir(country, inFile, opts)
    : buildZones(country, readFileSync(inFile, 'utf8'), opts);
  const body = JSON.stringify(zones);
  writeFileSync(outFile, body);
  writeFileSync(outFile.replace(/\.json$/, '') + '.version',
    createHash('sha256').update(body).digest('hex') + '\n');
  console.log(`${country}: ${zones.length} Zonen → ${outFile} (${Math.round(body.length / 1024)} KB)`);
  if (country === 'ro') {
    const n = {};
    for (const z of zones) n[z.extendedProperties.group] = (n[z.extendedProperties.group] || 0) + 1;
    console.log('ro Gruppen: ' + ['ctr', 'notam', 'restricted', 'noaccess'].map(k => `${k} ${n[k] || 0}`).join(', '));
  }
  if (country === 'fi') {
    const n = {};
    for (const z of zones) n[z.extendedProperties.group] = (n[z.extendedProperties.group] || 0) + 1;
    console.log('fi Gruppen: ' + ['fiProhibited', 'fiSensitive', 'fiAirfield', 'fiPermissive'].map(k => `${k} ${n[k] || 0}`).join(', '));
  }
  if (country === 'is') {
    const n = {};
    for (const z of zones) n[z.extendedProperties.group] = (n[z.extendedProperties.group] || 0) + 1;
    console.log('is Gruppen: ' + ['isAirfield', 'isArea'].map(k => `${k} ${n[k] || 0}`).join(', '));
  }
  if (country === 'sk') {
    const n = {};
    for (const z of zones) n[z.extendedProperties.group] = (n[z.extendedProperties.group] || 0) + 1;
    console.log('sk Gruppen: ' + ['skProhibited', 'skSpecific', 'skAuth', 'skHigh', 'skConditional'].map(k => `${k} ${n[k] || 0}`).join(', '));
  }
  if (country === 'si') {
    const n = {};
    for (const z of zones) n[z.extendedProperties.group] = (n[z.extendedProperties.group] || 0) + 1;
    console.log('si Gruppen: ' + ['siProhibited', 'siCtr', 'siAirfield', 'siSpecific', 'siNotam', 'siModel'].map(k => `${k} ${n[k] || 0}`).join(', '));
  }
  if (country === 'bg') {
    const n = {};
    for (const z of zones) n[z.extendedProperties.group] = (n[z.extendedProperties.group] || 0) + 1;
    console.log('bg Gruppen: ' + ['bgProhibited', 'bgAuth', 'bgAuthHigh', 'bgNotify', 'bgAtc'].map(k => `${k} ${n[k] || 0}`).join(', '));
    console.log(`bg flächenlose Zonen als Kreis: ${zones.filter(z => z.extendedProperties.pointGeometry).length}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error(`FEHLER: ${e.message}`); process.exit(1); }
}
