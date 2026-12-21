// Slowakei im Client: Ländertabellen, Gruppen-Texte, Ampel-Gründe, fester Hinweis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const html = readFileSync(fileURLToPath(new URL('../skycheck.html', import.meta.url)), 'utf8');

function grab(name) {
  const m = html.match(new RegExp(`(async\\s+)?function ${name}\\(`));
  assert.ok(m, `Funktion ${name} nicht in skycheck.html gefunden`);
  const start = m.index;
  let depth = 0;
  for (let k = html.indexOf('{', html.indexOf(')', start)); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(start, k + 1);
  }
  throw new Error(`Ende von ${name} nicht gefunden`);
}
function table(name) {
  const m = html.match(new RegExp(`const ${name} = \\{[^\\n]*\\};|const ${name} = \\{[\\s\\S]*?\\n\\s*\\};`));
  assert.ok(m, `${name} nicht gefunden`);
  return new Function(`${m[0]}; return ${name};`)();
}
const I18N = (() => {
  const start = html.indexOf('const I18N = {');
  let depth = 0;
  for (let k = html.indexOf('{', start); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return new Function(`return (${html.slice(html.indexOf('{', start), k + 1)});`)();
  }
})();
const LANGS = ['de', 'en', 'fr', 'es', 'pl'];
const GROUPS = ['skProhibited', 'skSpecific', 'skAuth', 'skHigh', 'skConditional'];
const KEYS = [...GROUPS, 'skOfficial', 'skSpecificReason', 'skAuthReason', 'skConditionalReason', 'skNotice'];

