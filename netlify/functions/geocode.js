// Adresssuche (Geocoding) als Proxy: Photon (primär), Nominatim (Ausweichdienst bei „search“ und „reverse“).
// Tippvorschläge („suggest“) fragen nie Nominatim (Nutzungsregeln). Der Suchtext wird nicht protokolliert.
// Das Trefferformat ist { name, detail, postal, lat, lon, kind, cc, hint }; die Abbildung steht im Block
// [GEOCODE-MAP] ohne Node-Abhängigkeiten, der Client führt eine wortgleiche Kopie davon.
const { COUNTRIES, ALLOWED_HOSTS, originAllowed } = require('./webcams.js');   // Länderliste und Herkunftsschutz nicht kopieren

const UA = 'SkyCheck (+https://skycheck-de.netlify.app)';
const PHOTON_URL = 'https://photon.komoot.io';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
// Netlify bricht Functions nach 10 s ab → gemeinsames Zeitbudget. Für Tests überschreibbar.
const LIMITS = { photonMs: 3500, nominatimMs: 3500, totalMs: 8500, nominatimGapMs: 1100, minNominatimMs: 300 };
exports.LIMITS = LIMITS;
exports.ALLOWED_HOSTS = ALLOWED_HOSTS;

// Wortgleich zu COUNTRY_BBOX / COUNTRY_CC in skycheck.html (ein Test vergleicht beide).
const COUNTRY_BBOX = {
  de: '5.5,47.2,15.5,55.1',
  fr: '-5.5,41.0,10.0,51.5',
  at: '9.4,46.3,17.2,49.1',
  ch: '5.8,45.7,10.6,47.9',
  es: '-18.3,27.5,4.5,44.0',
  dk: '7.7,54.5,15.5,58.0',
  ie: '-10.8,51.2,-5.3,55.5',
  nl: '3.2,50.7,7.3,53.6',
  pt: '-31.4,32.3,-6.1,42.2',
  lu: '5.7,49.4,6.6,50.2',
  no: '4.0,57.8,31.5,71.4',
  ee: '21.5,57.4,28.3,59.8',
  se: '10.5,55.2,24.3,69.1',
  be: '2.5,49.4,6.5,51.6',
  ro: '20.2,43.5,29.8,48.3',
  fi: '19.0,59.4,31.7,70.2',
  li: '9.47,47.04,9.64,47.28',
  is: '-24.7,63.2,-13.2,66.7',
  bg: '22.3,41.2,28.7,44.3',
  si: '13.3,45.4,16.7,46.9',
  sk: '16.8,47.7,22.6,49.7',
};
const COUNTRY_CC = { de: 'DE', fr: 'FR', at: 'AT', ch: 'CH', es: 'ES', dk: 'DK', ie: 'IE', nl: 'NL', pt: 'PT', lu: 'LU', no: 'NO', ee: 'EE', se: 'SE', be: 'BE', ro: 'RO', fi: 'FI', li: 'LI', is: 'IS', bg: 'BG', si: 'SI', sk: 'SK' };
exports.COUNTRY_BBOX = COUNTRY_BBOX;
exports.COUNTRY_CC = COUNTRY_CC;

