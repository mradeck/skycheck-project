# Niederlande-Regelseite (CTR-Zonen) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine eigenständige, siebensprachige Erklärseite `nl-ctr-drone-rules.html` zu den niederländischen CTR-Drohnenzonen mit amtlichen Quellen, verlinkt aus der Niederlande-Variante von SkyCheck.

**Architecture:** Eine einzelne HTML-Datei ohne Build nach dem Muster von `ctr-hoehenregeln.html` (Topbar, Hell/Dunkel, Flaggen-Auswahl, Tabelle `T`, `data-i18n`, per JavaScript erzeugte SVG-Grafik). Englisch ist der Text im HTML und die Rückfallsprache. `skycheck.html` tauscht nur in der Niederlande-Variante das Startseiten-Feld.

**Tech Stack:** HTML, CSS, JavaScript ohne Abhängigkeiten; Node-Tests (`node --test "tests/*.test.mjs"`).

**Spec:** `docs/superpowers/specs/2026-12-18-nl-ctr-regelseite-design.md` — vor jeder Aufgabe lesen; sie enthält den Wortlaut von Artikel 3a, die Inhaltsvorgabe-Tabelle, den Seitenaufbau und die Formulierungsregeln.

## Global Constraints

- Keine Aussage ist großzügiger als der amtliche Text; im Zweifel strenger oder weglassen. Keine Blogs als Quelle.
- Entfernungen immer mit „ungefähr“ / „approx.“; Aussagen aus der Begründung als solche kennzeichnen.
- Zone 4 und offene Kategorie: als Folge der 120-m-Grenze formulieren, nicht als Verbot aus Artikel 3a.
- Sprachen genau: `en, de, fr, es, it, nl, pl`. Rückfall `en`. Text im HTML englisch.
- Speicher-Schlüssel `nlctr-lang`, `nlctr-theme`. Dateiname `nl-ctr-drone-rules.html`.
- Farben: Zone 1, 2A, 2B rot; Zone 3 und 4 gelb; nie Farbe allein, immer zusätzlich Text.
- `ctr-hoehenregeln.html` wird nicht umgebaut (nur ein Fußzeilen-Link kommt hinzu, Task 3).
- `APP_VER`, `sw.js`, CLAUDE.md, README, Wiki: nicht anfassen (erst Task 4, nur auf „push v122“).
- Kein Netzabruf in Tests. `.env` nicht lesen. Kein Push, kein Merge, kein Tag.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

### Bestätigte Quellen (am 2026-12-18 im Browser geöffnet; genau diese Adressen verwenden)

| Konstante | Adresse | Titel der Seite |
|---|---|---|
| `SRC_LAW` | `https://wetten.overheid.nl/BWBR0044597/2026-11-26/0` | Regeling zonering onbemande luchtvaartuigen (geltend ab 26-11-2026) |
| `SRC_STCRT` | `https://zoek.officielebekendmakingen.nl/stcrt-2026-33389.html` | Staatscourant 2026, 33389 |
| `SRC_MIN_CTR` | `https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/vliegen-rondom-een-luchthaven` | Vliegen in de buurt van luchthavens of CTR’s (Ministerium, niederländisch) |
| `SRC_LVNL_EN` | `https://en.lvnl.nl/services/drones/procedures-for-drone-flights-in-civil-ctrs` | Procedures for drone flights in civil CTRs |
| `SRC_LVNL_NL` | `https://www.lvnl.nl/diensten/drone-aanvragen-in-ctrs-per-26-november-2026` | Dronevluchten in CTR's per 26 november 2026 |
| `SRC_GODRONE` | `https://map.godrone.nl/` | GoDrone-Karte (LVNL) |
| `SRC_GOV_EN` | `https://www.government.nl/documents/question-and-answer/aviation/where-can-i-fly-a-drone` | Where can I fly a drone? |
| `SRC_ZONEFILE` | `https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart` | Onbemande luchtvaart: drones (amtliche Zonendatei) |
| `SRC_EU947` | `https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj` | Implementing Regulation (EU) 2019/947 |
| `LIVE_MAP` | `https://skycheck-nl.netlify.app/` | SkyCheck Niederlande |

