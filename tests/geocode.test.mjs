import { test, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const fn = require('../netlify/functions/geocode.js');
const webcams = require('../netlify/functions/webcams.js');
const html = readFileSync(fileURLToPath(new URL('../skycheck.html', import.meta.url)), 'utf8');
const realFetch = globalThis.fetch;
const LIM0 = { ...fn.LIMITS };
beforeEach(() => { Object.assign(fn.LIMITS, LIM0, { nominatimGapMs: 0 }); fn.resetThrottle(); });
afterEach(() => { globalThis.fetch = realFetch; Object.assign(fn.LIMITS, LIM0); });

const reply = (obj, status = 200) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => obj, text: async () => JSON.stringify(obj) });
const badJson = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); }, text: async () => '<html>' });
const call = async (qs, headers) => {
  const r = await fn.handler({ queryStringParameters: qs, headers });
  return { status: r.statusCode, headers: r.headers, raw: r.body, body: JSON.parse(r.body) };
};
const feat = (props, lon = 13.4, lat = 52.5) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: props });
const photon = (...features) => ({ type: 'FeatureCollection', features });
const isPhoton = u => u.startsWith('https://photon.komoot.io');
const isNomi = u => u.startsWith('https://nominatim.openstreetmap.org');

const POI = { name: 'Brandenburger Tor', street: 'Pariser Platz', housenumber: '1', postcode: '10117', district: 'Mitte', city: 'Berlin', state: 'Berlin', country: 'Deutschland', countrycode: 'DE', type: 'house', osm_key: 'tourism', osm_value: 'attraction' };
const HOUSE = { street: 'Geschwister-Scholl-Platz', housenumber: '1', postcode: '80539', district: 'Maxvorstadt', city: 'München', state: 'Bayern', country: 'Deutschland', countrycode: 'DE', type: 'house', osm_key: 'building', osm_value: 'university' };
const STREET = { name: 'Hauptstraße', postcode: '10827', district: 'Schöneberg', city: 'Berlin', state: 'Berlin', countrycode: 'DE', type: 'street', osm_key: 'highway', osm_value: 'residential' };
const CITY = { name: 'München', state: 'Bayern', county: 'Landeshauptstadt München', country: 'Deutschland', countrycode: 'DE', type: 'city', osm_key: 'place', osm_value: 'city' };

// ---------- Parameter ----------
test('Parameter: q zu kurz / zu lang / fehlt → 400 bad_query', async () => {
  for (const q of [undefined, '', 'ab', '  a ', 'x'.repeat(201)]) {
    const r = await call({ q, country: 'de' });
    assert.equal(r.status, 400, String(q));
    assert.equal(r.body.error, 'bad_query');
    assert.equal(r.headers['Cache-Control'], 'no-store');
  }
});

test('Parameter: q wird vor der Prüfung getrimmt (3 Zeichen nach trim reichen, 200 genau auch)', async () => {
  const urls = [];
  globalThis.fetch = async u => { urls.push(u); return reply(photon())(); };
  assert.equal((await call({ q: '  abc  ', country: 'de' })).status, 200);
  assert.ok(urls[0].includes('q=abc&'));
  assert.equal((await call({ q: 'x'.repeat(200), country: 'de' })).status, 200);
});

test('Parameter: unbekanntes oder fehlendes Land → 400 bad_country, unbekannter Modus → 400 bad_mode', async () => {
  for (const country of [undefined, 'xx', 'DE', 'de,fr']) {
    const r = await call({ q: 'Berlin', country });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'bad_country');
  }
  assert.equal((await call({ q: 'Berlin', country: 'de', mode: 'bogus' })).body.error, 'bad_mode');
});

test('Parameter: reverse verlangt gültige Koordinaten → 400 bad_coords', async () => {
  for (const [lat, lon] of [[undefined, '1'], ['abc', '1'], ['91', '1'], ['1', '181'], ['', ''], ['1', '-181']]) {
    const r = await call({ mode: 'reverse', lat, lon, country: 'de' });
    assert.equal(r.status, 400, `${lat}/${lon}`);
    assert.equal(r.body.error, 'bad_coords');
  }
});

// ---------- Herkunftsschutz ----------
test('Herkunftsschutz: fremde Origin → 403 vor jedem Abruf; erlaubte/fehlende Origin ok; ohne CORS-Header', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return reply(photon())(); };
  for (const origin of ['https://evil.example', 'https://skycheck-de.netlify.app.evil.com', 'http://skycheck-de.netlify.app', 'null', 'https://x@skycheck-de.netlify.app']) {
    const r = await call({ q: 'Berlin', country: 'de' }, { Origin: origin });
    assert.equal(r.status, 403, origin);
    assert.equal(r.body.error, 'forbidden_origin');
  }
  assert.equal(calls, 0);
  for (const origin of ['https://skycheck-fr.netlify.app', 'https://skycheck-bg.netlify.app', 'https://enchanting-stardust-f713da.netlify.app', 'http://localhost:8888']) {
    const r = await call({ q: 'Berlin', country: 'de' }, { origin });
    assert.equal(r.status, 200, origin);
    assert.ok(!Object.keys(r.headers).some(k => /^access-control/i.test(k)));
  }
  assert.equal((await call({ q: 'Berlin', country: 'de' }, {})).status, 200);
  assert.equal(fn.ALLOWED_HOSTS, webcams.ALLOWED_HOSTS);   // keine Kopie der Länderliste
});

