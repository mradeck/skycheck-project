import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const wf = readFileSync(new URL('../.github/workflows/update-eu-zones.yml', import.meta.url), 'utf8');
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

test('netlify.toml liefert die Slowakei-Datei mit zones-ed269 aus', () => {
  assert.match(toml, /included_files = \[[^\]]*"data\/uas-zones-sk\.json"/);
});

test('Workflow: Schritt Slovakia lädt Seite, sk-link, ZIP, entpackt, genau eine KML, dann Bau', () => {
  const step = wf.match(/- name: Slovakia[\s\S]*?(?=\n      - name:)/);
  assert.ok(step, 'Schritt Slovakia vorhanden');
  assert.match(step[0], /id: sk/);
  assert.match(step[0], /steps\.plan\.outputs\.sk == 'true'/);
  assert.match(step[0], /continue-on-error: true/);
  assert.match(step[0], /timeout-minutes: 4\b/);
  assert.match(step[0], /set -euo pipefail/);
  assert.match(step[0], /https:\/\/letectvo\.nsat\.sk\/bezpilotne-letectvo\/zemepisne-oblasti-uas\//);
  assert.match(step[0], /url=\$\(node scripts\/build-eu-zones\.mjs sk-link "\$RUNNER_TEMP\/sk\.html"\)/);
  assert.match(step[0], /curl -fsSL --retry 2 --max-time 120 -A "\$UA" -o "\$RUNNER_TEMP\/sk\.zip" "\$url"/);
  assert.match(step[0], /rm -rf "\$d"/);
  assert.match(step[0], /unzip -j -o /);
  assert.match(step[0], /find "\$d" -mindepth 1 ! -type f/);   // Symlinks und Nicht-Dateien → Fehler
  assert.match(step[0], /\*\.kml/);
  assert.match(step[0], /exit 1/);   // keine oder mehrere KML-Dateien
  assert.match(step[0], /build-eu-zones\.mjs sk "\$kml" data\/uas-zones-sk\.json/);
  assert.doesNotMatch(step[0], /\s-k\s|--insecure/);
});

test('Workflow: sk in Auswahl, Plan, Ausgaben, Commit und Fehlerprüfung', () => {
  assert.match(wf, /options: \[[^\]]*'sk'/);
  assert.match(wf, /\n\s+sk\)\s+sk=true ;;/);
  assert.match(wf, /all\) [^\n]*sk=true/);
  assert.match(wf, /scheduled\) [^\n]*sk=true/);
  assert.match(wf, /echo "sk=\$sk" >> "\$GITHUB_OUTPUT"/);
  assert.match(wf, /data\/uas-zones-sk\.json data\/uas-zones-sk\.version/);
  assert.match(wf, /steps\.sk\.outcome == 'failure'/);
  assert.match(wf, /sk=\$\{\{ steps\.sk\.outcome \}\}/);
  assert.match(wf, /Plan: [^\n]*sk=\$sk/);
});

test('Workflow: Job-Zeitlimit 60 Minuten (zwölf Länder à 4 Minuten), ohne Artefakte und Cache', () => {
  const m = wf.match(/\n    timeout-minutes: (\d+)/);
  assert.equal(Number(m[1]), 60);
  const uses = wf.split('\n').filter(l => /^\s*(- )?uses:/.test(l)).join('\n');
  assert.doesNotMatch(uses, /upload-artifact|cache/);
});

test('Auslieferung mit dem echten Snapshot: Punktabfrage, Zeitfenster-Zone und Overlay', async () => {
  const fn = require('../netlify/functions/zones-ed269.js');
  fn._test.resetCache();
  const call = async qs => { const r = await fn.handler({ queryStringParameters: qs }); return { status: r.statusCode, body: JSON.parse(r.body) }; };
  const all = JSON.parse(readFileSync(new URL('../data/uas-zones-sk.json', import.meta.url), 'utf8'));
  // Bratislava Flughafen: Flugplatz-Zone (spezielle Kategorie, rot) und Kontrollzone (ab 30 m, gelb)
  const pt = id => { const z = all.find(x => x.identifier === id); const c = z.geometry[0].horizontalProjection.coordinates[0]; return { lon: String(c[0][0]), lat: String(c[0][1]) }; };
  let r = await call({ country: 'sk', ...pt('RUAS001-LZBAAD-D'), radius: '100' });
  assert.equal(r.status, 200);
  const ad = r.body.zones.find(z => z.name === 'Letisko Bratislava - M. R. Štefánik');
  assert.ok(ad);
  assert.equal(ad.group, 'skSpecific');
  assert.equal(ad.type, 'PROHIBITED');
  assert.equal(ad.lower, 'GND');
  assert.equal(ad.upper, '120 m AGL');
  assert.equal(ad.legalUrl, 'https://letectvo.nsat.sk/bezpilotne-letectvo/zemepisne-oblasti-uas/');
  assert.match(ad.official, /specific category/);
  const ctr = r.body.zones.find(z => /^CTR/.test(z.name));
  if (ctr) { assert.equal(ctr.group, 'skHigh'); assert.equal(ctr.lower, '30 m AGL'); }
  // Zeitfenster-Zone in der Vergangenheit: sichtbar, aber inaktiv
  r = await call({ country: 'sk', ...pt('PUAS0166M'), radius: '100' });
  const tmp = r.body.zones.find(z => z.name === 'PUAS0166M');
  assert.ok(tmp);
  assert.equal(tmp.inactive, true);
  assert.equal(tmp.upper, '2500 ft AMSL');
  r = await call({ country: 'sk', lat: '40.0', lon: '5.0', radius: '100' });
  assert.deepEqual(r.body.zones, []);
  r = await call({ country: 'sk', all: '1' });
  assert.equal(r.body.zones.length, all.length);
});
