import { test, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const fn = require('../netlify/functions/webcams.js');
const realFetch = globalThis.fetch;
const oldKey = process.env.WINDY_WEBCAMS_KEY;
beforeEach(() => { process.env.WINDY_WEBCAMS_KEY = 'test-key'; });
afterEach(() => {
  globalThis.fetch = realFetch;
  if (oldKey === undefined) delete process.env.WINDY_WEBCAMS_KEY; else process.env.WINDY_WEBCAMS_KEY = oldKey;
});

const UPSTREAM = 'https://api.windy.com/webcams/api/v3/webcams?nearby=47.42,10.98,30&limit=50&include=images,location,urls';
const RAW = {
  title: 'Grainau: Ehrwald, Zugspitze - Tiroler Zugspitzbahn Bergstation', viewCount: 52142, webcamId: 1232543004, status: 'active',
  lastUpdatedOn: '2026-12-17T22:29:28.000Z',
  images: {
    current: {
      icon: 'https://imgproxy.windy.com/_/icon/plain/current/1232543004/original.jpg?v=2',
      thumbnail: 'https://imgproxy.windy.com/_/thumbnail/plain/current/1232543004/original.jpg?v=2',
      preview: 'https://imgproxy.windy.com/_/preview/plain/current/1232543004/original.jpg?v=2',
    },
    sizes: { icon: { width: 48, height: 48 }, thumbnail: { width: 200, height: 112 }, preview: { width: 400, height: 224 } },
  },
  location: { city: 'Grainau', country_code: 'DE', latitude: 47.42112, longitude: 10.98394 },
  urls: { detail: 'https://windy.com/webcams/1232543004', provider: 'https://www.feratel.com/x' },
};
const mod = (f) => { const c = structuredClone(RAW); f(c); return c; };
const OK_CAM = {
  id: '1232543004', title: RAW.title, lat: 47.42112, lon: 10.98394, updatedAt: '2026-12-17T22:29:28.000Z',
  image: RAW.images.current.preview, w: 400, h: 224, url: 'https://windy.com/webcams/1232543004',
};

const reply = (obj, status = 200) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => obj, text: async () => JSON.stringify(obj) });
const call = async (qs = { lat: '47.4211', lon: '10.9839' }, headers = {}) => {
  const r = await fn.handler({ queryStringParameters: qs, headers });
  return { status: r.statusCode, headers: r.headers, raw: r.body, body: JSON.parse(r.body) };
};
const lower = (h) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
const windy = (webcams, total) => reply({ total: total ?? webcams.length, webcams });

test('Upstream-Adresse, Schlüssel- und User-Agent-Header, Rundung auf zwei Nachkommastellen', async () => {
  const calls = [];
  globalThis.fetch = async (u, o) => { calls.push({ u, o }); return windy([RAW])(); };
  const r = await call();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].u, UPSTREAM);
  assert.equal(calls[0].o.headers['x-windy-api-key'], 'test-key');
  assert.equal(calls[0].o.headers['User-Agent'], 'SkyCheck (+https://skycheck-de.netlify.app)');
});

test('200: Feldreduktion aus der echten Form, Cache- und Vary-Header, fetchedAt', async () => {
  globalThis.fetch = windy([RAW], 163);
  const r = await call();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.cams, [OK_CAM]);
  assert.deepEqual(Object.keys(r.body).sort(), ['cams', 'fetchedAt']);
  assert.ok(Number.isFinite(Date.parse(r.body.fetchedAt)));
  assert.equal(r.headers['Cache-Control'], 'public, max-age=60');
  assert.equal(r.headers['Vary'], 'Origin');
  assert.equal(r.headers['Content-Type'], 'application/json');
});

