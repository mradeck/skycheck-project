# Regelseite Tschechien: Drohnen in Kontrollzonen (Grid) — Entwurf und Umsetzungsplan

Stand 2026-12-23. Vom Nutzer als Kurzentwurf freigegeben („Freigeben“). Release als v26.12.128.0 nur auf Ansage des Nutzers.

## Ziel

Eigenständige Seite `cz-ctr-drone-rules.html` (Gegenstück zu `nl-ctr-drone-rules.html` und `ctr-hoehenregeln.html`), die das tschechische Zonensystem an kontrollierten Flugplätzen (Innenzone, Außenzone, Höhenraster „Grid“) für Hobby-Piloten und Touristen erklärt und die amtlichen Originale verlinkt.

Nicht-Ziele: keine Zonendaten, keine Rasterwerte, keine Karten oder Bilder der Flugsicherung (Nutzungsbedingungen von aim.rlp.cz); keine tschechische Länder-Variante der App; keine Aufzählung aller zivilen Flugplätze (nicht belegt).

Anti-Ziele: Die Seite darf nirgends den Eindruck erwecken, ein Rasterwert sei auf ihr ablesbar oder sie ersetze die amtliche Karte DroneMap.

## Ansätze

1. **Eigene Seite nach dem Muster der Niederlande-Seite (gewählt):** gleiche Technik, gleiche Tests, eigener Inhalt.
2. Abschnitt in `ctr-hoehenregeln.html`: verworfen, die deutsche Seite ist schon lang und hat ein anderes Regelwerk.
3. Seite mit eingebetteter amtlicher Karte: verworfen (fremde Inhalte, Nutzungsbedingungen, CSP).

## Belegte Regeln (Quelle: Opatření obecné povahy LKR314 des Úřad pro civilní letectví, Č. j. 13356-25-701 vom 15.08.2025; Erklärseite „Létejte zodpovědně“, Stand 29.09.2025, Regeln gelten seit 01.09.2025)

Sechs Beschränkungsgebiete, alle H24, ab Boden bis zur Obergrenze der CTR bzw. ATZ (laut AIP):

| Gebiet | Wo | Bis zum Rasterwert | Über dem Rasterwert | Eintrag in der digitalen Karte |
|---|---|---|---|---|
| LKR314A | Außenzone ziviler CTR und ATZ mit IFR-Verfahren (ohne Prag) | ohne weitere Bedingung | vorherige Koordination mit der Flugsicherungsstelle **und** Eintrag in der digitalen Karte | nur über dem Rasterwert |
| LKR314B | Innenzone: bis 1 km um den Flugplatzzaun (Perimeter) und 1 km beiderseits der Bahnachse, verlängert um 5 km ab Schwelle | erlaubt | Koordination mit Flugsicherungsstelle **und** Flugplatzbetreiber | immer |
| LKR314C | Prag/Ruzyně (LKPR), Außenzone (außerhalb 5,5 km um den Flugplatzbezugspunkt ARP) | wie A | wie A | nur über dem Rasterwert |
| LKR314D | Prag/Ruzyně, Innenzone (bis 5,5 km um den ARP) | wie B | wie B | immer |
| LKR314E | Militär-CTR (MCTR) Praha-Kbely LKKB, Čáslav LKCV, Náměšť LKNA, Pardubice LKPD, Außenzone | erlaubt | Koordination mit der militärischen Flugverkehrskontrolle | immer |
| LKR314F | MCTR, Innenzone (2,5 km parallel zur Bahnachse, 1,5 km über die Schwelle hinaus, und 1 km parallel zur um 5 km verlängerten Bahnachse) | nur mit vorheriger Erlaubnis des Flugplatzbetreibers und Koordination mit der militärischen Flugverkehrskontrolle (kein Rasterwert) | ebenso | immer |