/* [GEOCODE-MAP] */
const GM_MAX = 120;
const GM_PLACE_TYPES = ['locality', 'district', 'city', 'county', 'state', 'country', 'town', 'village', 'suburb', 'municipality', 'hamlet', 'neighbourhood', 'quarter', 'city_district', 'borough', 'region'];
const GM_POI_KEYS = ['amenity', 'tourism', 'shop', 'historic', 'leisure', 'office', 'building', 'man_made', 'railway', 'aeroway', 'natural', 'craft', 'emergency', 'public_transport', 'military', 'landuse'];
const gmCap = v => (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/\s+/g, ' ').trim().slice(0, GM_MAX) : '';
const gmNorm = v => gmCap(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const gmWithMeta = (hit, meta) => Object.defineProperty(hit, '_m', { value: meta, enumerable: false });
// f: { name, street, hn, postcode, district, city, county, state, country, cc, kind }, lat/lon als Zahlen
function gmMake(f, lat, lon, activeCc) {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)
    || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const kind = f.kind;
  const street = gmCap(f.street), hn = gmCap(f.hn);
  const streetLine = [street, hn].filter(Boolean).join(' ');
  let name = gmCap(f.name);
  if (kind === 'house') name = streetLine || name || hn;
  else if (kind === 'street') name = name || street;
  if (!name) return null;
  const district = gmCap(f.district), city = gmCap(f.city), county = gmCap(f.county), state = gmCap(f.state), postcode = gmCap(f.postcode);
  const cc = /^[a-z]{2}$/i.test(gmCap(f.cc)) ? gmCap(f.cc).toUpperCase() : '';
  const parts = [];
  if (kind === 'poi' && streetLine) parts.push(streetLine);
  parts.push(district, city, state);
  if (cc && cc !== String(activeCc || '').toUpperCase()) parts.push(gmCap(f.country) || cc);
  const seen = new Set([gmNorm(name)]);
  const detail = gmCap(parts.filter(p => { const n = gmNorm(p); if (!p || seen.has(n)) return false; seen.add(n); return true; }).join(' · '));
  const streetPart = kind === 'street' ? (street || name) : streetLine;
  const postal = (!streetPart && !postcode) ? '' : gmCap([streetPart, [postcode, city].filter(Boolean).join(' ')].filter(Boolean).join(', '));
  return gmWithMeta({ name, detail, postal, lat, lon, kind, cc, hint: '', city, region: state }, { state, county, postcode, district });
}
// Photon-Eigenschaften + Koordinaten [lon, lat] → Treffer oder null
function photonToHit(properties, coords, activeCc) {
  const p = properties && typeof properties === 'object' ? properties : null;
  if (!p || !Array.isArray(coords)) return null;
  const t = gmNorm(p.type), k = gmNorm(p.osm_key), named = !!gmCap(p.name);
  let kind;
  if (named && GM_POI_KEYS.includes(k)) kind = 'poi';
  else if (t === 'house' || gmCap(p.housenumber)) kind = 'house';
  else if (t === 'street' || k === 'highway') kind = 'street';
  else if (GM_PLACE_TYPES.includes(t) || k === 'place' || k === 'boundary') kind = 'place';
  else kind = 'other';
  return gmMake({
    name: p.name, street: p.street, hn: p.housenumber, postcode: p.postcode, district: p.district,
    city: p.city || p.town || p.village, county: p.county, state: p.state, country: p.country, cc: p.countrycode, kind,
  }, coords[1], coords[0], activeCc);
}
// Nominatim-Eintrag (jsonv2 mit addressdetails) → Treffer oder null
function nominatimToHit(item, activeCc) {
  const x = item && typeof item === 'object' ? item : null;
  if (!x) return null;
  const a = x.address && typeof x.address === 'object' ? x.address : {};
  const lat = typeof x.lat === 'string' && x.lat.trim() === '' ? NaN : Number(x.lat);
  const lon = typeof x.lon === 'string' && x.lon.trim() === '' ? NaN : Number(x.lon);
  const c = gmNorm(x.category), at = gmNorm(x.addresstype), t = gmNorm(x.type);
  const named = !!gmCap(x.name);
  let kind;
  if (named && GM_POI_KEYS.includes(c)) kind = 'poi';
  else if (at === 'house' || at === 'building' || t === 'house' || gmCap(a.house_number)) kind = 'house';
  else if (at === 'road' || c === 'highway') kind = 'street';
  else if (GM_PLACE_TYPES.includes(at) || c === 'place' || c === 'boundary') kind = 'place';
  else kind = 'other';
  const first = gmCap(String(x.display_name == null ? '' : x.display_name).split(',')[0]);
  return gmMake({
    name: x.name || (kind === 'place' || kind === 'street' ? first : ''), street: a.road, hn: a.house_number, postcode: a.postcode,
    district: a.suburb || a.city_district || a.quarter || a.neighbourhood,
    city: a.city || a.town || a.village || a.municipality, county: a.county, state: a.state, country: a.country, cc: a.country_code, kind,
  }, lat, lon, activeCc);
}
// Dubletten zusammenfassen, bei gleichem Namen (ohne Akzente/Groß-/Kleinschreibung) und gleicher kind den
// unterscheidenden Hinweis setzen: Region, Kreis, PLZ, Ortsteil. Liefert neue Treffer, ändert die Eingabe nicht.
function markAmbiguous(hits) {
  const list = [], seen = new Set();
  for (const h of Array.isArray(hits) ? hits : []) {
    if (!h || typeof h.lat !== 'number' || typeof h.lon !== 'number') continue;
    const key = [gmNorm(h.name), gmNorm(h.detail), h.lat.toFixed(3), h.lon.toFixed(3)].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(h);
  }
  const groups = {};
  for (const h of list) (groups[gmNorm(h.name) + '|' + h.kind] = groups[gmNorm(h.name) + '|' + h.kind] || []).push(h);
  return list.map(h => {
    const group = groups[gmNorm(h.name) + '|' + h.kind];
    const meta = h._m || { state: '', county: '', postcode: '', district: '' };
    let hint = '';
    if (group.length > 1) {
      for (const f of ['state', 'county', 'postcode', 'district']) {
        const v = meta[f];
        if (v && group.every(o => o === h || gmNorm((o._m || {})[f]) !== gmNorm(v))) { hint = v; break; }
      }
    }
    return gmWithMeta({ name: h.name, detail: h.detail, postal: h.postal, lat: h.lat, lon: h.lon, kind: h.kind, cc: h.cc, hint, city: h.city || '', region: h.region || '' }, meta);
  });
}
// Anzeigename für Suchfeld, Verlauf und Standortname: name, city, region ohne leere Teile und Dubletten
function hitDisplayName(hit) {
  const seen = new Set(), out = [];
  for (const v of [hit.name, hit.city, hit.region]) {
    const t = gmCap(v), n = gmNorm(t);
    if (t && !seen.has(n)) { seen.add(n); out.push(t); }
  }
  return out.join(', ');
}
/* [/GEOCODE-MAP] */
exports.photonToHit = photonToHit;
exports.nominatimToHit = nominatimToHit;
exports.markAmbiguous = markAmbiguous;
exports.hitDisplayName = hitDisplayName;

