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

const mapBlock = (() => {
  const a = html.indexOf('/* [GEOCODE-MAP] */'), end = '/* [/GEOCODE-MAP] */', b = html.indexOf(end);
  assert.ok(a > 0 && b > a, 'GEOCODE-MAP-Block fehlt in skycheck.html');
  return html.slice(a, b + end.length);
})();

// fetchImpl(url, opts) ersetzt das globale fetch; COUNTRY/LANG wie in der deutschen Variante.
// Ohne `fn` ist die eigene Function nicht erreichbar (Netzfehler) → die direkte Kette läuft wie bisher.
// Mit `fn` (Funktion url → Antwort) beantwortet sie Anfragen an /.netlify/functions/geocode.
function env(fetchImpl, timeoutMs = 6000, fn = null, totalMs = 15000) {
  const code = `
    const COUNTRY = 'de', LANG = 'de';
    const COUNTRY_BBOX = { de: '5.5,47.2,15.5,55.1' };
    const COUNTRY_CC = { de: 'DE' };
    const _photonLang = () => 'de';
    ${grabLine(/const PHOTON_URL = [^\n]*/)}
    ${grabLine(/const NOMINATIM_URL = [^\n]*/)}
    ${grabLine(/const GEOCODE_URL = [^\n]*/)}
    const GEOCODE_TIMEOUT_MS = ${timeoutMs};
    const GEOCODE_FN_TIMEOUT_MS = { search: ${timeoutMs}, suggest: ${timeoutMs}, reverse: ${timeoutMs} };
    const NOMINATIM_GAP_MS = 5;
    const GEOCODE_TOTAL_MS = ${totalMs};
    ${grabLine(/const REVERSE_CACHE_MAX = [^\n]*/)}
    const _revCache = new Map();
    ${mapBlock}
    ${grab('safeFetch')}
    ${grab('geocodeViaFunction')}
    ${grab('geocodePhoton')}
    ${grab('nominatimSearch')}
    ${grab('geocodeNominatim')}
    ${grab('geocode')}
    ${grab('reverseGeocode')}
    return { geocode, reverseGeocode, geocodeViaFunction };`;
  const wrapped = (u, o) => {
    if (String(u).startsWith('/.netlify/functions/geocode')) {
      if (fn) return fn(u, o);
      throw new TypeError('Failed to fetch');
    }
    return fetchImpl(u, o);
  };
  return new Function('fetch', 'console', code)(wrapped, { warn() {} });
}
const json = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });
const photonBody = { features: [
  { geometry: { coordinates: [11.5755, 48.1373] }, properties: { name: 'Marienplatz', city: 'München', state: 'Bayern', countrycode: 'DE' } },
  { geometry: { coordinates: [16.37, 48.2] }, properties: { name: 'Marienplatz', city: 'Wien', countrycode: 'AT' } },
] };
const nominatimBody = [{ lat: '48.1371', lon: '11.5754', name: 'Marienplatz', display_name: 'Marienplatz, Altstadt, München, Bayern', address: { city: 'München', state: 'Bayern' } }];
// Hängender Dienst: antwortet nie, bricht aber beim Abort-Signal ab (wie das echte fetch).
const hang = (url, opts) => new Promise((_, rej) => opts.signal.addEventListener('abort', () => rej(new Error('aborted'))));
// Erwartete Treffer im neuen Format
const HIT_PHOTON = { name: 'Marienplatz', detail: 'München · Bayern', postal: '', lat: 48.1373, lon: 11.5755, kind: 'other', cc: 'DE', hint: '', city: 'München', region: 'Bayern' };
const HIT_NOMI = { name: 'Marienplatz', detail: 'München · Bayern', postal: '', lat: 48.1371, lon: 11.5754, kind: 'other', cc: '', hint: '', city: 'München', region: 'Bayern' };

test('geocode: Photon-Treffer (Function nicht erreichbar → direkt), aufs Land gefiltert, Nominatim wird nicht gefragt', async () => {
  const urls = [];
  const { geocode } = env(async u => { urls.push(u); return json(photonBody); });
  const r = await geocode('Marienplatz', { fallback: true });
  assert.deepEqual(r, { provider: 'photon', via: 'direct', results: [HIT_PHOTON] });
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
    assert.deepEqual(r, { provider: 'nominatim', via: 'direct', results: [HIT_NOMI] });
    assert.equal(urls.length, 2);
    assert.ok(urls[1].startsWith('https://nominatim.openstreetmap.org/search?'));
    assert.ok(urls[1].includes('countrycodes=de'));
    assert.ok(urls[1].includes('q=Marienplatz%2C%20M%C3%BCnchen'));
  }
});

test('geocode: Photon erreichbar ohne Treffer → mit fallback fragt die direkte Kette Nominatim, ohne fallback nie', async () => {
  const urls = [];
  const { geocode } = env(async u => { urls.push(u); return u.includes('nominatim') ? json(nominatimBody) : json({ features: [] }); });
  const r = await geocode('xyzxyz', { fallback: true });
  assert.deepEqual(r, { provider: 'nominatim', via: 'direct', results: [HIT_NOMI] });
  assert.equal(urls.length, 2);
  urls.length = 0;
  assert.deepEqual((await geocode('xyzxyz')).results, []);
  assert.equal(urls.length, 1);
  assert.ok(!urls[0].includes('nominatim'));
});

