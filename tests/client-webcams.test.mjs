// Zieht die Webcam-Funktionen per Namenssuche aus skycheck.html und prüft sie mit Stubs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const html = readFileSync(fileURLToPath(new URL('../skycheck.html', import.meta.url)), 'utf8');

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

// _t-Stub: Textschlüssel → "T(key)", Funktionsschlüssel → Funktion, die Schlüssel und Zahl nennt
const FN_KEYS = ['wcAgeMin', 'wcAgeHour', 'wcAgeDay', 'wcCount'];
const tStub = k => FN_KEYS.includes(k) ? (n => `T(${k}:${n})`) : `T(${k})`;
const escapeHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function env({ fetchImpl, hostname = 'localhost' } = {}) {
  const fetchLog = [];
  const code = `
    ${grabLine(/const WEBCAMS = \{[^\n]*/)}
    ${grabLine(/const WEBCAMS_STALE_MS[^\n]*/)}
    ${grabLine(/const WEBCAMS_TIMEOUT_MS[^\n]*/)}
    const webcamsRefreshStatus = () => {};
    ${grab('webcamsEndpoint')}
    ${grab('webcamUrlOk')}
    ${grab('webcamAgeText')}
    ${grab('webcamsStale')}
    ${grab('webcamPopupHtml')}
    ${grab('webcamImageFailed')}
    ${grab('webcamBindImageError')}
    ${grab('webcamPanTop')}
    ${grab('webcamsHintHtml')}
    ${grab('loadWebcams')}
    return { WEBCAMS, webcamsEndpoint, webcamUrlOk, webcamAgeText, webcamsStale, webcamPopupHtml, webcamImageFailed, webcamBindImageError, webcamPanTop, webcamsHintHtml, loadWebcams };`;
  const fetch = (url, opts) => { fetchLog.push({ url, opts }); return fetchImpl(url, opts); };
  const document = { createElement: tag => ({ tag, className: '', textContent: '' }) };
  const api = new Function('_t', 'escapeHtml', 'fetch', 'location', 'document', code)(
    tStub, escapeHtml, fetch, { hostname }, document);
  return { ...api, fetchLog };
}
const jsonRes = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const CAM = { id: '1', title: 'Hafen', lat: 48.1, lon: 11.5, updatedAt: new Date().toISOString(),
  image: 'https://imgproxy.windy.com/webcams/x.jpg', w: 400, h: 224, url: 'https://www.windy.com/webcams/1' };

test('webcamsEndpoint: same-origin-Hosts relativ, übrige Varianten zentral', () => {
  const { webcamsEndpoint } = env();
  for (const h of ['skycheck-de.netlify.app', 'localhost', '127.0.0.1'])
    assert.equal(webcamsEndpoint(h), '/.netlify/functions/webcams');
  for (const h of ['skycheck-nl.netlify.app', 'enchanting-stardust-f713da.netlify.app'])
    assert.equal(webcamsEndpoint(h), 'https://skycheck-de.netlify.app/.netlify/functions/webcams');
});

test('webcamUrlOk: nur https und erlaubte Hosts je Art', () => {
  const { webcamUrlOk } = env();
  assert.equal(webcamUrlOk('https://imgproxy.windy.com/a/b.jpg', 'image'), true);
  assert.equal(webcamUrlOk('https://www.windy.com/webcams/1', 'link'), true);
  assert.equal(webcamUrlOk('https://windy.com/webcams/1', 'link'), true);
  for (const bad of ['http://imgproxy.windy.com/a.jpg', 'javascript:alert(1)',
    'https://imgproxy.windy.com.evil.com/x', 'https://evil.com/?u=imgproxy.windy.com', null, 42, undefined, {}])
    assert.equal(webcamUrlOk(bad, 'image'), false, String(bad));
  assert.equal(webcamUrlOk('https://imgproxy.windy.com/a.jpg', 'link'), false);
  assert.equal(webcamUrlOk('https://www.windy.com/webcams/1', 'image'), false);
});

