// SkyCheck — generischer ED-269-Zonenprovider für Luxemburg, Norwegen, Estland, Schweden, Belgien, Niederlande, Rumänien, Finnland, Island, Bulgarien, Slowenien, Slowakei.
// Liest data/uas-zones-<cc>.json (reines Array, erzeugt von scripts/build-eu-zones.mjs)
// einmal pro warmer Instanz und liefert dieselbe Zonenform wie zones-at.js:
//   { name, type, lower, upper, legal, legalUrl, color, desc, geometry }
// Unterschiede zu zones-at.js: Name aus `name` (message ist hier ein Langtext), exakter
// Flächentest statt reinem Bounding-Box-Filter; NO_RESTRICTION ist eine gewöhnliche (blaue) Zone,
// weil z. B. Estland den Wert auch für genehmigungspflichtige Gebiete verwendet.
// Quellen: LU Direction de l'Aviation Civile (CC0) · NO Luftfartstilsynet/dronesoner.no
// (NLOD 2.0) · EE EANS · SE LFV/Transportstyrelsen (CC BY 4.0) · BE BCAA/skeyes (Droneguide) · NL Ministerie van Infrastructuur en Waterstaat (CC0) · RO ROMATSA · FI Traficom · IS Samgöngustofa · BG CAA Bulgaria · SI CAA Slovenia · SK Dopravný úrad SR. Auto-Update: .github/workflows/update-eu-zones.yml

const fs = require('fs');
const path = require('path');

const COUNTRIES = { lu: 'LU', no: 'NO', ee: 'EE', se: 'SE', be: 'BE', nl: 'NL', ro: 'RO', fi: 'FI', is: 'IS', bg: 'BG', si: 'SI', sk: 'SK' };
// Länder, deren Overlay (all=1) Volumen ab dieser Untergrenze weglässt (Niederlande: Zone 4 beginnt bei ~120 m; Finnland: Flugplatz-Zone D ab 120 m).
const HIDE_HIGH_IN_OVERLAY = { nl: 1, fi: 1 };
// Rumänien: Overlay zeigt nur Volumen, die am Boden beginnen (Untergrenze 0 und Bezug AGL).
const GROUND_ONLY_IN_OVERLAY = { ro: 1 };
const HIDE_FROM_M = 120;
const M_PER_DEG = 111320;
const cache = {};
const INACTIVE_COLOR = '#64748b';

// "Jetzt" läuft über eine Stelle, damit Tests die Uhr setzen können.
let nowOverride = null;
const now = () => (nowOverride === null ? Date.now() : typeof nowOverride === 'function' ? nowOverride() : nowOverride);

function findDataFile(cc) {
  const name = `uas-zones-${cc}.json`;
  const candidates = [
    process.env.SKYCHECK_DATA_DIR && path.join(process.env.SKYCHECK_DATA_DIR, name),
    path.join(__dirname, '..', '..', 'data', name),
    path.join(__dirname, 'data', name),
    path.join(process.cwd(), 'data', name),
  ].filter(Boolean);
  for (const p of candidates) {
    try { fs.statSync(p); return p; } catch (_) {}
  }
  throw new Error(`${name} not found in any expected location`);
}

function volumeBBox(g) {
  const hp = g.horizontalProjection;
  if (!hp) return null;
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  if (hp.type === 'Polygon') {
    for (const [lon, lat] of (hp.coordinates && hp.coordinates[0]) || []) {
      if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon; if (lon > maxLon) maxLon = lon;
    }
  } else if (hp.type === 'Circle' && Array.isArray(hp.center)) {
    const [lon, lat] = hp.center;
    const dLat = (hp.radius || 0) / M_PER_DEG;
    const dLon = dLat / Math.max(0.01, Math.cos(lat * Math.PI / 180));
    minLat = lat - dLat; maxLat = lat + dLat; minLon = lon - dLon; maxLon = lon + dLon;
  }
  return isFinite(minLat) ? { minLat, maxLat, minLon, maxLon } : null;
}

function loadZones(cc) {
  if (cache[cc]) return cache[cc];
  let raw = fs.readFileSync(findDataFile(cc), 'utf8');
  if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
  const data = JSON.parse(raw);
  const feats = Array.isArray(data) ? data : (data.features || []);
  cache[cc] = feats.map(f => {
    const boxes = (f.geometry || []).map(volumeBBox).filter(Boolean);
    if (!boxes.length) return null;
    return {
      f,
      bbox: {
        minLat: Math.min(...boxes.map(b => b.minLat)), maxLat: Math.max(...boxes.map(b => b.maxLat)),
        minLon: Math.min(...boxes.map(b => b.minLon)), maxLon: Math.max(...boxes.map(b => b.maxLon)),
      },
    };
  }).filter(Boolean);
  return cache[cc];
}

