# Rumänien (`skycheck-ro`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rumänien als fünfzehnte Länder-Variante: amtliche ROMATSA-Zonen als Snapshot, Ampel nach vier Gruppen, NOTAM-Gebiete automatisch live.

**Architecture:** Snapshot-Land nach dem ED-269-Muster (`scripts/build-eu-zones.mjs` → `data/uas-zones-ro.json` → `netlify/functions/zones-ed269.js` → Client `fetchZonesEd269`). Neue Function `notam-ro` für die WFS-Ebene; der Client lädt sie für Länder mit `auto: true` innerhalb von `fetchZones`.

**Tech Stack:** Node (ESM-Skript, CommonJS-Functions), Single-File-Client `skycheck.html`, Tests `node --test "tests/*.test.mjs"`.

**Spec:** `docs/superpowers/specs/2026-12-21-rumaenien-design.md`

## Global Constraints

- Keine Versionsänderung (`APP_VER`, `sw.js`), keine README/CLAUDE.md/Wiki-Edits — das macht der Release-Schritt.
- `.env` nicht lesen. Keine Netzabrufe in Tests. Nichts pushen.
- Chiffrenliste (überall wörtlich): `ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-GCM-SHA256`. Zertifikatsprüfung nie abschalten.
- Gruppenregel (Kontaktfeld, ohne Groß-/Kleinschreibung, in dieser Reihenfolge): enthält `@romatsa.ro` → `ctr` / `REQ_AUTHORISATION`; enthält `activated by notam` → `notam` / `CONDITIONAL`; beginnt (nach Trim) mit `NO ACCESS` → `noaccess` / `PROHIBITED`; sonst `restricted` / `PROHIBITED`.
- Wort „approval“, nie „notification“, in jedem Zonentext.
- Fremdtext (Kontakt, NOTAM-Text, Kennung) wird im Client immer mit `escapeHtml` ausgegeben.
- NO/SE/BE verhalten sich unverändert (NOTAM nur auf Klick); alle vorhandenen Tests bleiben grün.
- Nach jeder Änderung an `skycheck.html`: JS-Syntaxcheck aus `CLAUDE.md` („3 Blöcke, 0 Fehler“), Ausgabedatei ins Scratchpad statt `/tmp`.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. NOTAM-Abruf scheitert bei leerem Speicher → Ergebnis darf nicht Grün sein (Task 5).
2. Zone mit Kontakt in anderer Schreibweise („@ROMATSA.RO“, „Activated By NOTAM“) → richtige Gruppe (Task 1).
3. Höhenangabe in neuer Schreibweise → Bau bricht ab, alter Snapshot bleibt (Task 1).
4. Zwei gleichzeitige `fetchZones`-Aufrufe (Prüfung + Alarm-Ansicht) → genau ein NOTAM-Abruf, keine Schleife (Task 5).
5. Kontakt mit HTML-Zeichen (`<script>`) → erscheint maskiert in Liste, Banner, Kartenpanel (Task 4).

---

### Task 1: Snapshot-Bau `ro`

**Files:**
- Modify: `scripts/build-eu-zones.mjs`
- Test: `tests/build-eu-zones.test.mjs`
- Create: `data/uas-zones-ro.json`, `data/uas-zones-ro.version` (aus der Eingabedatei, deren Pfad der Auftrag nennt)

**Interfaces:**
- Produces: `buildZones('ro', text, opts)`; `MIN_ZONES.ro = 900`; Zonenform:
  `{ identifier: 'RO-RZ1001', country: 'ROU', name: 'RZ 1001', type: 'COMMON', restriction, message, zoneAuthority: [{ name: 'ROMATSA', siteURL: 'https://flightplan.romatsa.ro/init/drones' }], geometry: [{ uomDimensions: 'M'|'FT', lowerLimit, lowerVerticalReference, upperLimit, upperVerticalReference, horizontalProjection: { type: 'Polygon', coordinates } }], extendedProperties: { group, contact, lowerText, upperText } }`.
  `group` ∈ `ctr|notam|restricted|noaccess`; `contact` = amtlicher Text, Leerraum zu einem Leerzeichen; `lowerText`/`upperText` = amtliche Schreibweise (getrimmt).

Höhen-Parser `roLimit(text, which)` → `{ value, ref, uom }` (Vergleich ohne Groß-/Kleinschreibung, Leerzeichen optional):