- „Digitale Karte“ = die nach § 44j Luftfahrtgesetz eingerichtete Karte, praktisch die Anwendung DroneMap (`https://dronemap.gov.cz/`): Betriebsbereich mit Ort, Höhe, Zeit, Drohnentyp und Gewichtsklasse sowie Registrierungsnummer des Betreibers. Diese Pflicht gilt nicht für Drohnen, für die Artikel 14 der Verordnung (EU) 2019/947 keine Registrierung des Betreibers verlangt.
- Geltung: offene Kategorie und Standardszenarien der speziellen Kategorie; bei einer Betriebsgenehmigung der speziellen Kategorie kann die Behörde andere Bedingungen festlegen.
- Grid: Vierecke einer Rasterebene; der Wert ist die höchste erlaubte Höhe über Grund; maßgeblich ist der am Flugtag aktuelle Datensatz auf `https://aim.rlp.cz/?lang=cz&p=uas-gz`; der Wert berücksichtigt die Hindernis-Schutzflächen des Flugplatzes (Vergleich Gelände ↔ Schutzflächen, gerundete Differenz). Wert 0 = ohne Koordination kein Flug. Das Raster berücksichtigt keine Risiken am Boden; andere Zonen (LKR310–LKR320: Siedlungen, Straßen, Bahn, Schutzgebiete u. a.) gelten zusätzlich.
- Koordination: Verfahren auf `https://letejtezodpovedne.cz/vse_o_letani/kde_mohu_letat/koordinaceletiste`.
- Verantwortung: Die Flugsicherung gibt Drohnen in diesen Gebieten grundsätzlich keine Verkehrsinformationen und verhindert keine Zusammenstöße; der Fernpilot bleibt verantwortlich, bemannten Luftfahrzeugen auszuweichen.
- Vergleich mit Deutschland (ein Satz): Deutschland hat feste Höhen je Zone, Tschechien einen eigenen Wert je Rasterfeld.

## Seite

- **Datei** `cz-ctr-drone-rules.html`, eine Datei, Technik und Aufbau wie `nl-ctr-drone-rules.html` (zuerst lesen; Stil, Topbar, Hell/Dunkel, Sprachwahl, Tabellen als Karten unter 640 px, Fußzeile übernehmen).
- **Sprachen:** en (Haupt- und Rückfallsprache), de, fr, es, it, nl, pl, cs (acht). Sprachwahl `?lang=`, sonst gespeicherte Wahl, sonst Browsersprache, sonst Englisch. Speicher-Schlüssel `czctr-lang`, `czctr-theme`. Flagge für cs im Umschalter ergänzen.
- **Datenabschnitt** DOM-frei zwischen `/* [CZCTR-DATA] */` und `/* [/CZCTR-DATA] */`: Quellenkonstanten `SRC_OOP` (PDF LKR314), `SRC_CAA_ZONES` (Übersicht der Zonen bei der Luftfahrtbehörde), `SRC_CAMPAIGN` (GRID-Erklärseite), `SRC_COORD` (Koordinationsverfahren), `SRC_AIM` (aim.rlp.cz uas-gz), `SRC_DRONEMAP`, `SRC_EU947` (EUR-Lex), `LANGS`, Tabelle `T`, `pickLang(param, stored, nav)`, Textbauer `tableHtml`, `cardsHtml`, `sceneSvg`, `esc`.
- **Statischer englischer Text** im HTML (ohne JavaScript lesbar), per Test gleich `T.en`.
- **Aufbau:** (1) Kopf mit Kurzantwort für die offene Kategorie in drei Sätzen (Außenzone bis zum Rasterwert frei; Innenzone bis zum Rasterwert mit Eintrag in DroneMap; darüber nur nach Koordination; Militär-Innenzone nur mit Erlaubnis). (2) Querschnitts-Grafik. (3) Regeltabelle (vier Zeilen: Außen zivil, Innen zivil, Außen Militär, Innen Militär; Spalten „bis Rasterwert“, „über Rasterwert“, „Eintrag in DroneMap“, Kennung LKR314A–F). (4) Regelkarten: Was ist das Raster; Wert 0; Wo lese ich den Wert ab (DroneMap); Koordination; Ausnahme von der Kartenpflicht; Verantwortung des Piloten. (5) Sonderfälle: Prag (5,5 km), Militärflugplätze (vier Namen mit ICAO-Code), andere Zonen gelten zusätzlich. (6) Hinweis „Diese Seite zeigt keine Rasterwerte“. (7) Quellenliste (alle Konstanten, mit Kurzbeschreibung). (8) Knopf „Open DroneMap (official map)“. (9) Fußzeile mit Links zu `ctr-hoehenregeln.html` und `nl-ctr-drone-rules.html`, Zeile „Page checked 2026-12-23“ (`stand`).
- **Grafik (`sceneSvg`, selbst gezeichnet):** halber Querschnitt vom Flugplatz nach außen; links Tower und Landebahn; Gelände mit einem Hügel; Innenzone und Außenzone als beschriftete Bereiche mit Grenzlinie; über dem Gelände sechs bis acht Rastersäulen unterschiedlicher Höhe mit Beispielwerten (z. B. 0, 10, 30, 50, 80, 100, 120 m; über dem Hügel niedriger), Säule = „bis hier ohne Koordination“ (grün; Wert 0 rot markiert), Bereich darüber schraffiert orange „nur nach Koordination“; Innenzone zusätzlich mit Symbol/Vermerk „Eintrag in DroneMap“; außerhalb der CTR Vermerk „120 m (allgemeine Regel)“. Untertitel: „Beispielwerte — echte Werte stehen nur in DroneMap“. Alle Beschriftungen aus `T`. Ohne seitlichen Überlauf bei 360 px (SVG `viewBox`, `width:100%`).
- **Keine** Telefonnummern, Personennamen, E-Mail-Adressen; keine fremden Bilder; höchstens kurze amtliche Begriffe im Original (z. B. „Grid“, „DroneMap“).
- **Verlinkung:** `nl-ctr-drone-rules.html` (`footLinksHtml`, sieben Sprachen) und `ctr-hoehenregeln.html` (neuer Key `czRules` neben `nlRules`, statisch + sieben Sprachen) bekommen einen Link „Czech Republic: CTR drone rules (Grid)“ in der jeweiligen Sprache. `skycheck.html` und `sw.js` bleiben unverändert (Versionsnummer erst im Release).
- **CSP:** prüfen, ob `netlify.toml` etwas braucht (die Seite lädt nur dieselben Schriftarten wie die Niederlande-Seite); nichts Neues nachladen.

