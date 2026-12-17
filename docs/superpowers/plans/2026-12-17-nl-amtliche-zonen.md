# Niederlande auf die amtliche Zonendatei umstellen — Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** SkyCheck-NL liest die Geozonen aus einem wöchentlichen Snapshot der amtlichen ED-318-Datei des niederländischen Ministeriums statt aus der veralteten EASA-Ebene, mit Rot für jede Zone, die die offene Kategorie ausschließt.

**Architecture:** Die Niederlande werden sechstes Land der Snapshot-Strecke: `scripts/build-eu-zones.mjs` wandelt die amtliche Datei in das gemeinsame ED-269-Array (`data/uas-zones-nl.json`), die Function `zones-ed269` liefert es aus, der Client nutzt den gemeinsamen ED-269-Adapter. Rot/Gelb wird allein im Build-Skript über das Feld `restriction` entschieden.

**Tech Stack:** Node 20 (ES-Module im Skript, CommonJS in der Function), `node:test`, Single-File `skycheck.html`, GitHub Actions, Netlify Functions.

**Spec:** `docs/superpowers/specs/2026-12-17-nl-amtliche-zonen-design.md`

## Global Constraints

- Branch `feature/v120-nl-amtliche-zonen`. Nur lokale Commits. Kein Push, kein Merge, kein Tag.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- `APP_VER`, `sw.js`, README, `CLAUDE.md`, Wiki bleiben in Task 1–5 unberührt (Task 6, nur auf Ansage des Nutzers).
- Alle Tests: `node --test "tests/*.test.mjs"` — vor der Arbeit 460 grün; kein bestehender Test darf brechen.
- Nach jeder Änderung an `skycheck.html`: JS-Syntaxcheck
  `sed -n '/<script>$/,/<\/script>/p' skycheck.html | sed '1d;$d' > /tmp/check.js && node --check /tmp/check.js`
- Ausgabe für Schweden (`buildSeZones`) darf sich nicht ändern.
- Die amtliche Datei wird nicht eingecheckt. Download-Adresse (Stand 2026-12-17):
  `https://www.nieuwsienw.nl/api/documents/downloadfile?sectionid=178144&fileid=1864793&forcedownload=true`
- Ministeriumsseite: `https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart`
- Keine neuen Abhängigkeiten, keine Workflow-Artefakte, kein Actions-Cache.
- Code-Kommentare deutsch, wie im Bestand.

## Review Focus

1. Die Ministeriumsseite enthält keinen oder mehrere verschiedene Download-Links → der Wochenlauf schlägt fehl, der Snapshot bleibt unverändert (Task 1: `findNlDownloadUrl`).
2. Eine Zone verliert beim Säubern ihre Geometrie (Ring unter 4 Punkten, Kreis ohne Radius) → für NL Abbruch statt stillem Wegfall, sonst fehlt womöglich eine rote Zone (Task 1).
3. Ein Punkt auf der Grenze zwischen Zone 2A und Zone 3 (beide im 100-m-Suchradius) → Ampel rot (Task 3, Prüfung gegen den Snapshot).
4. UI-Sprache ohne eigenen Text (de, fr, es, pl) → englischer Zonentext, nie leer (Task 2).
5. Lokale Vorschau ohne Function → Overlay ohne Zone 4, Punktabfrage mit Zone 4 (Task 4).

---

## Dateien

| Datei | Änderung |
|---|---|
| `scripts/build-eu-zones.mjs` | Land `nl`, `findNlDownloadUrl`, Unterbefehl `nl-link` |
| `tests/fixtures/zones.mjs` | `NL_RAW` (kleine Eingabe im amtlichen Format) |
| `tests/build-eu-zones.test.mjs` | NL-Tests |
| `netlify/functions/zones-ed269.js`, `netlify.toml` | Land `nl`, Overlay ohne Volumen ab 120 m |
| `tests/zones-ed269.test.mjs` | NL-Tests |
| `data/uas-zones-nl.json`, `data/uas-zones-nl.version` | erster Snapshot |
| `tests/nl-snapshot.test.mjs` | Erfolgskriterien gegen den eingecheckten Snapshot |
| `skycheck.html` | NL auf ED-269-Adapter, alter Adapter raus, Quellenangaben |
| `tests/client-zone-status.test.mjs` | Client-Prüfungen |
| `.github/workflows/update-eu-zones.yml` | Schritt „Netherlands“ |

---

### Task 1: Build-Skript — Land `nl`

