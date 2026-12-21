// Liechtenstein im Client: nutzt den Schweizer BAZL-Adapter, eigene Ländertabellen.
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

test('Ländertabellen enthalten li', () => {
  assert.equal(table('COUNTRY_DEFAULT_LANG').li, 'de');
  assert.equal(table('COUNTRY_LANDMARK').li, 'Regierungsgebäude, Vaduz');
  assert.equal(table('COUNTRY_BBOX').li, '9.47,47.04,9.64,47.28');
  assert.equal(table('COUNTRY_CC').li, 'LI');
  assert.deepEqual(table('COUNTRY_NAMES').li, { de: 'Liechtenstein', en: 'Liechtenstein', fr: 'Liechtenstein', es: 'Liechtenstein', pl: 'Liechtenstein' });
  assert.deepEqual(table('COUNTRY_ZONE_SOURCES').li, [{ label: 'BAZL / geo.admin.ch', url: 'https://www.bazl.admin.ch/de/geografische-uas-gebiete' }]);
  assert.ok(/\{ c: 'li', flag: '🇱🇮' \}/.test(html));
  assert.ok(/host\.includes\('skycheck-li'\)[^\n]*return 'li'/.test(html));
  assert.equal(table('CONTEXT_COUNTRIES').li, undefined);
});

test('usesSwissZones: wahr für ch und li, falsch sonst', () => {
  const f = c => new Function(`const COUNTRY = ${JSON.stringify(c)}; ${grab('usesSwissZones')}; return usesSwissZones();`)();
  assert.equal(f('ch'), true);
  assert.equal(f('li'), true);
  assert.equal(f('de'), false);
  assert.equal(f('at'), false);
});

test('keine Länderprüfung auf ch außerhalb von usesSwissZones', () => {
  const rest = html.replace(grab('usesSwissZones'), '');
  assert.ok(!/COUNTRY\s*[!=]==\s*'ch'/.test(rest));
});

test('Verteiler li ruft fetchZonesCH', async () => {
  const r = await new Function(`
    const COUNTRY = 'li'; const _t = k => k; const console = { warn() {}, info() {} };
    const ZONE_LOOKUP_TIMEOUT_MS = 20000; const esEasa = () => false; const notamHits = () => [];
    const ED269_COUNTRIES = {}; const LIVE_NOTAM = {};
    const fetchZonesCH = async () => [{ name: 'Schloss Vaduz' }];
    ${grab('usesSwissZones')}
    ${grab('zoneDataUnavailable')}
    ${grab('fetchZones')}
    return fetchZones(47.14, 9.52, 100);`)();
  assert.deepEqual(r, [{ name: 'Schloss Vaduz' }]);
});
