import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRIMARY_ORIGIN, PRIMARY_SITE, PROXY_WATCH, redirectsText, shouldBuild, siteRole } from '../scripts/netlify-site.mjs';
import { runBuild } from '../scripts/netlify-build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const IGNORE = join(ROOT, 'scripts/netlify-ignore.mjs');

const tmp = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'netlify-bundle-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const put = (dir, file, text) => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
};

test('siteRole: nur skycheck-de und unbekannt bauen selbst', () => {
  assert.equal(PRIMARY_SITE, 'skycheck-de');
  assert.equal(siteRole('skycheck-de'), 'primary');
  for (const s of ['skycheck-fr', 'skycheck-sk', 'enchanting-stardust-f713da']) assert.equal(siteRole(s), 'proxy', s);
  assert.equal(siteRole(''), 'primary');
  assert.equal(siteRole(undefined), 'primary');
  for (const s of ['Skycheck-DE', ' skycheck-de ', '  ']) assert.equal(siteRole(s), 'primary', JSON.stringify(s));
  assert.equal(siteRole('SkyCheck-FR'), 'proxy');
});

test('redirectsText: genau zwei erzwungene Regeln auf die Hauptseite', () => {
  assert.equal(PRIMARY_ORIGIN, 'https://skycheck-de.netlify.app');
  assert.equal(redirectsText(),
    '/  https://skycheck-de.netlify.app/skycheck.html  200!\n' +
    '/*  https://skycheck-de.netlify.app/:splat  200!\n');
  // Netlify lehnt Regeln mit Quelle unter /.netlify ab.
  for (const rule of redirectsText().trimEnd().split('\n')) assert.equal(rule.startsWith('/.netlify'), false, rule);
});

test('shouldBuild: primary immer, proxy nur bei Änderung oder im Zweifel', () => {
  const same = () => false;
  const boom = () => { throw new Error('git'); };
  const refs = { cachedRef: 'aaaaaaa', commitRef: 'bbbbbbb' };
  assert.equal(shouldBuild({ siteName: 'skycheck-de', ...refs, changed: same }), true);
  assert.equal(shouldBuild({ siteName: 'skycheck-de', ...refs, changed: boom }), true);
  assert.equal(shouldBuild({ siteName: 'skycheck-fr', commitRef: 'bbbbbbb', changed: same }), true);
  assert.equal(shouldBuild({ siteName: 'skycheck-fr', cachedRef: 'aaaaaaa', changed: same }), true);
  assert.equal(shouldBuild({ siteName: 'skycheck-fr', ...refs, changed: same }), false);
  assert.equal(shouldBuild({ siteName: 'skycheck-fr', ...refs, changed: () => true }), true);
  assert.equal(shouldBuild({ siteName: 'skycheck-fr', ...refs, changed: boom }), true);
  const seen = [];
  const equal = { cachedRef: 'aaaaaaa', commitRef: 'aaaaaaa' };
  assert.equal(shouldBuild({ siteName: 'skycheck-fr', ...equal, changed: (...a) => { seen.push(a); return false; } }), true);
  assert.deepEqual(seen, []);
  shouldBuild({ siteName: 'skycheck-fr', ...refs, changed: (...a) => { seen.push(a); return false; } });
  assert.deepEqual(seen, [['aaaaaaa', 'bbbbbbb', PROXY_WATCH]]);
});

const siteDir = (t) => {
  const dir = tmp(t);
  put(dir, 'netlify/functions/adsb.js', 'x');
  put(dir, 'netlify/functions/sub/y.js', 'y');
  put(dir, 'netlify/other.txt', 'o');
  put(dir, 'skycheck.html', 'h');
  return dir;
};

test('runBuild: primary lässt alles unberührt', (t) => {
  const dir = siteDir(t);
  assert.deepEqual(runBuild({ siteName: 'skycheck-de', cwd: dir }), { role: 'primary', wrote: false, removed: false });
  assert.equal(existsSync(join(dir, '_redirects')), false);
  assert.equal(existsSync(join(dir, 'netlify/functions/adsb.js')), true);
});

test('runBuild: proxy schreibt _redirects und entfernt nur netlify/functions', (t) => {
  const dir = siteDir(t);
  assert.deepEqual(runBuild({ siteName: 'skycheck-fr', cwd: dir }), { role: 'proxy', wrote: true, removed: true });
  assert.equal(readFileSync(join(dir, '_redirects'), 'utf8'), redirectsText());
  assert.equal(existsSync(join(dir, 'netlify/functions')), false);
  assert.equal(existsSync(join(dir, 'netlify/other.txt')), true);
  assert.equal(existsSync(join(dir, 'skycheck.html')), true);
});

test('runBuild: proxy ohne netlify/functions', (t) => {
  const dir = tmp(t);
  assert.deepEqual(runBuild({ siteName: 'skycheck-fr', cwd: dir }), { role: 'proxy', wrote: true, removed: false });
  assert.deepEqual(readdirSync(dir), ['_redirects']);
});

