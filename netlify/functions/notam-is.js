// SkyCheck — Live-Proxy für isländische Kurzzeit-Sperrungen (Samgöngustofa, GeoServer
// samgongustofa:skyndilokanir_dronar). Antwort in der SkyCheck-Zonenform mit notam:true,
// gleiche Form wie notam-ro.js. Eine leere Liste ist ein gültiges Ergebnis.

const UPSTREAM = 'https://gis.natt.is/geoserver/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=samgongustofa:skyndilokanir_dronar&outputFormat=application/json&srsName=EPSG:4326';
const TIMEOUT_MS = 8000;                                // Netlify beendet synchrone Functions nach 10 s
const SOON_MS = 24 * 60 * 60 * 1000;                    // beginnt es binnen 24 h, gilt es schon als aktiv
const LEGAL_URL = 'https://island.is/dronakort';
const RED = '#ef4444';
const INACTIVE_COLOR = '#64748b';

let nowOverride = null, fetcherOverride = null;
const now = () => (nowOverride === null ? Date.now() : nowOverride);

const json = (statusCode, body, maxAge) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
  },
  body: JSON.stringify(body),
});

class UpstreamError extends Error {}

async function defaultFetch(url, { timeoutMs }) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'SkyCheck-NOTAM-Proxy/1.0 (+https://github.com/mradeck/skycheck-project)' } });
    if (!res.ok) throw new UpstreamError(`Upstream HTTP ${res.status}`);
    return await res.text();
  } finally { clearTimeout(timer); }
}

function polygonsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates)) {
    return [{ type: 'Polygon', coordinates: geometry.coordinates }];
  }
  if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
    return geometry.coordinates.filter(Array.isArray).map(coordinates => ({ type: 'Polygon', coordinates }));
  }
  return [];
}

// Zeit in ms; ohne Zonenangabe gilt UTC. NaN bei Unlesbarem oder Fehlendem.
function parseTime(v, endOfDay = false) {
  if (v === undefined || v === null) return NaN;
  let s = String(v).trim();
  if (!s) return NaN;
  // Reines Datum (mit oder ohne Z): als Ende gilt es bis zum Ende des Tages (UTC), als Beginn ab Tagesanfang.
  if (/^\d{4}-\d{2}-\d{2}Z?$/.test(s)) s = s.slice(0, 10) + (endOfDay ? 'T23:59:59Z' : 'T00:00:00Z');
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s += 'Z';
  return Date.parse(s.replace(' ', 'T'));
}
const stamp = ms => (isFinite(ms) ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : null);
const clean = v => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();

function toZone(feature) {
  const p = (feature && feature.properties) || {};
  const geometry = polygonsOf(feature && feature.geometry);
  if (!geometry.length) return null;
  const t = now();
  const from = parseTime(p.effectiveDate), to = parseTime(p.expirationDate, true);
  if (isFinite(to) && to < t) return null;              // abgelaufen
  const notYet = isFinite(from) && from > t + SOON_MS;
  const a = stamp(from), b = stamp(to);
  const parts = [];
  if (a && b) parts.push(`Valid ${a} – ${b} UTC.`);
  else if (a) parts.push(`Valid from ${a} UTC.`);
  else if (b) parts.push(`Valid until ${b} UTC.`);
  const contact = clean(p.contact);
  if (contact) parts.push(`Contact: ${contact}`);
  let desc = parts.join(' ');
  if (notYet) desc = `Not yet active — starts ${a} UTC. ${desc}`;
  const type = clean(p.zoneType);
  const z = {
    name: type ? `Skyndilokun · ${type}` : 'Skyndilokun',
    type: notYet ? 'TEMPORARY_INACTIVE' : 'PROHIBITED',
    lower: '—',
    upper: '—',
    legal: 'NOTAM',
    legalUrl: LEGAL_URL,
    desc,
    color: notYet ? INACTIVE_COLOR : RED,
    geometry,
    notam: true,
  };
  if (notYet) z.inactive = true;
  return z;
}

exports.handler = async () => {
  try {
    const body = await (fetcherOverride || defaultFetch)(UPSTREAM, { timeoutMs: TIMEOUT_MS });
    let data;
    try { data = JSON.parse(body); }
    catch (_) { return json(502, { error: 'Upstream returned invalid JSON' }); }
    if (!data || !Array.isArray(data.features)) return json(502, { error: 'Upstream returned no feature list' });
    const zones = data.features.map(toZone).filter(Boolean);
    return json(200, { country: 'IS', fetchedAt: new Date().toISOString(), zones }, 300);
  } catch (e) {
    if (e instanceof UpstreamError) return json(502, { error: e.message });
    return json(502, { error: e && (e.code === 'ETIMEDOUT' || e.name === 'AbortError') ? 'Upstream timeout' : 'Upstream unreachable' });
  }
};

exports.UPSTREAM = UPSTREAM;
exports._setFetcher = fn => { fetcherOverride = fn; };
exports._setNow = ms => { nowOverride = ms; };