// ---------- Länder-Tabellen ----------
test('Länder-Tabellen der Function stimmen mit COUNTRY_BBOX/COUNTRY_CC in skycheck.html überein', () => {
  const grab = name => {
    const m = html.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\};`));
    assert.ok(m, name);
    return Object.fromEntries([...m[1].matchAll(/(\w+):\s*'([^']*)'/g)].map(x => [x[1], x[2]]));
  };
  const bbox = grab('COUNTRY_BBOX'), cc = grab('COUNTRY_CC');
  assert.equal(Object.keys(bbox).length, 21);
  assert.deepEqual(Object.keys(fn.COUNTRY_BBOX).sort(), Object.keys(bbox).sort());
  for (const k of Object.keys(bbox)) assert.equal(fn.COUNTRY_BBOX[k], bbox[k], k);
  for (const k of Object.keys(cc)) assert.equal(fn.COUNTRY_CC[k], cc[k], k);
  assert.deepEqual(Object.keys(fn.COUNTRY_CC).sort(), webcams.COUNTRIES.slice().sort());
});

// ---------- suggest ----------
test('suggest: genau eine Photon-Anfrage mit exakter URL, nie Nominatim, auch bei Ausfall', async () => {
  const urls = [];
  globalThis.fetch = async (u, o) => { urls.push({ u, o }); return reply(photon(feat(POI)))(); };
  const r = await call({ q: 'Brandenburger Tor', country: 'de', lang: 'de' });
  assert.equal(r.status, 200);
  assert.equal(urls.length, 1);
  assert.equal(urls[0].u, 'https://photon.komoot.io/api/?q=Brandenburger%20Tor&lang=de&limit=8&bbox=5.5,47.2,15.5,55.1');
  assert.equal(urls[0].o.headers['User-Agent'], 'SkyCheck (+https://skycheck-de.netlify.app)');
  assert.equal(r.body.provider, 'photon');
  assert.deepEqual(r.body.tried, ['photon']);
  // Photon fällt aus (auch null Treffer): suggest fragt Nominatim nie
  for (const bad of [reply({}, 503), badJson, async () => { throw new Error('boom'); }, reply(photon())]) {
    urls.length = 0;
    globalThis.fetch = async (u) => { urls.push(u); return bad(); };
    await call({ q: 'Berlin', country: 'de' });
    assert.ok(urls.every(isPhoton), 'nur Photon');
    assert.equal(urls.length, 1);
  }
});

test('suggest: Photon ausgefallen → 502 upstream_unavailable no-store; null Treffer → 200 leere Liste, max-age=300', async () => {
  globalThis.fetch = reply({}, 503);
  let r = await call({ q: 'Berlin', country: 'de' });
  assert.equal(r.status, 502);
  assert.equal(r.body.error, 'upstream_unavailable');
  assert.deepEqual(r.body.tried, ['photon']);
  assert.equal(r.headers['Cache-Control'], 'no-store');
  globalThis.fetch = reply(photon());
  r = await call({ q: 'Berlin', country: 'de' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.results, []);
  assert.equal(r.headers['Cache-Control'], 'public, max-age=300');
});

test('lang: de/en/fr werden durchgereicht, es/pl/it/unbekannt/fehlend → en', async () => {
  const urls = [];
  globalThis.fetch = async u => { urls.push(u); return reply(photon())(); };
  for (const [lang, want] of [['de', 'de'], ['en', 'en'], ['fr', 'fr'], ['es', 'en'], ['pl', 'en'], ['it', 'en'], ['xx', 'en'], [undefined, 'en']]) {
    urls.length = 0;
    await call({ q: 'Madrid', country: 'es', lang });
    assert.ok(urls[0].includes(`&lang=${want}&`), `${lang} → ${urls[0]}`);
  }
});

test('Länderfilter: nur Treffer des Landes; bliebe nichts übrig, ungefiltert; Treffer ohne Koordinaten entfallen; max. 5', async () => {
  const other = { ...CITY, name: 'Basel', countrycode: 'CH' };
  globalThis.fetch = reply(photon(feat(other), feat(CITY), feat({ ...CITY, name: 'Berlin' }, 13.4, 52.5)));
  let r = await call({ q: 'xxx', country: 'de' });
  assert.deepEqual(r.body.results.map(h => h.name), ['München', 'Berlin']);
  globalThis.fetch = reply(photon(feat(other)));
  r = await call({ q: 'xxx', country: 'de' });
  assert.deepEqual(r.body.results.map(h => h.name), ['Basel']);
  globalThis.fetch = reply(photon({ type: 'Feature', geometry: { type: 'Point', coordinates: [NaN, 5] }, properties: CITY }, { type: 'Feature', properties: CITY }, feat(CITY, 11.5, 48.1)));
  r = await call({ q: 'xxx', country: 'de' });
  assert.equal(r.body.results.length, 1);
  globalThis.fetch = reply(photon(...Array.from({ length: 8 }, (_, i) => feat({ ...CITY, name: 'Ort' + i }, 10 + i * 0.1, 50))));
  r = await call({ q: 'xxx', country: 'de' });
  assert.equal(r.body.results.length, 5);
});

test('Cache-Control: Treffer 3600, leer 300, reverse 86400', async () => {
  globalThis.fetch = reply(photon(feat(CITY)));
  assert.equal((await call({ q: 'München', country: 'de' })).headers['Cache-Control'], 'public, max-age=3600');
  assert.equal((await call({ q: 'München', country: 'de', mode: 'search' })).headers['Cache-Control'], 'public, max-age=3600');
  assert.equal((await call({ mode: 'reverse', lat: '48.1', lon: '11.5', country: 'de' })).headers['Cache-Control'], 'public, max-age=86400');
});

// ---------- search ----------
const NOMI_HOUSE = { lat: '48.1507', lon: '11.5805', name: '', display_name: '1, Geschwister-Scholl-Platz, Maxvorstadt, München, Bayern, 80539, Deutschland', category: 'building', type: 'university', addresstype: 'building', address: { house_number: '1', road: 'Geschwister-Scholl-Platz', suburb: 'Maxvorstadt', city: 'München', county: 'Landeshauptstadt München', state: 'Bayern', postcode: '80539', country: 'Deutschland', country_code: 'de' } };

test('search: Photon liefert → kein Nominatim', async () => {
  const urls = [];
  globalThis.fetch = async u => { urls.push(u); return reply(photon(feat(HOUSE, 11.58, 48.15)))(); };
  const r = await call({ q: 'geschwister scholl platz 1', country: 'de', mode: 'search' });
  assert.equal(r.body.provider, 'photon');
  assert.deepEqual(r.body.tried, ['photon']);
  assert.equal(urls.length, 1);
});

test('search: Photon-Ausfall (503, Netz, kein JSON) → Nominatim mit exakter URL', async () => {
  for (const bad of [reply({}, 503), async () => { throw new Error('x'); }, badJson]) {
    const calls = [];
    globalThis.fetch = async (u, o) => { calls.push({ u, o }); return isPhoton(u) ? bad() : reply([NOMI_HOUSE])(); };
    const r = await call({ q: 'Geschwister-Scholl-Platz 1', country: 'de', mode: 'search', lang: 'de' });
    assert.equal(r.status, 200);
    assert.equal(r.body.provider, 'nominatim');
    assert.deepEqual(r.body.tried, ['photon', 'nominatim']);
    assert.equal(calls[1].u, 'https://nominatim.openstreetmap.org/search?q=Geschwister-Scholl-Platz%201&format=jsonv2&addressdetails=1&limit=5&accept-language=de&countrycodes=de');
    assert.equal(calls[1].o.headers['User-Agent'], 'SkyCheck (+https://skycheck-de.netlify.app)');
    assert.equal(r.body.results[0].name, 'Geschwister-Scholl-Platz 1');
  }
});

test('search: Photon null Treffer → Nominatim', async () => {
  const calls = [];
  globalThis.fetch = async u => { calls.push(u); return isPhoton(u) ? reply(photon())() : reply([NOMI_HOUSE])(); };
  const r = await call({ q: 'Geschwister-Scholl-Platz 1', country: 'de', mode: 'search' });
  assert.equal(r.body.provider, 'nominatim');
  assert.equal(calls.length, 2);
});

test('search: Wort-Rückbau — bis zu zwei weitere Anfragen ohne letztes Wort, Abstand, Wortanfang-Prüfung', async () => {
  const calls = [];
  const times = [];
  fn.LIMITS.nominatimGapMs = 40;
  globalThis.fetch = async u => {
    calls.push(u); times.push(Date.now());
    if (isPhoton(u)) return reply(photon())();
    const q = decodeURIComponent(/q=([^&]*)/.exec(u)[1]);
    return reply(q === 'geschwister scholl platz' ? [NOMI_HOUSE] : [])();
  };
  const r = await call({ q: 'geschwister scholl platz mün', country: 'de', mode: 'search' });
  const nomi = calls.filter(isNomi).map(u => decodeURIComponent(/q=([^&]*)/.exec(u)[1]));
  assert.deepEqual(nomi, ['geschwister scholl platz mün', 'geschwister scholl platz']);
  assert.ok(calls.filter(isNomi)[1].includes('&limit=10&'));
  assert.ok(times[2] - times[1] >= 38, 'Abstand zwischen Nominatim-Anfragen');
  assert.equal(r.body.provider, 'nominatim');
  assert.equal(r.body.results.length, 1);

  // Zwei Rückbau-Stufen; weggelassene Wörter müssen als Wortanfang vorkommen („lmu" fehlt → leer)
  calls.length = 0;
  globalThis.fetch = async u => {
    calls.push(u);
    if (isPhoton(u)) return reply(photon())();
    const q = decodeURIComponent(/q=([^&]*)/.exec(u)[1]);
    return reply(q === 'geschwister scholl platz' ? [NOMI_HOUSE] : [])();
  };
  const r2 = await call({ q: 'geschwister scholl platz lmu münchen', country: 'de', mode: 'search' });
  assert.equal(calls.filter(isNomi).length, 3);
  assert.deepEqual(r2.body.results, [], 'lmu kommt im Treffer nicht vor');
  assert.equal(r2.status, 200);
  assert.equal(r2.body.provider, 'nominatim');
  // höchstens drei Nominatim-Anfragen
  calls.length = 0;
  globalThis.fetch = async u => { calls.push(u); return reply(isPhoton(u) ? photon() : [])(); };
  await call({ q: 'a1 b2 c3 d4 e5 f6', country: 'de', mode: 'search' });
  assert.equal(calls.filter(isNomi).length, 3);
  // Ein-Wort-Suche: kein Rückbau
  calls.length = 0;
  await call({ q: 'Xxxxxx', country: 'de', mode: 'search' });
  assert.equal(calls.filter(isNomi).length, 1);
});

test('search: Zeitbudget — Rückbau endet, wenn das Gesamtbudget nicht mehr reicht', async () => {
  Object.assign(fn.LIMITS, { totalMs: 300, nominatimGapMs: 250, minNominatimMs: 30, photonMs: 100 });
  const calls = [];
  globalThis.fetch = async u => { calls.push(u); return reply(isPhoton(u) ? photon() : [])(); };
  const t0 = Date.now();
  const r = await call({ q: 'a1 b2 c3 d4', country: 'de', mode: 'search' });
  assert.equal(r.status, 200);
  assert.equal(calls.filter(isNomi).length, 2, 'dritte Anfrage passt nicht mehr ins Budget');
  assert.ok(Date.now() - t0 < 600);
});

test('search: Photon und Nominatim ausgefallen → 502 mit tried; (Photon leer + Nominatim aus: siehe Fixwelle)', async () => {
  globalThis.fetch = reply({}, 503);
  let r = await call({ q: 'Berlin', country: 'de', mode: 'search' });
  assert.equal(r.status, 502);
  assert.deepEqual(r.body.tried, ['photon', 'nominatim']);
  assert.equal(r.headers['Cache-Control'], 'no-store');
});

test('search: Nominatim-Drossel — zwei schnell aufeinanderfolgende Aufrufe halten den Mindestabstand', async () => {
  fn.LIMITS.nominatimGapMs = 60;
  const times = [];
  globalThis.fetch = async u => { if (isNomi(u)) times.push(Date.now()); return isPhoton(u) ? reply({}, 503)() : reply([NOMI_HOUSE])(); };
  await Promise.all([call({ q: 'Aaa Bbb', country: 'de', mode: 'search' }), call({ q: 'Ccc Ddd', country: 'de', mode: 'search' })]);
  assert.equal(times.length, 2);
  assert.ok(Math.abs(times[1] - times[0]) >= 55);
});

// ---------- reverse ----------
test('reverse: Photon /reverse mit exakter URL; Ergebnis ein Treffer', async () => {
  const urls = [];
  globalThis.fetch = async u => { urls.push(u); return reply(photon(feat(POI, 13.3777, 52.5163)))(); };
  const r = await call({ mode: 'reverse', lat: '52.5163', lon: '13.3777', country: 'de', lang: 'de' });
  assert.equal(urls.length, 1);
  assert.equal(urls[0], 'https://photon.komoot.io/reverse?lat=52.5163&lon=13.3777&lang=de');
  assert.equal(r.body.provider, 'photon');
  assert.equal(r.body.results.length, 1);
  assert.equal(r.body.results[0].name, 'Brandenburger Tor');
});

test('reverse: Photon-Ausfall → Nominatim /reverse; Photon ohne Treffer → leere Liste ohne Nominatim', async () => {
  const urls = [];
  const item = { ...NOMI_HOUSE };
  globalThis.fetch = async u => { urls.push(u); return isPhoton(u) ? reply({}, 503)() : reply(item)(); };
  let r = await call({ mode: 'reverse', lat: '48.1507', lon: '11.5805', country: 'de', lang: 'de' });
  assert.equal(urls[1], 'https://nominatim.openstreetmap.org/reverse?lat=48.1507&lon=11.5805&format=jsonv2&addressdetails=1&zoom=18&accept-language=de');
  assert.equal(r.body.provider, 'nominatim');
  assert.equal(r.body.results[0].name, 'Geschwister-Scholl-Platz 1');
  // Nominatim ohne Fund
  globalThis.fetch = async u => isPhoton(u) ? reply({}, 503)() : reply({ error: 'Unable to geocode' })();
  r = await call({ mode: 'reverse', lat: '0', lon: '0', country: 'de' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.results, []);
  // beide aus
  globalThis.fetch = reply({}, 503);
  r = await call({ mode: 'reverse', lat: '1', lon: '1', country: 'de' });
  assert.equal(r.status, 502);
  // Photon leer
  urls.length = 0;
  globalThis.fetch = async u => { urls.push(u); return reply(photon())(); };
  r = await call({ mode: 'reverse', lat: '1', lon: '1', country: 'de' });
  assert.deepEqual(r.body.results, []);
  assert.equal(urls.length, 1);
});

// ---------- Trefferformat ----------
test('Trefferformat: Haus ohne Eigennamen', async () => {
  globalThis.fetch = reply(photon(feat(HOUSE, 11.58, 48.15)));
  const h = (await call({ q: 'Geschwister', country: 'de' })).body.results[0];
  assert.deepEqual(h, { name: 'Geschwister-Scholl-Platz 1', detail: 'Maxvorstadt · München · Bayern', postal: 'Geschwister-Scholl-Platz 1, 80539 München', lat: 48.15, lon: 11.58, kind: 'house', cc: 'DE', hint: '', city: 'München', region: 'Bayern' });
});

test('Trefferformat: POI mit Eigennamen — Straße zuerst im detail', async () => {
  globalThis.fetch = reply(photon(feat(POI, 13.3777, 52.5163)));
  const h = (await call({ q: 'Brandenburger', country: 'de' })).body.results[0];
  assert.equal(h.name, 'Brandenburger Tor');
  assert.equal(h.detail, 'Pariser Platz 1 · Mitte · Berlin');   // „Berlin“ als Region entfällt (= Ort)
  assert.equal(h.postal, 'Pariser Platz 1, 10117 Berlin');
  assert.equal(h.kind, 'poi');
});

test('Trefferformat: Straße und Ort; Land nur bei fremdem Ländercode', async () => {
  globalThis.fetch = reply(photon(feat(STREET, 13.35, 52.48), feat(CITY, 11.57, 48.14)));
  const [s, c] = (await call({ q: 'Hauptstr', country: 'de' })).body.results;
  assert.deepEqual(s, { name: 'Hauptstraße', detail: 'Schöneberg · Berlin', postal: 'Hauptstraße, 10827 Berlin', lat: 52.48, lon: 13.35, kind: 'street', cc: 'DE', hint: '', city: 'Berlin', region: 'Berlin' });
  assert.equal(c.kind, 'place');
  assert.equal(c.detail, 'Bayern');
  assert.equal(c.postal, '');
  // Land fremd: ungefilterter Fall (nur Schweizer Treffer, aktives Land DE)
  globalThis.fetch = reply(photon(feat({ ...CITY, name: 'Basel', state: 'Basel-Stadt', country: 'Schweiz', countrycode: 'CH' }, 7.59, 47.56)));
  const b = (await call({ q: 'Basel', country: 'de' })).body.results[0];
  assert.equal(b.detail, 'Basel-Stadt · Schweiz');
  assert.equal(b.cc, 'CH');
});

test('Trefferformat: Kappung auf 120 Zeichen, nur definierte Felder, Fremdfelder und Nicht-Strings bleiben draußen', async () => {
  const long = 'A'.repeat(300);
  globalThis.fetch = reply(photon(feat({ ...CITY, name: long, state: long, secret: 'x', extent: [1, 2, 3, 4], osm_id: 5 }, 11.5, 48.1)));
  const h = (await call({ q: 'xxx', country: 'de' })).body.results[0];
  assert.deepEqual(Object.keys(h), ['name', 'detail', 'postal', 'lat', 'lon', 'kind', 'cc', 'hint', 'city', 'region']);
  for (const k of ['name', 'detail', 'postal', 'kind', 'cc', 'hint', 'city', 'region']) assert.equal(typeof h[k], 'string');
  assert.equal(h.region.length, 120);
  assert.equal(h.name.length, 120);
  assert.ok(h.detail.length <= 120);
  assert.ok(!/secret|extent|osm_id/.test(JSON.stringify(h)));
  // Nicht-String-Eigenschaften lassen die Funktion nicht abstürzen
  globalThis.fetch = reply(photon(feat({ name: 'Ort', city: { x: 1 }, state: 5, type: 'city', countrycode: ['DE'] })));
  const r = await call({ q: 'xxx', country: 'de' });
  assert.equal(r.status, 200);
  assert.equal(r.body.results[0].name, 'Ort');
});

test('Nominatim-Abbildung: POI, Straße, Ort, Haus (ohne Eigennamen) und Land', async () => {
  const nomi = [
    { lat: '52.5163', lon: '13.3777', name: 'Brandenburger Tor', display_name: 'Brandenburger Tor, Pariser Platz, Mitte, Berlin, 10117, Deutschland', category: 'tourism', type: 'attraction', addresstype: 'tourism', address: { tourism: 'Brandenburger Tor', road: 'Pariser Platz', house_number: '1', suburb: 'Mitte', city: 'Berlin', state: 'Berlin', postcode: '10117', country: 'Deutschland', country_code: 'de' } },
    { lat: '52.48', lon: '13.35', name: 'Hauptstraße', display_name: 'Hauptstraße, Schöneberg, Berlin, 10827, Deutschland', category: 'highway', type: 'residential', addresstype: 'road', address: { road: 'Hauptstraße', suburb: 'Schöneberg', city: 'Berlin', state: 'Berlin', postcode: '10827', country_code: 'de' } },
    { lat: '48.14', lon: '11.57', name: 'München', display_name: 'München, Bayern, Deutschland', category: 'boundary', type: 'administrative', addresstype: 'city', address: { city: 'München', state: 'Bayern', country_code: 'de' } },
    { lat: 'x', lon: '1', name: 'Kaputt', display_name: 'Kaputt', category: 'place', type: 'city', addresstype: 'city', address: {} },
  ];
  globalThis.fetch = async u => isPhoton(u) ? reply({}, 503)() : reply(nomi)();
  const r = await call({ q: 'xxx yyy', country: 'de', mode: 'search' });
  const [poi, str, city] = r.body.results;
  assert.deepEqual(r.body.results.length, 3);
  assert.deepEqual(poi, { name: 'Brandenburger Tor', detail: 'Pariser Platz 1 · Mitte · Berlin', postal: 'Pariser Platz 1, 10117 Berlin', lat: 52.5163, lon: 13.3777, kind: 'poi', cc: 'DE', hint: '', city: 'Berlin', region: 'Berlin' });
  assert.equal(str.kind, 'street');
  assert.equal(city.kind, 'place');
  assert.equal(city.detail, 'Bayern');
  globalThis.fetch = async u => isPhoton(u) ? reply({}, 503)() : reply([NOMI_HOUSE])();
  const h = (await call({ q: 'xxx yyy', country: 'de', mode: 'search' })).body.results[0];
  assert.equal(h.kind, 'house');
  assert.equal(h.name, 'Geschwister-Scholl-Platz 1');
  assert.equal(h.detail, 'Maxvorstadt · München · Bayern');
  assert.equal(h.postal, 'Geschwister-Scholl-Platz 1, 80539 München');
});

// ---------- Mehrdeutigkeit ----------
test('Mehrdeutigkeit: Region unterscheidet; Kreis, PLZ, Ortsteil als Reihenfolge; nichts unterscheidet → leer', () => {
  const p = (o) => fn.photonToHit({ type: 'city', osm_key: 'place', countrycode: 'DE', ...o }, [10, 50], 'DE');
  // Region
  const city = (i, o) => fn.photonToHit({ name: 'Neustadt', type: 'city', osm_key: 'place', countrycode: 'DE', ...o }, [10 + i, 50], 'DE');
  let r = fn.markAmbiguous([city(0, { state: 'Bayern' }), city(1, { name: 'neustadt', state: 'Hessen' })]);
  assert.deepEqual(r.map(h => h.hint), ['Bayern', 'Hessen']);
  // Kreis (gleiche Region)
  r = fn.markAmbiguous([city(0, { state: 'Bayern', county: 'Landkreis A' }), city(1, { state: 'Bayern', county: 'Landkreis B' })]);
  assert.deepEqual(r.map(h => h.hint), ['Landkreis A', 'Landkreis B']);
  // PLZ
  r = fn.markAmbiguous([0, 1].map(i => fn.photonToHit({ name: 'Hauptstraße', street: 'Hauptstraße', postcode: i ? '10001' : '10002', state: 'Berlin', county: 'K', city: 'Berlin', type: 'street', osm_key: 'highway', countrycode: 'DE' }, [13 + i, 52], 'DE')));
  assert.deepEqual(r.map(h => h.hint), ['10002', '10001']);
  // Ortsteil
  r = fn.markAmbiguous([0, 1].map(i => fn.photonToHit({ name: 'Hauptstraße', postcode: '10001', district: i ? 'Nord' : 'Süd', state: 'Berlin', county: 'K', city: 'Berlin', type: 'street', osm_key: 'highway', countrycode: 'DE' }, [13 + i, 52], 'DE')));
  assert.deepEqual(r.map(h => h.hint), ['Süd', 'Nord']);
  // nichts unterscheidet (andere Koordinaten, sonst alles gleich)
  r = fn.markAmbiguous([0, 1].map(i => fn.photonToHit({ name: 'Hauptstraße', postcode: '10001', district: 'Nord', state: 'Berlin', county: 'K', type: 'street', osm_key: 'highway', countrycode: 'DE' }, [13 + i, 52], 'DE')));
  assert.equal(r.length, 2);
  assert.deepEqual(r.map(h => h.hint), ['', '']);
  // andere Namen oder andere kind-Klasse: kein hint
  r = fn.markAmbiguous([p({ name: 'Neustadt', state: 'Bayern' }), p({ name: 'Altstadt', state: 'Hessen' }), fn.photonToHit({ name: 'Neustadt', state: 'Sachsen', osm_key: 'amenity', type: 'other', countrycode: 'DE' }, [11, 51], 'DE')]);
  assert.deepEqual(r.map(h => h.hint), ['', '', '']);
});

test('Mehrdeutigkeit: Hinweis erscheint in der Antwort; Akzente/Großschreibung gleich; hint-Objekte frei von Meta-Feldern', async () => {
  globalThis.fetch = reply(photon(
    feat({ ...CITY, name: 'Müllheim', state: 'Baden-Württemberg', county: 'Breisgau' }, 7.6, 47.8),
    feat({ ...CITY, name: 'MULLHEIM', state: 'Bayern', county: 'Allgäu' }, 10.4, 47.9)));
  const r = await call({ q: 'Müllheim', country: 'de' });
  assert.deepEqual(r.body.results.map(h => h.hint), ['Baden-Württemberg', 'Bayern']);
  assert.deepEqual(Object.keys(r.body.results[0]), ['name', 'detail', 'postal', 'lat', 'lon', 'kind', 'cc', 'hint', 'city', 'region']);
});

test('Dubletten: gleicher name/detail und gleiche auf 3 Stellen gerundete Koordinaten → ein Treffer', async () => {
  globalThis.fetch = reply(photon(feat(CITY, 11.5671, 48.1371), feat(CITY, 11.5674, 48.1369), feat(CITY, 11.60, 48.14)));
  const r = await call({ q: 'München', country: 'de' });
  assert.equal(r.body.results.length, 2);
  assert.deepEqual(r.body.results.map(h => h.hint), ['', '']);   // gleiche Region → nichts unterscheidet (kein Unterschied)
});

// ---------- reine Abbildungsfunktionen ----------
test('Exporte: photonToHit/nominatimToHit/markAmbiguous/hitDisplayName; Block-Marker in der Datei', () => {
  for (const k of ['photonToHit', 'nominatimToHit', 'markAmbiguous', 'hitDisplayName']) assert.equal(typeof fn[k], 'function', k);
  const src = readFileSync(fileURLToPath(new URL('../netlify/functions/geocode.js', import.meta.url)), 'utf8');
  assert.equal((src.match(/\/\* \[GEOCODE-MAP\] \*\//g) || []).length, 1);
  assert.equal((src.match(/\/\* \[\/GEOCODE-MAP\] \*\//g) || []).length, 1);
  const block = src.slice(src.indexOf('/* [GEOCODE-MAP] */'), src.indexOf('/* [/GEOCODE-MAP] */'));
  assert.ok(!/\brequire\(|\bprocess\.|\bexports\.|\bmodule\./.test(block), 'Block ohne Node-Abhängigkeiten');
  assert.ok(!/\bBuffer\b/.test(block));
});

test('hitDisplayName: name, city, region ohne leere Teile und Dubletten', () => {
  assert.equal(fn.hitDisplayName({ name: 'Brandenburger Tor', city: 'Berlin', region: 'Berlin' }), 'Brandenburger Tor, Berlin');
  assert.equal(fn.hitDisplayName({ name: 'München', city: 'München', region: 'Bayern' }), 'München, Bayern');
  assert.equal(fn.hitDisplayName({ name: 'Ort', city: '', region: '' }), 'Ort');
  assert.equal(fn.hitDisplayName({ name: 'MÜNCHEN', city: 'München', region: '' }), 'MÜNCHEN');
});

test('city/region: aus Photon und Nominatim, POI-Anzeigename enthält die Stadt, Kappung auf 120 Zeichen', () => {
  const lmu = fn.photonToHit({ name: 'LMU', osm_key: 'amenity', street: 'Geschwister-Scholl-Platz', housenumber: '1', city: 'München', state: 'Bayern', countrycode: 'DE' }, [11.58, 48.15], 'DE');
  assert.equal(lmu.city, 'München'); assert.equal(lmu.region, 'Bayern');
  assert.equal(fn.hitDisplayName(lmu), 'LMU, München, Bayern');
  const v = fn.photonToHit({ name: 'Dorf', village: 'x', type: 'city', osm_key: 'place', town: 'T'.repeat(300), state: 'S', countrycode: 'DE' }, [1, 1], 'DE');
  assert.equal(v.city.length, 120);
  const t = fn.photonToHit({ name: 'X', type: 'city', village: 'Weiler', state: 5, countrycode: 'DE' }, [1, 1], 'DE');
  assert.equal(t.city, 'Weiler'); assert.equal(t.region, '5');
  const n = fn.nominatimToHit({ lat: '1', lon: '1', name: 'Rathaus', category: 'amenity', address: { municipality: 'Gemeinde', state: 'Bayern', country_code: 'de' } }, 'DE');
  assert.equal(n.city, 'Gemeinde'); assert.equal(n.region, 'Bayern');
  assert.equal(fn.markAmbiguous([lmu])[0].city, 'München');
});

test('photonToHit: ungültige Koordinaten und fehlender Name → null', () => {
  assert.equal(fn.photonToHit(CITY, [NaN, 1], 'DE'), null);
  assert.equal(fn.photonToHit(CITY, null, 'DE'), null);
  assert.equal(fn.photonToHit(CITY, [200, 1], 'DE'), null);
  assert.equal(fn.photonToHit({ type: 'city' }, [1, 1], 'DE'), null);
  assert.equal(fn.photonToHit(null, [1, 1], 'DE'), null);
  assert.equal(fn.nominatimToHit({ lat: 'a', lon: '1', name: 'X' }, 'DE'), null);
});

// ---------- Fixwelle ----------
test('search: Photon leer + Nominatim ausgefallen (503, Netz, kein JSON) → 502; Nominatim sauber leer → 200 leer', async () => {
  for (const bad of [reply({}, 503), async () => { throw new Error('x'); }, badJson]) {
    globalThis.fetch = async u => isPhoton(u) ? reply(photon())() : bad();
    const r = await call({ q: 'Xxxxxx', country: 'de', mode: 'search' });
    assert.equal(r.status, 502);
    assert.deepEqual(r.body, { error: 'upstream_unavailable', tried: ['photon', 'nominatim'] });
    assert.equal(r.headers['Cache-Control'], 'no-store');
  }
  globalThis.fetch = async u => isPhoton(u) ? reply(photon())() : reply([])();
  const r = await call({ q: 'Xxxxxx', country: 'de', mode: 'search' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.results, []);
});

test('search: Photon leer, Zeitbudget reicht für keine Nominatim-Anfrage → 502', async () => {
  Object.assign(fn.LIMITS, { totalMs: 100, minNominatimMs: 500 });
  globalThis.fetch = async u => isPhoton(u) ? reply(photon())() : reply([NOMI_HOUSE])();
  const r = await call({ q: 'Xxxxxx', country: 'de', mode: 'search' });
  assert.equal(r.status, 502);
  assert.deepEqual(r.body.tried, ['photon', 'nominatim']);
});

test('Vary: Origin auf allen Antworten', async () => {
  globalThis.fetch = reply(photon(feat(CITY)));
  const rs = [await call({ q: 'München', country: 'de' }), await call({ q: 'x', country: 'de' }), await call({ q: 'München', country: 'de' }, { Origin: 'https://evil.example' }),
    await call({ q: 'München', country: 'xx' })];
  globalThis.fetch = reply({}, 503);
  rs.push(await call({ q: 'München', country: 'de' }));
  for (const r of rs) assert.equal(r.headers.Vary, 'Origin');
});

test('Länderfilter nach der Abbildung: ungültiger Treffer des Landes zählt nicht als Treffer des Landes', async () => {
  const bad = { type: 'Feature', geometry: { type: 'Point', coordinates: [NaN, 5] }, properties: CITY };   // DE, aber ungültig
  globalThis.fetch = reply(photon(bad, feat({ ...CITY, name: 'Basel', countrycode: 'CH' }, 7.59, 47.56)));
  const r = await call({ q: 'xxx', country: 'de' });
  assert.deepEqual(r.body.results.map(h => h.name), ['Basel']);
});

test('Kappung auf 5 vor markAmbiguous: Hinweise nur gegen die gelieferten Treffer', async () => {
  const f = (i, state) => feat({ ...CITY, name: i < 5 ? 'Ort' + i : 'Ort0', state }, 10 + i * 0.1, 50);
  globalThis.fetch = reply(photon(f(0, 'A'), f(1, 'A'), f(2, 'A'), f(3, 'A'), f(4, 'A'), f(5, 'B')));
  const r = await call({ q: 'xxx', country: 'de' });
  assert.equal(r.body.results.length, 5);
  assert.deepEqual(r.body.results.map(h => h.hint), ['', '', '', '', '']);
});

test('hängender Body-Download (Photon und Nominatim) → 502 innerhalb des Budgets', async () => {
  Object.assign(fn.LIMITS, { photonMs: 80, nominatimMs: 80, totalMs: 400 });
  const hang = (signal) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))));
  globalThis.fetch = async (u, o) => ({ ok: true, status: 200, json: () => hang(o.signal) });
  const t0 = Date.now();
  const r = await call({ q: 'Xxxxxx', country: 'de', mode: 'search' });
  assert.equal(r.status, 502);
  assert.deepEqual(r.body.tried, ['photon', 'nominatim']);
  assert.ok(Date.now() - t0 < 400);
});

test('lat/lon ohne q und ohne mode gilt als reverse', async () => {
  const urls = [];
  globalThis.fetch = async u => { urls.push(u); return reply(photon(feat(POI, 13.3777, 52.5163)))(); };
  const r = await call({ lat: '52.5163', lon: '13.3777', country: 'de' });
  assert.equal(r.status, 200);
  assert.ok(urls[0].startsWith('https://photon.komoot.io/reverse?'));
  assert.equal((await call({ lat: 'abc', lon: '1', country: 'de' })).body.error, 'bad_coords');
  assert.equal((await call({ q: 'Berlin', lat: '1', lon: '1', country: 'de' })).status, 200);   // q gewinnt
});
