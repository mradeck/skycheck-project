import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const fn = require('../netlify/functions/notam-ro.js');

const NOW = Date.parse('2026-12-21T12:00:00Z');
afterEach(() => { fn._setFetcher(null); fn._setNow(null); });

const poly = [[[24.0, 45.0], [24.1, 45.0], [24.1, 45.1], [24.0, 45.0]]];
const MESAJ = 'D4484/2026 NOTAMN\r\nQ) LRBB/QRTCA/IV/BO/W/000/030/4500N02400E005\r\nA) LRBB\r\nB) 2612210800 C) 2612211800\r\nD) DAILY 1730-0530\r\nE) TEMPORARY RESTRICTED AREA\r\nESTABLISHED   FOR MILITARY FLIGHTS\r\nF) GND\r\nG) 3000FT AMSL';
const feat = (props, geometry = { type: 'Polygon', coordinates: poly }) =>
  ({ type: 'Feature', properties: { serie: 'D4484/2026', dfrom: '2026-12-21T08:00:00Z', dto: '2026-12-21T18:00:00Z', mesaj: MESAJ, tip: 'x', ...props }, geometry });
const fc = (...features) => JSON.stringify({ type: 'FeatureCollection', features });
const run = async (body, opts = {}) => {
  fn._setNow(NOW);
  const calls = [];
  fn._setFetcher(async (url, o) => { calls.push({ url, o }); if (body instanceof Error) throw body; return body; });
  const r = await fn.handler({});
  return { status: r.statusCode, headers: r.headers, body: JSON.parse(r.body), calls };
};

test('Feldumsetzung einer aktiven Zone', async () => {
  const r = await run(fc(feat({})));
  assert.equal(r.status, 200);
  assert.equal(r.body.country, 'RO');
  assert.ok(!Number.isNaN(Date.parse(r.body.fetchedAt)));
  assert.equal(r.body.zones.length, 1);
  const z = r.body.zones[0];
  assert.equal(z.name, 'NOTAM D4484/2026');
  assert.equal(z.type, 'PROHIBITED');
  assert.equal(z.lower, '—');
  assert.equal(z.upper, '—');
  assert.equal(z.legal, 'NOTAM');
  assert.equal(z.legalUrl, 'https://flightplan.romatsa.ro/init/drones');
  assert.equal(z.color, '#ef4444');
  assert.equal(z.notam, true);
  assert.equal(z.inactive, undefined);
  assert.deepEqual(z.geometry, [{ type: 'Polygon', coordinates: poly }]);
  assert.equal(z.desc, 'Valid 2026-12-21 08:00 – 2026-12-21 18:00 UTC. TEMPORARY RESTRICTED AREA ESTABLISHED FOR MILITARY FLIGHTS');
  assert.match(r.headers['Cache-Control'], /public, max-age=300/);
});

test('Zeitfälle: abgelaufen, läuft, Start in 12 h, Start in 3 Tagen, unlesbar', async () => {
  const r = await run(fc(
    feat({ serie: 'A/1', dfrom: '2026-12-20T08:00:00Z', dto: '2026-12-21T11:00:00Z' }),      // abgelaufen
    feat({ serie: 'A/2', dfrom: '2026-12-21T08:00:00Z', dto: '2026-12-22T08:00:00Z' }),      // läuft
    feat({ serie: 'A/3', dfrom: '2026-12-22T00:00:00', dto: '2026-12-22T20:00:00' }),        // 12 h, ohne Z
    feat({ serie: 'A/4', dfrom: '2026-12-24T12:00:00Z', dto: '2026-12-25T12:00:00Z' }),      // 3 Tage
    feat({ serie: 'A/5', dfrom: 'kaputt', dto: '2026-12-25T12:00:00Z' }),                    // unlesbar von
    feat({ serie: 'A/6', dfrom: '2026-12-01T12:00:00Z', dto: null }),                        // unlesbar bis
  ));
  const byName = Object.fromEntries(r.body.zones.map(z => [z.name, z]));
  assert.equal(byName['NOTAM A/1'], undefined);
  assert.equal(byName['NOTAM A/2'].inactive, undefined);
  assert.equal(byName['NOTAM A/3'].inactive, undefined);
  const late = byName['NOTAM A/4'];
  assert.equal(late.inactive, true);
  assert.equal(late.type, 'TEMPORARY_INACTIVE');
  assert.equal(late.color, '#64748b');
  assert.ok(late.desc.startsWith('Not yet active — starts 2026-12-24 12:00 UTC. Valid 2026-12-24 12:00 – 2026-12-25 12:00 UTC.'));
  assert.equal(byName['NOTAM A/5'].inactive, undefined);
  assert.equal(byName['NOTAM A/5'].type, 'PROHIBITED');
  assert.equal(byName['NOTAM A/6'].inactive, undefined);
});

test('E-Auszug: Kürzung auf 400 Zeichen und fehlendes E)', async () => {
  const long = 'X'.repeat(500);
  const r = await run(fc(
    feat({ serie: 'L/1', mesaj: `A) LRBB\r\nE) ${long}\r\nF) GND` }),
    feat({ serie: 'L/2', mesaj: 'A) LRBB\r\nD)  KEIN   E  ABSCHNITT' }),
    feat({ serie: 'L/3', mesaj: 'E) ENDE OHNE F UND G' }),
  ));
  const [a, b, c] = r.body.zones;
  const excerpt = a.desc.split(' UTC. ')[1];
  assert.equal(excerpt.length, 400);
  assert.ok(excerpt.endsWith('…'));
  assert.ok(b.desc.endsWith('A) LRBB D) KEIN E ABSCHNITT'));
  assert.ok(c.desc.endsWith('ENDE OHNE F UND G'));
});

test('Geometrie: MultiPolygon zerlegt, ohne Polygon entfällt', async () => {
  const r = await run(fc(
    feat({ serie: 'M/1' }, { type: 'MultiPolygon', coordinates: [poly, poly] }),
    feat({ serie: 'M/2' }, { type: 'Point', coordinates: [24, 45] }),
    feat({ serie: 'M/3' }, null),
  ));
  assert.equal(r.body.zones.length, 1);
  assert.equal(r.body.zones[0].geometry.length, 2);
});

test('Abruf bekommt UPSTREAM, CIPHERS und Zeitlimit; Liste ohne reines DHE', async () => {
  const r = await run(fc());
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].url, fn.UPSTREAM);
  assert.equal(r.calls[0].o.ciphers, fn.CIPHERS);
  assert.equal(r.calls[0].o.timeoutMs, 10000);
  assert.equal(fn.CIPHERS, 'ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-GCM-SHA256');
  assert.ok(fn.CIPHERS.split(':').every(c => !/(^|-)DHE-/.test(c) || /ECDHE-/.test(c)));
  assert.ok(fn.UPSTREAM.startsWith('https://flightplan.romatsa.ro/init/geoserver/ows?'));
  assert.match(fn.UPSTREAM, /typeName=carto:restrictii_notam_pt_uav/);
});

test('Fehler: Abruffehler, Nicht-JSON, fehlende Liste, Zeitlimit → 502 no-store', async () => {
  for (const [body, msg] of [
    [new Error('boom'), 'Upstream unreachable'],
    ['<html>nein</html>', 'Upstream returned invalid JSON'],
    [JSON.stringify({ features: 'x' }), 'Upstream returned no feature list'],
    [Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }), 'Upstream timeout'],
  ]) {
    const r = await run(body);
    assert.equal(r.status, 502);
    assert.equal(r.headers['Cache-Control'], 'no-store');
    assert.equal(r.body.error, msg);
  }
});