const json = (statusCode, body, cache) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': cache, 'Vary': 'Origin' },   // bewusst kein CORS-Header: nur same-origin
  body: JSON.stringify(body),
});
const num = v => (typeof v === 'string' && v.trim() === '') ? NaN : Number(v);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function headerOf(headers, name) {
  if (!headers || typeof headers !== 'object') return undefined;
  for (const k of Object.keys(headers)) if (k.toLowerCase() === name) return headers[k];
  return undefined;
}

// Eine Anfrage. Liefert { data } oder { fail }. Wirft nie.
async function getJson(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(1, timeoutMs));
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
    if (!r.ok) return { fail: 'HTTP ' + r.status };
    try { return { data: await r.json() }; } catch { return { fail: ctrl.signal.aborted ? 'timeout' : 'invalid_json' }; }
  } catch (e) {
    return { fail: ctrl.signal.aborted ? 'timeout' : 'network_error' };
  } finally { clearTimeout(timer); }
}

// Nominatim: je Function-Instanz mindestens nominatimGapMs zwischen zwei Anfragen. false = Budget reicht nicht.
let nominatimNext = 0;
exports.resetThrottle = () => { nominatimNext = 0; };   // für Tests
async function nominatimSlot(deadline) {
  const now = Date.now();
  const start = Math.max(now, nominatimNext);
  if (start + LIMITS.minNominatimMs > deadline) return false;
  nominatimNext = start + LIMITS.nominatimGapMs;
  if (start > now) await sleep(start - now);
  return true;
}
async function nominatimGet(path, deadline) {
  if (!(await nominatimSlot(deadline))) return { fail: 'budget_exhausted' };
  return getJson(NOMINATIM_URL + path, Math.min(LIMITS.nominatimMs, deadline - Date.now()));
}

const photonLang = lang => (['de', 'en', 'fr'].includes(lang) ? lang : 'en');
function finish(list) {
  return markAmbiguous(list.filter(Boolean).slice(0, 5));
}

async function photonSearch(q, country, lang, timeoutMs) {
  const cc = COUNTRY_CC[country];
  const url = `${PHOTON_URL}/api/?q=${encodeURIComponent(q)}&lang=${photonLang(lang)}&limit=8&bbox=${COUNTRY_BBOX[country]}`;
  const res = await getJson(url, timeoutMs);
  if (!res.data) return res;
  if (!res.data || !Array.isArray(res.data.features)) return { fail: 'bad_response' };
  const hits = res.data.features.map(f => f && typeof f === 'object' ? photonToHit(f.properties, f.geometry && f.geometry.coordinates, cc) : null).filter(Boolean);
  const inCountry = hits.filter(h => h.cc === cc);
  return { hits: finish(inCountry.length ? inCountry : hits) };
}