## Tests

Neu `tests/cz-ctr-page.test.mjs` nach dem Muster `tests/nl-ctr-page.test.mjs`: Datenabschnitt ist ohne DOM ausführbar; alle acht Sprachen haben dieselben Keys, kein leerer Wert; statischer Text = `T.en`; `pickLang`-Fälle (Parameter, gespeichert, Browsersprache `cs-CZ`, unbekannt → en); jede Quellenkonstante ist `https://` und kommt in der Quellenliste vor; Regeltabelle hat vier Zeilen und nennt LKR314A–F; `sceneSvg` liefert für jede Sprache gültiges SVG mit `viewBox` und ohne unmaskierte `<`-Zeichen aus Texten; Seite enthält kein `@`, kein `tel:`, keine `<img` mit fremder Adresse; Links in beiden anderen Regelseiten vorhanden (alle Sprachen). Bestehende Tests der beiden anderen Seiten anpassen, falls sie Linkzahlen prüfen. Ganze Suite grün (`node --test "tests/*.test.mjs"`, vorher 881).

## Regeln für den Umsetzer

Branch `feature/v128-cz-ctr-regelseite`; testgetrieben; nichts pushen; keine Subagenten; `.env` nicht lesen; `APP_VER`/`sw.js`/Doku nicht anfassen; Commit-Schlusszeile `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Jede Quellenadresse einmal mit `curl -s -o /dev/null -w "%{http_code}"` prüfen und das Ergebnis berichten (keine Inhalte in die Seite kopieren). Inhaltliche Aussagen nur aus dem Abschnitt „Belegte Regeln“; nichts dazuerfinden. Übersetzungen: fr, es, it, nl, pl, cs ohne Muttersprachler-Prüfung, Fachbegriffe der EU-Verordnung verwenden.
