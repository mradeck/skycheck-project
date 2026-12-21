// Rumänien: NOTAM-Gebiete werden bei jeder Zonenabfrage automatisch geladen; ein fehlgeschlagener
// Abruf sieht nie wie „keine NOTAMs“ aus. Tests über den echten Client-Code mit gestubbtem fetch.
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
const tableSrc = html.match(/const LIVE_NOTAM = \{[\s\S]*?\n\s*\};/)[0];
const I18N = (() => {
  const start = html.indexOf('const I18N = {');
  let depth = 0;
  for (let k = html.indexOf('{', start); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return new Function(`return (${html.slice(html.indexOf('{', start), k + 1)});`)();
  }
})();

const SQUARE = { name: 'NOTAM D1/2026', type: 'PROHIBITED', notam: true,
  geometry: [{ type: 'Polygon', coordinates: [[[25, 45], [25.1, 45], [25.1, 45.1], [25, 45.1], [25, 45]]] }] };
const ZONE = { name: 'RZ 1', type: 'PROHIBITED', group: 'restricted' };
const ok = zones => async () => ({ ok: true, status: 200, json: async () => ({ fetchedAt: '2026-12-21T10:00:00Z', zones }) });
const fail = async () => ({ ok: false, status: 502, json: async () => ({}) });

// Echter Client-Code; der Test-Kontext gibt Land, Adapter, fetch und Zeitlimit vor.
function harness({ country = 'ro', fetchImpl, adapter = async () => [ZONE], state, waitMs = 8000 }) {
  const calls = [];
  const api = new Function('fetch', 'calls', 'adapter', 'state', `
    const COUNTRY = ${JSON.stringify(country)};
    ${tableSrc}
    const NOTAM_TTL_MS = 5 * 60 * 1000;
    const NOTAM_AUTO_WAIT_MS = ${waitMs};
    const NOTAM_FETCH_TIMEOUT_MS = 12000;
    const ZONE_LOOKUP_TIMEOUT_MS = 20000;
    const NOTAM = Object.assign({ zones: null, at: 0, fetchedAt: 0, loading: false, error: false, pending: null, lateHooked: false }, state);
    const S = { layers: {}, map: null };
    const console = { warn() {}, info() {}, log() {} };
    const ED269_COUNTRIES = { ro: 1, no: 1, se: 1, be: 1 };
    const esEasa = () => false;
    const fetchZonesEd269 = adapter;
    const zoneHitsPoint = () => true;
    let drawn = 0; const drawNotamOverlay = () => { drawn++; };
    let refreshed = 0; const refreshZonesAtCurrentPoint = () => { refreshed++; };
    let lastWeather = null, lastZones = []; const renderMapStatus = () => {};
    ${grab('zoneDataUnavailable')}
    ${grab('notamUnavailable')}
    ${grab('notamFresh')}
    ${grab('notamHits')}
    ${grab('fetchNotamData')}
    ${grab('loadNotam')}
    ${grab('usesSwissZones')}
    ${grab('fetchZones')}
    return { fetchZones, fetchNotamData, loadNotam, NOTAM, stats: () => ({ drawn, refreshed }) };`)(
    async (u, ...r) => { calls.push(u); return fetchImpl(u, ...r); }, calls, adapter, state);
  return { api, calls };
}

test('LIVE_NOTAM.ro: Function, Quelle und auto-Marke wie vereinbart', () => {
  const t = new Function(`${tableSrc}; return LIVE_NOTAM;`)();
  assert.deepEqual(t.ro, { url: '/.netlify/functions/notam-ro', source: 'https://flightplan.romatsa.ro/init/drones', auto: true });
  assert.equal(t.no.auto, undefined); assert.equal(t.se.auto, undefined); assert.equal(t.be.auto, undefined);
  assert.match(html, /const NOTAM_AUTO_WAIT_MS = 8000;/);
});

test('notamUnavailable: exakte Form mit kind notam', () => {
  const p = new Function(`${grab('notamUnavailable')}; return notamUnavailable();`)();
  assert.deepEqual(p, { unavailable: true, kind: 'notam', name: '', type: 'DATA_UNAVAILABLE', color: '#64748b',
    lower: '—', upper: '—', legal: '—', legalUrl: '', desc: '' });
});

