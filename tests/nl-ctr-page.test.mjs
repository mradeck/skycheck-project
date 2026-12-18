// Prüft die Regelseite nl-ctr-drone-rules.html (Sprachtabelle, Quellen, Sprachwahl) ohne Browser und ohne Netz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../nl-ctr-drone-rules.html', import.meta.url));
const html = readFileSync(FILE, 'utf8');

const START = '/* [NLCTR-DATA] */';
const END = '/* [/NLCTR-DATA] */';
const SRC_NAMES = ['SRC_LAW', 'SRC_STCRT', 'SRC_MIN_CTR', 'SRC_LVNL_EN', 'SRC_LVNL_NL',
  'SRC_GODRONE', 'SRC_GOV_EN', 'SRC_ZONEFILE', 'SRC_EU947', 'LIVE_MAP'];

const section = (() => {
  const a = html.indexOf(START), b = html.indexOf(END);
  assert.ok(a >= 0 && b > a, 'Marker /* [NLCTR-DATA] */ ... /* [/NLCTR-DATA] */ fehlen');
  return html.slice(a + START.length, b);
})();

// Abschnitt ohne DOM ausführen; Ergebnis über JSON, damit keine Realm-Prototypen stören.
function load() {
  const code = `${section}\n;({ T, LANGS, pickLang, SRC: { ${SRC_NAMES.join(', ')} } })`;
  return vm.runInNewContext(code, Object.create(null), { timeout: 2000 });
}
const M = load();
const json = (x) => JSON.parse(JSON.stringify(x));
const T = json(M.T);

const ALLOWED_HOSTS = ['wetten.overheid.nl', 'zoek.officielebekendmakingen.nl', 'www.veiligdronevliegen.nl',
  'en.lvnl.nl', 'www.lvnl.nl', 'map.godrone.nl', 'www.government.nl', 'www.luchtvaartindetoekomst.nl',
  'eur-lex.europa.eu', 'skycheck-nl.netlify.app'];

const CONFIRMED = {
  SRC_LAW: 'https://wetten.overheid.nl/BWBR0044597/2026-11-26/0',
  SRC_STCRT: 'https://zoek.officielebekendmakingen.nl/stcrt-2026-33389.html',
  SRC_MIN_CTR: 'https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/vliegen-rondom-een-luchthaven',
  SRC_LVNL_EN: 'https://en.lvnl.nl/services/drones/procedures-for-drone-flights-in-civil-ctrs',
  SRC_LVNL_NL: 'https://www.lvnl.nl/diensten/drone-aanvragen-in-ctrs-per-26-november-2026',
  SRC_GODRONE: 'https://map.godrone.nl/',
  SRC_GOV_EN: 'https://www.government.nl/documents/question-and-answer/aviation/where-can-i-fly-a-drone',
  SRC_ZONEFILE: 'https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart',
  SRC_EU947: 'https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj',
  LIVE_MAP: 'https://skycheck-nl.netlify.app/',
};

test('LANGS ist genau die sieben Sprachen', () => {
  assert.deepEqual(json(M.LANGS), ['en', 'de', 'fr', 'es', 'it', 'nl', 'pl']);
});

test('pickLang: Vorrang Parameter, Speicher, Browser; sonst Englisch', () => {
  const p = M.pickLang;
  assert.equal(p('xx', null, 'zz-ZZ'), 'en');
  assert.equal(p(null, 'de', 'fr-FR'), 'de');
  assert.equal(p('de', 'en', 'en'), 'de');
  assert.equal(p(null, null, 'de-AT'), 'de');
  assert.equal(p(null, 'kaputt', undefined), 'en');
  assert.equal(p(undefined, undefined, undefined), 'en');
  assert.equal(p('', '', ''), 'en');
  assert.equal(p('__proto__', null, null), 'en');
});

test('pickLang liefert nur Sprachen, für die T existiert (fr ohne Eintrag fällt auf en)', () => {
  for (const l of json(M.LANGS)) {
    const got = M.pickLang(l, null, null);
    assert.ok(json(M.LANGS).includes(got));
    assert.ok(T[got], `T[${got}] fehlt`);
  }
});