Nicht auf die Seite: der GoDrone-User-Guide (PDF, nicht geprüft), ILT.

### Kernsätze aus den amtlichen Seiten (dürfen sinngemäß verwendet werden)

- Ministerium (`SRC_MIN_CTR`): In der offenen Kategorie darf man nur in Zone 3 fliegen; dort ist kein Kontakt zur Flugsicherung nötig, man hält genug Abstand zu anderem Luftverkehr; bei Kontrollverlust die Polizei anrufen. In der speziellen Kategorie darf man in Zone 2a und 3 ohne Kontakt zur Flugsicherung fliegen. Zone 2a: bis 45 m. Zone 2b und 4: innerhalb von 30 m um ein Hindernis mit Missionsplan, ohne direkten Kontakt.
- LVNL (`SRC_LVNL_EN`): Missionsplan über GoDrone für Zone 1, 2B und 4, mindestens zwei Tage vor dem Flug bis 10:00 Uhr Ortszeit. Zone 1: Plan, Freigabe, Funk. Zone 2B und 4 innerhalb 30 m um Gebäude und Hindernisse: Plan ja, Freigabe nein, Funk nein; sonst alle drei. Zone 2A und 3: kein Missionsplan an LVNL. Die endgültige Freigabe erteilt der Tower. LVNL nennt für die aktuelle Zoneneinteilung GoDrone und veiligdronevliegen.nl.
- Regierung (`SRC_GOV_EN`): allgemeine Verbotszonen der offenen Kategorie; die Seite nennt noch pauschal „areas around airports“ und ist bei den Flughafenzonen womöglich nicht auf dem Stand vom 26.11.2026. Sie wird nur für die allgemeinen Regeln verlinkt, mit dem Hinweis, dass für Flughäfen die Zonenregelung gilt.
- Telefonnummern werden nicht auf die Seite übernommen (veralten; Polizei und Flugsicherung nur benannt).

## Review Focus

1. Unbekannte oder leere Sprachwahl (`?lang=xx`, kaputter Speicherwert) → Englisch, kein leerer Text. (Test in Task 1)
2. Ein Schlüssel fehlt in einer der sieben Sprachen → kein „undefined“ auf der Seite. (Test in Task 2: Schlüsselgleichheit)
3. Lange Wörter (fr, pl, de) bei 360 px → kein seitlicher Überlauf, Tabelle als Karten. (Sichtprüfung nach Task 2)
4. Dunkelmodus → Grafik und rote/gelbe Flächen bleiben lesbar. (Sichtprüfung)
5. Niederlande-Variante mit App-Sprache `pl`/`es` → Feld beschriftet, Link trägt `?lang=`; andere Varianten unverändert. (Test in Task 3)

---

### Task 1: Seite mit Englisch und Deutsch

**Files:**
- Create: `nl-ctr-drone-rules.html`
- Test: `tests/nl-ctr-page.test.mjs`
- Vorlage (nur lesen): `ctr-hoehenregeln.html` — Zeilen 1–215 (Kopf, CSS, früher Theme-Setzer), Topbar ab 215, `const T` ab ~425, `buildScene` ab ~646, `FLAG`/`LANG_NAME`/`applyLang`/`applyTheme` ab ~921. Gezielt lesen, nicht die ganze Datei.

**Interfaces — Produces (Task 2 und 3 verlassen sich darauf):**
- Ein Skriptabschnitt zwischen den Markern `/* [NLCTR-DATA] */` und `/* [/NLCTR-DATA] */`, der ohne DOM ausführbar ist und enthält: die Quellen-Konstanten (Namen wie oben), `const LANGS = ['en','de','fr','es','it','nl','pl']`, `const T = { en: {...}, de: {...} }`, `function pickLang(param, stored, nav)` → gibt immer einen Eintrag von `LANGS` zurück, für den `T[...]` existiert, sonst `'en'`.
- `T[lang].zones` = Liste aus genau fünf Objekten `{ id, open, specific, lost }` mit `id` in `['1','2A','2B','3','4']`; `open` ist ein Objekt `{ status, text }` mit `status` aus `'no' | 'yes' | 'na'` (Zone 1, 2A, 2B `'no'`; Zone 3 `'yes'`; Zone 4 `'na'`). `status` ist sprachunabhängig gleich.
- Alle übrigen Texte als flache Schlüssel in `T[lang]`; HTML-Texte mit Quellenlinks bauen ihre Links aus den Konstanten.