test('ro: Abruf gelingt → NOTAM-Treffer vor den Zonen, kein Platzhalter', async () => {
  const { api, calls } = harness({ fetchImpl: ok([SQUARE]) });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.deepEqual(calls, ['/.netlify/functions/notam-ro']);
  assert.deepEqual(zones.map(z => z.name), ['NOTAM D1/2026', 'RZ 1']);
  assert.ok(!zones.some(z => z.unavailable));
  assert.equal(api.stats().drawn, 1);
  assert.equal(api.stats().refreshed, 0);
});

test('ro: inaktive NOTAM-Treffer stehen hinter den Zonen', async () => {
  const { api } = harness({ fetchImpl: ok([{ ...SQUARE, name: 'spät', inactive: true }, SQUARE]) });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.deepEqual(zones.map(z => z.name), ['NOTAM D1/2026', 'RZ 1', 'spät']);
});

test('ro: Abruf scheitert bei leerem Speicher → Platzhalter kind notam vorn, Ampel nicht Grün', async () => {
  for (const f of [fail, async () => { throw new Error('netz'); }, async () => ({ ok: true, status: 200, json: async () => ({}) })]) {
    const { api } = harness({ fetchImpl: f });
    const zones = await api.fetchZones(45.05, 25.05, 100);
    assert.equal(zones[0].kind, 'notam');
    assert.equal(zones[0].unavailable, true);
    assert.equal(zones.length, 2);
    const ev = new Function('zones', `
      const _t = k => 'T:' + k; const escapeHtml = s => String(s ?? ''); const isCtrZone = () => false;
      ${grab('evalZoneStatus')}; return evalZoneStatus(zones);`)(zones);
    assert.notEqual(ev.lvl, 'go');
    assert.equal(ev.reasons[0], 'T:notamUnchecked');
  }
});

test('ro: leere Zonenliste + gescheiterter Abruf → nur der Platzhalter, nicht Grün', async () => {
  const { api } = harness({ fetchImpl: fail, adapter: async () => [] });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.equal(zones.length, 1);
  assert.equal(zones[0].kind, 'notam');
});

test('ro: frischer Speicher → kein Abruf, alte Treffer, kein Platzhalter', async () => {
  const { api, calls } = harness({ fetchImpl: fail, state: { zones: [SQUARE], at: Date.now(), fetchedAt: Date.now() } });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.deepEqual(calls, []);
  assert.deepEqual(zones.map(z => z.name), ['NOTAM D1/2026', 'RZ 1']);
});

test('ro: abgelaufener Speicher + Abruf scheitert → Platzhalter (alte Treffer zählen nicht mehr)', async () => {
  const { api } = harness({ fetchImpl: fail, state: { zones: [SQUARE], at: Date.now() - 6 * 60 * 1000, fetchedAt: 0 } });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.equal(zones[0].kind, 'notam');
  assert.deepEqual(zones.map(z => z.name), ['', 'RZ 1']);
});

test('ro: zwei gleichzeitige fetchZones → genau ein Abruf, beide sehen die Treffer', async () => {
  const { api, calls } = harness({ fetchImpl: ok([SQUARE]) });
  const [a, b] = await Promise.all([api.fetchZones(45.05, 25.05, 100), api.fetchZones(45.05, 25.05, 100)]);
  assert.equal(calls.length, 1);
  assert.equal(a[0].name, 'NOTAM D1/2026');
  assert.equal(b[0].name, 'NOTAM D1/2026');
});

test('fetchNotamData: löst kein fetchZones/refresh aus, gleichzeitige Aufrufe teilen ein Promise, wirft nie', async () => {
  const { api, calls } = harness({ fetchImpl: ok([SQUARE]) });
  const p1 = api.fetchNotamData(), p2 = api.fetchNotamData();
  assert.equal(p1, p2);
  assert.deepEqual(await Promise.all([p1, p2]), [true, true]);
  assert.equal(calls.length, 1);
  assert.equal(api.stats().refreshed, 0);
  assert.equal(api.NOTAM.zones.length, 1);
  assert.equal(api.NOTAM.loading, false);
  const bad = harness({ fetchImpl: () => { throw new Error('sync'); } });
  assert.equal(await bad.api.fetchNotamData(), false);
  assert.equal(bad.api.NOTAM.error, true);
  assert.equal(await bad.api.fetchNotamData(), false);   // Promise wurde freigegeben
  assert.equal(bad.calls.length, 2);
});

