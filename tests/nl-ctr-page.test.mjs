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
  const code = `${section}\n;({ T, LANGS, pickLang, tableHtml, cardsHtml, sceneSvg, SRC: { ${SRC_NAMES.join(', ')} } })`;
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

// ---- Korrekturen nach Review (Schritt A) ----
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const REF = {
  en: /art\. 3a\(\d\)/, de: /Art\. 3a Abs\. \d/, fr: /art\. 3a, al\. \d/, es: /art\. 3a, apdo\. \d/,
  it: /art\. 3a, comma \d/, nl: /art\. 3a, lid \d/, pl: /art\. 3a ust\. \d/,
};

test('Englisch: „specific category“, nie „special category“ (Text, statisches HTML)', () => {
  assert.doesNotMatch(JSON.stringify(T.en), /pecial categor/);
  assert.doesNotMatch(html, /pecial categor/);
  assert.match(T.en.catNote, /specific category/);
  assert.match(T.de.catNote, /spezielle Kategorie/);
});

test('Jede Regelkarte nennt mindestens einen Absatzverweis; die vier Verweise je Sinn', () => {
  for (const lang of Object.keys(T)) {
    for (const z of T[lang].zones) assert.match(T[lang]['ruleZ' + z.id], REF[lang], `${lang} ruleZ${z.id}`);
  }
  const en = T.en;
  assert.match(en.ruleZ1, /banned \(art\. 3a\(2\)\)/);
  assert.match(en.ruleZ1, /3a\(3\)/);
  assert.match(en.ruleZ1, /3a\(5\)/);
  assert.match(en.ruleZ2B, /3a\(4\)/);
  assert.match(T.de.ruleZ2B, /Art\. 3a Abs\. 4/);
  assert.match(T.de.ruleZ1, /Art\. 3a Abs\. 2/);
});

test('Fußzeilen-Link: keine Klammer „(German/English)“', () => {
  assert.doesNotMatch(T.en.footLinksHtml, /German\/English/);
  assert.doesNotMatch(html, /\(German\/English\)/);
});

test('Militärische Kontrollzonen: nicht in Zonen 1–4 geteilt; Vorbehalt nur am Funkkontakt', () => {
  assert.match(T.en.specialHtml, /not divided into zones 1–4/);
  assert.doesNotMatch(T.en.specialHtml, /There are no zones/);
  assert.match(T.en.specialHtml, /radio contact \(unless agreed otherwise with air traffic control\)/);
  assert.match(T.de.specialHtml, /nicht in Zonen 1–4 geteilt/);
  assert.doesNotMatch(T.de.specialHtml, /Es gibt keine Zonen/);
  assert.match(T.de.specialHtml, /Funkkontakt \(sofern mit der Flugsicherung nichts anderes vereinbart ist\)/);
});

test('Zone 1 in der Tabelle: alle Bedingungen und Verweis', () => {
  const s = T.en.zones[0].specific;
  for (const w of [/registered|register/, /authorised/, /clearance/, /radio/, /follow instructions/, /stop/, /art\. 3a\(3\)/]) assert.match(s, w);
  const d = T.de.zones[0].specific;
  for (const w of [/angemeldet/, /genehmigt/, /Freigabe/, /Funk/, /Anweisungen befolgen/, /abbrechen/, /Art\. 3a Abs\. 3/]) assert.match(d, w);
});

test('Zone 4: einheitlich „above 120 m“ / „über 120 m“, nie „from 120 m“', () => {
  assert.match(T.en.ruleZ4, /above 120 m/);
  assert.doesNotMatch(T.en.ruleZ4, /from 120 m/);
  assert.match(T.de.ruleZ4, /über 120 m/);
  assert.doesNotMatch(T.de.ruleZ4, /von 120 m/);
});

test('tableLead nennt den Gesetzesnamen und Artikel 3a', () => {
  assert.match(T.en.tableLead, /Article references without a law name/);
  assert.match(T.en.tableLead, /Regeling zonering onbemande luchtvaartuigen/);
  assert.match(T.en.tableLead, /3a/);
  assert.match(T.de.tableLead, /Regeling zonering onbemande luchtvaartuigen/);
  assert.match(T.de.tableLead, /3a/);
});