test('Einträge mit unbrauchbaren Feldern entfallen', async () => {
  const bad = [
    mod(c => { c.status = 'inactive'; }),
    mod(c => { delete c.status; }),
    mod(c => { c.location.latitude = 'x'; }),
    mod(c => { c.location.latitude = null; }),
    mod(c => { c.location.longitude = Infinity; }),
    mod(c => { c.location.latitude = 91; }),
    mod(c => { c.location.longitude = -181; }),
    mod(c => { delete c.location; }),
    mod(c => { c.title = 42; }),
    mod(c => { c.images.current.preview = 'http://imgproxy.windy.com/x.jpg'; }),
    mod(c => { c.images.current.preview = 'https://evil.example/https://imgproxy.windy.com/x.jpg'; }),
    mod(c => { c.images.current.preview = 'https://imgproxy.windy.com.evil.com/x.jpg'; }),
    mod(c => { c.images.current.preview = 'javascript:alert(1)'; }),
    mod(c => { delete c.images; }),
    mod(c => { c.urls.detail = 'https://windy.com.evil.com/webcams/1'; }),
    mod(c => { c.urls.detail = 'http://windy.com/webcams/1'; }),
    mod(c => { c.urls.detail = 'https://evil.example/windy.com/'; }),
    mod(c => { c.urls.detail = 'javascript:alert(1)'; }),
    mod(c => { delete c.urls; }),
    mod(c => { c.lastUpdatedOn = 'gestern'; }),
    mod(c => { delete c.lastUpdatedOn; }),
    mod(c => { delete c.webcamId; }),
    null, 'text', 7,
  ];
  globalThis.fetch = windy([...bad, RAW]);
  const r = await call();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.cams, [OK_CAM]);
});

test('Titel: leer → "Webcam", auf 120 Zeichen gekürzt; www.windy.com ist erlaubt', async () => {
  globalThis.fetch = windy([
    mod(c => { c.title = ''; }),
    mod(c => { c.title = 'x'.repeat(300); }),
    mod(c => { c.urls.detail = 'https://www.windy.com/webcams/9'; }),
  ]);
  const r = await call();
  assert.equal(r.body.cams[0].title, 'Webcam');
  assert.equal(r.body.cams[1].title, 'x'.repeat(120));
  assert.equal(r.body.cams[2].url, 'https://www.windy.com/webcams/9');
});

test('w/h fehlen oder sind unbrauchbar → 400/224', async () => {
  globalThis.fetch = windy([
    mod(c => { delete c.images.sizes; }),
    mod(c => { c.images.sizes.preview = { width: 'a', height: -3 }; }),
    mod(c => { c.images.sizes.preview = { width: 0, height: Infinity }; }),
    mod(c => { c.images.sizes.preview = { width: 300, height: 'x' }; }),
  ]);
  const r = await call();
  assert.equal(r.body.cams.length, 4);
  assert.deepEqual(r.body.cams.slice(0, 3).map(c => [c.w, c.h]), [[400, 224], [400, 224], [400, 224]]);
  assert.deepEqual([r.body.cams[3].w, r.body.cams[3].h], [300, 224]);
});

test('ungültige oder fehlende lat/lon → 400, Windy wird nicht gefragt', async () => {
  let n = 0;
  globalThis.fetch = async () => { n++; return windy([])(); };
  const bad = [{}, { lat: '1' }, { lon: '1' }, { lat: 'abc', lon: '1' }, { lat: '91', lon: '1' }, { lat: '-91', lon: '1' },
    { lat: '1', lon: '181' }, { lat: '1', lon: '-181' }, { lat: '', lon: '1' }, { lat: '1', lon: ' ' }, { lat: 'Infinity', lon: '1' }, { lat: '1e999', lon: '1' }];
  for (const qs of bad) {
    const r = await call(qs);
    assert.equal(r.status, 400, JSON.stringify(qs));
    assert.deepEqual(r.body, { error: 'invalid_params' });
    assert.equal(r.headers['Cache-Control'], 'no-store');
  }
  const r = await fn.handler({});
  assert.equal(r.statusCode, 400);
  assert.equal(n, 0);
});