| Eingabe | Ergebnis |
|---|---|
| `GND` | `0, AGL, M` |
| `<n> m AGL` / `<n>M AGL` | `n, AGL, M` |
| `<n> FT AGL` | `n, AGL, FT` |
| `<n> FT AMSL` | `n, AMSL, FT` |
| `<n> FT STD` | `n, AMSL, FT` |
| `<n> FT QNH` | `n, AMSL, FT` |
| `FL<n>` | `n*100, AMSL, FT` |
| `<n>ft` (ohne Bezug) | `n, AMSL, FT` |
| `BY NOTAM` (nur `which === 'upper'`) | `value` weggelassen (Felder `upperLimit`/`upperVerticalReference` fehlen) |
| alles andere | `throw new Error('ro: unbekannte Höhenangabe …')` |

Englische `message` je Gruppe (Kontakt `<c>`):
- `ctr`: `Airport control zone. A flight needs prior approval from the tower: <c>`
- `notam`: `Military zone. Approval is needed only while the zone is activated by NOTAM. Contact: <c>`
- `restricted`: `Restricted zone. A flight needs prior approval from: <c>`
- `noaccess`: `No access. <c>`

Abbrüche: `status !== 'RESTRICTED'`; Geometrie nicht `Polygon`; `zone_id` passt nicht auf `/^RZ\s*\d+$/i`; weniger Zonen als Features; doppelte Kennung (über `finish`). Koordinaten auf 5 Nachkommastellen. Reihenfolge der Ausgabe: nicht-rote zuerst, rote zuletzt (wie NL). `main` gibt für `ro` zusätzlich die Anzahl je Gruppe aus; Usage-Text um `ro` ergänzen.

- [ ] **Step 1:** Tests schreiben (`buildZones('ro', …)` mit kleiner Fixture, `{ min: 1 }`): je Gruppe ein Feature inkl. `@ROMATSA.RO` und `Activated By NOTAM`; jede Zeile der Höhentabelle; `BY NOTAM` als Untergrenze wirft; `'12 km'` wirft; `status: 'OPEN'` wirft; `MultiPolygon` wirft; doppelte `zone_id` („RZ 1001“ und „RZ1001“) wirft; `identifier === 'RO-RZ1001'`, `name === 'RZ 1001'`; Kontakt `"a\r\n  b"` → `"a b"`; ohne `min` und 3 Features wirft („zu wenige“).
- [ ] **Step 2:** Tests laufen lassen, rot erwartet.
- [ ] **Step 3:** `buildRoZones(data, opts)` + `roLimit` + Dispatcher-Zweig implementieren.
- [ ] **Step 4:** `node --test tests/build-eu-zones.test.mjs` grün.
- [ ] **Step 5:** Echten Snapshot bauen: `node scripts/build-eu-zones.mjs ro <Eingabepfad aus dem Auftrag> data/uas-zones-ro.json`; erwartet 1272 Zonen, Gruppen 36/90/1146 (ctr/notam/restricted+noaccess). Abweichungen nicht „reparieren“, sondern melden.
- [ ] **Step 6:** Commit (`feat(ro): Snapshot-Bau für Rumänien`), inkl. Datendateien.

### Task 2: Auslieferung über `zones-ed269`

**Files:**
- Modify: `netlify/functions/zones-ed269.js`, `netlify.toml` (`included_files`)
- Test: `tests/zones-ed269.test.mjs`, Create `tests/ro-snapshot.test.mjs`

**Interfaces:**
- Consumes: Zonenform aus Task 1.
- Produces: `?country=ro`. Punktantwort je Zone zusätzlich `group`, `contact` (nur wenn im Snapshot vorhanden); `lower`/`upper` = `extendedProperties.lowerText`/`upperText`, wenn vorhanden, sonst wie bisher. Overlay (`all=1`) für `ro`: Volumen entfällt, wenn `lowerLimit` ≠ 0 oder `lowerVerticalReference` ≠ `AGL`; Zone ohne Restvolumen entfällt. Overlay-Einträge tragen `group` nicht (Farbe genügt).

