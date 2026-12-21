// Bulgarien im Client: Ländertabellen, Gruppen-Texte, Ampel-Gründe, fester Hinweis.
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
const KEYS = ['bgProhibited', 'bgAuth', 'bgAuthHigh', 'bgPoint', 'bgNotify', 'bgAtc', 'bgOfficial', 'bgAuthReason', 'bgNotifyReason', 'bgAtcReason', 'bgNotice'];

test('Ländertabellen enthalten bg', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').bg, 'en');
  assert.equal(table('COUNTRY_LANDMARK').bg, 'Alexander Nevsky Cathedral, Sofia');
  assert.equal(table('COUNTRY_BBOX').bg, '22.3,41.2,28.7,44.3');
  assert.equal(table('COUNTRY_CC').bg, 'BG');
  assert.deepEqual(table('COUNTRY_NAMES').bg, { de: 'Bulgarien', en: 'Bulgaria', fr: 'Bulgarie', es: 'Bulgaria', pl: 'Bułgaria' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').bg, [{ label: 'CAA Bulgaria', url: 'https://uas.caa.bg/' }]);
  assert.equal(table('ZONE_ATTRIBUTION').bg, '© CAA Bulgaria');
  assert.ok(/const ED269_COUNTRIES = \{[^}]*\bbg: 1/.test(html));
  assert.ok(/const OVERLAY_ALL = \{[^}]*\bbg: 1/.test(html));
  assert.ok(/\{ c: 'bg', flag: '🇧🇬' \}/.test(html));
  assert.ok(/host\.includes\('skycheck-bg'\)[^\n]*return 'bg'/.test(html));
  assert.ok(!('bg' in table('LIVE_NOTAM')), 'keine NOTAMs für bg');
});

test('Erkennung: Hostname skycheck-bg / skycheck.bg und ?country=bg, kein Treffer bei Fremdnamen', () => {
  const m = html.match(/const COUNTRY = \(\(\) => \{[\s\S]*?\n    \}\)\(\);/);
  assert.ok(m);
  const run = (host, search = '') => new Function('location', `${m[0]}; return COUNTRY;`)({ hostname: host, search });
  assert.equal(run('skycheck-bg.netlify.app'), 'bg');
  assert.equal(run('skycheck.bg'), 'bg');
  assert.equal(run('skycheck-de.netlify.app', '?country=bg'), 'bg');
  assert.equal(run('skycheck-de.netlify.app'), 'de');
});

test('i18n: alle Schlüssel in fünf Sprachen, Wortlaut en/de', () => {
  for (const lang of LANGS) for (const k of KEYS) {
    assert.equal(typeof I18N[lang][k], 'string', `${lang}.${k}`);
    assert.ok(I18N[lang][k].length > 8, `${lang}.${k}`);
  }
  assert.equal(I18N.en.bgProhibited, 'Prohibited UAS zone. Drone flights are not allowed.');
  assert.equal(I18N.en.bgAuth, 'UAS zone requiring authorisation. A flight needs the prior permission of the Bulgarian Civil Aviation Administration; apply several working days ahead.');
  assert.equal(I18N.en.bgNotify, "UAS zone with a notification duty. Inform the zone's contact in advance; the contact is shown on the official map at uas.caa.bg.");
  assert.equal(I18N.en.bgAtc, 'Air traffic services zone. It can be activated at short notice; check the official map and NOTAMs before flying.');
  assert.equal(I18N.en.bgOfficial, 'Official text (Bulgarian):');
  assert.equal(I18N.en.bgAuthHigh, 'UAS zone requiring authorisation above its lower limit. Below that height the zone does not restrict flights; above it a flight needs the prior permission of the Bulgarian Civil Aviation Administration.');
  assert.equal(I18N.en.bgPoint, 'The official geometry is a point or line; shown as a small circle.');
  assert.equal(I18N.de.bgPoint, 'Die amtliche Geometrie ist ein Punkt oder eine Linie; gezeigt wird ein kleiner Kreis.');
  for (const lang of LANGS) assert.ok(String(I18N[lang].bgAuthHighReason('50 m AGL')).includes('50 m AGL'), lang);
  assert.equal(I18N.en.bgAuthHighReason('50 m AGL'), 'Authorisation needed only above 50 m AGL');
  assert.equal(I18N.de.bgAuthHighReason('50 m AGL'), 'Genehmigungspflichtig erst ab 50 m AGL');
  assert.equal(I18N.de.bgNotice, 'Quelle: bulgarische Zivilluftfahrtbehörde (keine Nachnutzungslizenz genannt); Stand bis zu 7 Tage alt. Amtliche Texte nur auf Bulgarisch; die Kontaktstelle einer Zone steht in der amtlichen Karte unter uas.caa.bg. NOTAMs sind nicht enthalten.');
  for (const lang of LANGS) assert.ok(I18N[lang].bgNotice.includes('uas.caa.bg'), lang);
});

const STUBS = `
  const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const isCtrZone = () => false;
`;
function sandbox(lang, body) {
  return new Function('TABLE', `${STUBS}
    ${grab('bgZoneText')}
    ${grab('evalZoneStatus')}
    ${body}`)(I18N[lang]);
}

test('bgZoneText: je Gruppe Satz, mit/ohne amtlichen Text, unbekannte Gruppe leer', () => {
  for (const lang of LANGS) for (const g of ['bgProhibited', 'bgAuth', 'bgAuthHigh', 'bgNotify', 'bgAtc']) {
    const a = sandbox(lang, `return bgZoneText({ group: '${g}', official: 'Само след разрешение.' });`);
    assert.equal(a.desc, `${I18N[lang][g]} ${I18N[lang].bgOfficial} Само след разрешение.`, `${lang}/${g}`);
    assert.equal(sandbox(lang, `return bgZoneText({ group: '${g}' }).desc;`), I18N[lang][g]);
    assert.equal(sandbox(lang, `return bgZoneText({ group: '${g}', official: '  ' }).desc;`), I18N[lang][g]);
  }
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgAuth' }).reason;`), I18N.en.bgAuthReason);
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgNotify' }).reason;`), I18N.en.bgNotifyReason);
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgAtc' }).reason;`), I18N.en.bgAtcReason);
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgProhibited' }).reason;`), '');
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgAuthHigh', lower: '50 m AGL' }).reason;`), 'Authorisation needed only above 50 m AGL');
  assert.ok(!sandbox('en', `return bgZoneText({ group: 'bgAuthHigh', lower: '<b>50</b>' }).reason;`).includes('<b>'));
  // Kreis-Hinweis nach dem Gruppensatz, vor dem amtlichen Text
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgAuth', pointGeometry: true, official: 'X' }).desc;`),
    `${I18N.en.bgAuth} ${I18N.en.bgPoint} ${I18N.en.bgOfficial} X`);
  assert.equal(sandbox('de', `return bgZoneText({ group: 'bgAuth', pointGeometry: true }).desc;`), `${I18N.de.bgAuth} ${I18N.de.bgPoint}`);
  assert.equal(sandbox('en', `return bgZoneText({ group: 'bgAuth', pointGeometry: false }).desc;`), I18N.en.bgAuth);
  assert.deepEqual(sandbox('en', `return bgZoneText({ group: 'ctr' });`), { desc: '', reason: '' });
  assert.deepEqual(sandbox('en', `return bgZoneText({});`), { desc: '', reason: '' });
});