test('webcamAgeText: Minuten, Stunden, Tage; unlesbar leer', () => {
  const { webcamAgeText } = env();
  const now = Date.parse('2026-12-17T12:00:00Z');
  assert.match(webcamAgeText('2026-12-17T11:55:00Z', now), /wcAgeMin:5\)/);
  assert.match(webcamAgeText('2026-12-17T09:00:00Z', now), /wcAgeHour:3\)/);
  assert.match(webcamAgeText('2026-12-15T12:00:00Z', now), /wcAgeDay:2\)/);
  assert.equal(webcamAgeText('kaputt', now), '');
  assert.equal(webcamAgeText(null, now), '');
});

test('webcamsStale: Grenze bei 6 Minuten', () => {
  const { webcamsStale, WEBCAMS } = env();
  WEBCAMS.fetchedAt = 1000;
  assert.equal(webcamsStale(1000 + 5 * 60000), false);
  assert.equal(webcamsStale(1000 + 7 * 60000), true);
});

test('webcamPopupHtml maskiert Fremdtexte und prüft Adressen', () => {
  const { webcamPopupHtml } = env();
  const now = Date.now();
  const evil = webcamPopupHtml({ ...CAM, title: '<img src=x onerror=alert(1)>' }, now);
  assert.ok(evil.includes('&lt;img'));
  assert.ok(!evil.includes('<img src=x'));
  const noImg = webcamPopupHtml({ ...CAM, image: 'https://evil.com/x.jpg' }, now);
  assert.ok(!noImg.includes('<img'));
  assert.ok(noImg.includes('T(wcNoImage)'));
  const noLink = webcamPopupHtml({ ...CAM, url: 'javascript:alert(1)' }, now);
  assert.ok(!noLink.includes('href'));
});

test('webcamPopupHtml: Altersvermerk, Bildattribute, Link, Hinweis', () => {
  const { webcamPopupHtml } = env();
  const now = Date.now();
  const ok = webcamPopupHtml(CAM, now);
  assert.ok(!ok.includes('T(wcOld)'));
  assert.match(ok, /referrerpolicy="no-referrer"/);
  const w = +ok.match(/<img[^>]*\swidth="(\d+)"/)[1], h = +ok.match(/<img[^>]*\sheight="(\d+)"/)[1];
  assert.ok(w <= CAM.w && h <= CAM.h && w > 0 && h > 0);
  assert.match(ok, /target="_blank"/);
  assert.match(ok, /rel="noopener"/);
  assert.ok(ok.includes('T(wcNote)'));
  const old = webcamPopupHtml({ ...CAM, updatedAt: new Date(now - 25 * 3600e3).toISOString() }, now);
  assert.ok(old.includes('T(wcOld)'));
});

// ── loadWebcams ──────────────────────────────────────────────────────────────
test('loadWebcams: Koordinaten in der Adresse auf zwei Nachkommastellen gerundet', async () => {
  const e = env({ fetchImpl: async () => jsonRes({ fetchedAt: new Date().toISOString(), cams: [] }) });
  e.WEBCAMS.on = true;
  await e.loadWebcams(48.12349, 11.50451, false);
  assert.ok(e.fetchLog[0].url.endsWith('?lat=48.12&lon=11.50'), e.fetchLog[0].url);
});

test('Bildfehler: webcamImageFailed ersetzt das Bild durch den Text wcNoImage', () => {
  const { webcamImageFailed } = env();
  let replaced = null;
  const img = { replaceWith: n => { replaced = n; } };
  webcamImageFailed(img);
  assert.equal(replaced.className, 'wc-noimg');
  assert.equal(replaced.textContent, 'T(wcNoImage)');
});

