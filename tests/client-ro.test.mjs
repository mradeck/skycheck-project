// Rumänien im Client: Ländertabellen, Gruppen-Texte, Ampel-Gründe, fester Hinweis.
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
// I18N-Tabelle (Literal) herausziehen.
const I18N = (() => {
  const start = html.indexOf('const I18N = {');
  let depth = 0;
  for (let k = html.indexOf('{', start); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return new Function(`return (${html.slice(html.indexOf('{', start), k + 1)});`)();
  }
})();
const LANGS = ['de', 'en', 'fr', 'es', 'pl'];
const CONTACT = 'ROMATSA +40257 255 706 twr.arad@romatsa.ro';

test('Ländertabellen enthalten ro', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').ro, 'en');
  assert.equal(table('COUNTRY_LANDMARK').ro, 'Palatul Parlamentului, București');
  assert.equal(table('COUNTRY_BBOX').ro, '20.2,43.5,29.8,48.3');
  assert.equal(table('COUNTRY_CC').ro, 'RO');
  assert.deepEqual(table('COUNTRY_NAMES').ro, { de: 'Rumänien', en: 'Romania', fr: 'Roumanie', es: 'Rumanía', pl: 'Rumunia' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').ro, [{ label: 'ROMATSA', url: 'https://flightplan.romatsa.ro/init/drones' }]);
  assert.equal(table('ZONE_ATTRIBUTION').ro, '© ROMATSA');
  assert.ok(/const ED269_COUNTRIES = \{[^}]*\bro: 1/.test(html));
  assert.ok(/const OVERLAY_ALL = \{[^}]*\bro: 1/.test(html));
  assert.ok(/\{ c: 'ro', flag: '🇷🇴' \}/.test(html));
  assert.ok(/host\.includes\('skycheck-ro'\)[^\n]*return 'ro'/.test(html));
});

test('i18n: Schlüssel in allen fünf Sprachen, „approval“ statt Anmeldung', () => {
  for (const lang of LANGS) {
    const t = I18N[lang];
    for (const k of ['roCtr', 'roNotam', 'roRestricted', 'roNoAccess']) {
      assert.equal(typeof t[k], 'function', `${lang}.${k}`);
      for (const c of [CONTACT, '']) {
        const s = t[k](c);
        assert.ok(s.length > 5);
        if (c) assert.ok(s.includes(c), `${lang}.${k} setzt Kontakt ein`);
        assert.ok(!/anmeld|notification|notification|notificaci|notyfikac|notifi/i.test(s), `${lang}.${k}: ${s}`);
      }
    }
    for (const k of ['roCtrReason', 'roNotamReason', 'roNotice']) assert.equal(typeof t[k], 'string', `${lang}.${k}`);
    assert.ok(/AACR/.test(t.roNotice) && /ROMATSA/.test(t.roNotice), `${lang}.roNotice nennt AACR und ROMATSA`);
    assert.ok(!/anmeld|notification/i.test(t.roNotice));
  }
  assert.equal(I18N.en.roCtr(CONTACT), `Airport control zone. A flight needs prior approval from the tower: ${CONTACT}`);
  assert.equal(I18N.en.roNotam(CONTACT), `Military zone. Approval is needed only while the zone is activated by NOTAM. Contact: ${CONTACT}`);
  assert.equal(I18N.en.roRestricted(CONTACT), `Restricted zone. A flight needs prior approval from: ${CONTACT}`);
  assert.equal(I18N.en.roNoAccess(CONTACT), `No access. ${CONTACT}`);
  assert.equal(I18N.en.roRestricted(''), 'Restricted zone. A flight needs prior approval.');
  assert.equal(I18N.en.roCtrReason, 'Airport control zone — tower approval needed');
  assert.equal(I18N.en.roNotamReason, 'Military zone — closed only when activated by NOTAM');
  assert.equal(I18N.en.roNotice, 'Zones here need prior approval from the body named in each zone (AACR); zones marked "only when activated by NOTAM" need it only while active. Zone data can be up to 7 days old; ROMATSA states no reuse licence. The ROMATSA map is authoritative.');
  for (const lang of LANGS) assert.match(I18N[lang].roCtr(CONTACT), /./);
});

const STUBS = lang => `
  const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const isCtrZone = () => false;
`;
function sandbox(lang, body) {
  return new Function('TABLE', `${STUBS(lang)}
    ${grab('roZoneText')}
    ${grab('evalZoneStatus')}
    ${body}`)(I18N[lang]);
}

test('roZoneText: je Gruppe Beschreibung mit Kontakt, in jeder Sprache', () => {
  for (const lang of LANGS) {
    for (const g of ['ctr', 'notam', 'restricted', 'noaccess']) {
      const r = sandbox(lang, `return roZoneText({ group: '${g}', contact: ${JSON.stringify(CONTACT)} });`);
      assert.ok(r.desc.includes(CONTACT), `${lang}/${g}`);
      assert.ok(!/anmeld|notification/i.test(r.desc));
    }
  }
  assert.equal(sandbox('en', `return roZoneText({ group: 'restricted' }).desc;`), 'Restricted zone. A flight needs prior approval.');
  assert.equal(sandbox('en', `return roZoneText({ group: 'ctr', contact: ' x ' }).reason;`), 'Airport control zone — tower approval needed');
  assert.equal(sandbox('en', `return roZoneText({ group: 'restricted' }).reason;`), '');
  assert.deepEqual(sandbox('en', `return roZoneText({});`), { desc: '', reason: '' });
});

test('evalZoneStatus: ctr → warn mit Grund, notam → warn, restricted/noaccess → nogo', () => {
  const ev = (g, extra = '') => sandbox('en', `return evalZoneStatus([{ name: 'RZ 1001', type: '${g === 'ctr' ? 'REQ_AUTHORISATION' : g === 'notam' ? 'CONDITIONAL' : 'PROHIBITED'}', group: '${g}' ${extra}}]);`);
  let r = ev('ctr');
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, ['Airport control zone — tower approval needed · RZ 1001']);
  r = ev('notam');
  assert.equal(r.lvl, 'warn');
  assert.deepEqual(r.reasons, ['Military zone — closed only when activated by NOTAM · RZ 1001']);
  assert.equal(ev('restricted').lvl, 'nogo');
  assert.equal(ev('noaccess').lvl, 'nogo');
  // Kennung wird maskiert
  r = sandbox('en', `return evalZoneStatus([{ name: '<b>x</b>', type: 'REQ_AUTHORISATION', group: 'ctr' }]);`);
  assert.ok(!r.reasons[0].includes('<b>'));
  // inaktiv bleibt gelb mit „inaktiv“-Grund, Gruppe ändert nichts
  r = sandbox('en', `return evalZoneStatus([{ name: 'RZ 5', type: 'TEMPORARY_INACTIVE', group: 'notam', inactive: true }]);`);
  assert.equal(r.lvl, 'warn');
  assert.match(r.reasons[0], /zoneInactive|inactive/i);
  // Rot schlägt Gelb
  r = sandbox('en', `return evalZoneStatus([{ name: 'A', type: 'REQ_AUTHORISATION', group: 'ctr' }, { name: 'B', type: 'PROHIBITED', group: 'restricted' }]);`);
  assert.equal(r.lvl, 'nogo');
});