test('ro: hängender Abruf → fetchZones kehrt nach dem Zeitlimit mit Platzhalter zurück; Abruf füllt später den Speicher', async () => {
  let release;
  const gate = new Promise(r => { release = r; });
  const { api } = harness({ waitMs: 30, fetchImpl: async () => { await gate; return ok([SQUARE])(); } });
  const t0 = Date.now();
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(zones[0].kind, 'notam');
  release();
  await api.fetchNotamData();
  assert.equal(api.NOTAM.zones.length, 1);
  const again = await api.fetchZones(45.05, 25.05, 100);
  assert.equal(again[0].name, 'NOTAM D1/2026');
});

test('ro: Zeitlimit-Timer wird gelöscht, wenn der Abruf rechtzeitig fertig ist', async () => {
  const open = new Set();
  const src = `
    const setTimeout = (f, ms) => { const t = globalThis.setTimeout(f, ms); open.add(t); return t; };
    const clearTimeout = t => { open.delete(t); globalThis.clearTimeout(t); };`;
  const calls = [];
  const out = await new Function('open', 'fetch', `
    const COUNTRY = 'ro'; ${tableSrc}
    const NOTAM_TTL_MS = 300000; const NOTAM_AUTO_WAIT_MS = 600000; const ZONE_LOOKUP_TIMEOUT_MS = 600000;
    const NOTAM = { zones: null, at: 0, fetchedAt: 0, loading: false, error: false };
    const S = { layers: {} }; const console = { warn() {} };
    const ED269_COUNTRIES = { ro: 1 }; const esEasa = () => false;
    const fetchZonesEd269 = async () => [];
    const zoneHitsPoint = () => true; const drawNotamOverlay = () => {};
    ${src}
    ${grab('zoneDataUnavailable')} ${grab('notamUnavailable')} ${grab('notamFresh')} ${grab('notamHits')}
    ${grab('fetchNotamData')} ${grab('usesSwissZones')} ${grab('fetchZones')}
    return fetchZones(45, 25, 100).then(() => open.size);`)(open, ok([]));
  assert.equal(out, 0);
});

test('no/se/be: fetchZones löst keinen NOTAM-Abruf aus; Treffer nur aus bereits geladenen Daten', async () => {
  for (const c of ['no', 'se', 'be']) {
    const { api, calls } = harness({ country: c, fetchImpl: ok([SQUARE]) });
    const zones = await api.fetchZones(45.05, 25.05, 100);
    assert.deepEqual(calls, []);
    assert.deepEqual(zones.map(z => z.name), ['RZ 1']);
    const loaded = harness({ country: c, fetchImpl: ok([SQUARE]), state: { zones: [SQUARE], at: Date.now(), fetchedAt: 1 } });
    assert.deepEqual((await loaded.api.fetchZones(45.05, 25.05, 100)).map(z => z.name), ['NOTAM D1/2026', 'RZ 1']);
  }
});

test('Knopf-Pfad (no): loadNotam ruft ab, zeichnet, rendert und aktualisiert die Zonen wie bisher', async () => {
  const { api, calls } = harness({ country: 'no', fetchImpl: ok([SQUARE]) });
  await api.loadNotam();
  assert.deepEqual(calls, ['/.netlify/functions/notam-no']);
  assert.equal(api.NOTAM.zones.length, 1);
  assert.equal(api.NOTAM.error, false);
  assert.equal(api.NOTAM.loading, false);
  assert.equal(api.stats().refreshed, 1);
  const bad = harness({ country: 'no', fetchImpl: fail });
  await bad.api.loadNotam();
  assert.equal(bad.api.NOTAM.error, true);
  assert.equal(bad.api.stats().refreshed, 1);
});

test('fetchZones: werfender Adapter + gescheiterter NOTAM-Abruf → beide Platzhalter, wirft nie', async () => {
  const { api } = harness({ fetchImpl: fail, adapter: async () => { throw new Error('x'); } });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.deepEqual(zones.map(z => [!!z.unavailable, z.kind]), [[true, 'notam'], [true, undefined]]);
});

