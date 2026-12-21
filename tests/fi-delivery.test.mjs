import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wf = readFileSync(new URL('../.github/workflows/update-eu-zones.yml', import.meta.url), 'utf8');
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

test('netlify.toml liefert die Finnland-Datei mit zones-ed269 aus', () => {
  assert.match(toml, /included_files = \[[^\]]*"data\/uas-zones-fi\.json"/);
});

test('Workflow: Schritt Finland mit curl auf die Traficom-Datei, dann Bau', () => {
  const step = wf.match(/- name: Finland[\s\S]*?(?=\n      - name:)/);
  assert.ok(step, 'Schritt Finland vorhanden');
  assert.match(step[0], /id: fi/);
  assert.match(step[0], /steps\.plan\.outputs\.fi == 'true'/);
  assert.match(step[0], /continue-on-error: true/);
  assert.match(step[0], /timeout-minutes: 4\b/);
  assert.match(step[0], /https:\/\/eservices\.traficom\.fi\/Ilmatilasovellus\/api\/uas-reservations\/json\?lang=fi/);
  assert.match(step[0], /build-eu-zones\.mjs fi "\$RUNNER_TEMP\/fi\.json" data\/uas-zones-fi\.json/);
  assert.doesNotMatch(step[0], /\s-k\s|--insecure/);
});

test('Workflow: fi in Auswahl, Plan, Ausgaben, Commit und Fehlerprüfung', () => {
  assert.match(wf, /options: \[[^\]]*'fi'/);
  assert.match(wf, /\n\s+fi\)\s+fi=true ;;/);
  assert.match(wf, /all\) [^\n]*fi=true/);
  assert.match(wf, /scheduled\) [^\n]*fi=true/);
  assert.match(wf, /echo "fi=\$fi" >> "\$GITHUB_OUTPUT"/);
  assert.match(wf, /data\/uas-zones-fi\.json data\/uas-zones-fi\.version/);
  assert.match(wf, /steps\.fi\.outcome == 'failure'/);
  assert.match(wf, /fi=\$\{\{ steps\.fi\.outcome \}\}/);
  assert.match(wf, /Plan: [^\n]*fi=\$fi/);
});

test('Workflow bleibt ohne Artefakte und ohne Cache', () => {
  const uses = wf.split('\n').filter(l => /^\s*(- )?uses:/.test(l)).join('\n');
  assert.doesNotMatch(uses, /upload-artifact|cache/);
  assert.doesNotMatch(wf, /^\s*(- )?(name: )?actions\/cache/m);
});

test('Workflow: Job-Zeitlimit reicht für acht Länder à 4 Minuten', () => {
  const m = wf.match(/\n    timeout-minutes: (\d+)/);
  assert.ok(m && Number(m[1]) >= 36, 'Job-Limit >= 36');
});