- [ ] **Step 1: Test schreiben** — `tests/nl-ctr-page.test.mjs` liest die Datei, schneidet den Abschnitt zwischen den Markern aus und führt ihn mit `node:vm` aus (Rückgabe `{ T, LANGS, pickLang, SRC: {...alle Konstanten} }`). Tests:
  - `LANGS` ist genau `['en','de','fr','es','it','nl','pl']`.
  - `pickLang('xx', null, 'zz-ZZ') === 'en'`; `pickLang(null, 'de', 'fr-FR') === 'de'`; `pickLang('de', 'en', 'en') === 'de'`; `pickLang(null, null, 'de-AT') === 'de'`; `pickLang(null, 'kaputt', undefined) === 'en'`.
  - Für `en` und `de`: `zones` hat die fünf `id` in der Reihenfolge `1, 2A, 2B, 3, 4`; `open.status` ist `no, no, no, yes, na`; kein Textwert ist leer.
  - `de` hat exakt dieselben Schlüssel wie `en` (rekursiv).
  - Jede Quellen-Konstante beginnt mit `https://` und ihr Host steht in der erlaubten Liste `wetten.overheid.nl, zoek.officielebekendmakingen.nl, www.veiligdronevliegen.nl, en.lvnl.nl, www.lvnl.nl, map.godrone.nl, www.government.nl, www.luchtvaartindetoekomst.nl, eur-lex.europa.eu, skycheck-nl.netlify.app`; jede Adresse der Tabelle „Bestätigte Quellen“ kommt als Konstante vor.
  - Das HTML enthält `<html lang="en"`, kein `http://`-Link, und der statische Text der Kurzantwort enthält „zone 3“.
  - Jeder `<script>`-Block ohne `src` besteht `node --check`.
- [ ] **Step 2: Test laufen lassen** — `node --test tests/nl-ctr-page.test.mjs` → schlägt fehl (Datei fehlt).
- [ ] **Step 3: Seite bauen** nach dem Abschnitt „Aufbau der Seite“ der Spec (alle elf Punkte), mit den Texten in Englisch (statisch im HTML und in `T.en`) und Deutsch (`T.de`). Kurzantwort wörtlich aus der Spec (englische und deutsche Fassung). Grafik: `buildScene(L)` erzeugt das SVG mit Kürzeln („Zone 2A“, „45 m“, „120 m“, „≈ 2 km“, „≈ 5 km“), Legende darunter als HTML; Farben über CSS-Variablen für Hell und Dunkel. Zonentabelle unter 640 px als Karten mit Beschriftung je Zeile (`data-label`). Flaggen-Auswahl zeigt alle sieben Sprachen; für eine Sprache ohne Eintrag in `T` greift `pickLang` auf `en` zurück. Zeile „Rules in force since 26 November 2026 · page checked 2026-12-18“. Fußzeile mit Link zu SkyCheck (`LIVE_MAP`) und zu `ctr-hoehenregeln.html`, Impressum wie in der Vorlage.
- [ ] **Step 4: Tests** — `node --test "tests/*.test.mjs"` → alle grün (vorher 532).
- [ ] **Step 5: Commit** — `feat(nl-ctr): Regelseite Niederlande (Englisch, Deutsch)`.

### Task 2: Fünf weitere Sprachen

**Files:**
- Modify: `nl-ctr-drone-rules.html` (nur `T` um `fr, es, it, nl, pl` ergänzen)
- Test: `tests/nl-ctr-page.test.mjs`

**Interfaces — Consumes:** `T.en` als Ausgangstext, Struktur aus Task 1.