// ── Darstellung ──────────────────────────────────────────────────────────────
const NOTAM_PH = { unavailable: true, kind: 'notam', name: '', type: 'DATA_UNAVAILABLE', color: '#64748b', lower: '—', upper: '—', legal: '—', legalUrl: '', desc: '' };
const DATA_PH = { unavailable: true, name: '', type: 'DATA_UNAVAILABLE', color: '#64748b', lower: '—', upper: '—', legal: '—', legalUrl: '', desc: '' };
const evalZ = zones => new Function('zones', `
  const _t = k => 'T:' + k; const escapeHtml = s => String(s ?? ''); const isCtrZone = () => false;
  ${grab('evalZoneStatus')}; return evalZoneStatus(zones);`)(zones);

test('evalZoneStatus: nur NOTAM-Platzhalter → warn, notamUnchecked; Zonen dahinter; rot bleibt rot', () => {
  let r = evalZ([NOTAM_PH]);
  assert.deepEqual(r, { lvl: 'warn', reasons: ['T:notamUnchecked'] });
  r = evalZ([NOTAM_PH, { name: 'RZ 2', type: 'PROHIBITED' }]);
  assert.equal(r.lvl, 'nogo');
  assert.equal(r.reasons[0], 'T:notamUnchecked');
  assert.ok(r.reasons.length >= 2);
});

test('evalZoneStatus: beide Platzhalter → beide Gründe, Datenausfall zuerst; ohne kind unverändert', () => {
  assert.deepEqual(evalZ([NOTAM_PH, DATA_PH]).reasons, ['T:zoneDataUnavailable', 'T:notamUnchecked']);
  assert.deepEqual(evalZ([DATA_PH]), { lvl: 'warn', reasons: ['T:zoneDataUnavailable'] });
});

function zonesRender(zones, country = 'ro') {
  const mk = () => ({ textContent: '', className: '', innerHTML: '', hidden: true });
  const els = { 'z-count': mk(), 'zones-hdr-text': mk(), 'zones-body': mk(), 'be-notice': mk() };
  new Function('els', 'zones', 'country', `
    const $ = id => els[id];
    const _t = k => (k === 'zonesCount' ? (n => 'T:zonesCount:' + n) : 'T:' + k);
    const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const ctrHeightHtml = () => ''; const getLegalLink = () => '#';
    const COUNTRY = country;
    const COUNTRY_ZONE_SOURCES = { de: [{ label: 'DiPUL-Quelle', url: 'https://example.test/quelle' }] };
    COUNTRY_ZONE_SOURCES[country] = COUNTRY_ZONE_SOURCES.de;
    ${tableSrc}
    const roZoneText = z => ({ desc: z.group === 'restricted' ? 'RO-TEXT' : '', reason: '' });
    let lastZones = [];
    ${grab('safeHexColor')} ${grab('renderBeNotice')} ${grab('renderZones')}
    renderZones(zones);`)(els, zones, country);
  return els;
}

test('renderZones: NOTAM-Platzhalter → eigener Kasten mit Hinweis und Link, echte Zonen bleiben, Zähler "!n"', () => {
  const real = { name: 'RZ 1', type: 'PROHIBITED', color: '#ef4444', lower: '0', upper: '1', legal: 'x', group: 'restricted' };
  const els = zonesRender([NOTAM_PH, real]);
  const body = els['zones-body'].innerHTML;
  assert.equal(els['z-count'].textContent, '!1');
  assert.ok(!/\bok\b/.test(els['z-count'].className));
  assert.ok(body.includes('z-unavailable'));
  assert.ok(body.includes('T:notamUnchecked') && body.includes('T:notamUncheckedHint'));
  assert.ok(!body.includes('T:zoneDataUnavailable'));
  assert.ok(body.includes('https://flightplan.romatsa.ro/init/drones'));
  assert.ok(body.includes('RZ 1'));
  assert.ok(els['zones-hdr-text'].innerHTML.includes('T:notamUnchecked'));
  assert.ok(!els['zones-hdr-text'].innerHTML.includes('zonesNone'));
});

test('renderZones: nur NOTAM-Platzhalter → Zähler "!", nie zonesNone/ok', () => {
  const els = zonesRender([NOTAM_PH]);
  assert.equal(els['z-count'].textContent, '!0');
  assert.ok(!/\bok\b/.test(els['z-count'].className));
  assert.ok(!els['zones-hdr-text'].innerHTML.includes('zonesNone'));
});