test('Quellenliste: Hinweis „Sprache oder Art“, GoDrone als interaktive Karte', () => {
  assert.match(T.en.srcLead, /Language or type of the source in brackets/);
  assert.match(T.de.srcLead, /Sprache oder Art der Quelle in Klammern/);
  assert.match(T.en.srcListHtml, /GoDrone map<\/a> \(interactive map\)/);
  assert.match(T.de.srcListHtml, /GoDrone-Karte<\/a> \(interaktive Karte\)/);
});

test('Zone 2A, spezielle Kategorie: kein Plan an LVNL, keine Freigabe, kein Funk, unter 45 m', () => {
  for (const s of [T.en.ruleZ2A, T.en.zones[1].specific]) {
    assert.match(s, /no flight plan to LVNL/);
    assert.match(s, /no clearance/);
    assert.match(s, /no radio contact/);
    assert.match(s, /below 45 m/);
    assert.match(s, /zone 2B/);
  }
  assert.match(T.de.ruleZ2A, /kein Flugplan an LVNL/);
  assert.match(T.de.zones[1].specific, /unter 45 m/);
});

test('Grafik: Startbahn liegt vollständig in Zone 1 und im CTR-Rahmen; Legende nennt die Einseitigkeit', () => {
  const svg = M.sceneSvg(T.en);
  const rect = (cls) => {
    const out = [];
    for (const m of svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" class="([^"]*)"/g)) {
      if (m[5] === cls) out.push({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] });
    }
    return out;
  };
  const rwy = rect('rwy')[0], ctr = rect('ctr')[0], z1 = rect('zr')[0];
  assert.ok(rwy && ctr && z1, 'rwy/ctr/zr fehlen');
  assert.ok(rwy.x >= ctr.x, 'Startbahn ragt links aus dem CTR-Rahmen');
  assert.ok(rwy.x >= z1.x && rwy.x + rwy.w <= z1.x + z1.w, 'Startbahn nicht vollständig in Zone 1');
  assert.ok(rwy.y + rwy.h <= z1.y + z1.h + 0.01 && rwy.y >= z1.y, 'Startbahn nicht in der Höhe von Zone 1');
  assert.match(T.en.legendHtml, /one side of the control zone/);
  assert.match(T.de.legendHtml, /eine Seite der Kontrollzone/);
});

test('HTML: Tabelle, Regelkarten und Grafik entsprechen tableHtml/cardsHtml/sceneSvg von T.en', () => {
  const tbl = html.match(/id="zone-table">([\s\S]*?)<\/table>/);
  const crd = html.match(/id="cards">([\s\S]*?)<\/div>\s*<\/section>/);
  const scn = html.match(/id="scene-card">([\s\S]*?)<\/div>\s*<ul class="legend"/);
  assert.ok(tbl && crd && scn, 'Container nicht gefunden');
  assert.equal(norm(tbl[1]), norm(M.tableHtml(T.en)));
  assert.equal(norm(crd[1]), norm(M.cardsHtml(T.en)));
  assert.equal(norm(scn[1]), norm(M.sceneSvg(T.en)));
});

test('Escaping: Werte mit Anführungszeichen brechen weder data-label noch aria-label', () => {
  const evil = json(T.en);
  evil.thOpen = 'Open "quoted" <b>&';
  evil.thZone = 'Z"one';
  evil.thSpecific = 'S"p';
  evil.thLost = 'L"o';
  evil.sceneAria = 'Cross "section" & <x>';
  const tbl = M.tableHtml(evil);
  const labels = [...tbl.matchAll(/ data-label="([^"]*)"/g)].map(m => m[1]);
  assert.equal(labels.length, 20);
  assert.ok(labels.includes('Open &quot;quoted&quot; &lt;b&gt;&amp;'));
  assert.ok(labels.includes('Z&quot;one'));
  const svg = M.sceneSvg(evil);
  const aria = svg.match(/aria-label="([^"]*)"/);
  assert.equal(aria[1], 'Cross &quot;section&quot; &amp; &lt;x&gt;');
});