**Files:**
- Modify: `scripts/build-eu-zones.mjs`
- Modify: `tests/fixtures/zones.mjs` (Export `NL_RAW`)
- Test: `tests/build-eu-zones.test.mjs`

**Interfaces:**
- Produces: `buildZones('nl', rawText, { min?: number, now?: number })` → Array kanonischer Zonen. `now` in Millisekunden, Standard `Date.now()`.
- Produces: `export function findNlDownloadUrl(html: string): string` — wirft, wenn nicht genau eine Adresse gefunden wird.
- Produces: CLI `node scripts/build-eu-zones.mjs nl <eingabe.json> <ausgabe.json> [--min N]` und `node scripts/build-eu-zones.mjs nl-link <seite.html>` (gibt die Adresse auf stdout aus, Exit 1 bei Fehler).
- Zonenform (wie Schweden): `{ identifier: 'NL-<identifier>', country: 'NLD', name, type: 'COMMON', restriction, typeCode, message, zoneAuthority: [{ name, siteURL }], geometry: [Volumen], applicability, reason, extendedProperties: { localizedMessages: [{ language: 'nl-NL'|'en-GB', message }] } }`. Volumen wie `seEd318()`: `{ uomDimensions: 'M'|'FT', lowerLimit, lowerVerticalReference, upperLimit, upperVerticalReference, horizontalProjection }`.

**Festgelegte Werte:**

- `MIN_ZONES.nl = 500`.
- Bekannte Bedingungsformen (Vergleich nach Entfernen aller Leerzeichen, wörtlich):

  | Schlüssel | Form | offene Kategorie |
  |---|---|---|
  | `SPEC_AUTH` | `(UAS_CATEGORY=[SPECIFIC,CERTIFIED]ANDAUTHORIZED)` | ausgeschlossen |
  | `SPEC` | `UAS_CATEGORY=[SPECIFIC,CERTIFIED]` | ausgeschlossen |
  | `AUTH` | `AUTHORIZED` | nicht geregelt |
  | `OPEN_CLASS` | `(UAS_CATEGORY=[SPECIFIC,CERTIFIED]OR((UAS_CATEGORY=OPEN)AND(UAS_CLASS=[C0,C1,C2])))` | mit Auflage |
  | `SPECIAL` | `SPECIALOPERATION` | nicht geregelt |
  | `OPEN_OK` | `(UAS_CATEGORY=[OPEN,SPECIFIC,CERTIFIED]ANDAUTHORIZED)` | erlaubt |

- Einstufung je Zone, in dieser Reihenfolge: (1) amtlich `PROHIBITED` → `PROHIBITED`; (2) Untergrenze `Math.round(lower × (uom ft ? 0.3048 : 1)) >= 120` → amtlich; (3) Form `SPEC_AUTH` oder `SPEC` → `PROHIBITED`; (4) sonst amtlich (`REQ_AUTHORIZATION` → `REQ_AUTHORISATION`, über `normRestriction`).
- Abbruch (Error, Ausgabedatei unverändert): unbekannte Bedingungsform; unbekannter `type`; `lowerReference`/`upperReference` ungleich `AGL`; `uom` (ohne Groß-/Kleinschreibung) weder `m` noch `ft`; `lower`/`upper` keine endliche Zahl; `metadata` fehlt oder `validFrom`/`validTo` unlesbar; `validFrom > now + 24 h` (Meldung enthält „gilt noch nicht“); `validTo < now` (Meldung enthält „abgelaufen“); eine Zone verliert beim Säubern Geometrie (Zahl der Zonen nach `finish` kleiner als die Zahl der Features).
- Feste Sätze:
  - `NL_OPEN_OK.en` = `Open and Specific category flights are permitted here up to the upper limit of this zone without prior contact with air traffic control. Contact the police immediately in the event of loss of control over the unmanned aircraft.`
  - `NL_OPEN_OK.nl` = `Vluchten in de OPEN en SPECIFIC categorie zijn hier toegestaan tot de bovengrens van deze zone, zonder voorafgaand contact met de luchtverkeersleiding. Neem direct contact op met de politie bij verlies van controle over het onbemande luchtvaartuig.`
  - `NL_RED_NOTE.en` = `SkyCheck shows this zone in red because the open category is not permitted here. Official classification: conditional.`
  - `NL_RED_NOTE.nl` = `SkyCheck toont deze zone rood omdat de open categorie hier niet is toegestaan. Officiële classificatie: voorwaardelijk.`
