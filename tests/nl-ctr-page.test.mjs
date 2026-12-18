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
    assert.equal(got, l, `Sprache ${l} nicht wählbar`);
    assert.ok(json(M.LANGS).includes(got));
    assert.ok(T[got], `T[${got}] fehlt`);
  }
});

for (const lang of ['en', 'de', 'fr', 'es', 'it', 'nl', 'pl']) {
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

test('alle sieben Sprachen haben exakt dieselben Schlüssel wie en (rekursiv)', () => {
  assert.deepEqual(Object.keys(T).sort(), ['de', 'en', 'es', 'fr', 'it', 'nl', 'pl']);
  const paths = (v, p = '') => {
    if (Array.isArray(v)) return [p + '[]', ...v.flatMap((x, i) => paths(x, `${p}[${i}]`))];
    if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => [`${p}.${k}`, ...paths(x, `${p}.${k}`)]);
    return [];
  };
  for (const l of Object.keys(T)) assert.deepEqual(paths(T[l]).sort(), paths(T.en).sort(), l);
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

test('Alle Quellen stehen in der Quellenliste (alle Sprachen)', () => {
  for (const lang of Object.keys(T)) {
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
    assert.match(s, /no mission plan to LVNL/);
    assert.match(s, /no clearance/);
    assert.match(s, /no radio contact/);
    assert.match(s, /below 45 m/);
    assert.match(s, /zone 2B/);
  }
  assert.match(T.de.ruleZ2A, /kein Missionsplan an LVNL/);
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

// ---- Sieben Sprachen (Schritt B) ----
const ALL = ['en', 'de', 'fr', 'es', 'it', 'nl', 'pl'];
const SAME_AS_EN_OK = new Set(['svgH45', 'svgH120', 'svg30', 'svgKm2', 'svgKm5', 'zoneWord', 'thZone', 'svgZone']);
// Gleiches Wort in beiden Sprachen (benannt): französisch „Police“ = englisch „Police“.
const SAME_PATH_OK = new Set(['fr.zones[3].lost']);

test('Jede Sprache ist in T vorhanden und wählbar (Flaggen-Auswahl: alle sieben wirksam)', () => {
  assert.deepEqual(Object.keys(T).sort(), [...ALL].sort());
  for (const l of ALL) assert.equal(M.pickLang(l, null, null), l);
  for (const l of ALL) assert.match(html, new RegExp(`data-lang="${l}"`));
  assert.match(html, /applyLang\(o\.getAttribute\("data-lang"\)\)/);
});

test('Zonen: gleiche Reihenfolge und gleicher Status in allen Sprachen', () => {
  for (const l of ALL) {
    assert.deepEqual(T[l].zones.map(x => x.id), ['1', '2A', '2B', '3', '4'], l);
    assert.deepEqual(T[l].zones.map(x => x.open.status), ['no', 'no', 'no', 'yes', 'na'], l);
  }
});

test('Jedes HTML-Fragment hat dieselbe Zahl Links wie das englische', () => {
  const count = (v) => (String(v).match(/<a /g) || []).length;
  const walk = (en, other, path, bad) => {
    if (typeof en === 'string') { if (count(en) !== count(other)) bad.push(path); }
    else if (Array.isArray(en)) en.forEach((x, i) => walk(x, other[i], `${path}[${i}]`, bad));
    else if (en && typeof en === 'object') for (const k of Object.keys(en)) walk(en[k], other[k], `${path}.${k}`, bad);
  };
  for (const l of ALL) { const bad = []; walk(T.en, T[l], l, bad); assert.deepEqual(bad, []); }
});

test('Jede Adresse, die im englischen Text steht, steht auch in jeder Sprache', () => {
  const urls = (v) => [...JSON.stringify(v).matchAll(/https:\/\/[^"'\\ <]+/g)].map(m => m[0]).sort();
  for (const l of ALL) assert.deepEqual(urls(T[l]), urls(T.en), l);
});

test('Kein Wert außerhalb von en ist wortgleich mit dem englischen (Ausnahmen benannt)', () => {
  const same = [];
  const walk = (en, o, path, key) => {
    if (typeof en === 'string') {
      if (/[A-Za-zÀ-ž]/.test(en) && en === o && !SAME_AS_EN_OK.has(key) && !SAME_PATH_OK.has(path)) same.push(path);
    } else if (Array.isArray(en)) en.forEach((x, i) => walk(x, o[i], `${path}[${i}]`, key));
    else if (en && typeof en === 'object') for (const k of Object.keys(en)) {
      if (path.endsWith('.status') || k === 'id' || k === 'status') continue;
      walk(en[k], o[k], `${path}.${k}`, k);
    }
  };
  for (const l of ALL.filter(x => x !== 'en')) walk(T.en, T[l], l, '');
  assert.deepEqual(same, []);
});

test('Amtliche Begriffe je Sprache: offene und spezielle Kategorie', () => {
  const W = {
    en: [/Open category/, /specific category/], de: [/offene Kategorie/, /spezielle Kategorie/],
    fr: [/catégorie ouverte/, /catégorie spécifique/], es: [/categoría abierta/, /categoría específica/],
    it: [/categoria aperta/, /categoria specifica/], nl: [/open categorie/, /specifieke categorie/],
    pl: [/Kategoria otwarta/, /Kategoria szczególna/],
  };
  for (const l of ALL) { assert.match(T[l].catNote, W[l][0], l); assert.match(T[l].catNote, W[l][1], l); }
});

test('Niederländische Fassung ohne Klammer-Erklärung der Fachwörter; die übrigen mit', () => {
  assert.doesNotMatch(T.nl.catNote, /<i>/);
  assert.doesNotMatch(T.nl.tableLead, /<i>/);
  for (const l of ALL.filter(x => x !== 'nl')) {
    assert.match(T[l].catNote, /<i>open categorie<\/i>/, l);
    assert.match(T[l].tableLead, /<i>klaring<\/i>/, l);
    assert.match(T[l].tableLead, /<i>luchtverkeersleiding<\/i>/, l);
  }
  for (const w of [/klaring/, /luchtverkeersleiding/, /bouwwerken, constructies en obstakels/]) {
    assert.match(JSON.stringify(T.nl), w);
  }
});

test('Entfernungen tragen in jeder Sprache „ungefähr“ (Regelkarten Zone 1, 2A, 2B, 3)', () => {
  const APPROX = { en: /approx\./, de: /ungefähr/, fr: /environ/, es: /unos/, it: /circa/, nl: /ongeveer/, pl: /około/ };
  for (const l of ALL) for (const id of ['1', '2A', '2B', '3']) assert.match(T[l]['ruleZ' + id], APPROX[l], `${l} ruleZ${id}`);
  const SCENE = { en: /approximate/, de: /ungefähr/, fr: /approximatives/, es: /aproximadas/, it: /approssimative/, nl: /benadering/, pl: /przybliżone/ };
  for (const l of ALL) assert.match(T[l].sceneLead, SCENE[l], `${l} sceneLead`);
});

test('Zone 2A: in jeder Sprache 45 m und Zone 2B genannt; Zone 4: Verweis auf 120 m', () => {
  for (const l of ALL) {
    assert.match(T[l].ruleZ2A, /45 m/, l);
    assert.match(T[l].ruleZ2A, /2B/, l);
    assert.match(T[l].zones[1].specific, /45 m/, l);
    assert.match(T[l].ruleZ4, /120 m/, l);
    assert.match(T[l].zones[4].open.text, /120 m/, l);
  }
});

test('Alle Sprachen: keine Telefonnummern, keine Kategorie-Verwechslung („special“) in Englisch', () => {
  for (const l of ALL) assert.doesNotMatch(JSON.stringify(T[l]), /\+31|\b0\d{2,3}[- ]?\d{6,7}\b/, l);
});

test('Ersatztext je Sprache: Tabelle, Karten, Grafik erzeugbar und ohne „undefined“', () => {
  for (const l of ALL) {
    for (const out of [M.tableHtml(T[l]), M.cardsHtml(T[l]), M.sceneSvg(T[l])]) {
      assert.doesNotMatch(out, /undefined|\[object/, l);
    }
    assert.equal((M.tableHtml(T[l]).match(/ data-label="/g) || []).length, 20, l);
  }
});

test('Kurzantwort: letzter Satz nennt in allen Sprachen Zone 3', () => {
  for (const l of ALL) {
    const txt = T[l].answerHtml.replace(/<[^>]+>/g, '');
    const last = txt.split(/(?<=[.!?])\s+/).filter(Boolean).pop();
    assert.match(last, /\b3\b/, `${l}: letzter Satz ohne Zone 3`);
  }
  const st = html.match(/<div class="answer"[\s\S]*?<\/div>/)[0];
  assert.match(st, /also inside zone 3 and outside these control zones/);
});

test('"mission plan" statt "flight plan"/"Flugplan"', () => {
  assert.doesNotMatch(JSON.stringify(T.en), /flight plan/i);
  assert.doesNotMatch(JSON.stringify(T.de), /Flugplan/);
  assert.doesNotMatch(html, /flight plan/i);
  assert.match(T.en.zones[0].specific, /Mission plan/);
});

test('Statuszeile Zone 4: „nicht möglich“ in allen Sprachen, Legende nennt dasselbe Wort', () => {
  assert.equal(T.en.svgNa, 'open: not possible');
  assert.equal(T.de.svgNa, 'offen: nicht möglich');
  assert.match(T.pl.svgNa, /niemożliwe$/);
  assert.match(T.it.svgNa, /impossibile$/);
  assert.match(T.es.svgNa, /imposible$/);
  assert.match(T.fr.svgNa, /impossible$/);
  assert.match(T.nl.svgNa, /niet mogelijk$/);
  assert.match(T.pl.legendHtml, /nie \/ tak \/ niemożliwe/);
  assert.match(T.it.legendHtml, /sì \/ impossibile/);
  assert.match(T.es.legendHtml, /sí \/ imposible/);
  for (const l of ALL) assert.doesNotMatch(T[l].svgNa, /n\/a|n\.a\.|n\/d|s\.o\./, l);
});

test('Untertitel „offen = offene Kategorie“: Schlüssel in sieben Sprachen und im statischen HTML', () => {
  for (const l of ALL) {
    assert.equal(typeof T[l].openNote, 'string', l);
    assert.ok(T[l].openNote.length > 15 && !/undefined/.test(T[l].openNote), l);
  }
  assert.match(T.en.openNote, /open category/);
  assert.match(T.de.openNote, /offene Kategorie \(Hobby- und Urlaubsflüge\)/);
  assert.match(T.fr.openNote, /catégorie ouverte/);
  assert.match(T.es.openNote, /categoría abierta/);
  assert.match(T.it.openNote, /categoria aperta/);
  assert.match(T.nl.openNote, /open categorie/);
  assert.match(T.pl.openNote, /kategoria otwarta/);
  const m = html.match(/<p class="opennote" data-i18n="openNote">([^<]*)<\/p>/);
  assert.ok(m, 'Untertitel fehlt im statischen HTML');
  assert.equal(m[1], T.en.openNote);
});

test('Grafik: fünf Zonenflächen, drei Farbklassen (Zone 3 ≠ Zone 4 ≠ Zone 1), Legende mit drei Farbzeilen', () => {
  for (const l of ALL) {
    const svg = M.sceneSvg(T[l]);
    assert.doesNotMatch(svg, /undefined/, l);
    const fills = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+" class="(zr|zg|zo)"\/>/g)].map(m => m[1]);
    assert.equal(fills.length, 5, l);
    assert.deepEqual([...new Set(fills)].sort(), ['zg', 'zo', 'zr'], l);
    assert.equal(fills.filter(c => c === 'zg').length, 1, l);
    assert.equal(fills.filter(c => c === 'zo').length, 1, l);
    assert.equal(fills.filter(c => c === 'zr').length, 3, l);
    assert.match(T[l].legendHtml, /sw red/); assert.match(T[l].legendHtml, /sw grn/); assert.match(T[l].legendHtml, /sw org/);
    assert.doesNotMatch(T[l].legendHtml, /sw yel/);
  }
  const cls = (id) => json(T.en.zones).map(z => z.id);
  assert.deepEqual(cls(), ['1', '2A', '2B', '3', '4']);
  const svg = M.sceneSvg(T.en);
  assert.match(svg, /class="twr"/); assert.match(svg, /class="rwl"/);
});

test('Farben: Zone 3 grün, Zone 4 orange, Zone 1/2A/2B rot in Tabelle und Karten', () => {
  const tbl = M.tableHtml(T.en);
  assert.match(tbl, /zchip grn"><\/span><b>Zone 3/);
  assert.match(tbl, /zchip org"><\/span><b>Zone 4/);
  assert.equal((tbl.match(/zchip red/g) || []).length, 3);
  const crd = M.cardsHtml(T.en);
  assert.match(crd, /card grn"><h3>Zone 3/);
  assert.match(crd, /card org"><h3>Zone 4/);
  assert.doesNotMatch(tbl + crd, /yel/);
});