test('netlify-build: Direktstart wirkt nur auf durchreichenden Seiten', (t) => {
  const script = join(ROOT, 'scripts/netlify-build.mjs');
  const start = (dir, siteName) => {
    const r = spawnSync(process.execPath, [script], { cwd: dir, env: { ...process.env, SITE_NAME: siteName }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  };
  const proxy = siteDir(t);
  start(proxy, 'skycheck-fr');
  assert.equal(readFileSync(join(proxy, '_redirects'), 'utf8'), redirectsText());
  assert.equal(existsSync(join(proxy, 'netlify/functions')), false);
  assert.equal(existsSync(join(proxy, 'skycheck.html')), true);
  const primary = siteDir(t);
  const list = () => readdirSync(primary, { recursive: true }).sort();
  const before = list();
  start(primary, 'skycheck-de');
  assert.deepEqual(list(), before);
});

// Temp-Repo mit zwei Commits; der zweite ändert `file`.
const repo = (t, file) => {
  const dir = tmp(t);
  const git = (...a) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q');
  for (const f of [...PROXY_WATCH, 'skycheck.html']) put(dir, f, 'a\n');
  git('add', '-A'); git('commit', '-qm', 'a');
  const first = git('rev-parse', 'HEAD');
  put(dir, file, 'b\n');
  git('add', '-A'); git('commit', '-qm', 'b');
  return { dir, first, second: git('rev-parse', 'HEAD') };
};
const ignore = (dir, vars) => {
  const env = { ...process.env, ...vars };
  for (const k of ['SITE_NAME', 'CACHED_COMMIT_REF', 'COMMIT_REF']) if (!(k in vars)) delete env[k];
  const r = spawnSync(process.execPath, [IGNORE], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(r.stderr, '');
  assert.equal(r.stdout.trim().split('\n').length, 1, r.stdout);
  out = r.stdout.trim();
  return r.status;
};
let out = '';

test('netlify-ignore: Proxy bricht ab, wenn sich nur anderes geändert hat', (t) => {
  const { dir, first, second } = repo(t, 'skycheck.html');
  const refs = { CACHED_COMMIT_REF: first, COMMIT_REF: second };
  assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', ...refs }), 0);
  assert.equal(ignore(dir, { SITE_NAME: 'skycheck-de', ...refs }), 1);
  assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', COMMIT_REF: second }), 1);
  // Ohne Cache setzt Netlify beide Refs gleich.
  assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: second, COMMIT_REF: second }), 1);
});

test('netlify-ignore: Meldezeile nennt Seite, Rolle und Refs, nie ungültige Rohwerte', (t) => {
  const { dir, first, second } = repo(t, 'skycheck.html');
  ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: first, COMMIT_REF: second });
  for (const part of ['skycheck-fr', 'proxy', `CACHED_COMMIT_REF=${first}`, `COMMIT_REF=${second}`]) assert.ok(out.includes(part), out);
  ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: 'abc; geheim' });
  assert.ok(out.includes('CACHED_COMMIT_REF=ungültig') && out.includes(' COMMIT_REF=fehlt'), out);
  assert.equal(out.includes('geheim'), false);
});

test('netlify-ignore: Proxy baut bei geänderter Regeldatei oder unbekanntem Commit', (t) => {
  const { dir, first, second } = repo(t, 'scripts/netlify-site.mjs');
  assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: first, COMMIT_REF: second }), 1);
  assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: 'f'.repeat(40), COMMIT_REF: second }), 1);
});

test('netlify-ignore: Ref mit Schadzeichen führt nichts aus', (t) => {
  const { dir, first, second } = repo(t, 'skycheck.html');
  for (const bad of ['abc; rm -rf x', '$(touch x)', '--output=x']) {
    put(dir, 'x', 'bleibt');
    assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: bad, COMMIT_REF: second }), 1, bad);
    assert.equal(ignore(dir, { SITE_NAME: 'skycheck-fr', CACHED_COMMIT_REF: first, COMMIT_REF: bad }), 1, bad);
    assert.equal(readFileSync(join(dir, 'x'), 'utf8'), 'bleibt');
  }
});

test('netlify.toml: [build] ergänzt, vorhandene Abschnitte erhalten', () => {
  const toml = readFileSync(join(ROOT, 'netlify.toml'), 'utf8');
  assert.ok(toml.startsWith('[build]\n  publish = "."\n  command = "node scripts/netlify-build.mjs"\n  ignore = "node ./scripts/netlify-ignore.mjs"\n\n['));
  for (const f of PROXY_WATCH) assert.ok(existsSync(join(ROOT, f)), f);
  assert.match(toml, /\[\[redirects\]\]\n  from = "\/"\n  to = "\/skycheck\.html"\n  status = 200/);
  assert.match(toml, /Content-Security-Policy = "default-src 'self'/);
  assert.equal(toml.match(/included_files = /g).length, 3);
});