test('geocode: hat die Function Nominatim schon versucht (502 mit tried), fragt die direkte Kette nur Photon', async () => {
  const urls = [];
  const fn = async () => json({ error: 'upstream_unavailable', tried: ['photon', 'nominatim'] }, false, 502);
  const a = env(async u => { urls.push(u); return json({ features: [] }); }, 6000, fn);
  assert.deepEqual((await a.geocode('xyzxyz', { fallback: true })).results, []);
  assert.equal(urls.length, 1);
  assert.ok(urls[0].startsWith('https://photon'));
  urls.length = 0;
  const b = env(async u => { urls.push(u); throw new TypeError('x'); }, 6000, fn);
  await assert.rejects(b.geocode('xyzxyz', { fallback: true }));
  assert.equal(urls.length, 1);
  // Function ohne tried (Netzfehler): Nominatim bleibt erlaubt
  urls.length = 0;
  const c = env(async u => { urls.push(u); return u.includes('nominatim') ? json(nominatimBody) : json({ features: [] }); }, 6000, async () => json({}, false, 502));
  assert.equal((await c.geocode('xyzxyz', { fallback: true })).provider, 'nominatim');
});

test('geocode: Gesamtfrist – danach wird nichts Weiteres begonnen, laufende Anfragen brechen ab, geocode wirft', async () => {
  const urls = [];
  const slow = (u, o) => { urls.push(u); return hang(u, o); };
  const e = env(slow, 6000, slow, 60);
  const t0 = Date.now();
  await assert.rejects(e.geocode('Marienplatz', { fallback: true }), /Gesamtfrist/);
  assert.ok(Date.now() - t0 < 500);
  assert.equal(urls.length, 1);                     // die Function hing bis zur Frist, danach keine direkte Anfrage mehr
  // Tippvorschläge kennen die Gesamtfrist nicht
  const sug = env(slow, 200, slow, 20);
  await assert.rejects(sug.geocode('Marienplatz'), /^(?!.*Gesamtfrist)/);
});

