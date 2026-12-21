import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wf = readFileSync(new URL('../.github/workflows/update-eu-zones.yml', import.meta.url), 'utf8');
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

test('netlify.toml liefert die Bulgarien-Datei mit zones-ed269 aus', () => {
  assert.match(toml, /included_files = \[[^\]]*"data\/uas-zones-bg\.json"/);
});

test('Workflow: Schritt Bulgaria holt beide Ebenen in ein Verzeichnis (Adresse in Anführungszeichen), dann Bau', () => {
  const step = wf.match(/- name: Bulgaria[\s\S]*?(?=\n      - name:)/);
  assert.ok(step, 'Schritt Bulgaria vorhanden');
  assert.match(step[0], /id: bg/);
  assert.match(step[0], /steps\.plan\.outputs\.bg == 'true'/);
  assert.match(step[0], /continue-on-error: true/);
  assert.match(step[0], /timeout-minutes: 4\b/);
  assert.match(step[0], /d="\$RUNNER_TEMP\/bg"/);
  assert.match(step[0], /base="https:\/\/uas\.caa\.bg\/geoserver\/caa-uas\/wfs\?service=WFS&version=2\.0\.0&request=GetFeature&outputFormat=application\/json&srsName=EPSG:4326&typeNames=caa-uas:"/);
  assert.match(step[0], /for layer in VGeoCAAZonesPublic VGeoBULATSAZonesPublic/);
  assert.match(step[0], /-o "\$d\/\$layer\.json" "\$\{base\}\$\{layer\}"/);
  assert.match(step[0], /build-eu-zones\.mjs bg "\$d" data\/uas-zones-bg\.json/);
  assert.doesNotMatch(step[0], /\s-k\s|--insecure/);
});

test('Workflow: bg in Auswahl, Plan, Ausgaben, Commit und Fehlerprüfung', () => {
  assert.match(wf, /options: \[[^\]]*'bg'/);
  assert.match(wf, /\n\s+bg\)\s+bg=true ;;/);
  assert.match(wf, /all\) [^\n]*bg=true/);
  assert.match(wf, /scheduled\) [^\n]*bg=true/);
  assert.match(wf, /echo "bg=\$bg" >> "\$GITHUB_OUTPUT"/);
  assert.match(wf, /data\/uas-zones-bg\.json data\/uas-zones-bg\.version/);
  assert.match(wf, /steps\.bg\.outcome == 'failure'/);
  assert.match(wf, /bg=\$\{\{ steps\.bg\.outcome \}\}/);
  assert.match(wf, /Plan: [^\n]*bg=\$bg/);
});

test('Workflow: Job-Zeitlimit reicht für zwölf Länder à 4 Minuten', () => {
  const m = wf.match(/\n    timeout-minutes: (\d+)/);
  assert.ok(m && Number(m[1]) >= 48);
});
