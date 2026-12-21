import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const wf = readFileSync(new URL('../.github/workflows/update-eu-zones.yml', import.meta.url), 'utf8');
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

test('netlify.toml liefert die Slowenien-Datei mit zones-ed269 aus', () => {
  assert.match(toml, /included_files = \[[^\]]*"data\/uas-zones-si\.json"/);
});

test('Workflow: Schritt Slovenia lädt jede Zeile aus si-urls (Adresse in Anführungszeichen), dann Bau', () => {
  const step = wf.match(/- name: Slovenia[\s\S]*?(?=\n      - name:)/);
  assert.ok(step, 'Schritt Slovenia vorhanden');
  assert.match(step[0], /id: si/);
  assert.match(step[0], /steps\.plan\.outputs\.si == 'true'/);
  assert.match(step[0], /continue-on-error: true/);
  assert.match(step[0], /timeout-minutes: 4\b/);
  assert.match(step[0], /set -euo pipefail/);
  assert.match(step[0], /d="\$RUNNER_TEMP\/si"/);
  assert.match(step[0], /node scripts\/build-eu-zones\.mjs si-urls \| while read -r f u; do/);
  assert.match(step[0], /curl -fsSL --retry 2 --max-time 120 -A "\$UA" -o "\$d\/\$f" "\$u"/);
  assert.match(step[0], /build-eu-zones\.mjs si "\$d" data\/uas-zones-si\.json/);
  assert.doesNotMatch(step[0], /\s-k\s|--insecure/);
});

test('Workflow: si in Auswahl, Plan, Ausgaben, Commit und Fehlerprüfung', () => {
  assert.match(wf, /options: \[[^\]]*'si'/);
  assert.match(wf, /\n\s+si\)\s+si=true ;;/);
  assert.match(wf, /all\) [^\n]*si=true/);
  assert.match(wf, /scheduled\) [^\n]*si=true/);
  assert.match(wf, /echo "si=\$si" >> "\$GITHUB_OUTPUT"/);
  assert.match(wf, /data\/uas-zones-si\.json data\/uas-zones-si\.version/);
  assert.match(wf, /steps\.si\.outcome == 'failure'/);
  assert.match(wf, /si=\$\{\{ steps\.si\.outcome \}\}/);
  assert.match(wf, /Plan: [^\n]*si=\$si/);
});

test('Workflow: Job-Zeitlimit mindestens 56 Minuten, weiterhin ohne Artefakte und Cache', () => {
  const m = wf.match(/\n    timeout-minutes: (\d+)/);
  assert.ok(m && Number(m[1]) >= 56);
  const uses = wf.split('\n').filter(l => /^\s*(- )?uses:/.test(l)).join('\n');
  assert.doesNotMatch(uses, /upload-artifact|cache/);
});

test('Auslieferung mit dem echten Snapshot: Punktabfrage und Overlay', async () => {
  delete process.env.SKYCHECK_DATA_DIR;
  const fn = require('../netlify/functions/zones-ed269.js');
  fn._test.resetCache();
  const call = async qs => { const r = await fn.handler({ queryStringParameters: qs }); return { status: r.statusCode, body: JSON.parse(r.body) }; };
  // Krško (Kernkraftwerk): verbotene Zone, Flugplatz-Zone, Kontrollzone — Gruppe und Text kommen durch
  let r = await call({ country: 'si', lat: '45.938', lon: '15.516', radius: '100' });
  assert.equal(r.status, 200);
  const nuke = r.body.zones.find(z => /Nuklearna/.test(z.name));
  assert.ok(nuke);
  assert.equal(nuke.group, 'siProhibited');
  assert.equal(nuke.type, 'PROHIBITED');
  assert.equal(nuke.lower, 'GND');
  assert.equal(nuke.upper, '—');
  assert.match(nuke.official, /Exceptions:/);
  assert.equal(nuke.legalUrl, 'https://caa.si/geografske-omejitve-za-uas.html');
  // Brnik: Flugplatz und CTR
  r = await call({ country: 'si', lat: '46.2237', lon: '14.4576', radius: '100' });
  assert.deepEqual(r.body.zones.map(z => z.group).sort(), ['siCtr', 'siSpecific']);
  // weit weg: nichts
  r = await call({ country: 'si', lat: '48.0', lon: '11.0', radius: '100' });
  assert.deepEqual(r.body.zones, []);
  r = await call({ country: 'si', all: '1' });
  assert.equal(r.body.zones.length, JSON.parse(readFileSync(new URL('../data/uas-zones-si.json', import.meta.url), 'utf8')).length);
});