- [ ] **Step 1: Tests erweitern** — für alle sieben Sprachen: exakt dieselben Schlüssel wie `en` (rekursiv), kein leerer Wert, `zones` wie in Task 1 (Reihenfolge und `status`), in jedem HTML-Wert dieselbe Anzahl `<a ` wie im englischen Wert desselben Schlüssels. Kein Wert außerhalb von `en` ist wortgleich mit dem englischen Wert, ausgenommen Werte ohne Buchstaben und eine im Test benannte Ausnahmeliste (Eigennamen, Kürzel).
- [ ] **Step 2: Test laufen lassen** → schlägt fehl (Sprachen fehlen).
- [ ] **Step 3: Übersetzen** — Fachbegriffe einheitlich je Sprache; Vorlage für die Fachsprache ist `ctr-hoehenregeln.html` (dortige Übersetzungen von Kontrollzone, Freigabe, Flugsicherung). Niederländische Fassung verwendet die Wörter des Gesetzes (open categorie, specifieke categorie, klaring, luchtverkeersleiding) und lässt die Klammer-Erklärung dieser Wörter weg. Zahlen, Zonen-Kennungen, Links unverändert.
- [ ] **Step 4: Tests** — `node --test "tests/*.test.mjs"` grün.
- [ ] **Step 5: Commit** — `feat(nl-ctr): Regelseite in sieben Sprachen`.

### Task 3: Einbindung in die App

**Files:**
- Modify: `skycheck.html` (Feld in `.l-sources`, Zeile ~3091; i18n-Blöcke der fünf Sprachen; `applyLang`)
- Modify: `ctr-hoehenregeln.html` (Fußzeile: ein Link „Netherlands: CTR drone rules“ auf `nl-ctr-drone-rules.html`, in allen sieben Sprachen der dortigen Tabelle)
- Test: `tests/client-nl-ctr-link.test.mjs`

**Interfaces — Produces:** `function ctrRulesLink(country, lang)` in `skycheck.html` → `{ href, key }`: für `country === 'nl'` `{ href: 'nl-ctr-drone-rules.html?lang=' + lang, key: 'ctrRulesNl' }`, sonst `{ href: 'ctr-hoehenregeln.html', key: null }` (Text bleibt dann der feste deutsche „📐 CTR-Höhenregeln“). Neuer i18n-Key `ctrRulesNl` in fünf Sprachen (de „📐 CTR-Regeln Niederlande“, en „📐 CTR drone rules“, fr, es, pl entsprechend). Das Feld bekommt die `id="l-src-ctr"`; `applyLang()` setzt `href` und, falls `key`, den Text.

- [ ] **Step 1: Test schreiben** — Funktion per Namenssuche aus `skycheck.html` ziehen (Stil `tests/client-zone-status.test.mjs`): `ctrRulesLink('nl','pl')` → `href === 'nl-ctr-drone-rules.html?lang=pl'`, `key === 'ctrRulesNl'`; `ctrRulesLink('de','de')` und `ctrRulesLink('be','en')` → `href === 'ctr-hoehenregeln.html'`, `key === null`; `ctrRulesNl` kommt genau fünfmal als Key vor; `id="l-src-ctr"` genau einmal; `ctr-hoehenregeln.html` enthält den Link auf `nl-ctr-drone-rules.html`.
- [ ] **Step 2: Test laufen lassen** → schlägt fehl.
- [ ] **Step 3: Umsetzen.** `APP_VER` nicht ändern.
- [ ] **Step 4: Tests und Syntaxcheck** — `node --test "tests/*.test.mjs"` grün; JS-Syntaxcheck aus `CLAUDE.md` (grep „Blöcke“) → „3 Blöcke, 0 Fehler“; `ctr-hoehenregeln.html`-Skript besteht `node --check`.
- [ ] **Step 5: Commit** — `feat(nl-ctr): Niederlande-Variante verlinkt die Regelseite`.

### Task 4: Release (nur auf ausdrückliche Ansage „push v122“)

- [ ] `APP_VER` `26.12.122.0`, `sw.js` `skycheck-26.12.122.0`; CLAUDE.md (Aktuell, Historie, Anker), fünf README, ROADMAP (Weg B: Flughafenkarten), Wiki.
- [ ] Tests, Syntaxcheck, Sichtprüfung; Merge `--no-ff` nach `master`, Tag `v26.12.122.0`, Push; Live-Prüfung der Seite auf `skycheck-nl` und der Verlinkung; Branch zum Löschen anbieten.
