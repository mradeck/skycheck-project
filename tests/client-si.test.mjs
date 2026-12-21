// Slowenien im Client: Ländertabellen, Gruppen-Texte, Ampel-Gründe, fester Hinweis.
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
const GROUPS = ['siProhibited', 'siCtr', 'siAirfield', 'siSpecific', 'siNotam', 'siModel'];
const KEYS = [...GROUPS, 'siOfficial', 'siCtrReason', 'siAirfieldReason', 'siSpecificReason', 'siNotamReason', 'siModelReason', 'siNotice'];

test('Ländertabellen enthalten si', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').si, 'en');
  assert.equal(table('COUNTRY_LANDMARK').si, 'Prešernov trg, Ljubljana');
  assert.equal(table('COUNTRY_BBOX').si, '13.3,45.4,16.7,46.9');
  assert.equal(table('COUNTRY_CC').si, 'SI');
  assert.deepEqual(table('COUNTRY_NAMES').si, { de: 'Slowenien', en: 'Slovenia', fr: 'Slovénie', es: 'Eslovenia', pl: 'Słowenia' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').si, [{ label: 'CAA Slovenia', url: 'https://caa.si/geografske-omejitve-za-uas.html' }]);
  assert.equal(table('ZONE_ATTRIBUTION').si, '© CAA Slovenia');
  assert.ok(/const ED269_COUNTRIES = \{[^}]*\bsi: 1/.test(html));
  assert.ok(/const OVERLAY_ALL = \{[^}]*\bsi: 1/.test(html));
  assert.ok(/\{ c: 'si', flag: '🇸🇮' \}/.test(html));
  assert.ok(/host\.includes\('skycheck-si'\)[^\n]*return 'si'/.test(html));
  assert.ok(!('si' in table('LIVE_NOTAM')), 'kein Live-Abruf für si');
});

test('Erkennung: Hostname skycheck-si / skycheck.si und ?country=si; andere Länder unverändert', () => {
  const m = html.match(/const COUNTRY = \(\(\) => \{[\s\S]*?\n    \}\)\(\);/);
  assert.ok(m);
  const run = (host, search = '') => new Function('location', `${m[0]}; return COUNTRY;`)({ hostname: host, search });
  assert.equal(run('skycheck-si.netlify.app'), 'si');
  assert.equal(run('skycheck.si'), 'si');
  assert.equal(run('skycheck-de.netlify.app', '?country=si'), 'si');
  assert.equal(run('skycheck-is.netlify.app'), 'is');
  assert.equal(run('skycheck-se.netlify.app'), 'se');
  assert.equal(run('skycheck-de.netlify.app'), 'de');
});

test('i18n: alle Schlüssel in fünf Sprachen, Wortlaut en/de', () => {
  for (const lang of LANGS) for (const k of KEYS) {
    assert.equal(typeof I18N[lang][k], 'string', `${lang}.${k}`);
    assert.ok(I18N[lang][k].length > 8, `${lang}.${k}`);
  }
  assert.equal(I18N.de.siCtrReason, 'Kontrollzone — bis 50 m über Grund erlaubt, darüber nur mit Freigabe');
  assert.equal(I18N.de.siAirfieldReason, 'Flugplatz-Zone — Zustimmung des Betreibers nötig');
  assert.equal(I18N.de.siSpecificReason, 'Flughafen-Zone nur für die spezielle Kategorie — offene Kategorie nicht erlaubt');
  assert.equal(I18N.en.siSpecific, 'Aerodrome zone for the specific category only. The open category is not allowed here; flights in the specific category need the approval of air traffic control.');
  assert.equal(I18N.de.siNotamReason, 'Beschränkungs- oder Gefahrengebiet — nur bei Aktivierung per NOTAM gesperrt');
  assert.equal(I18N.de.siModelReason, 'Modellflug-Zone — Bedingungen im amtlichen Text');
  assert.equal(I18N.de.siOfficial, 'Amtlicher Text:');
  assert.equal(I18N.de.siNotice, 'Quelle: slowenische Zivilluftfahrtbehörde (keine Nachnutzungslizenz genannt); Stand bis zu 7 Tage alt. Die Daten nennen keine Höhen. Nicht enthalten: bebautes Gebiet (dort ist die offene Kategorie grundsätzlich nicht erlaubt, mit Ausnahmen) und NOTAMs. Maßgeblich ist die amtliche Karte.');
  assert.match(I18N.en.siProhibited, /^Prohibited UAS zone\./);
  for (const lang of LANGS) assert.ok(/NOTAM/.test(I18N[lang].siNotice), lang);
});

const STUBS = `
  const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const isCtrZone = () => false;
`;
function sandbox(lang, body) {
  return new Function('TABLE', `${STUBS}
    ${grab('siZoneText')}
    ${grab('evalZoneStatus')}
    ${body}`)(I18N[lang]);
}

test('siZoneText: je Gruppe Satz, mit/ohne amtlichen Text, unbekannte Gruppe leer', () => {
  for (const lang of LANGS) for (const g of GROUPS) {
    const a = sandbox(lang, `return siZoneText({ group: '${g}', official: 'Forbidden. Exceptions: approval.' });`);
    assert.equal(a.desc, `${I18N[lang][g]} ${I18N[lang].siOfficial} Forbidden. Exceptions: approval.`, `${lang}/${g}`);
    assert.equal(sandbox(lang, `return siZoneText({ group: '${g}' }).desc;`), I18N[lang][g]);
    assert.equal(sandbox(lang, `return siZoneText({ group: '${g}', official: '  ' }).desc;`), I18N[lang][g]);
  }
  assert.equal(sandbox('en', `return siZoneText({ group: 'siCtr' }).reason;`), I18N.en.siCtrReason);
  assert.equal(sandbox('en', `return siZoneText({ group: 'siAirfield' }).reason;`), I18N.en.siAirfieldReason);
  assert.equal(sandbox('en', `return siZoneText({ group: 'siSpecific' }).reason;`), I18N.en.siSpecificReason);
  assert.equal(sandbox('en', `return siZoneText({ group: 'siNotam' }).reason;`), I18N.en.siNotamReason);
  assert.equal(sandbox('en', `return siZoneText({ group: 'siModel' }).reason;`), I18N.en.siModelReason);
  assert.equal(sandbox('en', `return siZoneText({ group: 'siProhibited' }).reason;`), '');
  assert.deepEqual(sandbox('en', `return siZoneText({ group: 'bgAuth' });`), { desc: '', reason: '' });
  assert.deepEqual(sandbox('en', `return siZoneText({});`), { desc: '', reason: '' });
});

test('evalZoneStatus: siProhibited rot (zoneNoFly), siCtr/siAirfield/siNotam/siModel gelb, ein Grund je Gruppe ohne Namen, inaktiv gelb', () => {
  let r = sandbox('en', `return evalZoneStatus([{ name: 'P', type: 'PROHIBITED', group: 'siProhibited' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly]);
  for (const [g, type, key] of [['siCtr', 'CONDITIONAL', 'siCtrReason'], ['siAirfield', 'REQ_AUTHORISATION', 'siAirfieldReason'],
    ['siNotam', 'CONDITIONAL', 'siNotamReason'], ['siModel', 'CONDITIONAL', 'siModelReason']]) {
    r = sandbox('en', `return evalZoneStatus([{ name: 'A <b>1</b>', type: '${type}', group: '${g}' }, { name: 'B', type: '${type}', group: '${g}' }]);`);
    assert.equal(r.lvl, 'warn', g);
    assert.deepEqual(r.reasons, [I18N.en[key]], g);
  }
  r = sandbox('en', `return evalZoneStatus([{ name: 'A <b>1</b>', type: 'PROHIBITED', group: 'siSpecific' }, { name: 'B', type: 'PROHIBITED', group: 'siSpecific' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.siSpecificReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'C', type: 'CONDITIONAL', group: 'siCtr' }, { name: 'P', type: 'PROHIBITED', group: 'siProhibited' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly, I18N.en.siCtrReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: '<b>x</b>', type: 'TEMPORARY_INACTIVE', group: 'siAirfield', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.ok(!r.reasons[0].includes('<b>'));
  assert.match(r.reasons[0], /inactive/i);
});

function renderZonesHtml(zones, country = 'si') {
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
    ${grab('renderZones')}
    renderZones(zones);
    return out['zones-body'].innerHTML;`)(I18N.en, zones);
}
test('renderZones: si-Gruppen über siZoneText, amtlicher Text maskiert; bg/fi/is unverändert', () => {
  const evil = '<script>x</script>';
  const base = { name: 'SI-1', type: 'PROHIBITED', lower: 'GND', upper: '—', legal: 'CAA', legalUrl: '', desc: 'GELIEFERT' };
  let h = renderZonesHtml([{ ...base, group: 'siProhibited', official: evil }]);
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&#60;script&#62;x&#60;/script&#62;'));
  assert.ok(h.includes(I18N.en.siOfficial));
  assert.ok(!h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'siNotam' }]);
  assert.ok(h.includes(I18N.en.siNotam));
  h = renderZonesHtml([{ ...base, group: 'siAirfield', inactive: true }]);
  assert.ok(h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'bgAuth' }], 'bg');
  assert.ok(h.includes(I18N.en.bgAuth));
  h = renderZonesHtml([{ ...base, group: 'isArea' }], 'is');
  assert.ok(h.includes(I18N.en.isArea));
  h = renderZonesHtml([{ ...base, group: 'fiSensitive' }], 'fi');
  assert.ok(h.includes(I18N.en.fiSensitive));
});

test('siNotice erscheint nur bei COUNTRY si', () => {
  assert.ok(/COUNTRY === 'si'\s*\n?\s*\? `<div class="ms-notam-hint">\$\{escapeHtml\(_t\('siNotice'\)\)\}<\/div>`/.test(html));
  assert.ok(/\$\{bgNoticeHtml\}\$\{siNoticeHtml\}/.test(html));
});

test('ed269OverlayFeature für si: unverändert (alle Volumen ab Boden)', () => {
  const run = feature => new Function(`const COUNTRY = 'si'; ${grab('ed269OverlayFeature')}; return ed269OverlayFeature(${JSON.stringify(feature)});`)();
  const f = { geometry: [{ lowerLimit: 0, uomDimensions: 'M', lowerVerticalReference: 'AGL' }] };
  assert.deepEqual(run(f), f);
});