test('ohne WINDY_WEBCAMS_KEY → 503 not_configured, Windy wird nicht gefragt', async () => {
  let n = 0;
  globalThis.fetch = async () => { n++; return windy([])(); };
  for (const v of [undefined, '', '   ']) {
    if (v === undefined) delete process.env.WINDY_WEBCAMS_KEY; else process.env.WINDY_WEBCAMS_KEY = v;
    const r = await call();
    assert.equal(r.status, 503);
    assert.deepEqual(r.body, { error: 'not_configured' });
    assert.equal(r.headers['Cache-Control'], 'no-store');
  }
  assert.equal(n, 0);
});

// ── Herkunft ──────────────────────────────────────────────────────────────────
const html = readFileSync(new URL('../skycheck.html', import.meta.url), 'utf8');
const variants = [...html.match(/const COUNTRY_VARIANTS = \[([\s\S]*?)\];/)[1].matchAll(/c:\s*'([a-z]{2})'/g)].map(m => m[1]);

test('ALLOWED_HOSTS entspricht COUNTRY_VARIANTS in skycheck.html plus Alt-Adresse', () => {
  assert.ok(variants.length >= 14);
  const expected = [...variants.map(c => `skycheck-${c}.netlify.app`), 'enchanting-stardust-f713da.netlify.app'];
  assert.deepEqual([...fn.ALLOWED_HOSTS].sort(), expected.sort());
});

test('erlaubte Herkunft wird genau gespiegelt (Origin und origin)', async () => {
  globalThis.fetch = windy([RAW]);
  const origins = [
    ...variants.map(c => `https://skycheck-${c}.netlify.app`),
    'https://enchanting-stardust-f713da.netlify.app',
    'http://localhost:8888', 'http://localhost:3000', 'http://127.0.0.1:5173',
  ];
  for (const o of origins) for (const name of ['Origin', 'origin']) {
    const r = await call(undefined, { [name]: o });
    assert.equal(r.status, 200, o);
    assert.equal(r.headers['Access-Control-Allow-Origin'], o);
    assert.equal(r.headers['Vary'], 'Origin');
  }
});

test('Rumänien-Variante skycheck-ro ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-ro.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});

test('Finnland-Variante skycheck-fi ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-fi.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});

test('Liechtenstein-Variante skycheck-li ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-li.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});

test('fremde Herkunft → 403 forbidden_origin, Windy wird nicht gefragt', async () => {
  let n = 0;
  globalThis.fetch = async () => { n++; return windy([RAW])(); };
  const evil = ['https://deploy-preview-1--skycheck-de.netlify.app', 'https://skycheck-de.netlify.app.evil.com', 'http://skycheck-de.netlify.app',
    'https://evil.example', 'null', 'http://localhost', 'http://localhost.evil.com:8888', 'http://127.0.0.1.evil.com:80', 'https://localhost:8888',
    'https://skycheck-xx.netlify.app', 'http://localhost:8888/x', ''];
  for (const o of evil) {
    const r = await call(undefined, { origin: o });
    assert.equal(r.status, 403, JSON.stringify(o));
    assert.deepEqual(r.body, { error: 'forbidden_origin' });
    assert.equal(r.headers['Access-Control-Allow-Origin'], undefined);
    assert.equal(r.headers['Vary'], 'Origin');
    assert.equal(r.headers['Cache-Control'], 'no-store');
  }
  assert.equal(n, 0);
});

test('ohne Origin → 200 ohne Access-Control-Allow-Origin, Vary: Origin bleibt', async () => {
  globalThis.fetch = windy([RAW]);
  const r = await call(undefined, {});
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], undefined);
  assert.equal(r.headers['Vary'], 'Origin');
  const r2 = await fn.handler({ queryStringParameters: { lat: '1', lon: '2' } });
  assert.equal(r2.statusCode, 200);
});

// ── Fehler des Upstreams ──────────────────────────────────────────────────────
const hang = (signal) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));