// ── Exakter Flächentest ────────────────────────────────────────────────────
function pointInRing(lat, lon, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Kleinster Abstand (Meter) vom Punkt zu den Kanten eines Rings; lokale Ebene um den Punkt.
function distToRingM(lat, lon, ring) {
  const kx = Math.cos(lat * Math.PI / 180) * M_PER_DEG;
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i++) {
    const ax = (ring[i][0] - lon) * kx, ay = (ring[i][1] - lat) * M_PER_DEG;
    const bx = (ring[i + 1][0] - lon) * kx, by = (ring[i + 1][1] - lat) * M_PER_DEG;
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best) best = d;
  }
  return best;
}

// Trifft die Geometrie {type:'Polygon'|'Circle',…} den Punkt oder liegt sie im Suchradius?
function hitsPoint(geom, lat, lon, radiusM) {
  if (geom.type === 'Polygon') {
    const rings = geom.coordinates || [];
    if (!rings[0]) return false;
    const inside = pointInRing(lat, lon, rings[0]) && !rings.slice(1).some(h => pointInRing(lat, lon, h));
    return inside || rings.some(r => distToRingM(lat, lon, r) <= radiusM);
  }
  if (geom.type === 'Circle' && Array.isArray(geom.center)) {
    const kx = Math.cos(lat * Math.PI / 180) * M_PER_DEG;
    const d = Math.hypot((geom.center[0] - lon) * kx, (geom.center[1] - lat) * M_PER_DEG);
    return d <= (geom.radius || 0) + radiusM;
  }
  return false;
}

// ── Normalisierung ─────────────────────────────────────────────────────────
function zoneColor(restriction) {
  switch (restriction) {
    case 'PROHIBITED':        return '#ef4444';
    case 'REQ_AUTHORISATION': return '#f59e0b';
    case 'CONDITIONAL':       return '#f97316';
    case 'NO_RESTRICTION':    return '#3b82f6';
    default:                  return '#64748b';
  }
}

function formatAlt(value, ref, uom) {
  if (value === undefined || value === null || value === '') return '—';
  if (Number(value) === 0 && (ref === 'AGL' || ref === 'SFC')) return 'GND';
  return `${Math.round(Number(value))} ${uom === 'FT' ? 'ft' : 'm'} ${ref || ''}`.trim();
}

// Untergrenze eines Volumens in Metern (fehlend = 0).
function lowerLimitM(volume) {
  const v = Number(volume && volume.lowerLimit);
  if (!isFinite(v)) return 0;
  return Math.round(v * (volume.uomDimensions === 'FT' ? 0.3048 : 1));
}

function notGround(volume) {
  return !(Number(volume && volume.lowerLimit) === 0 && (volume && volume.lowerVerticalReference) === 'AGL');
}

// hide: false | true (Meterschwelle, NL) | 'ground' (nur Bodenvolumen, RO)
function geometryOf(f, hide = false) {
  const drop = g => hide === 'ground' ? notGround(g) : (hide && lowerLimitM(g) >= HIDE_FROM_M);
  return (f.geometry || []).filter(g => !drop(g)).map(g => {
    const hp = g.horizontalProjection;
    if (!hp) return null;
    if (hp.type === 'Polygon') return { type: 'Polygon', coordinates: hp.coordinates };
    if (hp.type === 'Circle' && Array.isArray(hp.center)) return { type: 'Circle', center: hp.center, radius: hp.radius || 0 };
    return null;
  }).filter(Boolean);
}

function localizedMessage(f, lang) {
  const msgs = (f.extendedProperties && f.extendedProperties.localizedMessages) || [];
  const pick = code => {
    const m = msgs.find(x => String(x.language || '').toLowerCase().startsWith(code));
    return m && m.message ? m.message : null;
  };
  return pick(lang) || pick('en') || f.message || '';
}

// Fenster, die innerhalb der nächsten 24 Stunden beginnen, gelten schon als laufend.
const SOON_MS = 24 * 60 * 60 * 1000;

// Befristete Zonen bleiben sichtbar, gelten aber nicht als aktuell gesperrt, solange JEDES
// Aktivierungsfenster entweder vorbei (Ende lesbar und vor jetzt) oder noch nicht begonnen
// ist (Start lesbar und mehr als 24 Stunden nach jetzt). Ein laufendes Fenster, eines ohne Grenzen oder mit
// unlesbaren Daten macht die Zone aktiv. Liefert null (aktiv) oder
// { endedAt: spätestes Ende in ms | null, startsAt: frühester künftiger Start in ms | null }.
function inactivity(f) {
  const windows = f.applicability;
  if (!Array.isArray(windows) || !windows.length) return null;
  const t = now();
  let endedAt = null, startsAt = null;
  for (const w of windows) {
    const end = Date.parse(w && w.endDateTime);
    const start = Date.parse(w && w.startDateTime);
    if (isFinite(end) && end < t) {
      if (endedAt === null || end > endedAt) endedAt = end;
    } else if (isFinite(start) && start > t + SOON_MS) {
      if (startsAt === null || start < startsAt) startsAt = start;
    } else {
      return null;
    }
  }
  return { endedAt, startsAt };
}

