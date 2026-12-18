// Prüft die Einbindung der NL-Regelseite in skycheck.html und ctr-hoehenregeln.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = f => readFileSync(fileURLToPath(new URL('../' + f, import.meta.url)), 'utf8');
const html = read('skycheck.html');
const rules = read('ctr-hoehenregeln.html');

function grab(name) {
  const m = html.match(new RegExp(`function ${name}\\(`));
  assert.ok(m, `Funktion ${name} nicht gefunden`);
  let depth = 0;
  for (let k = html.indexOf('{', html.indexOf(')', m.index)); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(m.index, k + 1);
  }
  throw new Error('Ende nicht gefunden');
}
const ctrRulesLink = new Function(`${grab('ctrRulesLink')}\nreturn ctrRulesLink;`)();

test('NL verlinkt die Regelseite mit Sprache', () => {
  assert.deepEqual(ctrRulesLink('nl', 'pl'), { href: 'nl-ctr-drone-rules.html?lang=pl', key: 'ctrRulesNl' });
});
test('NL: nur de, en, fr, es, pl als Parameter; en und Unbekanntes ohne', () => {
  for (const l of ['de', 'fr', 'es']) assert.equal(ctrRulesLink('nl', l).href, 'nl-ctr-drone-rules.html?lang=' + l);
  assert.deepEqual(ctrRulesLink('nl', 'en'), { href: 'nl-ctr-drone-rules.html', key: 'ctrRulesNl' });
  assert.deepEqual(ctrRulesLink('nl', 'x&y#z'), { href: 'nl-ctr-drone-rules.html', key: 'ctrRulesNl' });
});
test('andere Länder behalten die deutsche Höhenregeln-Seite', () => {
  assert.deepEqual(ctrRulesLink('de', 'de'), { href: 'ctr-hoehenregeln.html', key: null });
  assert.deepEqual(ctrRulesLink('be', 'en'), { href: 'ctr-hoehenregeln.html', key: null });
});
test('Key ctrRulesNl in fünf Sprachen, Feld-ID einmal', () => {
  assert.equal((html.match(/^\s*ctrRulesNl:/gm) || []).length, 5);
  assert.equal((html.match(/id="l-src-ctr"/g) || []).length, 1);
});
test('applyLang setzt das Feld; Legenden-Link bleibt unverändert', () => {
  assert.match(grab('applyLang'), /ctrRulesLink\(COUNTRY, LANG\)/);
  assert.match(html, /class="hgl-info" href="ctr-hoehenregeln\.html"/);
});
test('ctr-hoehenregeln.html verlinkt die NL-Seite in allen sieben Sprachen', () => {
  assert.match(rules, /data-i18n-html="nlRules"/);
  assert.equal((rules.match(/nlRules:\s*[`"]/g) || []).length, 7);
  assert.equal((rules.match(/href="nl-ctr-drone-rules\.html"/g) || []).length, 8); // 7 Sprachen + statischer Fallback
});
