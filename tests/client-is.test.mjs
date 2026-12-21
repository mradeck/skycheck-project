// Island im Client: Ländertabellen, Gruppen-Texte, Ampel-Gründe, fester Hinweis, Live-Knopf (auto).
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
const KEYS = ['isAirfield', 'isArea', 'isOfficial', 'isAirfieldReason', 'isAreaReason', 'isNotice'];

test('Ländertabellen enthalten is', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').is, 'en');
  assert.equal(table('COUNTRY_LANDMARK').is, 'Hallgrímskirkja, Reykjavík');
  assert.equal(table('COUNTRY_BBOX').is, '-24.7,63.2,-13.2,66.7');
  assert.equal(table('COUNTRY_CC').is, 'IS');
  assert.deepEqual(table('COUNTRY_NAMES').is, { de: 'Island', en: 'Iceland', fr: 'Islande', es: 'Islandia', pl: 'Islandia' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').is, [{ label: 'Samgöngustofa', url: 'https://island.is/dronakort' }]);
  assert.equal(table('ZONE_ATTRIBUTION').is, '© Samgöngustofa');
  assert.ok(/const ED269_COUNTRIES = \{[^}]*\bis: 1/.test(html));
  assert.ok(/const OVERLAY_ALL = \{[^}]*\bis: 1/.test(html));
  assert.ok(/\{ c: 'is', flag: '🇮🇸' \}/.test(html));
  assert.ok(/host\.includes\('skycheck-is'\)[^\n]*return 'is'/.test(html));
  assert.deepEqual(table('LIVE_NOTAM').is, { url: '/.netlify/functions/notam-is', source: 'https://island.is/dronakort', auto: true });
});

test('Erkennung: Hostname skycheck-is / skycheck.is und ?country=is, kein Treffer bei Fremdnamen', () => {
  const m = html.match(/const COUNTRY = \(\(\) => \{[\s\S]*?\n    \}\)\(\);/);
  assert.ok(m);
  const run = (host, search = '') => new Function('location', `${m[0]}; return COUNTRY;`)({ hostname: host, search });
  assert.equal(run('skycheck-is.netlify.app'), 'is');
  assert.equal(run('skycheck.is'), 'is');
  assert.equal(run('skycheck-de.netlify.app', '?country=is'), 'is');
  assert.equal(run('skycheck-de.netlify.app'), 'de');
});

test('i18n: alle Schlüssel in fünf Sprachen, Wortlaut en/de', () => {
  for (const lang of LANGS) for (const k of KEYS) {
    assert.equal(typeof I18N[lang][k], 'string', `${lang}.${k}`);
    assert.ok(I18N[lang][k].length > 8, `${lang}.${k}`);
  }
  assert.equal(I18N.en.isAirfield, 'UAS zone around an aerodrome. A flight needs the permission of the aerodrome operator or air traffic services.');
  assert.equal(I18N.en.isArea, 'UAS geographical zone. Drone flights are not allowed here without the permission of the responsible body.');
  assert.equal(I18N.en.isOfficial, 'Official text:');
  assert.equal(I18N.de.isNotice, 'Quelle: Samgöngustofa (keine Nachnutzungslizenz genannt); Stand der Dauerzonen bis zu 7 Tage alt, Kurzzeit-Sperrungen werden bei jeder Prüfung geladen. Die Daten nennen keine Höhen. In jeder Zone ist die Genehmigung der zuständigen Stelle nötig; maßgeblich ist die amtliche Drohnenkarte.');
  for (const lang of LANGS) assert.ok(I18N[lang].isNotice.includes('Samgöngustofa'), lang);
});

const STUBS = `
  const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const isCtrZone = () => false;
`;
function sandbox(lang, body) {
  return new Function('TABLE', `${STUBS}
    ${grab('isZoneText')}
    ${grab('evalZoneStatus')}
    ${body}`)(I18N[lang]);
}

test('isZoneText: je Gruppe Satz, mit/ohne amtlichen Text, unbekannte Gruppe leer', () => {
  for (const lang of LANGS) for (const g of ['isAirfield', 'isArea']) {
    const a = sandbox(lang, `return isZoneText({ group: '${g}', official: 'No drone flights.' });`);
    assert.equal(a.desc, `${I18N[lang][g]} ${I18N[lang].isOfficial} No drone flights.`, `${lang}/${g}`);
    assert.equal(sandbox(lang, `return isZoneText({ group: '${g}' }).desc;`), I18N[lang][g]);
    assert.equal(sandbox(lang, `return isZoneText({ group: '${g}', official: '  ' }).desc;`), I18N[lang][g]);
  }
  assert.equal(sandbox('en', `return isZoneText({ group: 'isAirfield' }).reason;`), I18N.en.isAirfieldReason);
  assert.equal(sandbox('en', `return isZoneText({ group: 'isArea' }).reason;`), I18N.en.isAreaReason);
  assert.deepEqual(sandbox('en', `return isZoneText({ group: 'ctr' });`), { desc: '', reason: '' });
  assert.deepEqual(sandbox('en', `return isZoneText({});`), { desc: '', reason: '' });
});

test('evalZoneStatus: Flugplatz gelb (ein Grund ohne Namen), Gebiet rot, inaktiv gelb', () => {
  let r = sandbox('en', `return evalZoneStatus([{ name: 'A', type: 'REQ_AUTHORISATION', group: 'isAirfield' }, { name: 'B', type: 'REQ_AUTHORISATION', group: 'isAirfield' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.isAirfieldReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'X', type: 'PROHIBITED', group: 'isArea' }, { name: 'Y', type: 'PROHIBITED', group: 'isArea' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.isAreaReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'A', type: 'REQ_AUTHORISATION', group: 'isAirfield' }, { name: 'X', type: 'PROHIBITED', group: 'isArea' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.isAreaReason, I18N.en.isAirfieldReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: '<b>x</b>', type: 'TEMPORARY_INACTIVE', group: 'isArea', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.ok(!r.reasons[0].includes('<b>'));
  assert.match(r.reasons[0], /inactive/i);
  // bestehende Gruppen unberührt
  r = sandbox('en', `return evalZoneStatus([{ name: 'P', type: 'PROHIBITED', group: 'restricted' }]);`);
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly]);
});

function renderZonesHtml(zones, country = 'is') {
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
    ${grab('renderZones')}
    renderZones(zones);
    return out['zones-body'].innerHTML;`)(I18N.en, zones);
}
test('renderZones: is-Gruppen über isZoneText, amtlicher Text maskiert; fi/ro unverändert', () => {
  const evil = '<script>x</script>';
  const base = { name: 'IS-1', type: 'PROHIBITED', lower: 'GND', upper: '—', legal: 'Samgöngustofa', legalUrl: '', desc: 'GELIEFERT' };
  let h = renderZonesHtml([{ ...base, group: 'isArea', official: evil }]);
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&#60;script&#62;x&#60;/script&#62;'));
  assert.ok(h.includes(I18N.en.isOfficial));
  assert.ok(!h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'isAirfield' }]);
  assert.ok(h.includes(I18N.en.isAirfield));
  h = renderZonesHtml([{ ...base, group: 'isArea', inactive: true }]);
  assert.ok(h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'fiSensitive' }], 'fi');
  assert.ok(h.includes(I18N.en.fiSensitive));
  h = renderZonesHtml([{ ...base, group: 'ctr', contact: 'x' }], 'ro');
  assert.ok(!h.includes('T:isArea'));
});

test('ed269OverlayFeature für is: unverändert (alle Volumen ab Boden)', () => {
  const run = feature => new Function(`const COUNTRY = 'is'; ${grab('ed269OverlayFeature')}; return ed269OverlayFeature(${JSON.stringify(feature)});`)();
  const f = { geometry: [{ lowerLimit: 0, uomDimensions: 'M', lowerVerticalReference: 'AGL' }] };
  assert.deepEqual(run(f), f);
});

test('isNotice erscheint nur bei COUNTRY is', () => {
  assert.ok(/COUNTRY === 'is'\s*\n?\s*\? `<div class="ms-notam-hint">\$\{escapeHtml\(_t\('isNotice'\)\)\}<\/div>`/.test(html));
  assert.ok(/\$\{fiNoticeHtml\}\$\{isNoticeHtml\}/.test(html));
});