- Textkorrektur: nur bei Form `OPEN_OK`. Passt der englische Text auf `/OPEN cat[^.]*not allowed/i` oder der niederländische auf `/OPEN cat[^.]*verboden/i`, werden beide Texte durch `NL_OPEN_OK` ersetzt.
- Umstufungshinweis: nur bei Zonen, die durch Regel (3) rot werden; an beide Texte mit einem Leerzeichen angehängt.
- `message` = englischer Text (nach Korrektur/Hinweis); `localizedMessages` enthält beide Sprachen.
- `name` = Text des ersten `name`-Eintrags; `typeCode` = `reason[0]`.
- `zoneAuthority[0].name` = Text des ersten amtlichen Namens-Eintrags; `siteURL` = amtliche `siteURL`, falls sie mit `https://` beginnt, sonst die Ministeriumsseite.
- Gedenktag: Name passt auf `/Dodenherdenking 4 mei/i` → `applicability` = drei Fenster `{ startDateTime: '<J>-05-03T22:00:00Z', endDateTime: '<J>-05-04T22:00:00Z', permanent: 'NO' }` für das erste Jahr J, dessen Ende nach `now` liegt, und die zwei Folgejahre. Alle anderen Zonen: `seApplicability(limitedApplicability)`.
- Reihenfolge der Ausgabe: stabil, Zonen mit `restriction !== 'PROHIBITED'` zuerst.
- `findNlDownloadUrl`: sucht alle Vorkommen von `https://www.nieuwsienw.nl/api/documents/downloadfile?` bis zum nächsten Anführungszeichen, wandelt `&amp;` in `&`, entfernt Doppelte; genau eine Adresse → Rückgabe, sonst Error.
- Gemeinsamer Helfer: der Teil von `seEd318()`, der aus `geometry` (Kreis/Polygon plus `layer`) die Volumen baut, wird als eigene Funktion herausgezogen und von Schweden und den Niederlanden genutzt. Die NL-Prüfungen (Bezug, Einheit) liegen nicht in diesem Helfer.

**Fixture `NL_RAW`** (JSON-String, `FeatureCollection` mit `metadata.validFrom` `2026-11-26T00:00:00Z`, `validTo` `2027-12-31T23:59:59Z`; alle Zonen `limitedApplicability` mit einem Fenster 2024-01-01 bis 2099-12-31; Texte `message` je `nl-NL` und `en-GB`):

| identifier | Name | type | Bedingung | Geometrie / Höhe | Text (en) |
|---|---|---|---|---|---|
| `7.108` | CTR Zone 1 Schiphol | CONDITIONAL | SPEC_AUTH | Polygon um 4.76/52.31, 0–120 m | Category Open prohibited. |
| `7.109` | CTR Zone 2A Schiphol | CONDITIONAL | SPEC_AUTH | Polygon um 4.86/52.30, 0–45 m | Category Open prohibited. |
| `7.110` | CTR Zone 2B Schiphol | CONDITIONAL | SPEC_AUTH | dieselbe Fläche, 45–120 m | Category open prohibited. |
| `7.111` | CTR Zone 3 Schiphol | CONDITIONAL | OPEN_OK | Polygon um 4.90/52.40, 0–120 m | Flights in the OPEN cat. are not allowed in SPEC cat. a privilege on the OA is required |
| `7.93` | CTR Zone 3 Groningen | CONDITIONAL | OPEN_OK | Polygon um 6.57/53.22, 0–120 m | Contact the police immediately in the event of loss of control over the unmanned aircraft |
| `7.112` | CTR Zone 4 Schiphol | CONDITIONAL | SPEC_AUTH | großes Polygon über alle Schiphol-Flächen, 394–3000 ft | Category open prohibited. |
| `3.x` | Heliport | CONDITIONAL | SPEC | Point + Kreis 3000 m, 0–120 m | Flights in the OPEN category are not allowed here |
| `2.a` | Laagvliegroute 10 | CONDITIONAL | OPEN_CLASS | Polygon, 0–120 m | OPEN A1/2 are allowed up to a max height of 30m |
| `7.31` | Defensie oefengebied | REQ_AUTHORIZATION | AUTH | Polygon, 0–2000 ft | All flights are prohibited unless permission is granted |
| `7.28` | Verboden gebied EHP25 | PROHIBITED | SPECIAL | Polygon, 0–5500 ft | All flights are prohibited here |
| `7.82` | Verboden gebied tijdens Dodenherdenking 4 mei EHTSA 16 (Amsterdam/Dam) | PROHIBITED | SPECIAL | Point 4.8932/52.3731 + Kreis 3704 m, 0–5500 ft, Fenster mit `schedule: []` | Flights in the OPEN category are not allowed here |