test('geocode: beide Dienste ausgefallen → Fehler (Aufrufer zeigt die Meldung)', async () => {
  const { geocode } = env(async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(geocode('Marienplatz', { fallback: true }));
});

test('geocode: Nominatim-Einträge ohne gültige Koordinaten entfallen, Name nicht doppelt', async () => {
  const body = [{ lat: 'x', lon: '1', name: 'A' }, { lat: '52.5', lon: '13.4', name: 'Berlin', address: { city: 'Berlin', state: 'Berlin' } }];
  const { geocode } = env(async u => u.includes('nominatim') ? json(body) : json({}, false, 500));
  const r = await geocode('Berlin', { fallback: true });
  assert.deepEqual(r.results, [{ name: 'Berlin', detail: '', postal: '', lat: 52.5, lon: 13.4, kind: 'other', cc: '', hint: '', city: 'Berlin', region: 'Berlin' }]);
});

// ── Reihenfolge Function → direkte Kette ─────────────────────────────────────
const fnHit = { name: 'Marienplatz', detail: 'München · Bayern', postal: '', lat: 48.1373, lon: 11.5755, kind: 'place', cc: 'DE', hint: '', city: 'München', region: 'Bayern' };

test('geocode: eigene Function zuerst; Parameter country/lang/mode/q, Antwort mit provider und via', async () => {
  const calls = [];
  const direct = [];
  const { geocode } = env(async u => { direct.push(u); return json(photonBody); }, 6000,
    async u => { calls.push(u); return json({ provider: 'photon', results: [fnHit], tried: ['photon'] }); });
  const sug = await geocode('Marienplatz');
  assert.deepEqual(sug, { provider: 'photon', via: 'function', results: [fnHit] });
  const sp = new URL(calls[0], 'http://x').searchParams;
  assert.equal(sp.get('mode'), 'suggest'); assert.equal(sp.get('country'), 'de'); assert.equal(sp.get('lang'), 'de'); assert.equal(sp.get('q'), 'Marienplatz');
  await geocode('Marienplatz', { fallback: true });
  assert.equal(new URL(calls[1], 'http://x').searchParams.get('mode'), 'search');
  assert.equal(direct.length, 0);                                  // direkte Kette bleibt unberührt
});

test('geocode: leere Function-Antwort ist „nichts gefunden“ – keine direkte Runde', async () => {
  const direct = [];
  const { geocode } = env(async u => { direct.push(u); return json(photonBody); }, 6000,
    async () => json({ provider: 'nominatim', results: [], tried: ['photon', 'nominatim'] }));
  const r = await geocode('xyzxyz', { fallback: true });
  assert.deepEqual(r, { provider: 'nominatim', via: 'function', results: [] });
  assert.equal(direct.length, 0);
});

test('geocode: Function-Fehler (502, Netz, Zeitlimit, falsche Form) → direkte Kette', async () => {
  const bad = [async () => json({ error: 'upstream_unavailable' }, false, 502), async () => { throw new TypeError('Failed to fetch'); },
    hang, async () => json({ provider: 'photon', results: 'nein' }), async () => json(null)];
  for (const fn of bad) {
    const { geocode } = env(async () => json(photonBody), 30, fn);
    const r = await geocode('Marienplatz');
    assert.equal(r.via, 'direct'); assert.deepEqual(r.results, [HIT_PHOTON]);
  }
});

test('geocodeViaFunction: Treffer ohne gültige Koordinaten oder Namen entfallen, nur das Trefferformat kommt durch', async () => {
  const { geocodeViaFunction } = env(async () => json({}), 6000, async () => json({ provider: 'photon', results: [
    { ...fnHit, extra: 'x' }, { ...fnHit, lat: 'a' }, { ...fnHit, name: '' }, null, 5] }));
  const r = await geocodeViaFunction({ q: 'x' }, 'suggest');
  assert.deepEqual(r.results, [fnHit]);
});

test('geocode: neue Eingabe bricht die laufende Function-Abfrage ab; ein Abbruch löst keine direkte Kette aus', async () => {
  const direct = [];
  const { geocode } = env(async u => { direct.push(u); return json(photonBody); }, 6000, hang);
  const ctrl = new AbortController();
  const p = geocode('Marienplatz', { signal: ctrl.signal });
  ctrl.abort();
  await assert.rejects(p);
  assert.equal(direct.length, 0);
});

test('geocode: direkte Kette bricht mit dem Signal ab', async () => {
  const { geocode } = env(hang, 6000);
  const ctrl = new AbortController();
  const p = geocode('Marienplatz', { signal: ctrl.signal });
  setTimeout(() => ctrl.abort(), 10);
  await assert.rejects(p);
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
const names = r => r.results.map(x => x.name + ' | ' + x.detail);

test('Nominatim: unvollständiges letztes Wort → zweite Anfrage ohne es, Treffer muss dazu passen', async () => {
  const { geocode, qs } = nomiEnv({ 'geschwister scholl platz': [hit('Geschwister-Scholl-Platz', 'Wuppertal'), hit('Geschwister-Scholl-Platz', 'München')] });
  const r = await geocode('geschwister scholl platz mün', { fallback: true });
  assert.deepEqual(qs, ['geschwister scholl platz mün', 'geschwister scholl platz']);
  assert.deepEqual(names(r), ['Geschwister-Scholl-Platz | München · Bayern']);
});

test('Nominatim: zu viele Wörter („… lmu münchen") → Wörter vom Ende weglassen, höchstens drei Anfragen', async () => {
  const one = nomiEnv({ 'geschwister scholl platz lmu': [hit('Große Aula der LMU', 'München')] });
  assert.equal(names(await one.geocode('geschwister scholl platz lmu münchen', { fallback: true }))[0], 'Große Aula der LMU | München · Bayern');
  assert.equal(one.qs.length, 2);
  const two = nomiEnv({ 'geschwister scholl platz': [hit('Geschwister-Scholl-Platz', 'Würzburg'), hit('Geschwister-Scholl-Platz Uni', 'München')] });
  const r = await two.geocode('geschwister scholl platz uni münchen', { fallback: true });
  assert.deepEqual(two.qs, ['geschwister scholl platz uni münchen', 'geschwister scholl platz uni', 'geschwister scholl platz']);
  assert.deepEqual(names(r), ['Geschwister-Scholl-Platz Uni | München · Bayern']);
});

test('Nominatim: weggelassenes Wort passt zu keinem Treffer → nicht gefunden statt falscher Ort', async () => {
  const { geocode, qs } = nomiEnv({ 'hauptstraße 5': [hit('Hauptstraße 5', 'Remlingen')], 'hauptstraße': [hit('Hauptstraße', 'Köln')] });
  assert.deepEqual((await geocode('hauptstraße 5 xyzdorf', { fallback: true })).results, []);
  assert.equal(qs.length, 3);
  const single = nomiEnv({});
  assert.deepEqual((await single.geocode('xyzxyz', { fallback: true })).results, []);
  assert.equal(single.qs.length, 1);
});

test('Direkte Kette: gleichnamige Treffer bekommen einen Hinweis (Region), Dubletten werden zusammengefasst', async () => {
  const body = { features: [
    { geometry: { coordinates: [11.5, 48.1] }, properties: { name: 'Neustadt', city: 'Neustadt', state: 'Bayern', countrycode: 'DE', type: 'city', osm_key: 'place' } },
    { geometry: { coordinates: [8.1, 49.3] }, properties: { name: 'Neustadt', city: 'Neustadt', state: 'Rheinland-Pfalz', countrycode: 'DE', type: 'city', osm_key: 'place' } },
    { geometry: { coordinates: [8.1001, 49.3001] }, properties: { name: 'Neustadt', city: 'Neustadt', state: 'Rheinland-Pfalz', countrycode: 'DE', type: 'city', osm_key: 'place' } },
  ] };
  const { geocode } = env(async () => json(body));
  const r = await geocode('Neustadt');
  assert.deepEqual(r.results.map(x => x.hint), ['Bayern', 'Rheinland-Pfalz']);
});

// ── reverseGeocode ───────────────────────────────────────────────────────────
const photonRev = { features: [{ geometry: { coordinates: [11.5755, 48.1373] }, properties: { street: 'Marienplatz', housenumber: '8', city: 'München', state: 'Bayern', countrycode: 'DE', type: 'house' } }] };

test('reverseGeocode: Function zuerst, dann Photon direkt; Zeitlimit und Nicht-2xx in beiden Wegen werfen', async () => {
  const direct = [];
  const viaFn = env(async u => { direct.push(u); return json(photonRev); }, 6000, async u => {
    const sp = new URL(u, 'http://x').searchParams;
    assert.equal(sp.get('mode'), 'reverse'); assert.equal(sp.get('lat'), '48.1'); assert.equal(sp.get('lon'), '11.5'); assert.equal(sp.get('country'), 'de');
    return json({ provider: 'nominatim', results: [fnHit], tried: ['photon', 'nominatim'] });
  });
  assert.equal(await viaFn.reverseGeocode(48.1, 11.5), 'Marienplatz, München, Bayern');
  assert.equal(direct.length, 0);
  const viaPhoton = env(async () => json(photonRev));
  assert.equal(await viaPhoton.reverseGeocode(48.1, 11.5), 'Marienplatz 8, München, Bayern');
  await assert.rejects(env(hang, 30).reverseGeocode(48.1, 11.5));
  await assert.rejects(env(async () => json({}, false, 502)).reverseGeocode(48.1, 11.5));
});

test('reverseGeocode: kein Treffer (Function oder Photon) → Koordinatentext', async () => {
  const fn = env(async () => json(photonRev), 6000, async () => json({ provider: 'photon', results: [], tried: ['photon'] }));
  assert.equal(await fn.reverseGeocode(48.1234, 11.5678), '48.1234, 11.5678');
  const ph = env(async () => json({ features: [] }));
  assert.equal(await ph.reverseGeocode(48.1234, 11.5678), '48.1234, 11.5678');
});

test('geocodeViaFunction: Textfelder nur als Zeichenketten (sonst leer), auf 120 gekappt; lat/lon im gültigen Bereich', async () => {
  const bad = [
    { ...fnHit, name: 'Ok', lat: 91 }, { ...fnHit, name: 'Ok', lon: -181 }, { ...fnHit, name: 'Ok', lat: '48.1' }, { ...fnHit, name: 5 },
    { ...fnHit, name: 'Ok', detail: { x: 1 }, postal: ['a'], city: 7, region: null, cc: 5, kind: 9, hint: true },
    { ...fnHit, name: 'N'.repeat(300), detail: 'D'.repeat(300), city: 'C'.repeat(300), region: 'R'.repeat(300) },
  ];
  const { geocodeViaFunction } = env(async () => json({}), 6000, async () => json({ provider: 'photon', results: bad }));
  const r = (await geocodeViaFunction({ q: 'x' }, 'suggest')).results;
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], { name: 'Ok', detail: '', postal: '', lat: fnHit.lat, lon: fnHit.lon, kind: 'other', cc: '', hint: '', city: '', region: '' });
  for (const k of ['name', 'detail', 'city', 'region']) assert.equal(r[1][k].length, 120, k);
});

test('geocodeViaFunction: 502 trägt die Liste tried am Fehler', async () => {
  const { geocodeViaFunction } = env(async () => json({}), 6000, async () => json({ error: 'upstream_unavailable', tried: ['photon', 'nominatim', 5] }, false, 502));
  await assert.rejects(geocodeViaFunction({ q: 'x' }, 'search'), e => JSON.stringify(e.tried) === '["photon","nominatim"]');
});

test('reverseGeocode: Koordinaten auf 5 Stellen gerundet, Speicher nur für Treffer, höchstens 50 Einträge, Schlüssel mit Sprache', async () => {
  const calls = [];
  const e = env(async () => json({}), 6000, async u => { calls.push(new URL(u, 'http://x').searchParams); return json({ provider: 'photon', results: [fnHit], tried: ['photon'] }); });
  assert.equal(await e.reverseGeocode(48.1234567, 11.5678912), 'Marienplatz, München, Bayern');
  assert.equal(calls[0].get('lat'), '48.12346'); assert.equal(calls[0].get('lon'), '11.56789');
  await e.reverseGeocode(48.123461, 11.567891);               // rundet auf denselben Punkt → aus dem Speicher
  assert.equal(calls.length, 1);
  for (let i = 0; i < 60; i++) await e.reverseGeocode(40 + i / 1000, 10);
  assert.equal(calls.length, 61);
  await e.reverseGeocode(40.059, 10);                         // jüngster Eintrag noch da
  assert.equal(calls.length, 61);
  await e.reverseGeocode(40.0, 10);                           // ältester ist verdrängt
  assert.equal(calls.length, 62);
  // kein Treffer wird nicht gespeichert
  let n = 0;
  const empty = env(async () => json({}), 6000, async () => { n++; return json({ provider: 'photon', results: [], tried: ['photon'] }); });
  await empty.reverseGeocode(1, 2); await empty.reverseGeocode(1, 2);
  assert.equal(n, 2);
  // Fehler werden nicht gespeichert
  let m = 0;
  const bad = env(async () => { m++; return json({}, false, 502); });
  await assert.rejects(bad.reverseGeocode(1, 2)); await assert.rejects(bad.reverseGeocode(1, 2));
  assert.equal(m, 2);
});

// ── Eingabe-Handler und doCheck auf Handler-Ebene ────────────────────────────
function handlerEnv({ geocodeImpl, places = [] }) {
  const a = html.indexOf('    function renderHits(g) {');
  const b = html.indexOf("    $sugs.addEventListener('click'");
  assert.ok(a > 0 && b > a);
  const log = { history: 0, hint: 0, place: 0, html: [], open: false, timers: [] };
  const handlers = {};
  const $input = { value: '', addEventListener: (t, f) => { handlers[t] = f; } };
  const $sugs = { _h: '', set innerHTML(v) { this._h = v; log.html.push(v); }, get innerHTML() { return this._h; }, classList: { add: () => { log.open = true; }, remove: () => { log.open = false; } } };
  const S = { lat: 1, lon: 1 };
  const code = `
    ${a >= 0 ? html.slice(a, b) : ''}
    return { handlers: null };`;
  const setTimeoutFake = (fn, ms) => { log.timers.push({ fn, ms }); return log.timers.length; };
  const build = new Function('$input', '$sugs', 'S', 'geocode', 'showHistory', 'detectPlaces', 'hintHtml', '_t', 'centerItemHtml', 'sugHitHtml', 'sugSrcHtml', 'setTimeout', 'clearTimeout', code);
  build($input, $sugs, S, geocodeImpl, () => { log.history++; }, async () => { log.place++; return places; },
    t => { log.hint++; return t; }, k => k, () => '', h => `<hit ${h.name}>`, () => '<src>', setTimeoutFake, () => { });
  return { type: async v => { $input.value = v; handlers.input(); }, log, $sugs };
}

test('Eingabe-Handler: Kürzen unter 3 Zeichen bei laufender Abfrage → Verlauf, kein Fehlerhinweis, keine Ortssuche', async () => {
  let aborted = false, release;
  const geocodeImpl = (q, { signal }) => new Promise((res, rej) => { signal.addEventListener('abort', () => { aborted = true; rej(new Error('aborted')); }); release = res; });
  const h = handlerEnv({ geocodeImpl, places: [{ name: 'X', lat: 1, lon: 1 }] });
  await h.type('Mün');
  const t = h.log.timers[0];
  const running = t.fn();                       // Entprellung abgelaufen, Abfrage läuft
  await h.type('Mü');                           // Kürzen
  await running;
  assert.ok(aborted);
  assert.equal(h.log.history, 1);
  assert.equal(h.log.hint, 0);                  // kein Hinweis geoNoSuggest
  assert.equal(h.log.place, 0);                 // kein detectPlaces-Abruf
  assert.deepEqual(h.log.html, []);
});

test('Eingabe-Handler: gelungene Abfrage zeigt Treffer und Fußzeile; Fehler ohne Abbruch zeigt Hinweis und Ortsvorschläge', async () => {
  const ok = handlerEnv({ geocodeImpl: async () => ({ provider: 'photon', via: 'function', results: [{ name: 'A' }, { name: 'B' }] }) });
  await ok.type('Marien'); await ok.log.timers[0].fn();
  assert.equal(ok.log.html[0], '<hit A><hit B><src>');
  const down = handlerEnv({ geocodeImpl: async () => { throw new Error('down'); }, places: [] });
  await down.type('Marien'); await down.log.timers[0].fn();
  assert.equal(down.log.hint, 1); assert.equal(down.log.place, 1);
});

function doCheckEnv(g) {
  const log = { rescue: [], hits: 0, check: 0, hist: 0, load: 0, hide: 0, closed: 0 };
  const $sugs = { classList: { remove: c => { if (c === 'open') log.closed++; } } };
  const S = { lat: null, lon: null, name: '' };
  const $input = { value: 'Neustadt' };
  const code = `let acTimer = null, acSeq = 0, acCtrl = null;\n${grab('doCheck')}\nreturn doCheck;`;
  const f = new Function('$input', '$sugs', 'S', 'geocode', 'showLoad', 'hideLoad', 'showRescue', 'renderHits', 'saveToHistory', 'runCheck', 'hitDisplayName', 'learnCenter', 'clearTimeout', 'console',
    code)($input, $sugs, S, async () => g, () => { log.load++; }, () => { log.hide++; }, async (q, k) => { log.rescue.push(k); }, () => { log.hits++; },
    () => { log.hist++; }, () => { log.check++; }, h => h.name, () => { }, () => { }, { warn() { } });
  return { doCheck: f, log, S };
}
const hitOf = (name, hint = '') => ({ name, hint, lat: 48.1, lon: 11.5, detail: '', city: '', region: '' });

test('doCheck: mehrdeutiger erster Treffer → Liste zur Auswahl, Sanduhr aus, keine Prüfung; eindeutig → sofort prüfen', async () => {
  const amb = doCheckEnv({ provider: 'photon', via: 'function', results: [hitOf('Neustadt', 'Bayern'), hitOf('Neustadt', 'Hessen')] });
  await amb.doCheck();
  assert.equal(amb.log.hits, 1); assert.equal(amb.log.check, 0); assert.equal(amb.log.hist, 0);
  assert.equal(amb.log.hide, 1); assert.equal(amb.S.lat, null);
  const single = doCheckEnv({ provider: 'photon', via: 'function', results: [hitOf('Neustadt', 'Bayern')] });
  await single.doCheck();
  assert.equal(single.log.check, 1); assert.equal(single.log.hits, 0);
  assert.equal(single.log.closed, 1, 'Vorschlagsliste wird bei startender Prüfung geschlossen');
  assert.equal(amb.log.closed, 0, 'Auswahlliste bei Mehrdeutigkeit bleibt offen');
  const plain = doCheckEnv({ provider: 'photon', via: 'function', results: [hitOf('Neustadt'), hitOf('Neustadt Nord')] });
  await plain.doCheck();
  assert.equal(plain.log.check, 1); assert.equal(plain.S.name, 'Neustadt'); assert.equal(plain.log.closed, 1);
  const nf = doCheckEnv({ provider: 'photon', via: 'function', results: [] });
  await nf.doCheck();
  assert.equal(nf.log.check, 0); assert.equal(nf.log.closed, 0, 'nicht gefunden: Notfall-Liste bleibt offen');
  const preset = doCheckEnv({ results: [] }); preset.S.lat = 48; preset.S.lon = 11;
  await preset.doCheck();
  assert.equal(preset.log.check, 1); assert.equal(preset.log.closed, 1);
});

// ── Block wortgleich mit der Function, gleiche Abbildung, gleiche Länder-Tabellen ───────────────
const fnSrc = readFileSync(fileURLToPath(new URL('../netlify/functions/geocode.js', import.meta.url)), 'utf8');
const blockOf = src => { const a = src.indexOf('/* [GEOCODE-MAP] */'), e = '/* [/GEOCODE-MAP] */'; return src.slice(a, src.indexOf(e) + e.length); };

test('GEOCODE-MAP: Block in skycheck.html und in der Function stimmt Zeichen für Zeichen überein', () => {
  assert.equal((html.match(/\/\* \[GEOCODE-MAP\] \*\//g) || []).length, 1);
  assert.equal(blockOf(html), blockOf(fnSrc));
  assert.ok(!/\brequire\(|\bexports\./.test(blockOf(html)));
});

test('GEOCODE-MAP: gleiche Eingaben ergeben im Client und in der Function dieselben Treffer', async () => {
  const fnMod = await import('../netlify/functions/geocode.js');
  const client = new Function(`${blockOf(html)}\nreturn { photonToHit, nominatimToHit, markAmbiguous, hitDisplayName };`)();
  const photon = [
    [{ name: 'Marienplatz', street: 'Marienplatz', housenumber: '8', postcode: '80331', district: 'Altstadt', city: 'München', county: 'München', state: 'Bayern', country: 'Deutschland', countrycode: 'DE', type: 'house' }, [11.5755, 48.1373]],
    [{ name: 'Café Luitpold', street: 'Brienner Straße', housenumber: '11', city: 'München', state: 'Bayern', countrycode: 'DE', osm_key: 'amenity', osm_value: 'cafe' }, [11.57, 48.14]],
    [{ name: 'Neustadt', city: 'Neustadt', state: 'Bayern', countrycode: 'DE', type: 'city', osm_key: 'place' }, [11.5, 48.1]],
    [{ name: 'Neustadt', city: 'Neustadt', state: 'Hessen', countrycode: 'AT', country: 'Österreich', type: 'city', osm_key: 'place' }, [9.1, 50.2]],
    [{ name: 'Hauptstraße', city: 'Köln', type: 'street', osm_key: 'highway' }, [6.9, 50.9]],
  ];
  const nomi = [
    { lat: '48.1371', lon: '11.5754', name: 'Marienplatz', category: 'place', addresstype: 'square', display_name: 'Marienplatz, Altstadt, München, Bayern', address: { suburb: 'Altstadt', city: 'München', state: 'Bayern', country: 'Deutschland', country_code: 'de' } },
    { lat: '50.0', lon: '8.0', display_name: 'Hauptstraße 5, Mainz', category: 'building', addresstype: 'building', address: { road: 'Hauptstraße', house_number: '5', postcode: '55116', city: 'Mainz', country_code: 'de' } },
    { lat: 'x', lon: '1' },
  ];
  const strip = hs => JSON.parse(JSON.stringify(hs));
  const a = photon.map(([p, c]) => photonToHitOf(client, p, c)), b = photon.map(([p, c]) => fnMod.photonToHit(p, c, 'DE'));
  function photonToHitOf(m, p, c) { return m.photonToHit(p, c, 'DE'); }
  assert.deepEqual(strip(a), strip(b));
  assert.deepEqual(strip(client.markAmbiguous(a.filter(Boolean))), strip(fnMod.markAmbiguous(b.filter(Boolean))));
  const na = nomi.map(x => client.nominatimToHit(x, 'DE')), nb = nomi.map(x => fnMod.nominatimToHit(x, 'DE'));
  assert.deepEqual(strip(na), strip(nb));
  assert.equal(client.hitDisplayName(a[0]), fnMod.hitDisplayName(b[0]));
  assert.equal(client.hitDisplayName(a[0]), 'Marienplatz 8, München, Bayern');
});

test('Länder-Tabellen: COUNTRY_BBOX/COUNTRY_CC in skycheck.html stimmen mit der Function überein', async () => {
  const fnMod = await import('../netlify/functions/geocode.js');
  const grabObj = name => new Function('return ' + html.match(new RegExp(`const ${name} = (\\{[\\s\\S]*?\\});`))[1])();
  assert.deepEqual(grabObj('COUNTRY_BBOX'), fnMod.COUNTRY_BBOX);
  assert.deepEqual(grabObj('COUNTRY_CC'), fnMod.COUNTRY_CC);
});

// ── Vorschlagszeile, Fußzeile ────────────────────────────────────────────────
function viewEnv() {
  const t = (k) => ({
    geoAmbiguous: 'mehrere Orte dieses Namens', geoSrcDirect: '(direkt)',
    geoSrc: n => `Quelle: ${n}`, geoSrcFallback: n => `Ausweichdienst: ${n}`,
  })[k];
  const code = `
    ${grab('escapeHtml')}
    ${mapBlock}
    ${grabLine(/const sugHitHtml = [\s\S]*?\n    \};/)}
    ${grabLine(/const sugSrcHtml = [\s\S]*?\n    \};/)}
    return { sugHitHtml, sugSrcHtml };`;
  return new Function('_t', code)(t);
}

test('Vorschlagszeile: zweizeilig, Fremdtext maskiert, Abzeichen nur bei hint, PLZ-Adresse als title, data-name = Anzeigename', () => {
  const v = viewEnv();
  const evil = { name: '<img src=x onerror=alert(1)>', detail: '"><b>x</b> · Bayern', postal: 'A "B" <c>', lat: 48.1, lon: 11.5, kind: 'place', cc: 'DE', hint: '<i>Hessen</i>' };
  const row = v.sugHitHtml(evil);
  assert.ok(!/<img|<b>|<i>/.test(row));
  assert.ok(row.includes('class="sug-item sug-hit"') && row.includes('class="sug-l1"') && row.includes('class="sug-l2"'));
  assert.ok(row.includes('class="sug-badge"') && !row.includes('aria-label'));
  assert.ok(row.includes('<span class="sug-sr"> (mehrere Orte dieses Namens)</span>'));   // Erklärung als versteckter Text
  assert.ok(/class="sug-badge"[^>]*>&lt;i&gt;Hessen&lt;\/i&gt;<span/.test(row));   // sichtbar bleibt der Hinweis
  assert.ok(row.includes('title="A &quot;B&quot; &lt;c&gt;"'));
  assert.ok(row.includes('data-lat="48.1"') && row.includes('data-lon="11.5"'));
  const plain = v.sugHitHtml({ ...evil, name: 'Marienplatz', detail: 'München · Bayern · Deutschland', postal: '', hint: '', city: 'München', region: 'Bayern' });
  assert.ok(!plain.includes('sug-badge') && !plain.includes(' title='));
  assert.ok(plain.includes('data-name="Marienplatz, München, Bayern"'));
  assert.ok(!v.sugHitHtml({ ...evil, detail: '' }).includes('sug-l2'));
});

test('Fußzeile: Dienst und Weg, nicht anklickbar (kein .sug-item)', () => {
  const v = viewEnv();
  assert.ok(v.sugSrcHtml({ provider: 'photon', via: 'function' }).includes('>Quelle: Photon<'));
  assert.ok(v.sugSrcHtml({ provider: 'nominatim', via: 'function' }).includes('>Ausweichdienst: Nominatim<'));
  assert.ok(v.sugSrcHtml({ provider: 'photon', via: 'direct' }).includes('>Quelle: Photon (direkt)<'));
  assert.ok(v.sugSrcHtml({ provider: 'nominatim', via: 'direct' }).includes('>Ausweichdienst: Nominatim (direkt)<'));
  const f = v.sugSrcHtml({ provider: 'photon', via: 'function' });
  assert.ok(f.includes('class="sug-src"') && !f.includes('sug-item'));
  // Der Klick-Handler wertet nur .sug-item aus
  assert.ok(html.includes("const item = e.target.closest('.sug-item');\n      if (!item) return;"));
});

test('Verdrahtung: doCheck nutzt den Ausweichdienst, Autocomplete nicht; CSP und i18n vollständig', () => {
  const doCheck = grab('doCheck');
  assert.ok(doCheck.includes('geocode(q, { fallback: true })'));
  assert.ok(doCheck.includes("showRescue(q, 'notFound')") && doCheck.includes("showRescue(q, 'down')"));
  assert.ok(!doCheck.includes('alert('));                                // Auswahlliste statt Dialog
  assert.ok(doCheck.includes('hitDisplayName(r[0])') && doCheck.includes('acCtrl.abort()'));
  const rescue = grab('showRescue');
  assert.ok(rescue.includes("'geoSearchUnavailable'") && rescue.includes("'geoNotFound'"));
  for (const k of ['geoCenter', 'rescueCenters', 'rescueNotFound', 'rescueDown'])
    assert.equal((html.match(new RegExp(k + ": '", 'g')) || []).length, 5, k);
  assert.ok(/connect-src[^"]*https:\/\/geocoding-api\.open-meteo\.com/.test(toml));
  assert.equal((html.match(/geoNotFound: '/g) || []).length, 5);
  assert.equal((html.match(/geoNoSuggest: '/g) || []).length, 5);
  assert.ok(html.includes("hintHtml(_t('geoNoSuggest'))"));   // Hinweis im Vorschlagsfeld bei Photon-Ausfall
  assert.equal((html.match(/await geocode\(q, \{ signal: ctrl\.signal \}\);/g) || []).length, 1);   // nur das Autocomplete (ohne fallback)
  assert.equal((html.match(/geoSearchUnavailable: '/g) || []).length, 5);
  assert.ok(/connect-src[^"]*https:\/\/nominatim\.openstreetmap\.org/.test(toml));
  for (const k of ['geoSrc', 'geoSrcFallback', 'geoSrcDirect', 'geoAmbiguous'])
    assert.equal((html.match(new RegExp('\\b' + k + ': ', 'g')) || []).length, 5, k);
  assert.ok(html.includes('SkyCheck-Function'));   // Datenschutz-Satz
  assert.ok(html.includes("const GEOCODE_URL = '/.netlify/functions/geocode';"));
  assert.ok(/GEOCODE_FN_TIMEOUT_MS = \{ search: 9500, suggest: 4500, reverse: 4500 \}/.test(html));
  assert.ok(html.includes("$sugs.innerHTML = g.results.slice(0, 5).map(sugHitHtml).join('') + sugSrcHtml(g);"));
});

// ── Ortssuche, Ortserkennung, gemerkte Ortsmitten ────────────────────────────
// places: Antworttabelle der Ortssuche je name-Parameter; store: localStorage-Ersatz.
function placeEnv(places, store = {}) {
  const names = [];
  const fetchImpl = async u => {
    const name = new URL(u).searchParams.get('name'); names.push(name);
    if (places === 'down') throw new TypeError('Failed to fetch');
    return json({ results: places[name] });
  };
  const localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const code = `
    const COUNTRY = 'de', LANG = 'de';
    const COUNTRY_CC = { de: 'DE' };
    ${grabLine(/const PLACE_SEARCH_URL = [^\n]*/)}
    const PLACE_TIMEOUT_MS = 50;
    ${grabLine(/const CENTER_KEY = [^\n]*/)}
    ${grabLine(/const CENTER_MAX = [^\n]*/)}
    ${grabLine(/const CENTER_NEAR_KM = [^\n]*/)}
    ${grabLine(/const _geoNorm = [^\n]*/)}
    ${grabLine(/const _STREET_WORD = [^\n]*/)}
    ${grab('_acDistKm')}
    ${grab('safeFetch')}
    ${grab('getCenters')}
    ${grab('rememberCenter')}
    ${grab('placeSearch')}
    ${grab('detectPlaces')}
    ${grab('learnCenter')}
    return { getCenters, rememberCenter, placeSearch, detectPlaces, learnCenter };`;
  return { ...new Function('fetch', 'localStorage', 'console', code)(fetchImpl, localStorage, { warn() {} }), names, store };
}
const place = (name, latitude, longitude, population, admin1 = 'Bayern') => ({ name, latitude, longitude, population, admin1 });
const MUC = place('München', 48.137, 11.575, 1505005);

test('detectPlaces: Ort am Ende der Adresse wird erkannt, Straßenwörter und Zahlen werden nicht abgefragt', async () => {
  const e = placeEnv({ 'münchen': [MUC], 'scholl': [place('Schollbrunn', 49.8, 9.4, 900)] });
  const r = await e.detectPlaces('Geschwister-Scholl-Platz 1, lmu münchen');
  assert.deepEqual(r.map(x => x.name), ['München']);
  assert.deepEqual(e.names, ['lmu münchen', 'münchen', 'lmu']);          // höchstens drei Anfragen, kein „Platz", keine „1"
  assert.ok(e.names.every(n => !/platz|^1$/.test(n)));
});

test('detectPlaces: Teilwort trifft per Wortanfang, winzige oder unpassende Orte entfallen, Doppelname zählt', async () => {
  assert.deepEqual((await placeEnv({ 'mün': [MUC] }).detectPlaces('marienplatz mün')).map(x => x.name), ['München']);
  assert.deepEqual(await placeEnv({ 'tor': [place('Torgau', 51.5, 13.0, 300)] }).detectPlaces('brandenburger tor'), []);
  assert.deepEqual(await placeEnv({ 'lmu': [place('Ulm', 48.4, 9.99, 120000)] }).detectPlaces('lmu'), []);
  const bad = placeEnv({ 'bad tölz': [place('Bad Tölz', 47.76, 11.56, 18000)], 'tölz': [place('Bad Tölz', 47.76, 11.56, 18000)] });
  assert.deepEqual((await bad.detectPlaces('marktstraße 5 bad tölz')).map(x => x.name), ['Bad Tölz']);   // nicht doppelt
});

test('detectPlaces: gestörte Ortssuche wirft nicht, sondern liefert eine leere Liste', async () => {
  assert.deepEqual(await placeEnv('down').detectPlaces('marienplatz münchen'), []);
});

test('rememberCenter/getCenters: neueste zuerst, gleicher Ort nur einmal, höchstens zehn, kaputter Speicher = leer', () => {
  const e = placeEnv({});
  for (let i = 0; i < 12; i++) e.rememberCenter({ name: 'Ort' + i, lat: 48 + i * 0.1, lon: 11 });
  e.rememberCenter({ name: 'Ort11', region: 'Bayern', lat: 49.1, lon: 11.001 });     // derselbe Ort noch einmal
  const c = e.getCenters();
  assert.equal(c.length, 10);
  assert.deepEqual(c.slice(0, 2).map(x => x.name), ['Ort11', 'Ort10']);
  e.rememberCenter({ name: '', lat: 1, lon: 1 }); e.rememberCenter({ name: 'x', lat: 'a', lon: 1 });
  assert.equal(e.getCenters().length, 10);
  assert.deepEqual(placeEnv({}, { 'skycheck-city-centers': '{kaputt' }).getCenters(), []);
});

test('learnCenter: merkt die Ortsmitte der gefundenen Stadt, aber nur in der Nähe des Treffers und nur einmal', async () => {
  const e = placeEnv({ 'München': [place('München', 51.607, 13.312, 0, 'Brandenburg'), MUC] });
  await e.learnCenter('Marienplatz, München, Bayern', 48.1373, 11.5755);
  assert.deepEqual(e.getCenters(), [{ name: 'München', region: 'Bayern', lat: 48.137, lon: 11.575 }]);
  await e.learnCenter('Leopoldstraße, München, Bayern', 48.16, 11.58);                // Stadt bereits bekannt
  assert.equal(e.names.length, 1);
  const far = placeEnv({ 'Neustadt': [place('Neustadt', 49.35, 8.14, 53000, 'Rheinland-Pfalz')] });
  await far.learnCenter('Hauptstraße, Neustadt, Sachsen', 51.03, 14.22);              // gleichnamiger Ort weit weg
  assert.deepEqual(far.getCenters(), []);
  const two = placeEnv({ 'Freising': [place('Freising', 48.404, 11.749, 42570)] });
  await two.learnCenter('Freising, Bayern', 48.40, 11.75);                            // zweiteiliger Name
  assert.equal(two.getCenters()[0].name, 'Freising');
  await placeEnv('down').learnCenter('Marienplatz, München, Bayern', 48.1373, 11.5755);   // wirft nicht
  // Anzeigename eines POI: name, Stadt, Region → die Stadt (zweiter Teil) wird nachgeschlagen
  const poi = placeEnv({ 'München': [MUC] });
  await poi.learnCenter('LMU, München, Bayern', 48.1500, 11.5800);
  assert.deepEqual(poi.names, ['München']);
  assert.equal(poi.getCenters()[0].name, 'München');
});

test('Verdrahtung Ortsmitten: Klick merkt bzw. lernt, Autocomplete zeigt Ortsvorschläge bei Photon-Ausfall', () => {
  assert.ok(html.includes('if (item.dataset.center) rememberCenter('));
  assert.ok(html.includes('else { learnCenter(S.name, S.lat, S.lon); saveToHistory(S.name, S.lat, S.lon); }'));
  assert.ok(html.includes("hintHtml(_t('geoNoSuggest')) + places.map(centerItemHtml).join('')"));
  assert.ok(grab('doCheck').includes('learnCenter(S.name, S.lat, S.lon);'));
  assert.ok(grab('doCheck').includes('clearTimeout(acTimer); ++acSeq;'));   // späte Tippvorschläge schließen die Liste nicht
});
