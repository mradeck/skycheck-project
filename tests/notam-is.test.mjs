import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const fn = require('../netlify/functions/notam-is.js');

const NOW = Date.parse('2026-12-21T12:00:00Z');
afterEach(() => { fn._setFetcher(null); fn._setNow(null); });

const poly = [[[-21.9, 64.1], [-21.8, 64.1], [-21.8, 64.2], [-21.9, 64.1]]];
const feat = (props, geometry = { type: 'MultiPolygon', coordinates: [poly] }) =>
  ({ type: 'Feature', geometry, properties: { zoneType: 'Airshow', effectiveDate: '2026-12-21T08:00:00Z', expirationDate: '2026-12-21T18:00:00Z', contact: 'ops@example.is', ...props } });
const fc = (...features) => JSON.stringify({ type: 'FeatureCollection', features });
const run = async body => {
  fn._setNow(NOW);
  const calls = [];
  fn._setFetcher(async (url, o) => { calls.push({ url, o }); if (body instanceof Error) throw body; return body; });
  const r = await fn.handler({});
  return { status: r.statusCode, headers: r.headers, body: JSON.parse(r.body), calls };
};

test('Feldumsetzung einer aktiven Sperrung', async () => {
  const r = await run(fc(feat({})));
  assert.equal(r.status, 200);
  assert.equal(r.body.country, 'IS');
  assert.ok(!Number.isNaN(Date.parse(r.body.fetchedAt)));
  const z = r.body.zones[0];
  assert.equal(z.name, 'Skyndilokun · Airshow');
  assert.equal(z.type, 'PROHIBITED');
  assert.equal(z.lower, '—');
  assert.equal(z.upper, '—');
  assert.equal(z.legal, 'NOTAM');
  assert.equal(z.legalUrl, 'https://island.is/dronakort');
  assert.equal(z.color, '#ef4444');
  assert.equal(z.notam, true);
  assert.equal(z.inactive, undefined);
  assert.deepEqual(z.geometry, [{ type: 'Polygon', coordinates: poly }]);
  assert.equal(z.desc, 'Valid 2026-12-21 08:00 – 2026-12-21 18:00 UTC. Contact: ops@example.is');
  assert.match(r.headers['Cache-Control'], /public, max-age=300/);
});

test('Name ohne zoneType; offenes Ende; ohne Kontakt', async () => {
  const r = await run(fc(feat({ zoneType: null, expirationDate: null, contact: '' })));
  const z = r.body.zones[0];
  assert.equal(z.name, 'Skyndilokun');
  assert.equal(z.desc, 'Valid from 2026-12-21 08:00 UTC.');
});

test('leere Liste ist ein gültiges Ergebnis', async () => {
  const r = await run(fc());
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.zones, []);
});

test('Zeitfälle: abgelaufen entfällt, läuft, Start in 12 h aktiv, Start in 48 h inaktiv', async () => {
  const r = await run(fc(
    feat({ zoneType: 'A1', effectiveDate: '2026-12-20T08:00:00Z', expirationDate: '2026-12-21T11:00:00Z' }),
    feat({ zoneType: 'A2' }),
    feat({ zoneType: 'A3', effectiveDate: '2026-12-22T00:00:00', expirationDate: '2026-12-22T20:00:00' }),
    feat({ zoneType: 'A4', effectiveDate: '2026-12-23T12:00:00Z', expirationDate: '2026-12-24T12:00:00Z' }),
  ));
  const by = Object.fromEntries(r.body.zones.map(z => [z.name, z]));
  assert.equal(by['Skyndilokun · A1'], undefined);
  assert.equal(by['Skyndilokun · A2'].inactive, undefined);
  assert.equal(by['Skyndilokun · A3'].inactive, undefined);
  const late = by['Skyndilokun · A4'];
  assert.equal(late.inactive, true);
  assert.equal(late.type, 'TEMPORARY_INACTIVE');
  assert.equal(late.color, '#64748b');
  assert.ok(late.desc.startsWith('Not yet active — starts 2026-12-23 12:00 UTC. Valid 2026-12-23 12:00 – 2026-12-24 12:00 UTC.'));
});

test('Geometrie: Polygon und MultiPolygon, sonst entfällt', async () => {
  const r = await run(fc(
    feat({ zoneType: 'M1' }, { type: 'MultiPolygon', coordinates: [poly, poly] }),
    feat({ zoneType: 'M2' }, { type: 'Polygon', coordinates: poly }),
    feat({ zoneType: 'M3' }, { type: 'Point', coordinates: [1, 2] }),
    feat({ zoneType: 'M4' }, null),
  ));
  assert.equal(r.body.zones.length, 2);
  assert.equal(r.body.zones[0].geometry.length, 2);
});

test('Abruf: Adresse, Zeitlimit', async () => {
  const r = await run(fc());
  assert.equal(r.calls[0].url, fn.UPSTREAM);
  assert.equal(r.calls[0].o.timeoutMs, 8000);
  assert.ok(fn.UPSTREAM.startsWith('https://gis.natt.is/geoserver/wfs?'));
  assert.match(fn.UPSTREAM, /typeName=samgongustofa:skyndilokanir_dronar/);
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

test('echter Abruf: Nicht-2xx → 502 (Standard-Fetcher)', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 503, text: async () => '' });
  try {
    const r = await fn.handler({});
    assert.equal(r.statusCode, 502);
    assert.equal(r.headers['Cache-Control'], 'no-store');
  } finally { globalThis.fetch = orig; }
});

test('Ende als reines Datum gilt bis Tagesende UTC; mit Uhrzeit wie bisher', async () => {
  for (const exp of ['2026-12-21', '2026-12-21Z']) {
    const noon = await run(fc(feat({ expirationDate: exp })));
    assert.equal(noon.body.zones.length, 1, exp);
    fn._setNow(null);
    fn._setFetcher(async () => fc(feat({ expirationDate: exp })));
    fn._setNow(Date.parse('2026-12-22T00:30:00Z'));
    const next = JSON.parse((await fn.handler({})).body);
    assert.equal(next.zones.length, 0, exp);
  }
  fn._setNow(Date.parse('2026-12-21T12:00:00Z'));
  fn._setFetcher(async () => fc(feat({ expirationDate: '2026-12-21T11:00:00Z' })));
  assert.equal(JSON.parse((await fn.handler({})).body).zones.length, 0);
});