Der niederländische Text von `7.111` lautet `OPEN cat. vluchten zijn hier verboden SPEC cat. vluchten vereisen een privilege op de exploitatievergunning`. `zoneAuthority` bei `7.108`: ILT mit `siteURL` `https://e-loket.ilent.nl/x`; bei `3.x`: Ministerium ohne `siteURL`.

- [ ] **Step 1: Fixture `NL_RAW` anlegen und die Tests schreiben** (alle mit `{ min: 1, now: Date.parse('2026-12-17T12:00:00Z') }`, sofern nicht anders genannt)

```js
const NOW = Date.parse('2026-12-17T12:00:00Z');
const nl = (opts = {}) => buildZones('nl', NL_RAW, { min: 1, now: NOW, ...opts });
const by = (zs, id) => zs.find(z => z.identifier === id);

test('NL: Einstufung nach der Bedingung', () => {
  const z = nl();
  assert.equal(z.length, 11);
  for (const id of ['NL-7.108', 'NL-7.109', 'NL-7.110', 'NL-3.x', 'NL-7.28', 'NL-7.82']) assert.equal(by(z, id).restriction, 'PROHIBITED', id);
  for (const id of ['NL-7.111', 'NL-7.93', 'NL-7.112', 'NL-2.a']) assert.equal(by(z, id).restriction, 'CONDITIONAL', id);
  assert.equal(by(z, 'NL-7.31').restriction, 'REQ_AUTHORISATION');
});
test('NL: rote Zonen stehen am Ende', () => {
  const r = nl().map(z => z.restriction === 'PROHIBITED');
  assert.equal(r.indexOf(true), r.lastIndexOf(false) + 1);
});
test('NL: Höhenband und Kreis', () => {
  const z = nl();
  assert.deepEqual([by(z, 'NL-7.110').geometry[0].lowerLimit, by(z, 'NL-7.110').geometry[0].upperLimit, by(z, 'NL-7.110').geometry[0].uomDimensions], [45, 120, 'M']);
  assert.equal(by(z, 'NL-7.112').geometry[0].uomDimensions, 'FT');
  assert.deepEqual(by(z, 'NL-3.x').geometry[0].horizontalProjection, { type: 'Circle', center: [/* Fixture-Koordinaten, 5 Stellen */], radius: 3000 });
});
test('NL: widersprüchlicher Zone-3-Text wird ersetzt, passender bleibt', () => {
  const z = nl();
  assert.match(by(z, 'NL-7.111').message, /^Open and Specific category flights are permitted here/);
  assert.match(by(z, 'NL-7.111').extendedProperties.localizedMessages.find(m => m.language === 'nl-NL').message, /^Vluchten in de OPEN en SPECIFIC categorie zijn hier toegestaan/);
  assert.match(by(z, 'NL-7.93').message, /^Contact the police immediately/);
});
test('NL: Umstufungshinweis nur bei Regel-3-Zonen', () => {
  const z = nl();
  assert.match(by(z, 'NL-7.108').message, /SkyCheck shows this zone in red .* Official classification: conditional\.$/);
  assert.doesNotMatch(by(z, 'NL-7.28').message, /SkyCheck/);
  assert.doesNotMatch(by(z, 'NL-7.112').message, /SkyCheck/);
});
test('NL: Behörde und Rechtslink', () => {
  const z = nl();
  assert.equal(by(z, 'NL-7.108').zoneAuthority[0].siteURL, 'https://e-loket.ilent.nl/x');
  assert.equal(by(z, 'NL-3.x').zoneAuthority[0].siteURL, 'https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart');
  assert.equal(typeof by(z, 'NL-3.x').zoneAuthority[0].name, 'string');
});
test('NL: Gedenktag bekommt drei Jahresfenster', () => {
  assert.deepEqual(by(nl(), 'NL-7.82').applicability.map(a => [a.startDateTime, a.endDateTime, a.permanent]), [
    ['2027-05-03T22:00:00Z', '2027-05-04T22:00:00Z', 'NO'], ['2028-05-03T22:00:00Z', '2028-05-04T22:00:00Z', 'NO'], ['2029-05-03T22:00:00Z', '2029-05-04T22:00:00Z', 'NO']]);
  const during = nl({ now: Date.parse('2027-05-04T10:00:00Z') });
  assert.equal(by(during, 'NL-7.82').applicability[0].startDateTime, '2027-05-03T22:00:00Z');
  const after = nl({ now: Date.parse('2027-05-04T22:00:01Z') });
  assert.equal(by(after, 'NL-7.82').applicability[0].startDateTime, '2028-05-03T22:00:00Z');
});
test('NL: Dauerzonen behalten ihr amtliches Fenster', () => {
  assert.equal(by(nl(), 'NL-7.108').applicability[0].endDateTime.slice(0, 4), '2099');
});
```

