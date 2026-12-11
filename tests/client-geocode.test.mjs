// Zieht die Adresssuche per Namenssuche aus skycheck.html und prüft sie mit Stubs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const html = readFileSync(fileURLToPath(new URL('../skycheck.html', import.meta.url)), 'utf8');
const toml = readFileSync(fileURLToPath(new URL('../netlify.toml', import.meta.url)), 'utf8');

function grab(name) {
  const m = html.match(new RegExp(`(async\\s+)?function ${name}\\(`));
  assert.ok(m, `Funktion ${name} nicht in skycheck.html gefunden`);
  const start = m.index;
  let depth = 0;
  for (let k = html.indexOf('{', html.indexOf(')', start)); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(start, k + 1);
  }
  throw new Error(`Ende von ${name} nicht gefunden`);
}
const grabLine = re => { const m = html.match(re); assert.ok(m, String(re)); return m[0]; };

// fetchImpl(url, opts) ersetzt das globale fetch; COUNTRY/LANG wie in der deutschen Variante.
function env(fetchImpl, timeoutMs = 6000) {
  const code = `
    const COUNTRY = 'de', LANG = 'de';
    const COUNTRY_BBOX = { de: '5.5,47.2,15.5,55.1' };
    const COUNTRY_CC = { de: 'DE' };
    const _photonLang = () => 'de';
    ${grabLine(/const PHOTON_URL = [^\n]*/)}
    ${grabLine(/const NOMINATIM_URL = [^\n]*/)}
    const GEOCODE_TIMEOUT_MS = ${timeoutMs};
    const NOMINATIM_GAP_MS = 5;
    ${grab('safeFetch')}
    ${grab('geocodePhoton')}
    ${grab('nominatimSearch')}
    ${grab('geocodeNominatim')}
    ${grab('geocode')}
    ${grab('reverseGeocode')}
    return { geocode, reverseGeocode };`;
  return new Function('fetch', 'console', code)(fetchImpl, { warn() {} });
}
const json = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });
const photonBody = { features: [
  { geometry: { coordinates: [11.5755, 48.1373] }, properties: { name: 'Marienplatz', city: 'München', state: 'Bayern', countrycode: 'DE' } },
  { geometry: { coordinates: [16.37, 48.2] }, properties: { name: 'Marienplatz', city: 'Wien', countrycode: 'AT' } },
] };
const nominatimBody = [{ lat: '48.1371', lon: '11.5754', name: 'Marienplatz', display_name: 'Marienplatz, Altstadt, München, Bayern', address: { city: 'München', state: 'Bayern' } }];
// Hängender Dienst: antwortet nie, bricht aber beim Abort-Signal ab (wie das echte fetch).
const hang = (url, opts) => new Promise((_, rej) => opts.signal.addEventListener('abort', () => rej(new Error('aborted'))));

test('geocode: Photon-Treffer, aufs Land gefiltert, Nominatim wird nicht gefragt', async () => {
  const urls = [];
  const { geocode } = env(async u => { urls.push(u); return json(photonBody); });
  const r = await geocode('Marienplatz', { fallback: true });
  assert.deepEqual(r, [{ lat: 48.1373, lon: 11.5755, display_name: 'Marienplatz, München, Bayern' }]);
  assert.equal(urls.length, 1);
  assert.ok(urls[0].startsWith('https://photon.komoot.io/api/'));
});

test('geocode: hängendes Photon läuft ins Zeitlimit statt endlos zu warten', async () => {
  const { geocode } = env(hang, 30);
  const t0 = Date.now();
  await assert.rejects(geocode('Marienplatz'));
  assert.ok(Date.now() - t0 < 1000);
});

test('geocode: ohne fallback (Tippvorschläge) wird Nominatim nie gefragt', async () => {
  const urls = [];
  const { geocode } = env(async u => { urls.push(u); throw new TypeError('Failed to fetch'); });
  await assert.rejects(geocode('Marienplatz'));
  assert.equal(urls.length, 1);
  assert.ok(!urls.some(u => u.includes('nominatim')));
});

test('geocode: Photon-Ausfall (Netzfehler, 503, Zeitlimit) → Nominatim mit Länderfilter', async () => {
  for (const photon of [async () => { throw new TypeError('Failed to fetch'); }, async () => json({}, false, 503), hang]) {
    const urls = [];
    const { geocode } = env((u, o) => { urls.push(u); return u.includes('nominatim') ? Promise.resolve(json(nominatimBody)) : photon(u, o); }, 30);
    const r = await geocode('Marienplatz, München', { fallback: true });
    assert.deepEqual(r, [{ lat: 48.1371, lon: 11.5754, display_name: 'Marienplatz, München, Bayern' }]);
    assert.equal(urls.length, 2);
    assert.ok(urls[1].startsWith('https://nominatim.openstreetmap.org/search?'));
    assert.ok(urls[1].includes('countrycodes=de'));
    assert.ok(urls[1].includes('q=Marienplatz%2C%20M%C3%BCnchen'));
  }
});

test('geocode: Photon erreichbar ohne Treffer → leere Liste, kein Ausweichen', async () => {
  const urls = [];
  const { geocode } = env(async u => { urls.push(u); return json({ features: [] }); });
  assert.deepEqual(await geocode('xyzxyz', { fallback: true }), []);
  assert.equal(urls.length, 1);
});

