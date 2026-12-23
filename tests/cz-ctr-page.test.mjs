// Prüft die Regelseite cz-ctr-drone-rules.html (Sprachtabelle, Quellen, Regeln, Grafik) ohne Browser und ohne Netz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('cz-ctr-drone-rules.html');

const section = (src, mark) => {
  const start = `/* [${mark}] */`, a = src.indexOf(start), b = src.indexOf(`/* [/${mark}] */`);
  assert.ok(a >= 0 && b > a, `Marker ${mark} fehlen`);
  return src.slice(a + start.length, b);
};
const data = section(html, 'CZCTR-DATA');

const CONFIRMED = {
  SRC_OOP: 'https://www.caa.gov.cz/wp-content/uploads/2025/08/44_13356-25-701_OOP-LKR314.pdf',
  SRC_CAA_ZONES: 'https://www.caa.gov.cz/provoz/bezpilotni-letadla/zemepisne-zony/prehled-zemepisnych-zon-pro-bezpilotni-systemy-bez-vlivu-na-klasicky-provoz-s-pilotem-na-palube/',
  SRC_CAMPAIGN: 'https://letejtezodpovedne.cz/vse_o_letani/kde_mohu_letat/GRID',
  SRC_COORD: 'https://letejtezodpovedne.cz/vse_o_letani/kde_mohu_letat/koordinaceletiste',
  SRC_AIM: 'https://aim.rlp.cz/?lang=cz&p=uas-gz',
  SRC_DRONEMAP: 'https://dronemap.gov.cz/',
  SRC_EU947: 'https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj',
};

const M = vm.runInNewContext(
  `${data}\n;({ T, LANGS, pickLang, tableHtml, cardsHtml, sceneSvg, esc, SRC: { ${Object.keys(CONFIRMED).join(', ')} } })`,
  Object.create(null), { timeout: 2000 });
const json = (x) => JSON.parse(JSON.stringify(x));
const T = json(M.T);
const ALL = ['en', 'de', 'fr', 'es', 'it', 'nl', 'pl', 'cs'];
const norm = (s) => s.replace(/\s+/g, ' ').trim();

test('Datenabschnitt fasst weder document noch window noch localStorage an', () => {
  assert.doesNotMatch(data, /\bdocument\b|\bwindow\b|\blocalStorage\b|\bnavigator\b|\blocation\b/);
});

test('acht Sprachen, alle wählbar, mit Knopf im Umschalter und Flagge', () => {
  assert.deepEqual(json(M.LANGS), ALL);
  assert.deepEqual(Object.keys(T).sort(), [...ALL].sort());
  for (const l of ALL) {
    assert.equal(M.pickLang(l, null, null), l);
    assert.match(html, new RegExp(`data-lang="${l}"`));
    assert.match(html, new RegExp(`\\n\\s+${l}:'<svg viewBox=`), `Flagge ${l}`);
  }
});

test('alle Sprachen haben dieselben Schlüssel wie en, kein Wert leer', () => {
  const paths = (v, p = '') => {
    if (typeof v === 'string') { assert.ok(v.trim(), `leer: ${p}`); return [p]; }
    assert.ok(v && typeof v === 'object', `kein Wert: ${p}`);
    return Object.entries(v).flatMap(([k, x]) => paths(x, `${p}.${k}`));
  };
  const en = paths(T.en).sort();
  for (const l of ALL) assert.deepEqual(paths(T[l]).sort(), en, l);
});

test('keine Sprache übernimmt englische Sätze', () => {
  const walk = (en, o, path, bad) => {
    if (typeof en === 'string') { if (en === o && en.split(' ').length > 3) bad.push(path); }
    else for (const k of Object.keys(en)) walk(en[k], o[k], `${path}.${k}`, bad);
  };
  for (const l of ALL.slice(1)) { const bad = []; walk(T.en, T[l], l, bad); assert.deepEqual(bad, []); }
});

test('pickLang: Parameter, gespeichert, Browser (cs-CZ), sonst Englisch', () => {
  const p = M.pickLang;
  assert.equal(p('de', 'cs', 'pl'), 'de');
  assert.equal(p(null, 'fr', 'cs-CZ'), 'fr');
  assert.equal(p(null, null, 'cs-CZ'), 'cs');
  assert.equal(p('xx', 'kaputt', 'sk-SK'), 'en');
  assert.equal(p(undefined, undefined, undefined), 'en');
  assert.equal(p('__proto__', null, null), 'en');
  assert.match(html, /czctr-lang/);
  assert.match(html, /czctr-theme/);
});