async function nominatimSearchAll(q, country, lang, deadline) {
  const cc = COUNTRY_CC[country];
  const norm = v => String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const one = async (text, limit) => {
    const res = await nominatimGet(`/search?q=${encodeURIComponent(text)}&format=jsonv2&addressdetails=1&limit=${limit}`
      + `&accept-language=${encodeURIComponent(lang)}&countrycodes=${cc.toLowerCase()}`, deadline);
    if (!res.data) return res;
    if (!Array.isArray(res.data)) return { fail: 'bad_response' };
    return { items: res.data };
  };
  const first = await one(q, 5);
  if (first.fail) return first;
  let hits = finish(first.items.map(x => nominatimToHit(x, cc)));
  if (hits.length) return { hits };
  // Wort-Rückbau: bis zu zwei weitere Anfragen ohne das jeweils letzte Wort; die weggelassenen Wörter
  // müssen als Wortanfang in der Trefferzeile vorkommen, sonst käme ein gleichnamiger Ort woanders zurück.
  const tokens = q.trim().split(/[\s,]+/).filter(Boolean);
  const dropped = [];
  for (let i = 0; i < 2 && tokens.length > 1; i++) {
    dropped.push(norm(tokens.pop()));
    const res = await one(tokens.join(' '), 10);
    if (res.fail) break;
    const kept = res.items.filter(x => {
      const words = norm(x && x.display_name != null ? x.display_name : '').split(/[^a-z0-9ß]+/);
      return dropped.every(t => words.some(w => w.startsWith(t)));
    });
    hits = finish(kept.map(x => nominatimToHit(x, cc)));
    if (hits.length) return { hits };
  }
  return { hits: [] };
}

exports.handler = async (event) => {
  const t0 = Date.now();
  const origin = headerOf(event && event.headers, 'origin');
  if (origin !== undefined && (typeof origin !== 'string' || !originAllowed(origin))) return json(403, { error: 'forbidden_origin' }, 'no-store');
  const qs = (event && event.queryStringParameters) || {};
  const country = typeof qs.country === 'string' ? qs.country : '';
  if (!COUNTRIES.includes(country)) return json(400, { error: 'bad_country' }, 'no-store');
  const mode = qs.mode === undefined || qs.mode === '' ? (qs.q === undefined && (qs.lat !== undefined || qs.lon !== undefined) ? 'reverse' : 'suggest') : qs.mode;
  if (!['suggest', 'search', 'reverse'].includes(mode)) return json(400, { error: 'bad_mode' }, 'no-store');
  const lang = ['de', 'en', 'fr', 'es', 'pl'].includes(qs.lang) ? qs.lang : 'en';
  const cc = COUNTRY_CC[country];
  const deadline = t0 + LIMITS.totalMs;

  if (mode === 'reverse') {
    const lat = num(qs.lat), lon = num(qs.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) return json(400, { error: 'bad_coords' }, 'no-store');
    const latS = +lat.toFixed(5), lonS = +lon.toFixed(5);
    const tried = ['photon'];
    const ph = await getJson(`${PHOTON_URL}/reverse?lat=${latS}&lon=${lonS}&lang=${photonLang(lang)}`, Math.min(LIMITS.photonMs, deadline - Date.now()));
    if (ph.data && Array.isArray(ph.data.features)) {
      const f = ph.data.features.find(x => x && typeof x === 'object');
      const hits = f ? finish([photonToHit(f.properties, f.geometry && f.geometry.coordinates, cc)]) : [];
      return json(200, { provider: 'photon', results: hits, tried }, 'public, max-age=86400');
    }
    tried.push('nominatim');
    const nm = await nominatimGet(`/reverse?lat=${latS}&lon=${lonS}&format=jsonv2&addressdetails=1&zoom=18&accept-language=${encodeURIComponent(lang)}`, deadline);
    if (nm.data && typeof nm.data === 'object' && !Array.isArray(nm.data)) {
      const hits = nm.data.error ? [] : finish([nominatimToHit(nm.data, cc)]);
      return json(200, { provider: 'nominatim', results: hits, tried }, 'public, max-age=86400');
    }
    return json(502, { error: 'upstream_unavailable', tried }, 'no-store');
  }

  const q = typeof qs.q === 'string' ? qs.q.trim() : '';
  if (q.length < 3 || q.length > 200) return json(400, { error: 'bad_query' }, 'no-store');
  const ok = (provider, results, tried) => json(200, { provider, results, tried }, results.length ? 'public, max-age=3600' : 'public, max-age=300');

  const tried = ['photon'];
  const ph = await photonSearch(q, country, lang, Math.min(LIMITS.photonMs, deadline - Date.now()));
  if (ph.hits && (ph.hits.length || mode === 'suggest')) return ok('photon', ph.hits, tried);
  if (mode === 'suggest') return json(502, { error: 'upstream_unavailable', tried }, 'no-store');
  tried.push('nominatim');
  const nm = await nominatimSearchAll(q, country, lang, deadline);
  if (nm.hits) return ok('nominatim', nm.hits, tried);
  return json(502, { error: 'upstream_unavailable', tried }, 'no-store');
};