test('geocode: beide Dienste ausgefallen → Fehler (Aufrufer zeigt die Meldung)', async () => {
  const { geocode } = env(async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(geocode('Marienplatz', { fallback: true }));
});

test('geocode: Nominatim-Einträge ohne gültige Koordinaten entfallen, Name nicht doppelt', async () => {
  const body = [{ lat: 'x', lon: '1', name: 'A' }, { lat: '52.5', lon: '13.4', name: 'Berlin', address: { city: 'Berlin', state: 'Berlin' } }];
  const { geocode } = env(async u => u.includes('nominatim') ? json(body) : json({}, false, 500));
  assert.deepEqual(await geocode('Berlin', { fallback: true }), [{ lat: 52.5, lon: 13.4, display_name: 'Berlin' }]);
});

// Nominatim-Stub: antwortet je nach q-Parameter; Photon ist ausgefallen.
function nomiEnv(table) {
  const qs = [];
  const { geocode } = env(async u => {
    if (!u.includes('nominatim')) throw new TypeError('Failed to fetch');
    const q = new URL(u).searchParams.get('q'); qs.push(q);
    return json(table[q] || []);
  });
  return { geocode, qs };
}
const hit = (name, city, lat = '48.15', lon = '11.58') =>
  ({ lat, lon, name, display_name: `${name}, Maxvorstadt, ${city}, Bayern, Deutschland`, address: { city, state: 'Bayern' } });

test('Nominatim: unvollständiges letztes Wort → zweite Anfrage ohne es, Treffer muss dazu passen', async () => {
  const { geocode, qs } = nomiEnv({ 'geschwister scholl platz': [hit('Geschwister-Scholl-Platz', 'Wuppertal'), hit('Geschwister-Scholl-Platz', 'München')] });
  const r = await geocode('geschwister scholl platz mün', { fallback: true });
  assert.deepEqual(qs, ['geschwister scholl platz mün', 'geschwister scholl platz']);
  assert.deepEqual(r, [{ lat: 48.15, lon: 11.58, display_name: 'Geschwister-Scholl-Platz, München, Bayern' }]);
});

test('Nominatim: zu viele Wörter („… lmu münchen") → Wörter vom Ende weglassen, höchstens drei Anfragen', async () => {
  const one = nomiEnv({ 'geschwister scholl platz lmu': [hit('Große Aula der LMU', 'München')] });
  assert.equal((await one.geocode('geschwister scholl platz lmu münchen', { fallback: true }))[0].display_name, 'Große Aula der LMU, München, Bayern');
  assert.equal(one.qs.length, 2);
  const two = nomiEnv({ 'geschwister scholl platz': [hit('Geschwister-Scholl-Platz', 'Würzburg'), hit('Geschwister-Scholl-Platz Uni', 'München')] });
  const r = await two.geocode('geschwister scholl platz uni münchen', { fallback: true });
  assert.deepEqual(two.qs, ['geschwister scholl platz uni münchen', 'geschwister scholl platz uni', 'geschwister scholl platz']);
  assert.deepEqual(r.map(x => x.display_name), ['Geschwister-Scholl-Platz Uni, München, Bayern']);
});

test('Nominatim: weggelassenes Wort passt zu keinem Treffer → nicht gefunden statt falscher Ort', async () => {
  const { geocode, qs } = nomiEnv({ 'hauptstraße 5': [hit('Hauptstraße 5', 'Remlingen')], 'hauptstraße': [hit('Hauptstraße', 'Köln')] });
  assert.deepEqual(await geocode('hauptstraße 5 xyzdorf', { fallback: true }), []);
  assert.equal(qs.length, 3);
  const single = nomiEnv({});
  assert.deepEqual(await single.geocode('xyzxyz', { fallback: true }), []);
  assert.equal(single.qs.length, 1);
});

test('reverseGeocode: Zeitlimit und Nicht-2xx werfen (Aufrufer fallen auf Koordinaten zurück)', async () => {
  await assert.rejects(env(hang, 30).reverseGeocode(48.1, 11.5));
  await assert.rejects(env(async () => json({}, false, 502)).reverseGeocode(48.1, 11.5));
  const ok = env(async () => json({ features: [{ properties: { street: 'Marienplatz', city: 'München', state: 'Bayern' } }] }));
  assert.equal(await ok.reverseGeocode(48.1, 11.5), 'Marienplatz, München, Bayern');
});

test('Verdrahtung: doCheck nutzt den Ausweichdienst, Autocomplete nicht; CSP und i18n vollständig', () => {
  const doCheck = grab('doCheck');
  assert.ok(doCheck.includes('geocode(q, { fallback: true })'));
  assert.ok(doCheck.includes("_t('geoSearchUnavailable')"));
  assert.ok(doCheck.includes("_t('geoNotFound')"));
  assert.equal((html.match(/geoNotFound: '/g) || []).length, 5);
  assert.equal((html.match(/geoNoSuggest: '/g) || []).length, 5);
  assert.ok(html.includes("escapeHtml(_t('geoNoSuggest'))"));   // Hinweis im Vorschlagsfeld bei Photon-Ausfall
  assert.equal((html.match(/await geocode\(q\);/g) || []).length, 1);   // nur das Autocomplete
  assert.equal((html.match(/geoSearchUnavailable: '/g) || []).length, 5);
  assert.ok(/connect-src[^"]*https:\/\/nominatim\.openstreetmap\.org/.test(toml));
});