for (const lang of ['en', 'de']) {
  test(`${lang}: fünf Zonen in fester Reihenfolge mit festen Status`, () => {
    const z = T[lang].zones;
    assert.deepEqual(z.map(x => x.id), ['1', '2A', '2B', '3', '4']);
    assert.deepEqual(z.map(x => x.open.status), ['no', 'no', 'no', 'yes', 'na']);
    for (const x of z) assert.deepEqual(Object.keys(x).sort(), ['id', 'lost', 'open', 'specific']);
  });

  test(`${lang}: kein Textwert ist leer`, () => {
    const bad = [];
    (function walk(v, path) {
      if (typeof v === 'string') { if (!v.trim()) bad.push(path); }
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, `${path}.${k}`));
      else if (v == null) bad.push(path);
    })(T[lang], lang);
    assert.deepEqual(bad, []);
  });
}

test('de hat exakt dieselben Schlüssel wie en (rekursiv)', () => {
  const paths = (v, p = '') => {
    if (Array.isArray(v)) return [p + '[]', ...v.flatMap((x, i) => paths(x, `${p}[${i}]`))];
    if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => [`${p}.${k}`, ...paths(x, `${p}.${k}`)]);
    return [];
  };
  assert.deepEqual(paths(T.de).sort(), paths(T.en).sort());
});

test('Quellen-Konstanten: https, erlaubter Host, jede bestätigte Adresse vorhanden', () => {
  const src = json(M.SRC);
  for (const [name, url] of Object.entries(CONFIRMED)) assert.equal(src[name], url, name);
  for (const [name, url] of Object.entries(src)) {
    assert.ok(url.startsWith('https://'), `${name} nicht https`);
    assert.ok(ALLOWED_HOSTS.includes(new URL(url).host), `${name}: Host ${new URL(url).host} nicht erlaubt`);
  }
  assert.equal(new Set(Object.values(src)).size, Object.keys(src).length, 'doppelte Adresse');
});

test('Alle Quellen stehen in der Quellenliste (en und de)', () => {
  for (const lang of ['en', 'de']) {
    for (const name of SRC_NAMES.filter(n => n !== 'LIVE_MAP')) {
      assert.ok(T[lang].srcListHtml.includes(CONFIRMED[name]), `${lang}: ${name} fehlt in srcListHtml`);
    }
  }
});

test('Datenabschnitt fasst weder document noch window noch localStorage an', () => {
  assert.doesNotMatch(section, /\bdocument\b|\bwindow\b|\blocalStorage\b|\bnavigator\b|\blocation\b/);
});

test('HTML: lang=en, kein http://-Link, Kurzantwort nennt zone 3', () => {
  assert.match(html, /<html lang="en"/);
  assert.doesNotMatch(html, /http:\/\//);
  const m = html.match(/<div class="answer"[\s\S]*?<\/div>/);
  assert.ok(m, 'Kurzantwort-Kasten fehlt');
  assert.match(m[0], /zone 3/);
});

test('HTML: statischer Text entspricht T.en (kein Auseinanderlaufen)', () => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const re = /<(\w+)[^>]*?\sdata-i18n(-html)?="(\w+)"[^>]*>([\s\S]*?)<\/\1>/g;
  let n = 0, m;
  while ((m = re.exec(html))) {
    const [, , isHtml, key, inner] = m;
    if (typeof T.en[key] !== 'string') continue;
    n++;
    const want = isHtml ? norm(T.en[key]) : norm(T.en[key]);
    const got = isHtml ? norm(inner) : norm(dec(inner));
    assert.equal(got, want, `data-i18n${isHtml ? '-html' : ''}="${key}" weicht von T.en ab`);
  }
  assert.ok(n > 15, `zu wenige geprüfte Knoten: ${n}`);
});

test('Jeder <script>-Block ohne src besteht node --check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nlctr-'));
  let n = 0;
  for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    if (/\ssrc=/.test(m[1] || '')) continue;
    n++;
    const f = join(dir, `block${n}.js`);
    writeFileSync(f, m[2]);
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  }
  assert.ok(n >= 2, 'erwartet frühen Theme-Setzer und Hauptskript');
});
