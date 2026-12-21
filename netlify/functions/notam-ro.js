// SkyCheck — Live-Proxy für rumänische NOTAM-Sperrgebiete (ROMATSA, WFS carto:restrictii_notam_pt_uav).
// Der Upstream sendet keinen CORS-Header und verlangt eine Chiffrenliste ohne reines DHE
// (sonst TLS-Fehler „dh key too small“); fetch kann keine Chiffren setzen, daher https.request.
// Die Zertifikatsprüfung bleibt an. Antwort in der SkyCheck-Zonenform mit notam:true.

const https = require('https');

const UPSTREAM = 'https://flightplan.romatsa.ro/init/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=carto:restrictii_notam_pt_uav&outputFormat=application/json&srsName=EPSG:4326';
const CIPHERS = 'ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-GCM-SHA256';
const TIMEOUT_MS = 8000;                                // Netlify beendet synchrone Functions nach 10 s
const SOON_MS = 24 * 60 * 60 * 1000;                    // beginnt es binnen 24 h, gilt es schon als aktiv
const LEGAL_URL = 'https://flightplan.romatsa.ro/init/drones';
const RED = '#ef4444';
const INACTIVE_COLOR = '#64748b';
const EXCERPT_MAX = 400;

let nowOverride = null, fetcherOverride = null;
const now = () => (nowOverride === null ? Date.now() : nowOverride);

const json = (statusCode, body, maxAge) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    // Offen wie bei den anderen NOTAM-Functions: die Daten sind öffentlich, fremde Seiten dürfen sie lesen.
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
  },
  body: JSON.stringify(body),
});

// Standard-Abruf: nur Status 200; Zeitlimit über den ganzen Abruf.
function httpsGet(url, { ciphers, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      method: 'GET',
      ciphers,
      headers: { 'User-Agent': 'SkyCheck-NOTAM-Proxy/1.0 (+https://github.com/mradeck/skycheck-project)' },
    }, res => {
      if (res.statusCode !== 200) { res.resume(); reject(new UpstreamError(`Upstream HTTP ${res.statusCode}`)); return; }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      res.on('error', reject);
    });
    const timer = setTimeout(() => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })), timeoutMs);
    req.on('error', e => { clearTimeout(timer); reject(e); });
    req.on('close', () => clearTimeout(timer));
    req.end();
  });
}

class UpstreamError extends Error {}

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

// Zeit in ms; ohne Zonenangabe gilt UTC. NaN bei Unlesbarem.
function parseTime(v) {
  if (v === undefined || v === null) return NaN;
  let s = String(v).trim();
  if (!s) return NaN;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s += 'Z';
  return Date.parse(s.replace(' ', 'T'));
}
const stamp = ms => (isFinite(ms) ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : null);

// Text nach "E)" bis vor " F)"/" G)" oder Ende; Leerraum zu einem Leerzeichen; höchstens 400 Zeichen.
function excerpt(mesaj) {
  const all = String(mesaj === undefined || mesaj === null ? '' : mesaj).replace(/\s+/g, ' ').trim();
  const m = /(?:^|\s)E\)\s*(.*?)(?=\s[FG]\)|$)/.exec(all);
  const s = m ? m[1].trim() : all;
  return s.length > EXCERPT_MAX ? s.slice(0, EXCERPT_MAX - 1) + '…' : s;
}

function toZone(feature) {
  const p = (feature && feature.properties) || {};
  const geometry = polygonsOf(feature && feature.geometry);
  if (!geometry.length) return null;
  const t = now();
  const from = parseTime(p.dfrom), to = parseTime(p.dto);
  if (isFinite(to) && to < t) return null;              // abgelaufen
  const notYet = isFinite(from) && from > t + SOON_MS;
  const a = stamp(from), b = stamp(to);
  const parts = [];
  if (a && b) parts.push(`Valid ${a} – ${b} UTC.`);
  else if (a) parts.push(`Valid from ${a} UTC.`);
  else if (b) parts.push(`Valid until ${b} UTC.`);
  const ex = excerpt(p.mesaj);
  if (ex) parts.push(ex);
  let desc = parts.join(' ');
  if (notYet) desc = `Not yet active — starts ${a} UTC. ${desc}`;
  const z = {
    name: `NOTAM ${String(p.serie === undefined || p.serie === null ? '' : p.serie).trim()}`.trim(),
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
    const body = await (fetcherOverride || httpsGet)(UPSTREAM, { ciphers: CIPHERS, timeoutMs: TIMEOUT_MS });
    let data;
    try { data = JSON.parse(body); }
    catch (_) { return json(502, { error: 'Upstream returned invalid JSON' }); }
    if (!data || !Array.isArray(data.features)) return json(502, { error: 'Upstream returned no feature list' });
    const zones = data.features.map(toZone).filter(Boolean);
    return json(200, { country: 'RO', fetchedAt: new Date().toISOString(), zones }, 300);
  } catch (e) {
    if (e instanceof UpstreamError) return json(502, { error: e.message });
    return json(502, { error: e && (e.code === 'ETIMEDOUT' || e.name === 'AbortError') ? 'Upstream timeout' : 'Upstream unreachable' });
  }
};

exports.UPSTREAM = UPSTREAM;
exports.CIPHERS = CIPHERS;
exports._setFetcher = fn => { fetcherOverride = fn; };
exports._setNow = ms => { nowOverride = ms; };