Abbruch-Tests (je `assert.throws` mit Meldungs-Regex), Eingabe jeweils eine veränderte Kopie von `JSON.parse(NL_RAW)`:
`restrictionConditions: 'UAS_CATEGORY=[OPEN]'` → `/unbekannte Bedingung/`; Bedingung mit zusätzlichen Leerzeichen → kein Abbruch; `type: 'FOO'` → `/unbekannte Einstufung/`; `layer.lowerReference: 'AMSL'` → `/Höhenbezug/`; `layer.uom: 'km'` → `/Einheit/`; `layer.uom: 'FT'` → kein Abbruch; `metadata.validFrom: '2026-12-19T12:00:01Z'` → `/gilt noch nicht/`; `validFrom: '2026-12-18T11:00:00Z'` → kein Abbruch; `metadata.validTo: '2026-12-01T00:00:00Z'` → `/abgelaufen/`; `metadata` gelöscht → `/metadata/`; ein Polygon mit nur zwei Punkten → `/Geometrie/`; ohne `min`-Option → `/zu wenige Zonen/`.

`findNlDownloadUrl`: Seite mit einem Link (`&amp;` im `href`) → Adresse mit `&`; derselbe Link zweimal → dieselbe Adresse; zwei verschiedene `fileid` → Error `/genau ein/`; kein Link → Error `/genau ein/`.

CLI: `nl-link` auf einer Temp-Datei gibt die Adresse aus; `nl` schreibt Ausgabe und `.version`.

Schweden: `assert.deepEqual(buildSeZones(SE_RAW, { min: 1 }), <Ergebnis vor dem Umbau>)` — das Ergebnis vor dem Umbau in Step 2 als JSON festhalten (einmalig mit dem unveränderten Skript erzeugen und als Konstante `SE_EXPECTED_HASH` = SHA-256 des `JSON.stringify` in den Test schreiben).

- [ ] **Step 2: Tests laufen lassen** — `node --test tests/build-eu-zones.test.mjs` → die neuen NL-Tests schlagen fehl („unbekanntes Land: nl“), der Schweden-Hash-Test ist grün.
- [ ] **Step 3: `nl` in `scripts/build-eu-zones.mjs` umsetzen** (Signaturen und Werte oben; Kopfkommentar und Usage-Zeile um `nl` und `nl-link` ergänzen).
- [ ] **Step 4: Tests laufen lassen** — `node --test "tests/*.test.mjs"` → alles grün.
- [ ] **Step 5: Commit** — `git add scripts/build-eu-zones.mjs tests/fixtures/zones.mjs tests/build-eu-zones.test.mjs && git commit -m "feat(nl): Build-Skript liest die amtliche ED-318-Datei der Niederlande"`

---

### Task 2: Function `zones-ed269` — Land `nl`

**Files:**
- Modify: `netlify/functions/zones-ed269.js`, `netlify.toml`
- Test: `tests/zones-ed269.test.mjs`

**Interfaces:**
- Consumes: `buildZones('nl', NL_RAW, { min: 1, now })` aus Task 1 (im Test-`before` nach `uas-zones-nl.json` schreiben).
- Produces: `?country=nl` in Punktabfrage und `?all=1`. In `all=1` fehlen für `nl` Volumen mit Untergrenze ab 120 m; eine Zone ohne verbleibendes Volumen fehlt ganz.

**Festgelegte Werte:**
- `COUNTRIES.nl = 'NL'`; `netlify.toml` `included_files` der Function um `"data/uas-zones-nl.json"`.
- `const HIDE_HIGH_IN_OVERLAY = { nl: 1 };` und `function lowerLimitM(volume)` → `Math.round(lowerLimit × (uomDimensions === 'FT' ? 0.3048 : 1))`, fehlende Untergrenze = 0. Schwelle `>= 120`.
- Kopfkommentar der Datei um die Niederlande (Ministerie van IenW, CC0) ergänzen.

- [ ] **Step 1: Tests schreiben** (Uhr über `fn._test.setNow(Date.parse('2026-12-17T12:00:00Z'))`)