- [ ] **Step 1:** Tests: `ro` wird ausgeliefert (Fixture mit vier Gruppen): `type`/Farbe je `restriction`, `group`, `contact`, `lower`/`upper` aus den Textfeldern; `all=1` lässt eine Zone mit `lowerLimit: 120, AGL` und eine mit `6500, AMSL, FT` weg, behält `0, AGL`; NL-Verhalten unverändert (vorhandene Tests). `tests/ro-snapshot.test.mjs` gegen den echten Snapshot: Summe der Gruppen = Zonenzahl ≥ 900, jede Gruppe `ctr`/`notam`/`restricted` > 0; Overlay enthält genau die Zonen mit Boden-Untergrenze (Anzahl = Zonen − nicht-Boden-Zonen, aus dem Snapshot berechnet); für die erste `ctr`-Zone mit Boden-Untergrenze und die erste `restricted`-Zone liefert eine Punktabfrage an einem Innenpunkt (Schwerpunkt des ersten Rings; fällt er nicht in die Fläche, erster Eckpunkt mit Radius 50) die Zone mit `type` `REQ_AUTHORISATION` bzw. `PROHIBITED`.
- [ ] **Step 2:** rot erwartet. **Step 3:** implementieren. **Step 4:** `node --test "tests/*.test.mjs"` grün.
- [ ] **Step 5:** Commit (`feat(ro): Auslieferung über zones-ed269`).

### Task 3: Function `notam-ro`

**Files:**
- Create: `netlify/functions/notam-ro.js`
- Test: Create `tests/notam-ro.test.mjs`

**Interfaces:**
- Produces: `exports.handler`; Antwort 200 `{ country: 'RO', fetchedAt, zones }`, `Cache-Control: public, max-age=300`; Fehler 502 `{ error }`, `no-store`. Test-Haken wie `notam-se.js` (Uhr, Zeitlimit, austauschbarer Abruf): `exports._setFetcher(fn)` mit `fn(url, { ciphers, timeoutMs }) → Promise<string>`, `exports._setNow(ms|null)`, `exports.CIPHERS`, `exports.UPSTREAM`.
- Zone: `{ name: 'NOTAM <serie>', type: 'PROHIBITED', lower: '—', upper: '—', legal: 'NOTAM', legalUrl: 'https://flightplan.romatsa.ro/init/drones', desc, color: '#ef4444', geometry: [{ type: 'Polygon', coordinates }], notam: true }`; inaktiv: zusätzlich `inactive: true`, `type: 'TEMPORARY_INACTIVE'`, `color: '#64748b'`.
- `UPSTREAM` = WFS-Adresse aus der Spec. Standard-Abruf: `https.request` mit `ciphers`, Zeitlimit 10000 ms, nur Status 200.
- `desc`: `Valid <dfrom> – <dto> UTC. <E-Auszug>`; Zeitformat `YYYY-MM-DD HH:mm`; E-Auszug = Text nach `E)` bis vor ` F)`/` G)` oder Ende, `\r`/`\n` und Mehrfach-Leerraum zu einem Leerzeichen, höchstens 400 Zeichen (dann `…`); fehlt `E)`, der ganze `mesaj` gekürzt. Inaktiv: `Not yet active — starts <dfrom> UTC. ` davor.
- Zeitfenster: `dto` < jetzt → entfällt; `dfrom` > jetzt + 24 h → inaktiv; sonst aktiv; unlesbares `dfrom` oder `dto` → aktiv. Features ohne Polygon-Geometrie entfallen; `MultiPolygon` wird in Polygone zerlegt. Antwort, die kein JSON mit `features`-Liste ist → 502.

- [ ] **Step 1:** Tests: Feldumsetzung; fünf Zeitfälle (abgelaufen, läuft, Start in 12 h, Start in 3 Tagen, unlesbar); E-Auszug inkl. Kürzung und fehlendem `E)`; Abruffehler → 502 `no-store`; Nicht-JSON → 502; Zeitlimit → 502; der Abruf bekommt `ciphers === CIPHERS` und die Liste enthält kein `DHE-` ohne `EC`; Cache-Kopf bei 200.
- [ ] **Step 2:** rot. **Step 3:** implementieren. **Step 4:** alle Tests grün.
- [ ] **Step 5:** Commit (`feat(ro): Function notam-ro`).

### Task 4: Client — Land, Gruppen, Hinweis

**Files:**
- Modify: `skycheck.html`
- Test: `tests/client-zone-status.test.mjs` (oder neue `tests/client-ro.test.mjs` nach dem dortigen Muster der Funktions-Extraktion)