test('evalZoneStatus: gemischte Liste ctr + restricted → nogo, Rot-Grund vor Gelb-Grund', () => {
  const r = sandbox('en', `return evalZoneStatus([
    { name: 'A', type: 'REQ_AUTHORISATION', group: 'ctr' },
    { name: 'B', type: 'PROHIBITED', group: 'restricted' }]);`);
  assert.equal(r.lvl, 'nogo');
  const red = r.reasons.findIndex(x => !x.includes('Airport control zone'));   // allgemeiner Rot-Grund
  const yellow = r.reasons.findIndex(x => x.includes('Airport control zone'));
  assert.ok(red >= 0 && yellow >= 0, JSON.stringify(r.reasons));
  assert.ok(red < yellow, JSON.stringify(r.reasons));
});

test('evalZoneStatus: unbekannte group → warn, kein Absturz', () => {
  const r = sandbox('en', `return evalZoneStatus([{ name: 'Z', type: 'REQ_AUTHORISATION', group: 'foo' }]);`);
  assert.equal(r.lvl, 'warn');
  assert.ok(Array.isArray(r.reasons) && r.reasons.length >= 1);
});

test('renderZones: Kontakt mit HTML-Zeichen erscheint nur maskiert; inaktiv behält gelieferten Text', () => {
  const evil = '<script>x</script>';
  const run = zones => new Function('TABLE', 'zones', `
    const _t = k => (TABLE[k] !== undefined ? TABLE[k] : 'T:' + k);
    const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const out = {}; const $ = id => (out[id] = out[id] || { textContent: '', innerHTML: '', className: '' });
    let lastZones = null;
    const COUNTRY = 'ro'; const COUNTRY_ZONE_SOURCES = { de: [{ url: 'u', label: 'l' }] };
    const renderBeNotice = () => {}; const ctrHeightHtml = () => ''; const safeHexColor = (c, d) => d;
    const getLegalLink = () => 'https://x.example/';
    ${grab('roZoneText')}
    ${grab('renderZones')}
    renderZones(zones);
    return out['zones-body'].innerHTML;`)(I18N.en, zones);
  const base = { name: 'RZ 1', type: 'REQ_AUTHORISATION', lower: 'GND', upper: '120 m', legal: 'ROMATSA', legalUrl: '', desc: 'GELIEFERT' };
  const h = run([{ ...base, group: 'restricted', contact: evil }]);
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&#60;script&#62;x&#60;/script&#62;'));
  assert.ok(!h.includes('GELIEFERT'));
  const h2 = run([{ ...base, group: 'notam', inactive: true, contact: evil }]);
  assert.ok(h2.includes('GELIEFERT'));
  const h3 = run([{ ...base }]);   // ohne Gruppe (andere Länder)
  assert.ok(h3.includes('GELIEFERT'));
});

test('ed269OverlayFeature für ro: nur Volumen ab Boden (AGL, Untergrenze 0)', () => {
  const run = (country, feature) => new Function(`const COUNTRY = '${country}'; ${grab('ed269OverlayFeature')}; return ed269OverlayFeature(${JSON.stringify(feature)});`)();
  const vol = (lower, ref) => ({ lowerLimit: lower, lowerVerticalReference: ref });
  const f = { geometry: [vol(0, 'AGL'), vol(100, 'AGL'), vol(0, 'AMSL')] };
  assert.deepEqual(run('ro', f).geometry, [vol(0, 'AGL')]);
  assert.equal(run('ro', { geometry: [vol(50, 'AGL'), vol(0, 'AMSL')] }), null);
  assert.equal(run('ro', { geometry: [{ lowerLimit: '0', lowerVerticalReference: 'AGL' }] }).geometry.length, 1);
  assert.deepEqual(run('de', f), f);
});
