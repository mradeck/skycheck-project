import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wf = readFileSync(new URL('../.github/workflows/update-eu-zones.yml', import.meta.url), 'utf8');
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

test('netlify.toml liefert die Island-Datei mit zones-ed269 aus', () => {
  assert.match(toml, /included_files = \[[^\]]*"data\/uas-zones-is\.json"/);
});

test('Workflow: Schritt Iceland mit curl auf die Dauerzonen (Adresse in Anführungszeichen), dann Bau', () => {
  const step = wf.match(/- name: Iceland[\s\S]*?(?=\n      - name:)/);
  assert.ok(step, 'Schritt Iceland vorhanden');
  assert.match(step[0], /id: is/);
  assert.match(step[0], /steps\.plan\.outputs\.is == 'true'/);
  assert.match(step[0], /continue-on-error: true/);
  assert.match(step[0], /timeout-minutes: 4\b/);
  assert.match(step[0], /"https:\/\/gis\.natt\.is\/geoserver\/wfs\?service=WFS&version=1\.0\.0&request=GetFeature&typeName=samgongustofa:dronemap_ice_geom&outputFormat=application\/json&srsName=EPSG:4326"/);
  assert.match(step[0], /build-eu-zones\.mjs is "\$RUNNER_TEMP\/is\.json" data\/uas-zones-is\.json/);
  assert.doesNotMatch(step[0], /\s-k\s|--insecure/);
});

test('Workflow: is in Auswahl, Plan, Ausgaben, Commit und Fehlerprüfung', () => {
  assert.match(wf, /options: \[[^\]]*'is'/);
  assert.match(wf, /\n\s+is\)\s+is=true ;;/);
  assert.match(wf, /all\) [^\n]*is=true/);
  assert.match(wf, /scheduled\) [^\n]*is=true/);
  assert.match(wf, /echo "is=\$is" >> "\$GITHUB_OUTPUT"/);
  assert.match(wf, /data\/uas-zones-is\.json data\/uas-zones-is\.version/);
  assert.match(wf, /steps\.is\.outcome == 'failure'/);
  assert.match(wf, /is=\$\{\{ steps\.is\.outcome \}\}/);
  assert.match(wf, /Plan: [^\n]*is=\$is/);
});

test('Workflow: Job-Zeitlimit reicht für neun Länder à 4 Minuten', () => {
  const m = wf.match(/\n    timeout-minutes: (\d+)/);
  assert.ok(m && Number(m[1]) >= 36);
});