test('evalZoneStatus: bgAuth rot, bgProhibited rot (zoneNoFly), bgNotify/bgAtc gelb, ein Grund ohne Namen, inaktiv gelb', () => {
  let r = sandbox('en', `return evalZoneStatus([{ name: 'A', type: 'PROHIBITED', group: 'bgAuth' }, { name: 'B', type: 'PROHIBITED', group: 'bgAuth' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.bgAuthReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'P', type: 'PROHIBITED', group: 'bgProhibited' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'N1', type: 'CONDITIONAL', group: 'bgNotify' }, { name: 'N2', type: 'CONDITIONAL', group: 'bgNotify' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.bgNotifyReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'H1', type: 'REQ_AUTHORISATION', group: 'bgAuthHigh', lower: '50 m AGL' }, { name: 'H2', type: 'REQ_AUTHORISATION', group: 'bgAuthHigh', lower: '50 m AGL' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, ['Authorisation needed only above 50 m AGL']);
  r = sandbox('en', `return evalZoneStatus([{ name: 'H', type: 'REQ_AUTHORISATION', group: 'bgAuthHigh', lower: '<i>x</i>' }]);`);
  assert.ok(!r.reasons[0].includes('<i>'));
  r = sandbox('en', `return evalZoneStatus([{ name: 'ATC', type: 'CONDITIONAL', group: 'bgAtc' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, [I18N.en.bgAtcReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: 'N', type: 'CONDITIONAL', group: 'bgNotify' }, { name: 'A', type: 'PROHIBITED', group: 'bgAuth' }]);`);
  assert.equal(r.lvl, 'nogo');
  assert.deepEqual(r.reasons, [I18N.en.bgAuthReason, I18N.en.bgNotifyReason]);
  r = sandbox('en', `return evalZoneStatus([{ name: '<b>x</b>', type: 'TEMPORARY_INACTIVE', group: 'bgAuth', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.ok(!r.reasons[0].includes('<b>'));
  assert.match(r.reasons[0], /inactive/i);
  r = sandbox('en', `return evalZoneStatus([{ name: 'P', type: 'PROHIBITED', group: 'restricted' }]);`);
  assert.deepEqual(r.reasons, [I18N.en.zoneNoFly]);
});

function renderZonesHtml(zones, country = 'bg') {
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
    ${grab('renderZones')}
    renderZones(zones);
    return out['zones-body'].innerHTML;`)(I18N.en, zones);
}
test('renderZones: bg-Gruppen über bgZoneText, amtlicher Text maskiert; fi/is/ro unverändert', () => {
  const evil = '<script>x</script>';
  const base = { name: 'BG-1', type: 'PROHIBITED', lower: 'GND', upper: '120 m AGL', legal: 'CAA', legalUrl: '', desc: 'GELIEFERT' };
  let h = renderZonesHtml([{ ...base, group: 'bgAuth', official: evil }]);
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&#60;script&#62;x&#60;/script&#62;'));
  assert.ok(h.includes(I18N.en.bgOfficial));
  assert.ok(!h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'bgAtc' }]);
  assert.ok(h.includes(I18N.en.bgAtc));
  h = renderZonesHtml([{ ...base, group: 'bgAuth', inactive: true }]);
  assert.ok(h.includes('GELIEFERT'));
  h = renderZonesHtml([{ ...base, group: 'fiSensitive' }], 'fi');
  assert.ok(h.includes(I18N.en.fiSensitive));
  h = renderZonesHtml([{ ...base, group: 'isArea' }], 'is');
  assert.ok(h.includes(I18N.en.isArea));
  h = renderZonesHtml([{ ...base, group: 'ctr', contact: 'x' }], 'ro');
  assert.ok(!h.includes('T:bg'));
});

test('ed269OverlayFeature für bg: unverändert (alle Volumen ab Boden)', () => {
  const run = feature => new Function(`const COUNTRY = 'bg'; ${grab('ed269OverlayFeature')}; return ed269OverlayFeature(${JSON.stringify(feature)});`)();
  const f = { geometry: [{ lowerLimit: 50, uomDimensions: 'M', lowerVerticalReference: 'AGL' }] };
  assert.deepEqual(run(f), f);
});

test('Lokaler Fallback: upperText (BULATSA-Obergrenze) ersetzt die Obergrenze nur bei der Gruppe bgAtc', () => {
  assert.ok(/ext\.group === 'bgAtc' && ext\.upperText/.test(html));
});

test('bgNotice erscheint nur bei COUNTRY bg', () => {
  assert.ok(/COUNTRY === 'bg'\s*\n?\s*\? `<div class="ms-notam-hint">\$\{escapeHtml\(_t\('bgNotice'\)\)\}<\/div>`/.test(html));
  assert.ok(/\$\{isNoticeHtml\}\$\{bgNoticeHtml\}/.test(html));
});

test('Lokaler Fallback und renderZones reichen pointGeometry durch', () => {
  assert.ok(/if \(ext\.pointGeometry === true\) zone\.pointGeometry = true;/.test(html));
  const base = { name: 'BG-1', type: 'PROHIBITED', lower: 'GND', upper: '120 m AGL', legal: 'CAA', legalUrl: '', desc: 'GELIEFERT', group: 'bgAuth' };
  assert.ok(renderZonesHtml([{ ...base, pointGeometry: true }]).includes(I18N.en.bgPoint));
  assert.ok(!renderZonesHtml([base]).includes(I18N.en.bgPoint));
});