test('Upstream 429 → 429 rate_limited, no-store', async () => {
  globalThis.fetch = reply({ message: 'slow down' }, 429);
  const r = await call();
  assert.equal(r.status, 429);
  assert.deepEqual(r.body, { error: 'rate_limited' });
  assert.equal(r.headers['Cache-Control'], 'no-store');
});

test('Upstream-Ausfälle → 502 upstream_unavailable, no-store', async () => {
  const cases = [
    reply({ message: 'boom' }, 500),
    reply({ message: 'denied' }, 401),
    async () => { throw new Error('ECONNRESET'); },
    async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }),
    reply({ total: 1, webcams: 'nope' }),
    reply({ total: 1 }),
    reply(null),
  ];
  for (const c of cases) {
    globalThis.fetch = c;
    const r = await call();
    assert.equal(r.status, 502);
    assert.deepEqual(r.body, { error: 'upstream_unavailable' });
    assert.equal(r.headers['Cache-Control'], 'no-store');
  }
});

test('Zeitlimit: hängender Abruf und hängendes Lesen → 502', async () => {
  assert.equal(fn.LIMITS.timeoutMs, 8000);
  const old = fn.LIMITS.timeoutMs;
  fn.LIMITS.timeoutMs = 40;
  try {
    globalThis.fetch = async (u, o) => hang(o.signal);
    let r = await call();
    assert.equal(r.status, 502);
    globalThis.fetch = async (u, o) => ({ ok: true, status: 200, json: () => hang(o.signal) });
    r = await call();
    assert.equal(r.status, 502);
  } finally { fn.LIMITS.timeoutMs = old; }
  assert.ok(fn.LIMITS.timeoutMs <= 8500);
});

test('der Schlüssel steht in keiner Antwort (Rumpf und Kopfzeilen), auch nicht bei Fehlertexten', async () => {
  const leak = 'invalid key test-key';
  const cases = [
    windy([RAW]),
    reply({ message: leak }, 429),
    reply({ message: leak }, 500),
    async () => { throw new Error(leak); },
    async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError(leak); } }),
  ];
  for (const c of cases) {
    globalThis.fetch = c;
    for (const h of [{}, { origin: 'https://evil.example' }, { origin: 'http://localhost:8888' }]) {
      const r = await call(undefined, h);
      assert.ok(!r.raw.includes('test-key'));
      assert.ok(!JSON.stringify(lower(r.headers)).includes('test-key'));
    }
  }
  const r = await call({ lat: 'x', lon: 'y' });
  assert.ok(!r.raw.includes('test-key'));
});

// ── CSP ───────────────────────────────────────────────────────────────────────
test('netlify.toml: CSP erlaubt Windy-Bilder (img-src) und den Webcam-Abruf von der DE-Adresse (connect-src)', () => {
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  const csp = toml.match(/Content-Security-Policy\s*=\s*"([^"]*)"/)[1];
  const dir = (name) => csp.split(';').map(s => s.trim()).find(s => s.startsWith(name + ' ')).split(/\s+/);
  assert.ok(dir('img-src').includes('https://imgproxy.windy.com'));
  assert.ok(dir('connect-src').includes('https://skycheck-de.netlify.app'));
  assert.ok(!dir('connect-src').includes('https://imgproxy.windy.com'));
});

test('Bulgarien-Variante skycheck-bg ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-bg.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});

test('Slowenien-Variante skycheck-si ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-si.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});

test('Slowakei-Variante skycheck-sk ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-sk.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});

test('Island-Variante skycheck-is ist als Herkunft erlaubt', async () => {
  globalThis.fetch = windy([RAW]);
  const o = 'https://skycheck-is.netlify.app';
  const r = await call(undefined, { origin: o });
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], o);
});