```js
test('NL: Punkt in Zone 1 liefert rote Zone und Zone 4', async () => {
  const r = await call({ country: 'nl', lat: '<Punkt in 7.108>', lon: '…', radius: '100' });
  assert.equal(r.status, 200);
  const z1 = r.body.zones.find(z => z.name === 'CTR Zone 1 Schiphol');
  assert.equal(z1.type, 'PROHIBITED'); assert.equal(z1.color, '#ef4444');
  assert.equal(z1.upper, '120 m AGL'); assert.equal(z1.lower, 'GND');
  assert.ok(r.body.zones.some(z => z.name === 'CTR Zone 4 Schiphol' && z.type === 'CONDITIONAL'));
});
test('NL: Zone 2 liefert 2A und 2B mit ihren Höhenbändern', …);       // 2B: lower '45 m AGL', upper '120 m AGL'
test('NL: Zone 3 ist bedingt und trägt den korrigierten Text', …);    // desc beginnt mit 'Open and Specific'
test('NL: Sprache ohne eigenen Text fällt auf Englisch', …);          // lang=de und lang=pl → desc wie lang=en, nicht leer; lang=nl → niederländischer Text
test('NL: Gedenktag-Gebiet ist außerhalb des 4. Mai inaktiv, am 4. Mai rot', …); // Punkt 52.3731/4.8932: inactive true, type TEMPORARY_INACTIVE, desc beginnt 'Not yet active — starts 2027-05-03 22:00 UTC'; setNow('2027-05-03T10:00:00Z') → type PROHIBITED, kein inactive
test('NL: all=1 enthält Zone 4 nicht, die übrigen schon', …);         // 10 Zonen, kein Name 'CTR Zone 4 Schiphol'
test('all=1 anderer Länder bleibt vollständig', …);                   // se: Zahl der Zonen wie vor der Änderung
```

- [ ] **Step 2: Tests laufen lassen** — `node --test tests/zones-ed269.test.mjs` → NL-Tests schlagen fehl (400 „Unknown country“).
- [ ] **Step 3: Function und `netlify.toml` ändern.**
- [ ] **Step 4:** `node --test "tests/*.test.mjs"` → alles grün.
- [ ] **Step 5: Commit** — `git commit -m "feat(nl): zones-ed269 liefert die Niederlande, Overlay ohne Zonen ab 120 m"`

---

### Task 3: Erster Snapshot und Prüfung der Erfolgskriterien

**Files:**
- Create: `data/uas-zones-nl.json`, `data/uas-zones-nl.version`, `tests/nl-snapshot.test.mjs`

**Interfaces:**
- Consumes: CLI aus Task 1, Function aus Task 2.

- [ ] **Step 1: Amtliche Datei laden und Snapshot bauen**

```bash
T=$(mktemp -d)
curl -fsSL --max-time 120 -o "$T/page.html" "https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart"
url=$(node scripts/build-eu-zones.mjs nl-link "$T/page.html")
curl -fsSL --max-time 180 -o "$T/nl.json" "$url"
node scripts/build-eu-zones.mjs nl "$T/nl.json" data/uas-zones-nl.json
```

Erwartet: `nl: 761 Zonen → data/uas-zones-nl.json`. Weicht die Zahl ab oder bricht der Bau ab: nicht umgehen, sondern mit der genauen Meldung zurückmelden (Status BLOCKED).

- [ ] **Step 2: Test `tests/nl-snapshot.test.mjs` schreiben** — lädt die Function mit `SKYCHECK_DATA_DIR` = `data/`, Uhr `2026-12-17T12:00:00Z`, Suchradius 100. Hilfsfunktion `lvl(zones)`: `'nogo'`, wenn eine nicht inaktive Zone `type === 'PROHIBITED'` hat, sonst `'warn'` bei mindestens einer Zone, sonst `'go'`.

| Punkt | lat | lon | erwartete Namen (enthalten) | `lvl` |
|---|---|---|---|---|
| Flughafen Schiphol | 52.3086 | 4.7634 | `CTR Zone 1 Schiphol`, `CTR Zone 4 Schiphol` | nogo |
| Amstelveen | 52.30 | 4.86 | `CTR Zone 2A Schiphol`, `CTR Zone 2B Schiphol` | nogo |
| Amsterdam Noord | 52.401 | 4.895 | `CTR Zone 3 Schiphol` | warn |
| Amsterdam Dam | 52.3731 | 4.8932 | `CTR Zone 3 Schiphol`, ein Gedenktag-Gebiet mit `inactive: true` | warn |
| Flughafen Rotterdam | 51.9569 | 4.4379 | `CTR Zone 1 Rotterdam` | nogo |
| Rotterdam Zentrum | 51.9225 | 4.4792 | `CTR Zone 2A Rotterdam`, `CTR Zone 2B Rotterdam` | nogo |
| Delft | 52.011 | 4.357 | `CTR Zone 3 Rotterdam` | warn |
| Amsterdam IJburg | 52.355 | 4.97 | keine Zone | go |