**Interfaces:**
- Consumes: Zonenfelder `group`, `contact` (Task 2).
- Produces: Land `ro` in allen Ländertabellen (Hostname `skycheck-ro`, `COUNTRY_DEFAULT_LANG.ro = 'en'`, `COUNTRY_LANDMARK.ro = 'Palatul Parlamentului, București'`, `COUNTRY_BBOX.ro = [20.2, 43.5, 29.8, 48.3]` im Format der Nachbarn, `COUNTRY_CC.ro = 'RO'`, Namen de „Rumänien“, en „Romania“, fr „Roumanie“, es „Rumanía“, pl „Rumunia“, `COUNTRY_VARIANTS` mit 🇷🇴, `ED269_COUNTRIES.ro`, `OVERLAY_ALL.ro`, `COUNTRY_ZONE_SOURCES.ro` = ROMATSA → `https://flightplan.romatsa.ro/init/drones`, `ZONE_ATTRIBUTION.ro = '© ROMATSA'`).
- `roZoneText(zone)` → `{ desc, reason }` (reiner Text, unmaskiert) aus i18n-Schlüsseln `roCtr`, `roNotam`, `roRestricted`, `roNoAccess` (Funktions-Schlüssel `c => …` für `desc`) und `roCtrReason`, `roNotamReason` (5 Sprachen). Englisch = die Sätze aus Task 1; Banner-Gründe englisch: `Airport control zone — tower approval needed`, `Military zone — closed only when activated by NOTAM`.
- `renderZones`/Kartenpanel: hat eine Zone `group`, ersetzt `roZoneText(zone).desc` die gelieferte Beschreibung (bei `inactive` bleibt der gelieferte Text).
- `evalZoneStatus`: Zweig vor dem Typ-Vergleich: `z.group === 'ctr'` → `warn`, Grund `roCtrReason` + ` · ` + Kennung; `z.group === 'notam'` → `warn`, Grund `roNotamReason` + ` · ` + Kennung; `restricted`/`noaccess` laufen in den vorhandenen Rot-Zweig. Kennung maskiert.
- `ed269OverlayFeature`: für `ro` dieselbe Boden-Regel wie Task 2 (lokaler Fallback).
- Fester Hinweis `roNotice` (5 Sprachen) an der Stelle von `eeStaleHint` (Kartenpanel) — englisch: `Every zone needs prior approval from the body named in it (AACR). Zone data can be up to 7 days old; ROMATSA states no reuse licence. The ROMATSA map is authoritative.`

- [ ] **Step 1:** Tests über den echten Client-Code: `evalZoneStatus` je Gruppe (ctr → warn mit Grund, notam → warn, restricted mit `type: 'PROHIBITED'` → nogo); `roZoneText` setzt den Kontakt ein, Ergebnis enthält „approval“ und nie „notification“ (alle fünf Sprachen: Schlüssel vorhanden, Kontakt eingesetzt); Kontakt `<script>x</script>` erscheint im gerenderten Zonen-HTML nur maskiert; `ed269OverlayFeature` für `ro`; Ländertabellen enthalten `ro`; vorhandene Listen-Tests (`['be','ee','lu','nl','no','se']` u. ä.) passend erweitert.
- [ ] **Step 2:** rot. **Step 3:** implementieren. **Step 4:** alle Tests + JS-Syntaxcheck grün.
- [ ] **Step 5:** Commit (`feat(ro): Land, Gruppen-Texte, Hinweis im Client`).

### Task 5: Client — NOTAMs automatisch

**Files:**
- Modify: `skycheck.html`
- Test: wie Task 4

