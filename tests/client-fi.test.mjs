// Finnland im Client: Ländertabellen, Gruppen-Texte, Ampel-Gründe, fester Hinweis.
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
const KEYS = ['fiProhibited', 'fiSensitive', 'fiAirfield', 'fiPermissive', 'fiOfficial', 'fiAirfieldReason', 'fiNotice'];
const PAGE = 'https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa';

test('Ländertabellen enthalten fi', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').fi, 'en');
  assert.equal(table('COUNTRY_LANDMARK').fi, 'Senaatintori, Helsinki');
  assert.equal(table('COUNTRY_BBOX').fi, '19.0,59.4,31.7,70.2');
  assert.equal(table('COUNTRY_CC').fi, 'FI');
  assert.deepEqual(table('COUNTRY_NAMES').fi, { de: 'Finnland', en: 'Finland', fr: 'Finlande', es: 'Finlandia', pl: 'Finlandia' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').fi, [{ label: 'Traficom', url: PAGE }]);
  assert.equal(table('ZONE_ATTRIBUTION').fi, '© Traficom');
  assert.ok(/const ED269_COUNTRIES = \{[^}]*\bfi: 1/.test(html));
  assert.ok(/const OVERLAY_ALL = \{[^}]*\bfi: 1/.test(html));
  assert.ok(/\{ c: 'fi', flag: '🇫🇮' \}/.test(html));
  assert.ok(/host\.includes\('skycheck-fi'\)[^\n]*return 'fi'/.test(html));
});

test('i18n: alle sieben Schlüssel in fünf Sprachen, Wortlaut en', () => {
  for (const lang of LANGS) for (const k of KEYS) {
    assert.equal(typeof I18N[lang][k], 'string', `${lang}.${k}`);
    assert.ok(I18N[lang][k].length > 8, `${lang}.${k}`);
  }
  assert.equal(I18N.en.fiProhibited, 'Prohibited UAS zone. Drone flights are not allowed.');
  assert.equal(I18N.en.fiSensitive, 'Restricted UAS zone. A flight needs the prior consent of the body named in the official text.');
  assert.equal(I18N.en.fiAirfield, 'Restricted UAS zone around an aerodrome or heliport. A flight needs an agreement with the aerodrome operator or air traffic services, or must follow the published local procedures.');
  assert.equal(I18N.en.fiPermissive, 'Permissive UAS zone. It grants special rights to its applicant (for example a model flying club); everyone else flies under the normal open category rules.');
  assert.equal(I18N.de.fiNotice, 'Quelle: Traficom (keine Nachnutzungslizenz genannt); Stand bis zu 7 Tage alt. Nicht enthalten: militärische Sperr- und Beschränkungsgebiete, Luftbild-Verbotszonen und NOTAMs — vor dem Flug bei ais.fi prüfen. In beschränkenden Zonen ist die Zustimmung der genannten Stelle nötig.');
  for (const lang of LANGS) assert.ok(I18N[lang].fiNotice.includes('ais.fi') && I18N[lang].fiNotice.includes('Traficom'), lang);
});

const STUBS = `
  const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const isCtrZone = () => false;
`;
function sandbox(lang, body) {
  return new Function('TABLE', `${STUBS}
    ${grab('fiZoneText')}
    ${grab('evalZoneStatus')}
    ${body}`)(I18N[lang]);
}

test('fiZoneText: je Gruppe Satz, mit/ohne amtlichen Text', () => {
  for (const lang of LANGS) {
    for (const g of ['fiProhibited', 'fiSensitive', 'fiAirfield', 'fiPermissive']) {
      const a = sandbox(lang, `return fiZoneText({ group: '${g}', official: 'Lupa: x@y.fi' });`);
      assert.equal(a.desc, `${I18N[lang][g]} ${I18N[lang].fiOfficial} Lupa: x@y.fi`, `${lang}/${g}`);
      const b = sandbox(lang, `return fiZoneText({ group: '${g}' });`);
      assert.equal(b.desc, I18N[lang][g]);
      assert.ok(!b.desc.includes(I18N[lang].fiOfficial));
      assert.equal(sandbox(lang, `return fiZoneText({ group: '${g}', official: '  ' }).desc;`), I18N[lang][g]);
    }
  }
  assert.equal(sandbox('en', `return fiZoneText({ group: 'fiAirfield' }).reason;`), I18N.en.fiAirfieldReason);
  for (const g of ['fiProhibited', 'fiSensitive', 'fiPermissive']) assert.equal(sandbox('en', `return fiZoneText({ group: '${g}' }).reason;`), '');
  assert.deepEqual(sandbox('en', `return fiZoneText({});`), { desc: '', reason: '' });
});

test('evalZoneStatus: erlaubende Zone ändert nichts (auch inaktiv)', () => {
  assert.deepEqual(sandbox('en', `return evalZoneStatus([{ name: 'M', type: 'NO_RESTRICTION', group: 'fiPermissive' }]);`), { lvl: 'go', reasons: [] });
  assert.deepEqual(sandbox('en', `return evalZoneStatus([{ name: 'M', type: 'TEMPORARY_INACTIVE', group: 'fiPermissive', inactive: true }]);`), { lvl: 'go', reasons: [] });
});

test('evalZoneStatus: Flugplatz gelb mit Grund und Name, Sensitiv/Verboten rot', () => {
  let r = sandbox('en', `return evalZoneStatus([{ name: 'EFHK C', type: 'REQ_AUTHORISATION', group: 'fiAirfield' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.fiAirfieldReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'A1', type: 'REQ_AUTHORISATION', group: 'fiAirfield' }, { name: 'A2', type: 'REQ_AUTHORISATION', group: 'fiAirfield' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.fiAirfieldReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'EFHK C', type: 'REQ_AUTHORISATION', group: 'fiAirfield' }]);`);
  r = sandbox('en', `return evalZoneStatus([{ name: '<b>x</b>', type: 'REQ_AUTHORISATION', group: 'fiAirfield' }]);`);
  assert.ok(!r.reasons[0].includes('<b>'));
  r = sandbox('en', `return evalZoneStatus([{ name: 'S', type: 'REQ_AUTHORISATION', group: 'fiSensitive' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.fiSensitiveReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'P', type: 'PROHIBITED', group: 'fiProhibited' }]);`);
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'S', type: 'TEMPORARY_INACTIVE', group: 'fiSensitive', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, ['S · ' + I18N.en.zoneInactive]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'A', type: 'REQ_AUTHORISATION', group: 'fiAirfield' }, { name: 'S', type: 'REQ_AUTHORISATION', group: 'fiSensitive' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.fiSensitiveReason, I18N.en.fiAirfieldReason]);
  for (const lang of LANGS) assert.ok(I18N[lang].fiSensitiveReason && I18N[lang].fiSensitiveReason.length > 8, lang);
  assert.equal(I18N.de.fiSensitiveReason, 'Beschränkte Zone — nur mit Zustimmung der genannten Stelle');
  assert.equal(I18N.en.fiSensitiveReason, 'Restricted zone — only with the consent of the named body');
  for (const g of ['fiSensitive', 'fiProhibited']) assert.equal(sandbox('en', `return evalZoneStatus([{ name: 'S', type: 'PROHIBITED', group: '${g}' }]);`).lvl, 'nogo');
  r = sandbox('en', `return evalZoneStatus([{ name: 'M', type: 'NO_RESTRICTION', group: 'fiPermissive' }, { name: 'S', type: 'PROHIBITED', group: 'fiSensitive' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.equal(r.reasons.length, 1);
  r = sandbox('en', `return evalZoneStatus([{ name: 'A', type: 'TEMPORARY_INACTIVE', group: 'fiAirfield', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.match(r.reasons[0], /zoneInactive|inactive/i);
});

function renderZonesHtml(zones, country = 'fi') {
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
    ${grab('renderZones')}
    renderZones(zones);
    return out['zones-body'].innerHTML;`)(I18N.en, zones);
}
test('renderZones: amtlicher Text maskiert, ohne Text keine Einleitung, inaktiv behält Text', () => {
  const evil = '<script>x</script>';
  const base = { name: 'FI-1', type: 'PROHIBITED', lower: 'GND', upper: '120 m', legal: 'Traficom', legalUrl: '', desc: 'GELIEFERT' };
  let h = renderZonesHtml([{ ...base, group: 'fiSensitive', official: evil }]);
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&#60;script&#62;x&#60;/script&#62;'));
  assert.ok(h.includes(I18N.en.fiOfficial));
  assert.ok(!h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'fiSensitive' }]);
  assert.ok(!h.includes(I18N.en.fiOfficial));
  assert.ok(h.includes(I18N.en.fiSensitive));
  h = renderZonesHtml([{ ...base, group: 'fiAirfield', inactive: true, official: evil }]);
  assert.ok(h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, name: '<i>n</i>', group: 'fiPermissive' }]);
  assert.ok(!h.includes('<i>n'));
});

test('ed269OverlayFeature für fi: Volumen ab 120 m entfällt, 50 m bleibt', () => {
  const run = (country, feature) => new Function(`const COUNTRY = '${country}'; ${grab('ed269OverlayFeature')}; return ed269OverlayFeature(${JSON.stringify(feature)});`)();
  const vol = (lower, uom = 'M') => ({ lowerLimit: lower, uomDimensions: uom, lowerVerticalReference: 'AGL' });
  assert.deepEqual(run('fi', { geometry: [vol(50), vol(120)] }).geometry, [vol(50)]);
  assert.equal(run('fi', { geometry: [vol(120)] }), null);
  assert.equal(run('fi', { geometry: [vol(400, 'FT')] }), null);
  assert.equal(run('fi', { geometry: [vol(300, 'FT')] }).geometry.length, 1);
  assert.equal(run('fi', { geometry: [{ uomDimensions: 'M' }] }).geometry.length, 1);
  const f = { geometry: [vol(500)] };
  assert.deepEqual(run('de', f), f);
});

test('normalizeLocalEd269Zone reicht official durch', () => {
  assert.match(grab('normalizeLocalEd269Zone'), /ext\.official/);
});

test('fiNotice erscheint nur bei COUNTRY fi', () => {
  assert.ok(/COUNTRY === 'fi'\s*\n?\s*\? `<div class="ms-notam-hint">\$\{escapeHtml\(_t\('fiNotice'\)\)\}<\/div>`/.test(html));
  assert.ok(/\$\{roNoticeHtml\}\$\{fiNoticeHtml\}/.test(html));
});

test('Kartenpanel: fiPermissive bekommt den blauen Punkt, Rückfallfarbe bleibt sonst', () => {
  // renderMapStatus ist zu groß für eine Sandbox (Karte, Wetter, DOM); daher Quelltext-Prüfung der Rückfallzeile.
  const body = grab('renderMapStatus');
  assert.ok(/color: z\?\.group === 'fiPermissive' \? '#3b82f6' : '#6688aa' \};/.test(body));
  assert.equal((body.match(/#6688aa/g) || []).length, 1);
});