Dazu: Amsterdam Dam mit Uhr `2027-05-04T10:00:00Z` → nogo. Jede Zone, deren Name `CTR Zone 3` enthält (im ganzen Snapshot, direkt aus der Datei gelesen): `restriction === 'CONDITIONAL'` und `message` enthält nicht `not allowed`. Grenzfall: einen Punkt auf dem Rand zwischen Zone 2A und Zone 3 Schiphol aus dem Snapshot bestimmen (erster Eckpunkt des Außenrings von `NL-7.109`), Abfrage dort → nogo. Zählung im Snapshot: 761 Zonen, 674 mit `restriction === 'PROHIBITED'`.

- [ ] **Step 3:** `node --test "tests/*.test.mjs"` → alles grün. Größe von `data/uas-zones-nl.json` notieren.
- [ ] **Step 4: Commit** — `git add data/uas-zones-nl.json data/uas-zones-nl.version tests/nl-snapshot.test.mjs && git commit -m "data(nl): erster Snapshot der amtlichen Zonendatei (Stand 2026-11-26)"`

---

### Task 4: Client `skycheck.html`

**Files:**
- Modify: `skycheck.html`
- Test: `tests/client-zone-status.test.mjs`

**Interfaces:**
- Consumes: Function `?country=nl` (Task 2), `data/uas-zones-nl.json` (Task 3).

**Änderungen (Anker per `grep -n` suchen, jeweils genau ein Treffer):**
- `const ED269_COUNTRIES = { lu: 1, no: 1, ee: 1, se: 1, be: 1 };` → um `nl: 1` ergänzen; den Kommentar darüber um die Niederlande.
- Entfernen: `const NL_LAYER = …`, der Block `// --- Niederlande (EASA, ED-318) ---` mit `_mapNL`, `fetchZonesNL`, `fetchAllZonesNL`; in `fetchZones` die Zeile `if (COUNTRY === 'nl') return fetchZonesNL(…)`; in `ensureAllZones` die Zeile `else if (COUNTRY === 'nl') p = fetchAllZonesNL();`.
- Karten-Attribution: `if (esEasa() || COUNTRY === 'nl' || COUNTRY === 'pt')` → ohne `COUNTRY === 'nl'`.
- `COUNTRY_ZONE_SOURCES.nl` → `[{ label: 'Ministerie van IenW (CC0)', url: 'https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart' }]`.
- `ZONE_ATTRIBUTION` um `nl: '© Ministerie van Infrastructuur en Waterstaat (CC0)'`.
- Lokaler Fallback in `fetchAllZonesEd269`: für `COUNTRY === 'nl'` vor dem Normalisieren Volumen mit Untergrenze ab 120 m weglassen (gleiche Rundung wie `lowerLimitM` der Function), Zonen ohne verbleibendes Volumen weglassen. Dafür eine kleine Funktion `ed269OverlayFeature(feature)` → Feature (ggf. mit gekürzter `geometry`) oder `null`; für andere Länder gibt sie das Feature unverändert zurück. Der Punkt-Fallback bleibt unverändert.
- Prüfen, ob `_ieAuthority` und `_esZoneColor` nach dem Entfernen noch genutzt werden (IE/PT/ES nutzen sie) — nichts weiter löschen.

- [ ] **Step 1: Tests schreiben**

```js
test('NL nutzt den ED-269-Adapter, der EASA-Adapter ist entfernt', () => {
  assert.match(html, /const ED269_COUNTRIES = \{[^}]*\bnl: 1/);
  for (const s of ['NL_LAYER', 'fetchZonesNL', 'fetchAllZonesNL', '_mapNL', 'Netherlands_ED318']) assert.ok(!html.includes(s), s);
});
test('NL: Quellenangaben nennen das Ministerium', () => {
  assert.match(html, /nl: \[\{ label: 'Ministerie van IenW \(CC0\)'/);
  assert.match(html, /nl: '© Ministerie van Infrastructuur en Waterstaat \(CC0\)'/);
});
test('ed269OverlayFeature: NL lässt Volumen ab 120 m weg, andere Länder nicht', () => {
  // grab('ed269OverlayFeature') mit COUNTRY = 'nl' bzw. 'se' im Sandbox-Vorspann
  // Feature mit [0–120 m, 394–3000 ft] → ein Volumen; nur [394–3000 ft] → null; 393 ft → bleibt; COUNTRY 'se' → unverändert
});
```