test('renderZones: beide Platzhalter → beide Kästen, Zähler "!"; nur Datenausfall bleibt wie bisher', () => {
  const both = zonesRender([NOTAM_PH, DATA_PH]);
  assert.equal(both['z-count'].textContent, '!');
  const body = both['zones-body'].innerHTML;
  assert.ok(body.includes('T:zoneDataUnavailable') && body.includes('T:zonesUnavailableHint'));
  assert.ok(body.includes('T:notamUnchecked') && body.includes('T:notamUncheckedHint'));
  const only = zonesRender([DATA_PH], 'de');
  assert.equal(only['z-count'].textContent, '!');
  assert.ok(!only['zones-body'].innerHTML.includes('notamUnchecked'));
  assert.ok(only['zones-hdr-text'].innerHTML.includes('T:zonesUnavailable'));
});

test('renderZones ro: Zone mit unbekannter Gruppe behält ihre gelieferte Beschreibung', () => {
  const base = { name: 'RZ 9', type: 'PROHIBITED', color: '#ef4444', lower: '0', upper: '1', legal: 'x', desc: 'GELIEFERT' };
  assert.ok(zonesRender([{ ...base, group: 'unbekannt' }])['zones-body'].innerHTML.includes('GELIEFERT'));
  const known = zonesRender([{ ...base, group: 'restricted' }])['zones-body'].innerHTML;
  assert.ok(known.includes('RO-TEXT') && !known.includes('GELIEFERT'));
});

test('Kartenpanel: NOTAM-Platzhalter → grauer Eintrag mit notamUnchecked', () => {
  const src = grab('renderMapStatus');
  const run = zones => {
    let out = '';
    const el = { querySelector: () => null, set innerHTML(v) { out = v; }, get innerHTML() { return out; }, classList: { toggle() {}, remove() {} } };
    const fn = new Function('$', '_t', 'escapeHtml', 'isCtrZone', 'safeHexColor', 'evalZoneStatus', 'S', 'COUNTRY', 'LIVE_NOTAM', 'webcamsHintHtml', 'notamFresh', `
      ${src}; return renderMapStatus;`)(() => el, k => (typeof k === 'string' ? 'T:' + k : k), s => String(s ?? ''),
      () => false, (c, d) => c || d, zs => evalZ(zs), { lat: NaN }, 'ro', { ro: { auto: true } }, () => '', () => true);
    fn(null, zones, el);
    return out;
  };
  const h = run([NOTAM_PH]);
  assert.ok(h.includes('T:notamUnchecked'), h);
  assert.ok(!h.includes('T:zoneDataUnavailable'));
  assert.ok(run([DATA_PH]).includes('T:zoneDataUnavailable'));
});

test('Hinweis „noch nicht geladen“ erscheint für auto-Länder nicht, der Knopf schon', () => {
  const body = grab('renderMapStatus');
  assert.match(body, /LIVE_NOTAM\[COUNTRY\] && !LIVE_NOTAM\[COUNTRY\]\.auto && !notamIsFresh/);
  assert.match(body, /LIVE_NOTAM\[COUNTRY\] \? notamFresh\(\) : true/);   // auch auto-Länder bemerken das Ablaufen
  const ctl = (country) => new Function(`
    const _t = k => 'T:' + k; const escapeHtml = s => String(s); const _locale = () => 'de';
    const COUNTRY = ${JSON.stringify(country)}; ${tableSrc}
    const NOTAM = { zones: null, at: 0, fetchedAt: 0, loading: false, error: false };
    const S = { layers: {} }; const NOTAM_TTL_MS = 1;
    ${grab('notamFresh')} ${grab('notamControlHtml')}
    return notamControlHtml();`)();
  const ro = ctl('ro');
  assert.ok(ro.includes('data-notam-load'), ro);   // der Knopf bleibt auch für auto-Länder
  assert.ok(ro.includes('T:notamLoad'));
  assert.ok(ctl('be').includes('data-notam-load'));
});

test('i18n: notamUnchecked und notamUncheckedHint in allen fünf Sprachen', () => {
  for (const lang of ['de', 'en', 'fr', 'es', 'pl']) {
    for (const k of ['notamUnchecked', 'notamUncheckedHint']) assert.ok(typeof I18N[lang][k] === 'string' && I18N[lang][k].length > 10, `${lang}.${k}`);
  }
  assert.equal(I18N.en.notamUnchecked, 'NOTAM restrictions could not be checked');
  assert.equal(I18N.en.notamUncheckedHint, 'Temporary restrictions (NOTAM) could not be loaded. Check the official map before flying.');
});