test('Bildfehler: webcamBindImageError hängt error-Listener an das Bild im Popup', () => {
  const { webcamBindImageError } = env();
  const listeners = {};
  let replaced = null;
  const img = { addEventListener: (t, f) => { listeners[t] = f; }, replaceWith: n => { replaced = n; } };
  const popup = { getElement: () => ({ querySelector: sel => (sel === 'img' ? img : null) }) };
  webcamBindImageError(popup);
  assert.equal(typeof listeners.error, 'function');
  listeners.error();
  assert.equal(replaced.textContent, 'T(wcNoImage)');
  // ohne Bild / ohne Element: kein Fehler
  webcamBindImageError({ getElement: () => ({ querySelector: () => null }) });
  webcamBindImageError({ getElement: () => null });
  assert.ok(!webcamPopupHtmlHasInlineHandler());
});
function webcamPopupHtmlHasInlineHandler() {
  const { webcamPopupHtml } = env();
  return /onerror/i.test(webcamPopupHtml(CAM, Date.now()));
}

test('webcamPanTop: Unterkante der Leiste relativ zur Karte plus Abstand, mindestens 10', () => {
  const { webcamPanTop } = env();
  const rect = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom }) });
  assert.equal(webcamPanTop(rect(110, 160), rect(100, 700)), 70);
  assert.equal(webcamPanTop(null, rect(100, 700)), 10);
  assert.equal(webcamPanTop(rect(0, 0), rect(100, 700)), 10);
});

test('webcamPanTop: höhere sichtbare Infotafel bestimmt den Abstand', () => {
  const { webcamPanTop } = env();
  const box = (top, bottom, extra = {}) => ({ ...extra, getBoundingClientRect: () => ({ top, bottom }) });
  // Leiste bis 160, Infotafel (sichtbar, offsetParent gesetzt) bis 300 → 200 + 10
  assert.equal(webcamPanTop(box(110, 160), box(100, 700), box(200, 300, { offsetParent: {} })), 210);
  // Infotafel kürzer als die Leiste → Leiste bestimmt
  assert.equal(webcamPanTop(box(110, 160), box(100, 700), box(120, 140, { offsetParent: {} })), 70);
});

test('webcamPanTop: unsichtbare Infotafel wird ignoriert', () => {
  const { webcamPanTop } = env();
  const box = (top, bottom, extra = {}) => ({ ...extra, getBoundingClientRect: () => ({ top, bottom }) });
  // hidden: offsetParent null und Höhe 0
  assert.equal(webcamPanTop(box(110, 160), box(100, 700), box(0, 0, { offsetParent: null })), 70);
  assert.equal(webcamPanTop(box(110, 160), box(100, 700), null), 70);
});

test('webcamPanTop: Deckel bei 60 % der Kartenhöhe', () => {
  const { webcamPanTop } = env();
  const box = (top, bottom, extra = {}) => ({ ...extra, getBoundingClientRect: () => ({ top, bottom }) });
  // Karte 100..200 (100 px hoch), Infotafel bis 290 → rechnerisch 200 px, Deckel 60 px
  assert.equal(webcamPanTop(box(110, 150), box(100, 200), box(180, 290, { offsetParent: {} })), 60);
});

test('webcamsHintHtml: Zähler im Zustand ok, sonst Statushinweis', () => {
  const e = env();
  e.WEBCAMS.state = 'ok';
  e.WEBCAMS.list = [CAM, CAM, CAM];
  const ok = e.webcamsHintHtml();
  assert.match(ok, /ms-notam-hint/);
  assert.match(ok, /T\(wcCount:3\)/);
  e.WEBCAMS.state = 'empty';
  assert.match(e.webcamsHintHtml(), /T\(wcNone\)/);
  e.WEBCAMS.state = 'off';
  assert.equal(e.webcamsHintHtml(), '');
});

test('loadWebcams: Erfolg mit Kameras → ok', async () => {
  const e = env({ fetchImpl: async () => jsonRes({ fetchedAt: new Date().toISOString(), cams: [CAM] }) });
  e.WEBCAMS.on = true;
  assert.equal(await e.loadWebcams(48.1, 11.5, false), true);
  assert.equal(e.WEBCAMS.state, 'ok');
  assert.equal(e.WEBCAMS.list.length, 1);
  assert.ok(e.fetchLog[0].url.startsWith('/.netlify/functions/webcams?lat='));
  assert.equal(e.fetchLog[0].url, '/.netlify/functions/webcams?lat=48.10&lon=11.50');
  assert.ok(!e.fetchLog[0].url.includes('_='));
});