test('Ländertabellen enthalten sk', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').sk, 'en');
  assert.equal(table('COUNTRY_LANDMARK').sk, 'Bratislavský hrad, Bratislava');
  assert.equal(table('COUNTRY_BBOX').sk, '16.8,47.7,22.6,49.7');
  assert.equal(table('COUNTRY_CC').sk, 'SK');
  assert.deepEqual(table('COUNTRY_NAMES').sk, { de: 'Slowakei', en: 'Slovakia', fr: 'Slovaquie', es: 'Eslovaquia', pl: 'Słowacja' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').sk, [{ label: 'Dopravný úrad', url: 'https://letectvo.nsat.sk/bezpilotne-letectvo/zemepisne-oblasti-uas/' }]);
  assert.equal(table('ZONE_ATTRIBUTION').sk, '© Dopravný úrad SR');
  assert.ok(/const ED269_COUNTRIES = \{[^}]*\bsk: 1/.test(html));
  assert.ok(/const OVERLAY_ALL = \{[^}]*\bsk: 1/.test(html));
  assert.ok(/\{ c: 'sk', flag: '🇸🇰' \}/.test(html));
  assert.ok(!('sk' in table('LIVE_NOTAM')), 'kein Live-Abruf für sk');
});

test('Erkennung: Hostname skycheck-sk / skycheck.sk und ?country=sk; si und andere unverändert', () => {
  const m = html.match(/const COUNTRY = \(\(\) => \{[\s\S]*?\n    \}\)\(\);/);
  const run = (host, search = '') => new Function('location', `${m[0]}; return COUNTRY;`)({ hostname: host, search });
  assert.equal(run('skycheck-sk.netlify.app'), 'sk');
  assert.equal(run('skycheck.sk'), 'sk');
  assert.equal(run('skycheck-de.netlify.app', '?country=sk'), 'sk');
  assert.equal(run('skycheck-si.netlify.app'), 'si');
  assert.equal(run('skycheck-se.netlify.app'), 'se');
  assert.equal(run('skycheck-de.netlify.app'), 'de');
});

test('i18n: alle Schlüssel in fünf Sprachen, Wortlaut de/en, skHighReason ist eine Funktion', () => {
  for (const lang of LANGS) {
    for (const k of KEYS) { assert.equal(typeof I18N[lang][k], 'string', `${lang}.${k}`); assert.ok(I18N[lang][k].length > 8, `${lang}.${k}`); }
    assert.equal(typeof I18N[lang].skHighReason, 'function', lang);
    assert.ok(I18N[lang].skHighReason('30 m AGL').includes('30 m AGL'), lang);
  }
  assert.equal(I18N.de.skSpecificReason, 'Zone nur für die spezielle Kategorie — offene Kategorie nicht erlaubt');
  assert.equal(I18N.de.skAuthReason, 'Zone nur mit vorheriger Zustimmung der im amtlichen Text genannten Stelle');
  assert.equal(I18N.en.skAuth, 'Zone requiring prior consent. A flight is allowed only with the prior approval of the body named in the official text.');
  assert.equal(I18N.de.skHighReason('30 m AGL'), 'Zone gilt erst ab 30 m AGL');
  assert.equal(I18N.de.skConditionalReason, 'Bedingte Zone — Bedingungen im amtlichen Text');
  assert.equal(I18N.de.skOfficial, 'Amtlicher Text:');
  assert.equal(I18N.de.skNotice, 'Quelle: slowakisches Verkehrsamt (keine Nachnutzungslizenz genannt); Stand bis zu 7 Tage alt. Die amtliche Datei wird unregelmäßig aktualisiert; kurzfristige Zonen können fehlen. NOTAMs sind nicht enthalten. Maßgeblich ist die amtliche Seite.');
  assert.match(I18N.en.skProhibited, /^Prohibited UAS zone\./);
  for (const lang of LANGS) assert.ok(/NOTAM/.test(I18N[lang].skNotice), lang);
});

const STUBS = `
  const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const isCtrZone = () => false;
`;
function sandbox(lang, body) {
  return new Function('TABLE', `${STUBS}
    ${grab('skZoneText')}
    ${grab('evalZoneStatus')}
    ${body}`)(I18N[lang]);
}

test('skZoneText: je Gruppe Satz, mit/ohne amtlichen Text; Untergrenze maskiert; unbekannte Gruppe leer', () => {
  for (const lang of LANGS) for (const g of GROUPS) {
    const a = sandbox(lang, `return skZoneText({ group: '${g}', official: 'Civil UAS flights are prohibited.' });`);
    assert.equal(a.desc, `${I18N[lang][g]} ${I18N[lang].skOfficial} Civil UAS flights are prohibited.`, `${lang}/${g}`);
    assert.equal(sandbox(lang, `return skZoneText({ group: '${g}' }).desc;`), I18N[lang][g]);
  }
  assert.equal(sandbox('en', `return skZoneText({ group: 'skSpecific' }).reason;`), I18N.en.skSpecificReason);
  assert.equal(sandbox('en', `return skZoneText({ group: 'skAuth' }).reason;`), I18N.en.skAuthReason);
  assert.equal(sandbox('en', `return skZoneText({ group: 'skConditional' }).reason;`), I18N.en.skConditionalReason);
  assert.equal(sandbox('en', `return skZoneText({ group: 'skProhibited' }).reason;`), '');
  assert.equal(sandbox('en', `return skZoneText({ group: 'skHigh', lower: '30 m AGL' }).reason;`), I18N.en.skHighReason('30 m AGL'));
  assert.equal(sandbox('en', `return skZoneText({ group: 'skHigh', lower: '<b>x</b>' }).reason;`), I18N.en.skHighReason('&#60;b&#62;x&#60;/b&#62;'));
  assert.deepEqual(sandbox('en', `return skZoneText({ group: 'siCtr' });`), { desc: '', reason: '' });
  assert.deepEqual(sandbox('en', `return skZoneText({});`), { desc: '', reason: '' });
});

test('evalZoneStatus: skProhibited rot (zoneNoFly), skSpecific rot mit eigenem Grund, skHigh/skConditional gelb, inaktiv gelb', () => {
  let r = sandbox('en', `return evalZoneStatus([{ name: 'P', type: 'PROHIBITED', group: 'skProhibited' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'A <b>1</b>', type: 'PROHIBITED', group: 'skSpecific' }, { name: 'B', type: 'PROHIBITED', group: 'skSpecific' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.skSpecificReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'A <b>1</b>', type: 'PROHIBITED', group: 'skAuth' }, { name: 'B', type: 'PROHIBITED', group: 'skAuth' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.skAuthReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'C', type: 'CONDITIONAL', group: 'skHigh', lower: '30 m AGL' }, { name: 'D', type: 'CONDITIONAL', group: 'skHigh', lower: '30 m AGL' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.skHighReason('30 m AGL')]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'C', type: 'CONDITIONAL', group: 'skConditional' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.skConditionalReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'C', type: 'CONDITIONAL', group: 'skHigh', lower: '<img src=x>' }]);`);
  assert.ok(!r.reasons.join('').includes('<img'));
  r = sandbox('en', `return evalZoneStatus([{ name: 'C', type: 'CONDITIONAL', group: 'skConditional' }, { name: 'P', type: 'PROHIBITED', group: 'skProhibited' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly, I18N.en.skConditionalReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: '<b>x</b>', type: 'TEMPORARY_INACTIVE', group: 'skProhibited', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.ok(!r.reasons[0].includes('<b>'));
  assert.match(r.reasons[0], /inactive/i);
});

function renderZonesHtml(zones, country = 'sk') {
  return new Function('TABLE', 'zones', `
    const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
    const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const out = {}; const $ = id => (out[id] = out[id] || { textContent: '', innerHTML: '', className: '' });
    let lastZones = null;
    const COUNTRY = '${country}'; const COUNTRY_ZONE_SOURCES = { de: [{ url: 'u', label: 'l' }] };
    const renderBeNotice = () => {}; const ctrHeightHtml = () => ''; const safeHexColor = (c, d) => d;
    const getLegalLink = () => 'https://x.example/';
    ${grab('roZoneText')}
    ${grab('fiZoneText')}
    ${grab('isZoneText')}
    ${grab('bgZoneText')}
    ${grab('siZoneText')}
    ${grab('skZoneText')}
    ${grab('renderZones')}
    renderZones(zones);
    return out['zones-body'].innerHTML;`)(I18N.en, zones);
}
test('renderZones: sk-Gruppen über skZoneText, amtlicher Text maskiert; si/bg/fi/is unverändert', () => {
  const base = { name: 'SK-1', type: 'PROHIBITED', lower: 'GND', upper: '120 m AGL', legal: 'Dopravný úrad', legalUrl: '', desc: 'GELIEFERT' };
  let h = renderZonesHtml([{ ...base, group: 'skProhibited', official: '<script>x</script>' }]);
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&#60;script&#62;x&#60;/script&#62;'));
  assert.ok(h.includes(I18N.en.skOfficial));
  assert.ok(!h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'skSpecific' }]);
  assert.ok(h.includes(I18N.en.skSpecific));
  h = renderZonesHtml([{ ...base, group: 'skConditional', inactive: true }]);
  assert.ok(h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'siNotam' }], 'si');
  assert.ok(h.includes(I18N.en.siNotam));
  h = renderZonesHtml([{ ...base, group: 'bgAuth' }], 'bg');
  assert.ok(h.includes(I18N.en.bgAuth));
  h = renderZonesHtml([{ ...base, group: 'fiSensitive' }], 'fi');
  assert.ok(h.includes(I18N.en.fiSensitive));
});

test('skNotice erscheint nur bei COUNTRY sk', () => {
  assert.ok(/COUNTRY === 'sk'\s*\n?\s*\? `<div class="ms-notam-hint">\$\{escapeHtml\(_t\('skNotice'\)\)\}<\/div>`/.test(html));
  assert.ok(/\$\{siNoticeHtml\}\$\{skNoticeHtml\}/.test(html));
});

test('ed269OverlayFeature für sk: unverändert (Zonen mit Untergrenze über 0 bleiben)', () => {
  const run = feature => new Function(`const COUNTRY = 'sk'; ${grab('ed269OverlayFeature')}; return ed269OverlayFeature(${JSON.stringify(feature)});`)();
  const f = { geometry: [{ lowerLimit: 30, uomDimensions: 'M', lowerVerticalReference: 'AGL' }] };
  assert.deepEqual(run(f), f);
});