test('Quellen: https, bestätigte Adresse, in jeder Sprache in der Quellenliste', () => {
  const src = json(M.SRC);
  for (const [name, url] of Object.entries(CONFIRMED)) {
    assert.equal(src[name], url, name);
    assert.ok(url.startsWith('https://'), name);
    for (const l of ALL) assert.ok(T[l].srcListHtml.includes(`href="${url}"`), `${l}: ${name}`);
  }
  assert.doesNotMatch(html, /http:\/\/(?!www\.w3\.org)/);
});

test('Regeltabelle: vier Zeilen, LKR314A–F, gleiche Zuordnung und Status in allen Sprachen', () => {
  for (const l of ALL) {
    const t = M.tableHtml(T[l]);
    assert.equal((t.match(/<tbody>|<tr>/g) || []).length - 2, 4, `${l}: vier Zeilen`);
    assert.equal((t.match(/ data-label="/g) || []).length, 20, l);
    for (const x of 'ABCDEF') assert.ok(t.includes('LKR314' + x), `${l}: LKR314${x}`);
    assert.deepEqual(T[l].rows.map((r) => r.ids), ['LKR314A, LKR314C', 'LKR314B, LKR314D', 'LKR314E', 'LKR314F'], l);
    assert.deepEqual(T[l].rows.map((r) => [r.below.status, r.above.status]),
      [['ok', 'coord'], ['ok', 'coord'], ['ok', 'coord'], ['perm', 'perm']], l);
  }
});

test('sechs Regelkarten je Sprache', () => {
  for (const l of ALL) {
    assert.equal(T[l].cards.length, 6, l);
    assert.equal((M.cardsHtml(T[l]).match(/<h3>/g) || []).length, 6, l);
  }
});

test('Maße und Codes stehen in jeder Sprache', () => {
  for (const l of ALL) {
    const t = M.tableHtml(T[l]);
    for (const re of [/1 km/, /5 km/, /5[.,]5 km/, /2[.,]5 km/, /1[.,]5 km/]) assert.match(t, re, `${l} ${re}`);
    for (const c of ['LKPR', 'LKKB', 'LKCV', 'LKNA', 'LKPD']) assert.ok(T[l].specialHtml.includes(c), `${l} ${c}`);
    assert.match(T[l].specialHtml, /LKR310–LKR320/, l);
    assert.match(T[l].answerHtml, /DroneMap/, l);
    assert.match(T[l].stand, /2026/, l);
  }
});

// Einfache Wohlgeformtheit: Tags müssen sauber schachteln.
function assertBalanced(svg, label) {
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)) {
    if (m[4]) continue;
    if (m[1]) assert.equal(stack.pop(), m[2], label); else stack.push(m[2]);
  }
  assert.deepEqual(stack, [], label);
  assert.equal(svg.replace(/<\/?[a-zA-Z]+(?:\s+[\w:-]+="[^"<]*")*\s*\/?>/g, '').includes('<'), false, label);
}

test('Grafik: gültiges SVG mit viewBox in jeder Sprache, Beispielsäulen mit Wert 0 rot', () => {
  for (const l of ALL) {
    const svg = M.sceneSvg(T[l]);
    assert.match(svg, /^<svg class="scene" viewBox="0 0 440 \d+" role="img" aria-label="/, l);
    assert.doesNotMatch(svg, /undefined|NaN|\[object/, l);
    assertBalanced(svg, l);
    const ok = (svg.match(/class="col-ok"/g) || []).length;
    assert.equal((svg.match(/class="col-zero"/g) || []).length, 1, l);
    assert.ok(ok + 1 >= 6 && ok + 1 <= 8, `${l}: ${ok + 1} Säulen`);
    for (const c of ['class="col-up"', 'class="twr"', 'class="rwy"', 'class="ground"']) assert.ok(svg.includes(c), c);
    assert.ok(svg.includes('>0 m<') && svg.includes('>120 m<'), l);
    // Platz in der Grafik ist begrenzt
    assert.ok(T[l].svgEntry.length <= 20, `${l} svgEntry`);
    assert.ok(T[l].svgRule.length <= 16, `${l} svgRule`);
  }
});

test('Grafik: Texte werden maskiert', () => {
  const evil = json(T.en);
  for (const k of Object.keys(evil).filter((k) => k.startsWith('svg')).concat('sceneAria')) evil[k] = '<x>"&';
  const svg = M.sceneSvg(evil);
  assert.doesNotMatch(svg, /<x>/);
  assert.match(svg, /&lt;x&gt;&quot;&amp;/);
  assertBalanced(svg, 'evil');
});

test('Beispielwerte sind als solche gekennzeichnet; Seite sagt: keine Rasterwerte', () => {
  const W = { en: /Example values/, de: /Beispielwerte/, fr: /exemple/i, es: /ejemplo/i, it: /esempio/i, nl: /Voorbeeldwaarden/, pl: /Przykładowe/, cs: /Příkladové/ };
  for (const l of ALL) { assert.match(T[l].sceneNote, W[l], l); assert.match(T[l].sceneNote, /DroneMap/, l); }
});

// Erwartete Wörter je Sprache: vertauschte Zeilen, Spalten oder Regeln fallen damit auf.
const WORDS = {
  en: { civil: /Civil/, mil: /Military/, inner: /inner zone/i, outer: /outer zone/i, onlyAbove: /^Only above/, always: /^Always$/, operator: /airfield operator/, milAtc: /military air traffic control/, noGrid: /shows no grid values/ },
  de: { civil: /Zivil/, mil: /Militär/, inner: /Innenzone/, outer: /Außenzone/, onlyAbove: /^Nur über/, always: /^Immer$/, operator: /Flugplatzbetreiber/, milAtc: /militärischen Flugverkehrskontrolle/, noGrid: /zeigt keine Rasterwerte/ },
  fr: { civil: /civil/, mil: /militaire/, inner: /zone intérieure/i, outer: /zone extérieure/i, onlyAbove: /^Seulement au-dessus/, always: /^Toujours$/, operator: /exploitant de l’aérodrome/, milAtc: /contrôle aérien militaire/, noGrid: /n’affiche aucune valeur de grille/ },
  es: { civil: /civil/, mil: /militar/, inner: /zona interior/i, outer: /zona exterior/i, onlyAbove: /^Solo por encima/, always: /^Siempre$/, operator: /gestor del aeródromo/, milAtc: /control aéreo militar/, noGrid: /no muestra valores de la cuadrícula/ },
  it: { civil: /civile/, mil: /militare/, inner: /zona interna/i, outer: /zona esterna/i, onlyAbove: /^Solo sopra/, always: /^Sempre$/, operator: /gestore dell’aerodromo/, milAtc: /traffico aereo militare/, noGrid: /non mostra valori della griglia/ },
  nl: { civil: /Burger/, mil: /Militair/, inner: /binnenzone/i, outer: /buitenzone/i, onlyAbove: /^Alleen boven/, always: /^Altijd$/, operator: /exploitant van het vliegveld/, milAtc: /militaire luchtverkeersleiding/, noGrid: /toont geen rasterwaarden/ },
  pl: { civil: /cywilne/, mil: /wojskowe/, inner: /wewnętrzn/, outer: /zewnętrzn/, onlyAbove: /^Tylko powyżej/, always: /^Zawsze$/, operator: /zarządzającym lotniskiem/, milAtc: /wojskową kontrolą ruchu lotniczego/, noGrid: /nie pokazuje wartości z siatki/ },
  cs: { civil: /Civilní/, mil: /Vojenské/, inner: /vnitřní/i, outer: /vnější/i, onlyAbove: /^Jen nad/, always: /^Vždy$/, operator: /provozovatelem letiště/, milAtc: /vojenským řízením letového provozu/, noGrid: /neukazuje hodnoty gridu/ },
};

test('Regeln stehen in der richtigen Zeile und Spalte (alle Sprachen)', () => {
  const other = { civil: 'mil', mil: 'civil', inner: 'outer', outer: 'inner' };
  for (const l of ALL) {
    const w = WORDS[l], rows = T[l].rows;
    [['civil', 'outer'], ['civil', 'inner'], ['mil', 'outer'], ['mil', 'inner']].forEach(([who, zone], i) => {
      for (const k of [who, zone]) {
        assert.match(rows[i].kind, w[k], `${l} Zeile ${i + 1} ${k}`);
        assert.doesNotMatch(rows[i].kind, w[other[k]], `${l} Zeile ${i + 1} ${other[k]}`);
      }
    });
    assert.match(rows[0].map, w.onlyAbove, `${l} Karteneintrag Zeile 1`);
    for (const i of [1, 2, 3]) assert.match(rows[i].map, w.always, `${l} Karteneintrag Zeile ${i + 1}`);
    assert.match(rows[1].above.text, w.operator, `${l} Zeile 2 über`);
    assert.doesNotMatch(rows[0].above.text, w.operator, `${l} Zeile 1 über`);
    assert.match(rows[2].above.text, w.milAtc, `${l} Zeile 3 über`);
  }
});

test('Kurzantwort nennt die militärische Außen- und Innenzone', () => {
  for (const l of ALL) {
    const mil = T[l].answerHtml.split(/(?<=\.) /).slice(-3).join(' ');
    assert.match(mil, WORDS[l].outer, `${l} Außenzone`);
    assert.match(mil, WORDS[l].inner, `${l} Innenzone`);
    assert.match(mil, WORDS[l].milAtc, l);
  }
});

test('Hinweis „keine Rasterwerte“ in allen Sprachen', () => {
  for (const l of ALL) assert.match(T[l].noticeHtml, WORDS[l].noGrid, l);
});

test('ATZ, Ausnahme Artikel 14 Absatz 5, 120 m und Vermerk in der Grafik', () => {
  for (const l of ALL) {
    assert.match(T[l].sub, /CTR[\s\S]*ATZ/, l);
    for (const x of [T[l].answerNote, T[l].cards[4].p]) assert.match(x, /250 g[\s\S]*2019\/947/, l);
    assert.match(T[l].sceneLead, /120 m/, l);
    const svg = M.sceneSvg(T[l]);
    assert.ok(svg.includes(`>${T[l].svgExample}<`) && svg.includes('>CTR/ATZ<'), l);
    assert.match(T[l].svgEdge, /CTR\/ATZ/, l);
  }
});

test('HTML: statischer englischer Text entspricht T.en', () => {
  assert.match(html, /<html lang="en"/);
  const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  let n = 0;
  for (const m of html.matchAll(/<(\w+)[^>]*?\sdata-i18n(-html)?="(\w+)"[^>]*>([\s\S]*?)<\/\1>/g)) {
    const [, , isHtml, key, inner] = m;
    assert.equal(typeof T.en[key], 'string', key);
    assert.equal(norm(isHtml ? inner : dec(inner)), norm(T.en[key]), key);
    n++;
  }
  assert.ok(n > 15, `zu wenige Knoten: ${n}`);
  const tbl = html.match(/id="rule-table">([\s\S]*?)<\/table>/);
  const crd = html.match(/id="cards">([\s\S]*?)<\/div>\s*<\/section>/);
  const scn = html.match(/id="scene-card">([\s\S]*?)<\/div>\s*<ul class="legend"/);
  assert.equal(norm(tbl[1]), norm(M.tableHtml(T.en)));
  assert.equal(norm(crd[1]), norm(M.cardsHtml(T.en)));
  assert.equal(norm(scn[1]), norm(M.sceneSvg(T.en)));
});

test('keine E-Mail-Adresse, keine Telefonnummer, kein <img>', () => {
  assert.doesNotMatch(html, /[\w.+-]+@[\w-]+\.[A-Za-z]{2,}|mailto:|tel:|<img/);
  for (const l of ALL) assert.doesNotMatch(JSON.stringify(T[l]), /\+420|\b\d{3} \d{3} \d{3}\b/, l);
});

test('Jeder <script>-Block besteht node --check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'czctr-'));
  let n = 0;
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const f = join(dir, `block${++n}.js`);
    writeFileSync(f, m[1]);
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  }
  assert.equal(n, 2);
});

test('Fußzeile verlinkt die beiden anderen Regelseiten', () => {
  for (const l of ALL) {
    assert.match(T[l].footLinksHtml, /href="ctr-hoehenregeln\.html"/, l);
    assert.match(T[l].footLinksHtml, /href="nl-ctr-drone-rules\.html"/, l);
  }
});

const LINK = /<a href="cz-ctr-drone-rules\.html" target="_blank" rel="noopener">[^<]*\(Grid\)<\/a>/g;

test('Niederlande-Seite verlinkt Tschechien in allen sieben Sprachen', () => {
  const nl = vm.runInNewContext(`${section(read('nl-ctr-drone-rules.html'), 'NLCTR-DATA')}\n;T`, Object.create(null));
  for (const l of ALL.filter((x) => x !== 'cs')) assert.equal(nl[l].footLinksHtml.match(LINK)?.length, 1, l);
});

test('Deutschland-Seite verlinkt Tschechien statisch und in sieben Sprachen', () => {
  const de = read('ctr-hoehenregeln.html');
  assert.match(de, /<div data-i18n-html="czRules"><a href="cz-ctr-drone-rules\.html"/);
  assert.equal(de.match(/czRules:`/g)?.length, 7);
  assert.equal(de.match(LINK)?.length, 8);
});