function normalizeLight(f, state = inactivity(f), hide = false) {
  const restriction = f.restriction || '';
  const z = {
    name: f.name || f.identifier || '—',
    type: restriction || 'UAS_ZONE',
    color: zoneColor(restriction),
    geometry: geometryOf(f, hide),
  };
  if (state) {
    z.inactive = true;
    z.type = 'TEMPORARY_INACTIVE';
    z.color = INACTIVE_COLOR;
  }
  return z;
}

// Beschreibung: Text der Quelle; fehlt er, dient der lesbare Zonenart-Code (Belgien: CIV_HELISTRIP → CIV HELISTRIP).
function baseDescription(f, lang) {
  const text = localizedMessage(f, lang);
  if (text) return text;
  return f.typeCode ? String(f.typeCode).replace(/_/g, ' ') : '';
}

function describe(f, state, lang) {
  const text = baseDescription(f, lang);
  if (!state) return text;
  const { startsAt, endedAt } = state;
  const day = ms => new Date(ms).toISOString().slice(0, 10);
  const stamp = ms => `${day(ms)} ${new Date(ms).toISOString().slice(11, 16)} UTC`;
  const note = startsAt !== null
    ? `Not yet active — starts ${stamp(startsAt)}. May change — check the official source.`
    : `Activation window ended ${day(endedAt)}. May be reactivated — check the official source.`;
  return text ? `${note} ${text}` : note;
}

function normalize(f, lang) {
  const state = inactivity(f);                           // einmal pro Zone: eine Uhrablesung
  const light = normalizeLight(f, state);
  const g0 = (f.geometry && f.geometry[0]) || {};
  const ext = f.extendedProperties || {};
  const auth = (Array.isArray(f.zoneAuthority) && f.zoneAuthority[0]) || {};
  const z = {
    name: light.name,
    type: light.type,
    lower: (ext.lowerText && String(ext.lowerText)) || formatAlt(g0.lowerLimit, g0.lowerVerticalReference, g0.uomDimensions),
    upper: (ext.upperText && String(ext.upperText)) || formatAlt(g0.upperLimit, g0.upperVerticalReference, g0.uomDimensions),
    legal: auth.name || '—',
    legalUrl: /^https?:\/\//i.test(auth.siteURL || '') ? auth.siteURL : '',
    desc: describe(f, state, lang),
    color: light.color,
    geometry: light.geometry,
  };
  if (light.inactive) z.inactive = true;
  if (ext.group) z.group = String(ext.group);
  if (ext.contact) z.contact = String(ext.contact);
  if (ext.official) z.official = String(ext.official);
  if (ext.pointGeometry === true) z.pointGeometry = true;
  return z;
}

const json = (statusCode, body, maxAge) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': `public, max-age=${maxAge}`,
  },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  const qs = event.queryStringParameters || {};
  const cc = String(qs.country || '').toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(COUNTRIES, cc)) return { statusCode: 400, body: 'Unknown country' };

  let zones;
  try { zones = loadZones(cc); }
  catch (e) { return { statusCode: 500, body: 'Data file unavailable' }; }

  if (qs.all === '1' || qs.all === 'true') {
    const hide = GROUND_ONLY_IN_OVERLAY[cc] ? 'ground' : !!HIDE_HIGH_IN_OVERLAY[cc];
    let light = zones.map(z => normalizeLight(z.f, undefined, hide));
    if (hide) light = light.filter(z => z.geometry.length);   // Zone ohne verbleibendes Volumen fehlt ganz
    return json(200, { country: COUNTRIES[cc], all: true, zones: light }, 3600);
  }

  const lat = parseFloat(qs.lat), lon = parseFloat(qs.lon);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return { statusCode: 400, body: 'Missing or invalid lat/lon' };
  }
  const radiusM = Math.min(5000, Math.max(1, parseFloat(qs.radius) || 100));
  const lang = /^[a-z]{2}$/i.test(qs.lang || '') ? qs.lang.toLowerCase() : 'en';

  const dLat = radiusM / M_PER_DEG;
  const dLon = dLat / Math.max(0.01, Math.cos(lat * Math.PI / 180));
  const hits = [];
  for (const z of zones) {
    const b = z.bbox;
    if (b.minLat > lat + dLat || b.maxLat < lat - dLat || b.minLon > lon + dLon || b.maxLon < lon - dLon) continue;
    const n = normalize(z.f, lang);
    if (n.geometry.some(g => hitsPoint(g, lat, lon, radiusM))) hits.push(n);
  }
  // einschränkende Zonen (auch NO_RESTRICTION) zuerst, dann inaktive (stabil innerhalb der Gruppe)
  const rank = z => (z.inactive ? 1 : 0);
  hits.sort((a, b) => rank(a) - rank(b));
  return json(200, { country: COUNTRIES[cc], zones: hits.slice(0, 50) }, 300);
};

exports._test = {
  hitsPoint,
  setNow: ms => { nowOverride = ms; },
  resetCache: () => { for (const k of Object.keys(cache)) delete cache[k]; },
};