- [ ] **Step 2:** Tests laufen lassen → schlagen fehl.
- [ ] **Step 3:** Änderungen vornehmen, JS-Syntaxcheck (Global Constraints).
- [ ] **Step 4:** `node --test "tests/*.test.mjs"` → alles grün. `grep -n "'nl'" skycheck.html` zeigt keinen Zweig mehr auf den alten Adapter.
- [ ] **Step 5: Commit** — `git commit -m "feat(nl): Client liest die Niederlande über den ED-269-Adapter"`

---

### Task 5: Workflow `update-eu-zones.yml`

**Files:**
- Modify: `.github/workflows/update-eu-zones.yml`

**Änderungen:**
- `name:` und Kopfkommentar um die Niederlande (Ministerie van IenW) ergänzen; „alle fünf Länder“ → „alle sechs Länder“.
- `workflow_dispatch`-Auswahl um `'nl'`; Plan-Schritt um `nl` (Variable, `case`-Zweige `all`, `nl`, `scheduled`, `GITHUB_OUTPUT`, Echo).
- Neuer Schritt nach „Belgium“:

```yaml
      - name: Netherlands
        id: nl
        if: steps.plan.outputs.nl == 'true'
        continue-on-error: true
        timeout-minutes: 4
        run: |
          set -euo pipefail
          # Die Datei-Nummer in der Download-Adresse wechselt mit jeder Fassung; die aktuelle
          # Adresse steht auf der Themenseite des Ministeriums (genau ein Link, sonst Abbruch).
          curl -fsSL --retry 2 --max-time 60 -A "$UA" -o "$RUNNER_TEMP/nl.html" "https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart"
          url=$(node scripts/build-eu-zones.mjs nl-link "$RUNNER_TEMP/nl.html")
          echo "Datei: $url"
          curl -fsSL --retry 2 --max-time 180 -A "$UA" -o "$RUNNER_TEMP/nl.json" "$url"
          node scripts/build-eu-zones.mjs nl "$RUNNER_TEMP/nl.json" data/uas-zones-nl.json
```

- Commit-Schritt: `git add` um `data/uas-zones-nl.json data/uas-zones-nl.version`.
- Schluss-Prüfung: Bedingung und Meldung um `steps.nl.outcome`.

- [ ] **Step 1:** Änderungen vornehmen.
- [ ] **Step 2: Prüfen** — `python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/update-eu-zones.yml'))"` ohne Fehler (falls `yaml` fehlt: `ruby -ryaml -e "YAML.load_file('.github/workflows/update-eu-zones.yml')"`); `grep -c "nl" .github/workflows/update-eu-zones.yml` zeigt Treffer in Auswahl, Plan, Schritt, Commit, Schluss-Prüfung; kein `upload-artifact`, kein `cache`.
- [ ] **Step 3: Den Schritt lokal nachstellen** — die vier Befehle des Schritts mit `RUNNER_TEMP=$(mktemp -d)` und einer Ausgabe nach `$RUNNER_TEMP/out.json` (nicht nach `data/`) ausführen; erwartet `nl: 761 Zonen`, und `out.json` ist bytegleich mit `data/uas-zones-nl.json` (`cmp`).
- [ ] **Step 4: Commit** — `git commit -m "ci(nl): wöchentliches Update der niederländischen Zonen"`

---

### Task 6: Release — NUR auf ausdrückliche Ansage des Nutzers („push v120“)

Nicht Teil der Umsetzung. Enthält: `APP_VER = '26.12.120.0'` und `sw.js`-Cache; `CLAUDE.md` (Aktuell, History, Anker-Map, Function-Liste, `netlify.toml`-Routing); README (alle Sprachfassungen); Wiki (`SkyCheck.md`, Changelog, Architektur, Log, Index); `docs/ROADMAP.md`; Sichtprüfung im Browser (schmal, breit, Desktop, Karte normal und Vollbild); Merge `--no-ff` nach `master`, Tag `v26.12.120.0`, Push; Netlify-Verifikation; erster manueller Lauf des Workflows für `nl`.