test('loadWebcams: leere Liste → empty', async () => {
  const e = env({ fetchImpl: async () => jsonRes({ fetchedAt: new Date().toISOString(), cams: [] }) });
  e.WEBCAMS.on = true;
  await e.loadWebcams(48.1, 11.5, false);
  assert.equal(e.WEBCAMS.state, 'empty');
});

test('loadWebcams: Fehler → down, ohne zu werfen', async () => {
  for (const impl of [
    async () => jsonRes({ error: 'x' }, 502), async () => jsonRes({ error: 'x' }, 503),
    async () => jsonRes({ error: 'x' }, 429), async () => { throw new Error('net'); },
    async () => jsonRes({ nope: 1 }), async () => jsonRes(null),
  ]) {
    const e = env({ fetchImpl: impl });
    e.WEBCAMS.on = true;
    await e.loadWebcams(48.1, 11.5, false);
    assert.equal(e.WEBCAMS.state, 'down');
    assert.equal(e.WEBCAMS.list.length, 0);
  }
});

test('loadWebcams: veraltete Antwort wird verworfen (Sequenzzähler)', async () => {
  const waiters = [];
  const e = env({ fetchImpl: () => new Promise(res => waiters.push(res)) });
  e.WEBCAMS.on = true;
  const p1 = e.loadWebcams(1, 1, false);
  const p2 = e.loadWebcams(2, 2, false);
  waiters[1](jsonRes({ fetchedAt: new Date().toISOString(), cams: [{ ...CAM, id: 'zwei' }] }));
  await p2;
  waiters[0](jsonRes({ fetchedAt: new Date().toISOString(), cams: [{ ...CAM, id: 'eins' }] }));
  assert.equal(await p1, false);
  assert.equal(e.WEBCAMS.list[0].id, 'zwei');
});

test('loadWebcams: Antwort nach dem Ausschalten bleibt wirkungslos', async () => {
  let release;
  const e = env({ fetchImpl: () => new Promise(res => { release = res; }) });
  e.WEBCAMS.on = true;
  const p = e.loadWebcams(1, 1, false);
  e.WEBCAMS.on = false;
  release(jsonRes({ fetchedAt: new Date().toISOString(), cams: [CAM] }));
  await p;
  assert.equal(e.WEBCAMS.list.length, 0);
  assert.equal(e.WEBCAMS.state, 'off');
});

test('loadWebcams: fresh → Zeitstempel-Parameter und no-store', async () => {
  const e = env({ fetchImpl: async () => jsonRes({ fetchedAt: new Date().toISOString(), cams: [] }) });
  e.WEBCAMS.on = true;
  await e.loadWebcams(1, 1, true);
  assert.match(e.fetchLog[0].url, /[?&]_=\d+/);
  assert.equal(e.fetchLog[0].opts.cache, 'no-store');
});

// ── i18n ─────────────────────────────────────────────────────────────────────
test('i18n: alle Webcam-Schlüssel in allen fünf Sprachblöcken', () => {
  const keys = ['mapWebcamsShort', 'wcCount', 'wcAgeMin', 'wcAgeHour', 'wcAgeDay', 'wcOld',
    'wcOpen', 'wcNote', 'wcNoImage', 'wcLoading', 'wcNone', 'wcDown'];
  assert.match(html, /wcNote: 'Kamerabild, keine Sichtmessung/);
  assert.match(html, /wcNone: 'Keine Webcam im Umkreis von 30 km'/);
  assert.equal((html.match(/wcNone: '[^']*30 km/g) || []).length, 5);
  assert.ok(!html.includes('webcam-desktop'));
  assert.ok(!/\bmapWebcams:/.test(html));
  for (const k of keys) {
    const n = (html.match(new RegExp(`\\b${k}:`, 'g')) || []).length;
    assert.equal(n, 5, `${k}: ${n} statt 5 Vorkommen`);
  }
});