**Interfaces:**
- `LIVE_NOTAM.ro = { url: '/.netlify/functions/notam-ro', source: 'https://flightplan.romatsa.ro/init/drones', auto: true }`.
- `fetchNotamData()` → `Promise<boolean>`: der reine Abruf aus `loadNotam` (setzt `NOTAM.zones/at/fetchedAt/error`, zeichnet die Ebene, ruft **nicht** `refreshZonesAtCurrentPoint`); gleichzeitige Aufrufe teilen sich ein Promise; wirft nie. `loadNotam` (Knopf) nutzt es und ruft danach wie bisher `renderMapStatus` + `refreshZonesAtCurrentPoint`.
- `NOTAM_AUTO_WAIT_MS = 8000`. In `fetchZones`, nur wenn `LIVE_NOTAM[COUNTRY]?.auto`: parallel zum Adapter starten, wenn `!notamFresh()`; höchstens 8 s darauf warten (der Abruf läuft danach weiter und füllt den Speicher).
- `notamUnavailable()` → `{ unavailable: true, kind: 'notam', name: '', type: 'DATA_UNAVAILABLE', color: '#64748b', lower: '—', upper: '—', legal: '—', legalUrl: '', desc: '' }`. `fetchZones` stellt ihn an den Anfang, wenn nach dem Warten `!notamFresh()`.
- Darstellung für `kind === 'notam'`: `evalZoneStatus` Grund `notamUnchecked` (statt `zoneDataUnavailable`), mindestens `warn`, an erster Stelle; Zonenliste: eigener Hinweiskasten mit `notamUncheckedHint` und Link auf `LIVE_NOTAM[COUNTRY].source`, die echten Zonen bleiben sichtbar und der Zähler zeigt deren Anzahl mit „!“ davor; Kartenpanel: grauer Eintrag mit `notamUnchecked`. Stehen beide Platzhalter in der Liste, erscheinen beide Gründe. Neue i18n-Schlüssel `notamUnchecked` (en: `NOTAM restrictions could not be checked`), `notamUncheckedHint` (en: `Temporary restrictions (NOTAM) could not be loaded. Check the official map before flying.`), 5 Sprachen.
- `notamHint` (Hinweis „noch nicht geladen“) erscheint für `auto`-Länder nicht.

- [ ] **Step 1:** Tests über den echten Client-Code (mit gestubbtem `fetch`): `ro` — Abruf gelingt → Treffer vor den Zonen, kein Platzhalter; Abruf scheitert bei leerem Speicher → Platzhalter `kind: 'notam'`, `evalZoneStatus(...).lvl !== 'go'`, Grund an erster Stelle; Abruf scheitert bei frischem Speicher → alte Treffer, kein Platzhalter; zwei gleichzeitige `fetchZones` → genau ein `fetch` auf `notam-ro`; `fetchNotamData` löst kein `fetchZones` aus; Abruf hängt → `fetchZones` kehrt nach dem Zeitlimit mit Platzhalter zurück (Zeitlimit im Test verkürzbar halten); `no`: `fetchZones` löst keinen NOTAM-Abruf aus; Knopf-Pfad für `no` unverändert.
- [ ] **Step 2:** rot. **Step 3:** implementieren. **Step 4:** alle Tests + JS-Syntaxcheck grün.
- [ ] **Step 5:** Commit (`feat(ro): NOTAM-Gebiete automatisch laden`).

### Task 6: Wochenlauf und Herkunftsliste

**Files:**
- Modify: `.github/workflows/update-eu-zones.yml`, `netlify/functions/webcams.js`, `scripts/README.md` (falls dort die Länderliste des Skripts steht)
- Test: `tests/webcams.test.mjs`

- Workflow: Schritt „Romania“ (`id: ro`, `continue-on-error: true`, `timeout-minutes: 4`) nach dem Muster „Estonia“: `curl -fsSL --retry 2 --max-time 120 --ciphers '<Liste>' -A "$UA" -o "$RUNNER_TEMP/ro.json" "https://flightplan.romatsa.ro/init/static/zone_restrictionate_uav.json"`, dann `node scripts/build-eu-zones.mjs ro "$RUNNER_TEMP/ro.json" data/uas-zones-ro.json`. `ro` an allen Listenstellen: Name, Eingabe-Optionen, Plan-Schritt (Variablen, `case`, Ausgaben, Echo), `git add`, Fehler-Schritt (`if` und Meldung). Kein `upload-artifact`, kein Cache.
- `webcams.js`: `ro` in `COUNTRIES`.

- [ ] **Step 1:** Test: `Origin: https://skycheck-ro.netlify.app` ist erlaubt. **Step 2:** rot. **Step 3:** ändern; Workflow mit `python3 -I -c "import yaml,sys; yaml.safe_load(open(sys.argv[1]))" .github/workflows/update-eu-zones.yml` (oder `node`-YAML-Ersatz, falls PyYAML fehlt: nur Sichtprüfung der Einrückung) prüfen. **Step 4:** alle Tests grün.
- [ ] **Step 5:** Commit (`feat(ro): Wochenlauf und Webcam-Herkunft`).
