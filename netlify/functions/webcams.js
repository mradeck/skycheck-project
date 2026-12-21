// Webcams im Umkreis (Windy Webcams API v3) als Proxy.
// Der Windy-Schlüssel steht nur in der Umgebungsvariable WINDY_WEBCAMS_KEY (Netlify), nie im Code
// und nie in einer Antwort. Die Function gibt nur die Felder weiter, die die Karte braucht.
const UA = 'SkyCheck (+https://skycheck-de.netlify.app)';
const RADIUS_KM = 30;
const LIMIT = 50;
const TIMEOUT_MS = 8000;
const LIMITS = { timeoutMs: TIMEOUT_MS };   // für Tests überschreibbar (Netlify bricht nach 10 s ab)
exports.LIMITS = LIMITS;

// Länder-Varianten der App (COUNTRY_VARIANTS in skycheck.html) plus Alt-Adresse.
const COUNTRIES = ['de', 'fr', 'at', 'ch', 'es', 'dk', 'ie', 'nl', 'pt', 'lu', 'no', 'ee', 'se', 'be', 'ro', 'fi', 'li', 'is', 'bg', 'si', 'sk'];
const ALLOWED_HOSTS = [...COUNTRIES.map(c => `skycheck-${c}.netlify.app`), 'enchanting-stardust-f713da.netlify.app'];
exports.ALLOWED_HOSTS = ALLOWED_HOSTS;
exports.COUNTRIES = COUNTRIES;   // auch vom geocode-Herkunftsschutz genutzt
const LOCAL_RE = /^http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5}$/;

function originAllowed(origin) {
  if (LOCAL_RE.test(origin)) return true;
  const m = /^https:\/\/([^/:?#@]+)$/.exec(origin);
  return !!m && ALLOWED_HOSTS.includes(m[1]);
}

exports.originAllowed = originAllowed;

function headerOf(headers, name) {
  if (!headers || typeof headers !== 'object') return undefined;
  for (const k of Object.keys(headers)) if (k.toLowerCase() === name) return headers[k];
  return undefined;
}

const num = v => (typeof v === 'string' && v.trim() === '') ? NaN : Number(v);
const fin = v => typeof v === 'number' && Number.isFinite(v);

function respond(statusCode, body, cache, allowOrigin) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': cache, 'Vary': 'Origin' };
  if (allowOrigin) headers['Access-Control-Allow-Origin'] = allowOrigin;
  return { statusCode, headers, body: JSON.stringify(body) };
}

function httpsHost(value, hosts) {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && hosts.includes(u.hostname);
  } catch { return false; }
}

function dim(v, fallback) { return fin(v) && v > 0 ? v : fallback; }

function reduce(c) {
  if (!c || typeof c !== 'object' || c.status !== 'active') return null;
  const loc = c.location;
  if (!loc || !fin(loc.latitude) || !fin(loc.longitude) || Math.abs(loc.latitude) > 90 || Math.abs(loc.longitude) > 180) return null;
  if (typeof c.title !== 'string') return null;
  const preview = c.images && c.images.current && c.images.current.preview;
  if (!httpsHost(preview, ['imgproxy.windy.com'])) return null;
  const detail = c.urls && c.urls.detail;
  if (!httpsHost(detail, ['windy.com', 'www.windy.com'])) return null;
  if (typeof c.lastUpdatedOn !== 'string' || !Number.isFinite(Date.parse(c.lastUpdatedOn))) return null;
  if ((typeof c.webcamId !== 'number' && typeof c.webcamId !== 'string') || c.webcamId === '') return null;
  const size = (c.images.sizes && c.images.sizes.preview) || {};
  return {
    id: String(c.webcamId),
    title: c.title.trim() === '' ? 'Webcam' : c.title.slice(0, 120),
    lat: loc.latitude, lon: loc.longitude,
    updatedAt: c.lastUpdatedOn,
    image: preview, w: dim(size.width, 400), h: dim(size.height, 224),
    url: detail,
  };
}

const coord = v => { const s = v.toFixed(2); return s === '-0.00' ? '0.00' : s; };

exports.handler = async (event) => {
  const origin = headerOf(event && event.headers, 'origin');
  let allow;
  if (origin !== undefined) {
    if (typeof origin !== 'string' || !originAllowed(origin)) return respond(403, { error: 'forbidden_origin' }, 'no-store');
    allow = origin;
  }
  const qs = (event && event.queryStringParameters) || {};
  const lat = num(qs.lat), lon = num(qs.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return respond(400, { error: 'invalid_params' }, 'no-store', allow);
  }
  const key = typeof process.env.WINDY_WEBCAMS_KEY === 'string' ? process.env.WINDY_WEBCAMS_KEY.trim() : '';
  if (!key) return respond(503, { error: 'not_configured' }, 'no-store', allow);

  const url = `https://api.windy.com/webcams/api/v3/webcams?nearby=${coord(lat)},${coord(lon)},${RADIUS_KM}&limit=${LIMIT}&include=images,location,urls`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LIMITS.timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'x-windy-api-key': key, 'User-Agent': UA, 'Accept': 'application/json' } });
    if (r.status === 429) return respond(429, { error: 'rate_limited' }, 'no-store', allow);
    if (!r.ok) return respond(502, { error: 'upstream_unavailable' }, 'no-store', allow);
    const data = await r.json();
    if (!data || !Array.isArray(data.webcams)) return respond(502, { error: 'upstream_unavailable' }, 'no-store', allow);
    const cams = data.webcams.map(reduce).filter(Boolean);
    return respond(200, { fetchedAt: new Date().toISOString(), cams }, 'public, max-age=60', allow);
  } catch {
    return respond(502, { error: 'upstream_unavailable' }, 'no-store', allow);   // Fehlertext bewusst nicht weitergeben
  } finally { clearTimeout(timer); }
};