test('Karten-Aufbau: NOTAM-Ebene wird nachgezeichnet, wenn frische Daten schon vor der Karte da sind (unverändert)', () => {
  assert.match(html, /if \(LIVE_NOTAM\[COUNTRY\]\) \{ S\.layers\.notam = null; if \(notamFresh\(\)\) drawNotamOverlay\(\); \}/);
});

test('Knopf mit Abrufzeit für ro bei frischen Daten', () => {
  const out = new Function(`
    const _t = k => k === 'notamAsOf' ? (t => 'ASOF ' + t) : 'T:' + k; const escapeHtml = s => String(s); const _locale = () => 'de';
    const COUNTRY = 'ro'; ${tableSrc}
    const NOTAM = { zones: [], at: Date.now(), fetchedAt: Date.now(), loading: false, error: false };
    const S = { layers: {} }; const NOTAM_TTL_MS = 600000;
    ${grab('notamFresh')} ${grab('notamControlHtml')}
    return notamControlHtml();`)();
  assert.ok(out.includes('data-notam-load') && out.includes('ASOF '), out);
});

test('Klick auf den Knopf (ro): genau ein fetch, danach Neuaufbau ohne weitere Abfrage', async () => {
  const { api, calls } = harness({ fetchImpl: ok([SQUARE]) });
  await api.loadNotam();
  assert.equal(calls.length, 1);
  assert.equal(api.stats().refreshed, 1);
  // der Neuaufbau (fetchZones) findet frische Daten → kein zweiter Abruf
  await api.fetchZones(45.05, 25.05, 100);
  assert.equal(calls.length, 1);
});

test('Klick auf den Knopf (ro) bei Fehler: genau ein fetch, kein Neuaufbau, Fehlerzustand gesetzt', async () => {
  const { api, calls } = harness({ fetchImpl: fail });
  await api.loadNotam();
  assert.equal(calls.length, 1);
  assert.equal(api.stats().refreshed, 0);
  assert.equal(api.NOTAM.error, true);
});

test('fetchNotamData: fetch bekommt ein Abbruch-Signal; Abbruch zählt als Fehler und gibt pending frei', async () => {
  let seen = null;
  const { api } = harness({ fetchImpl: async (u, opts) => { seen = opts; throw Object.assign(new Error('aborted'), { name: 'TimeoutError' }); } });
  assert.match(html, /const NOTAM_FETCH_TIMEOUT_MS = 12000;/);
  assert.equal(await api.fetchNotamData(), false);
  assert.ok(seen && seen.signal instanceof AbortSignal);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(api.NOTAM.pending, null);
  assert.equal(api.NOTAM.error, true);
});

const later = (ms, impl) => async (...a) => { await new Promise(r => setTimeout(r, ms)); return impl(...a); };

test('späte erfolgreiche Antwort: genau ein refreshZonesAtCurrentPoint', async () => {
  const { api } = harness({ fetchImpl: later(60, ok([SQUARE])), waitMs: 10 });
  const zones = await api.fetchZones(45.05, 25.05, 100);
  assert.equal(zones[0].kind, 'notam');            // vorerst „NOTAM nicht geprüft“
  assert.equal(api.stats().refreshed, 0);
  await new Promise(r => setTimeout(r, 120));
  assert.equal(api.stats().refreshed, 1);
});

test('späte fehlgeschlagene Antwort: kein refreshZonesAtCurrentPoint', async () => {
  const { api } = harness({ fetchImpl: later(60, fail), waitMs: 10 });
  await api.fetchZones(45.05, 25.05, 100);
  await new Promise(r => setTimeout(r, 120));
  assert.equal(api.stats().refreshed, 0);
});

test('zwei fetchZones während desselben hängenden Abrufs: nur ein Nachlauf', async () => {
  const { api, calls } = harness({ fetchImpl: later(80, ok([SQUARE])), waitMs: 10 });
  await Promise.all([api.fetchZones(45.05, 25.05, 100), api.fetchZones(45.05, 25.05, 100)]);
  await new Promise(r => setTimeout(r, 150));
  assert.equal(calls.length, 1);
  assert.equal(api.stats().refreshed, 1);
});
