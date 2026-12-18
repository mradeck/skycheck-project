# Niederlande: Regelseite zu Drohnenflügen an Flughäfen (CTR-Zonen) — Entwurf

Stand: 2026-12-18 · Ziel-Version: SkyCheck v26.12.122.0 · Branch `feature/v122-nl-ctr-regelseite`

## Anlass und Zweck

Seit 2026-11-26 sind die Kontrollzonen (CTR) der fünf niederländischen Zivilflughäfen in die
Zonen 1, 2A, 2B, 3 und 4 geteilt. SkyCheck Niederlande zeigt diese Zonen seit v26.12.120.0 in
der Karte, erklärt die Regeln dahinter aber nicht. Für Deutschland gibt es die Erklärseite
`ctr-hoehenregeln.html` („CTR-Höhenregeln“). Der Nutzer will dasselbe für die Niederlande:
eine eigene Unterseite, die die Regelung erklärt und auf die amtlichen Originalquellen verlinkt.

**Für wen (Aussage des Nutzers):** Menschen aus ganz Europa und weltweit, die zum Beispiel als
Tourist in den Niederlanden eine Drohne fliegen wollen. Englisch ist die wichtigste Sprache;
mindestens dieselben sieben Sprachen wie die deutsche Seite.

**Erfolg heißt:** Ein Tourist versteht in einer Minute, ob und wo er in Flughafennähe fliegen
darf, und findet mit einem Klick den amtlichen Text und die Live-Karte.

## Ziele

1. Eine eigenständige Seite `nl-ctr-drone-rules.html` im Stil von `ctr-hoehenregeln.html`.
2. Sieben Sprachen: en, de, fr, es, it, nl, pl. Englisch ist Ausgangs- und Rückfallsprache.
3. Zuerst die Antwort für die offene Kategorie (Touristen, Hobby), danach kürzer die
   Bedingungen für die spezielle Kategorie.
4. Jede Regelaussage ist auf den amtlichen Text zurückführbar; die Originalquellen sind verlinkt.
5. Ein deutlicher Knopf führt zur Live-Karte von SkyCheck Niederlande.

## Nicht-Ziele

- Keine festen Kartenbilder je Flughafen (Weg B; später nachrüstbar).
- Keine Änderung an der Ampel-Logik, an den Zonendaten oder am Karten-Overlay der App.
- Keine vollständige Darstellung des niederländischen Drohnenrechts (Registrierung,
  Kompetenznachweis, Versicherung, Naturschutz, Häfen, Tiefflugrouten). Dafür nur ein Verweis
  auf die amtliche Regierungsseite.
- Keine Regelseiten für weitere Länder.

## Was nicht passieren darf

- Eine Aussage, die großzügiger ist als der amtliche Text (zum Beispiel „Zone 2A ist für
  Hobby-Piloten frei“). Im Zweifel gilt die strengere Lesart, oder die Aussage entfällt.
- Aussagen aus Drohnen-Blogs. Diese widersprechen sich (Zone 4, Zone 2A) und sind keine Quelle.
- Der Eindruck einer Rechtsauskunft oder einer amtlichen Seite.
- Entfernungsangaben ohne „ungefähr“: Die genauen Grenzen stehen nur in den Karten der Anlage
  und in der amtlichen Zonendatei.
- Ein toter oder falsch beschrifteter Quellenlink.

## Die Regelung (verbindliche Inhaltsgrundlage)

Quelle 1 ist der geltende Text der *Regeling zonering onbemande luchtvaartuigen* (BWBR0044597,
„Geldend van 26-11-2026 t/m heden“), am 2026-12-17/18 im Browser gelesen. Artikel 3a im Wortlaut:

> **Artikel 3a. Vluchten in civiele CTR’s**
> 1 De gebieden met als geografische omvang de Schiphol CTR, de Lelystad CTR 1, de Lelystad CTR 2,
> de Eelde CTR, de Maastricht CTR en de Rotterdam CTR […] zijn opgedeeld in de geografische
> zones 1, 2A, 2B, 3 en 4 zoals aangeduid in bijlage 1a bij deze regeling.
> 2 Het is verboden om een vlucht in de open categorie uit te voeren in zones 1, 2A en 2B.
> 3 Onverminderd het bepaalde in het tweede lid, is toegang voor onbemande luchtvaartuigen tot
> zones 1, 2b en 4 alleen toegestaan indien: a. de vluchtuitvoering is aangemeld en
> geautoriseerd conform de procedure in bijlage 1a […]; b. de vluchtuitvoering is geklaard voor
> vertrek door de luchtverkeersleiding voorafgaand aan de vlucht; c. gedurende de
> vluchtuitvoering tweezijdige communicatie wordt onderhouden met de luchtverkeersleiding;
> d. […] de instructies van de luchtverkeersleiding worden opgevolgd; en e. de vluchtuitvoering
> wordt beëindigd indien daartoe wordt opgedragen door de luchtverkeersleiding.
> 4 Het derde lid, onderdelen b tot en met e, is niet van toepassing op vluchten in zones 2B en
> 4 die worden uitgevoerd binnen een horizontale of verticale afstand van 30 meter van
> bouwwerken, constructies en obstakels.
> 5 In geval van verlies van controle over het onbemande luchtvaartuig neemt de piloot:
> a. direct contact op met de luchtverkeersleiding als het onbemande luchtvaartuig zich bevindt
> in zones 1, 2A, 2B en 4; b. direct contact op met de politie als het onbemande luchtvaartuig
> zich bevindt in zone 3.

Artikel 3b (militärische CTR Eindhoven, Gilze-Rijen, Leeuwarden, Volkel, Woensdrecht, Deelen,
De Peel, De Kooy): offene Kategorie verboten; Zugang nur mit Anmeldung nach Anlage 1b, Freigabe,
Funk („tenzij anders is overeengekomen“), Anweisungen, Abbruch auf Anweisung. Keine Zonen, keine
30-Meter-Ausnahme. Artikel 3c: offene Kategorie verboten im niederländischen Teil der CTR
Niederrhein und Kleine-Brogel.

Quelle 2 ist die Änderungsregelung: Regeling van de Minister van Infrastructuur en Waterstaat
van 23 september 2026, nr. IENW/BSK-2026/181284, Staatscourant 2026, 33389 (veröffentlicht
2026-09-28, in Kraft 2026-11-26). Sie fügt Artikel 3a bis 3c und die Anlagen 1a/1b ein und
streicht Artikel 7 der Regeling onbemande luchtvaartuigen. Aus ihrer Begründung (Toelichting,
nicht verbindlich) stammen:

| Zone | Lage laut Begründung (ungefähr) | Höhe über Grund |
|---|---|---|
| 1 | bis etwa 2 km um den Flughafen | bis 120 m |
| 2A | etwa 2 bis 5 km | bis 45 m |
| 2B | etwa 2 bis 5 km | 45 bis 120 m |
| 3 | ab etwa 5 km bis zum Rand der CTR | bis 120 m |
| 4 | gesamte CTR | über 120 m bis zur Obergrenze der CTR |

Ebenfalls aus der Begründung: In Zone 3 ist die offene Kategorie erlaubt, ohne Anmeldung und
Freigabe; die Flugsicherung trägt dort und in Zone 2A keine Verantwortung für den unbemannten
Verkehr; Zweck ist, die Möglichkeiten für Drohnen zu erweitern und die Flugsicherung zu
entlasten. Anlage 1a: Flugplan mindestens zwei Werktage vor dem Flug bis 10:00 Uhr.

Quelle 3 ist die Flugsicherung LVNL (englische Seite „Procedures for drone flights in civil
CTRs“): Missionsplan über GoDrone; Zone 2B und 4 innerhalb von 30 m um Gebäude und Hindernisse
ohne Freigabe und Funk, aber mit Missionsplan; Zone 2A und 3 ohne Missionsplan an LVNL.
Der Umsetzer liest diese Seite vollständig, bevor er Sätze daraus ableitet.

### Was die Seite daraus sagt (Inhaltsvorgabe)

| Zone | Offene Kategorie | Spezielle Kategorie (kurz) | Bei Kontrollverlust |
|---|---|---|---|
| 1 | verboten | Anmeldung (Missionsplan), Freigabe, Funk | Flugsicherung |
| 2A | verboten | bis 45 m; keine Auflagen aus Art. 3a Abs. 3 | Flugsicherung |
| 2B | verboten | wie Zone 1; innerhalb 30 m um Bauwerke und Hindernisse ohne Freigabe und Funk, Anmeldung bleibt | Flugsicherung |
| 3 | erlaubt, es gelten die üblichen Regeln der offenen Kategorie | ohne Anmeldung und Freigabe | Polizei |
| 4 | nicht nutzbar, weil die offene Kategorie höchstens 120 m über Grund fliegen darf (EU 2019/947) | wie Zone 2B | Flugsicherung |

Außerdem: Militärflugplätze und der niederländische Teil der CTR Niederrhein und Kleine-Brogel:
offene Kategorie verboten. Flughäfen mit Zonen: Amsterdam Schiphol, Rotterdam The Hague,
Lelystad, Maastricht Aachen, Groningen Eelde.

Formulierungsregeln: „offene Kategorie“ und „spezielle Kategorie“ einmal kurz erklären
(offene Kategorie = der übliche Fall für Hobby und Urlaub, ohne Betriebsgenehmigung). Aussagen
aus der Begründung als solche kennzeichnen („according to the explanatory notes“). Die
Aussage zu Zone 4 und offene Kategorie als Folge der 120-m-Grenze formulieren, nicht als
Verbot aus Artikel 3a. Die niederländischen Fachwörter einmal in Klammern nennen
(open categorie, klaring, luchtverkeersleiding) — in allen Sprachen außer der niederländischen
Fassung, die diese Wörter ohnehin verwendet.

## Wege

- **A — eigene Regelseite (gewählt vom Nutzer).** Eigene Datei, Stil und Technik der deutschen
  Seite, Grafik als Querschnitt, Quellenliste, Knopf zur Live-Karte. Mittlerer Aufwand.
- **B — A plus Kartenbild je Flughafen.** Mehr Aufwand; Bilder veralten bei Zonenänderungen.
  Verworfen für jetzt, später nachrüstbar.
- **C — Kapitel in der deutschen Seite.** Wenig Aufwand, aber unübersichtlich und für die
  Zielgruppe schwer zu finden. Verworfen.

## Aufbau der Seite

Von oben nach unten, alles in sieben Sprachen:

1. **Leiste** wie auf der deutschen Seite: Zurück zu SkyCheck, Hell/Dunkel-Schalter,
   Flaggen-Auswahl für die Sprache.
2. **Kopf:** Titel „Drone rules near Dutch airports (CTR zones)“, eine Zeile Stand
   („Rules in force since 26 November 2026 · page checked 2026-12-18“), ein Satz Einordnung.
3. **Kurzantwort für die offene Kategorie** als hervorgehobener Kasten: „Flying as a tourist or
   hobby pilot? Inside the control zones of the five civil airports you may only fly in zone 3.
   Zones 1, 2A and 2B are closed to you. Military control zones and the Dutch part of the
   Niederrhein and Kleine-Brogel control zones are closed too. Outside these control zones
   other no-fly zones can still apply — check the live map.“ (Deutsch: „Als Tourist oder
   Hobby-Pilot unterwegs? In den Kontrollzonen der fünf Zivilflughäfen darfst du nur in Zone 3
   fliegen. Die Zonen 1, 2A und 2B sind für dich gesperrt, ebenso die militärischen
   Kontrollzonen und der niederländische Teil der Kontrollzonen Niederrhein und Kleine-Brogel.
   Außerhalb dieser Kontrollzonen können andere Flugverbotszonen gelten — sieh in der
   Live-Karte nach.“) Darunter der Knopf
   „Open the live map“ → `https://skycheck-nl.netlify.app/`.
4. **Grafik:** Querschnitt durch eine CTR als SVG, per JavaScript erzeugt wie `buildScene` der
   deutschen Seite. Waagerecht: Flughafen in der Mitte, Marken bei etwa 2 km und etwa 5 km,
   Rand der CTR, außerhalb. Senkrecht: 45 m, 120 m, Obergrenze der CTR. Flächen: Zone 1, 2A,
   2B, 3, 4, jeweils beschriftet. Farben wie in der App: Zone 1, 2A, 2B rot; Zone 3 und 4 gelb;
   außerhalb neutral. Jede Fläche trägt zusätzlich ein Textkürzel zur offenen Kategorie (kein
   Farbcode allein). Ein Gebäude in Zone 2B mit 30-m-Hülle zeigt die Ausnahme. Hinweiszeile:
   Entfernungen ungefähr, nicht maßstabsgetreu. In der Grafik stehen nur Kürzel („Zone 2A“,
   „45 m“); die langen, übersetzten Texte stehen in einer Legende darunter, damit die Grafik
   bei 360 px lesbar bleibt. Farben über CSS-Variablen, lesbar in Hell und Dunkel.
5. **Zonentabelle** (Inhaltsvorgabe oben), auf dem Handy als Karten untereinander; die
   Spaltenbeschriftungen stehen dann übersetzt in jeder Karte.
6. **Regeln je Zone** als kurze Karten, je Zone zwei bis drei Sätze, mit Verweis auf den
   Absatz von Artikel 3a.
7. **Sonderfälle:** 30-Meter-Regel; Kontrollverlust; Militärflugplätze; Niederrhein und
   Kleine-Brogel; Missionsplan-Frist (zwei Werktage, 10:00 Uhr) für die spezielle Kategorie.
8. **Hinweis zur App:** SkyCheck zeigt Zone 1, 2A, 2B rot und Zone 3 und 4 gelb; gelb heißt
   „Zone vorhanden, Bedingungen beachten“, nicht „frei“. Zone 4 erscheint nicht im
   Karten-Overlay (Untergrenze 120 m), wohl aber in der Punktabfrage.
9. **Was diese Seite nicht abdeckt:** ein Absatz mit Link zur Regierungsseite für die
   allgemeinen Regeln (Registrierung, Kompetenznachweis, weitere Verbotszonen).
10. **Originalquellen** als Liste, jede mit Herausgeber, Titel in Originalsprache, Sprache der
    Quelle und einem Satz, was dort steht.
11. **Fußzeile:** keine Rechtsauskunft, keine amtliche Seite, verbindlich ist der amtliche
    Text; Link zu SkyCheck und zur deutschen Regelseite; Impressum wie auf der deutschen Seite.

### Quellenliste (jede Adresse vor dem Einbau prüfen)

| Herausgeber | Was | Adresse |
|---|---|---|
| Ministerie van Infrastructuur en Waterstaat | Geltender Text der Regeling zonering onbemande luchtvaartuigen, Artikel 3a–3c | `https://wetten.overheid.nl/BWBR0044597/2026-11-26/0` |
| Staatscourant | Änderungsregelung 2026, 33389 mit Begründung und Anlagen (Karten) | `https://zoek.officielebekendmakingen.nl/stcrt-2026-33389.html` |
| LVNL (Flugsicherung) | Procedures for drone flights in civil CTRs (englisch) | `https://en.lvnl.nl/services/drones/procedures-for-drone-flights-in-civil-ctrs` |
| LVNL | Dronevluchten in CTR's per 26 november 2026 (niederländisch) | `https://www.lvnl.nl/diensten/drone-aanvragen-in-ctrs-per-26-november-2026` |
| LVNL | GoDrone-Karte | `https://map.godrone.nl/` |
| Ministerie van IenW | Vliegen in de buurt van luchthavens of CTR’s (niederländisch; nachträglich ergänzt, von LVNL als maßgebliche Seite für Zone 2A und 3 genannt) | `https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/vliegen-rondom-een-luchthaven` |
| Government of the Netherlands | Where can I fly a drone? (englisch) | `https://www.government.nl/documents/question-and-answer/aviation/where-can-i-fly-a-drone` |
| Ministerie van IenW | Amtliche Zonendatei (Seite „Onbemande luchtvaart“) | `https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart` |
| Europäische Union | Durchführungsverordnung (EU) 2019/947 | `https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj` |

Prüfung: Jede Adresse muss beim Bau erreichbar sein und zum Titel passen. `wetten.overheid.nl`
weist automatische Abrufe mit einer Browserprüfung ab. Deshalb prüft die steuernde Sitzung alle
Adressen vor dem ersten Umsetzungsschritt im Browser, liest die LVNL-Seite vollständig und gibt
dem Umsetzer die bestätigte Liste und die LVNL-Kernsätze mit (Entscheidung des Schreibers).
Eine Adresse, die sich nicht bestätigen lässt, kommt nicht auf die Seite. ILT (Aufsicht) wird
nur verlinkt, wenn der Umsetzer eine passende amtliche Seite findet und liest.

## Technik

- **Eine Datei** `nl-ctr-drone-rules.html` im Wurzelverzeichnis, ohne Build, ohne neue
  Abhängigkeit, gleiche Schriften wie die deutsche Seite (Google Fonts sind in der CSP erlaubt).
- **Sprachen:** Tabelle `T` mit `en, de, fr, es, it, nl, pl`, Knoten mit `data-i18n` /
  `data-i18n-html`, Flaggen-Auswahl und Erkennung (`?lang=`, gespeicherte Wahl,
  `navigator.language`) wie auf der deutschen Seite. Abweichung: Ohne Treffer ist die Sprache
  **Englisch**, und der Text im HTML (ohne JavaScript sichtbar) ist Englisch. Die Auswahl
  liegt in einer reinen Funktion `pickLang(param, stored, nav)`, damit sie ohne Seite testbar
  ist. Eigene Speicher-Schlüssel `nlctr-lang`, `nlctr-theme`.
- **Hell/Dunkel** wie auf der deutschen Seite, mit frühem Setzer im `<head>`.
- **Gemeinsamer Code:** Die deutsche Seite wird nicht umgebaut. Flaggen, Schalter und
  Grundgestaltung werden übernommen (kopiert); eine gemeinsame Datei wäre ein eigener Umbau.
- **Quellen-Adressen** als Konstanten an einer Stelle, damit ein Test sie prüfen kann.
- **Einbindung in die App (`skycheck.html`):** In der Niederlande-Variante zeigt die
  Quellenleiste der Startseite als erstes hervorgehobenes Feld „📐 CTR drone rules“ mit Link
  auf die neue Seite, an Stelle des deutschen Felds „CTR-Höhenregeln“. In allen anderen
  Varianten bleibt alles wie bisher. Die Beschriftung folgt der Sprache der App (5 Sprachen).
  Umsetzung: Das Feld steht heute fest im HTML (ohne Sprachschlüssel); beim Start und in
  `applyLang()` setzt die App bei `COUNTRY === 'nl'` Adresse und Text über einen neuen
  Sprachschlüssel und hängt `?lang=<Sprache der App>` an. Der Test prüft diese Logik.
  Die neue Seite und die deutsche Seite verlinken sich gegenseitig in der Fußzeile.
- **Suchmaschinen:** `<title>`, Beschreibung und `lang`-Attribut folgen der Sprache; die
  englische Fassung ist die im HTML ausgelieferte.
- **Übersetzungstabelle und Quellen-Konstanten** stehen in einem eigenen, per Namenssuche
  auslesbaren Abschnitt (Stil der vorhandenen Tests, z. B. `tests/client-zone-status.test.mjs`).
- **Version:** Auf dem Feature-Branch bleibt `APP_VER` unverändert (bewusste Abweichung von
  der Regel „jede Änderung erhöht die Version“, wie bei v121). `APP_VER` 26.12.122.0, `sw.js`-Cache-Name, Dokumentation und Wiki erst beim
  Release auf ausdrückliche Ansage des Nutzers („push v122“).

## Tests

Neue Datei `tests/nl-ctr-page.test.mjs` (Node, ohne Netz):

- Alle sieben Sprachen haben exakt dieselben Schlüssel; kein Wert ist leer.
- Jede Sprache nennt in der Zonentabelle fünf Zonen; die Verbotsaussage für Zone 1, 2A und 2B
  und die Erlaubnisaussage für Zone 3 sind je Sprache vorhanden (über feste Schlüssel, nicht
  über Wortsuche).
- Alle Quellen-Adressen beginnen mit `https://`, kommen je genau einmal als Konstante vor und
  stehen auf einer Liste erlaubter Hosts (einschließlich `eur-lex.europa.eu`).
- Rückfallsprache ist `en`; `?lang=xx` mit unbekanntem Wert ergibt `en`.
- Der Skript-Block besteht `node --check`.
- `skycheck.html`: Die Niederlande-Variante verlinkt die neue Seite, die deutsche Variante
  weiter `ctr-hoehenregeln.html`.

Dazu vor der Übergabe: Sichtprüfung bei 360 px, 430 px und Desktop, hell und dunkel, in
mindestens Englisch, Deutsch und Niederländisch; kein seitlicher Überlauf; Grafik lesbar.
Die Erreichbarkeit der Quellen wird beim Bau einmal geprüft und im Bericht festgehalten.

## Übersetzungen

Englisch ist der Ausgangstext. Die sechs anderen Sprachen werden daraus übersetzt, mit
einheitlichen Begriffen für „offene Kategorie“, „spezielle Kategorie“, „Freigabe“,
„Flugsicherung“ je Sprache (die deutsche Seite ist die Vorlage für die Fachsprache). Die
niederländische Fassung verwendet die Wörter des Gesetzestexts. Der Nutzer liest Deutsch und
Englisch gegen; die übrigen Sprachen werden nicht von einem Muttersprachler geprüft.

## Bekannte Grenzen

- Entfernungen und Höhenbänder der Zonen stammen aus der Begründung und sind ungefähr; die
  Karten der Anlage 1a (Bilder) wurden nicht ausgewertet.
- Die Seite altert: Ändert das Ministerium die Regelung, bleibt die Seite stehen, bis jemand
  sie anpasst. Deshalb die sichtbare Zeile „geprüft am“.
- Fünf der sieben Sprachfassungen sind ungeprüfte Übersetzungen.
- Die Seite erklärt nur die Flughafenzonen, nicht alle Verbotszonen der Niederlande.

## Dem Umsetzer überlassen

Genaue Gestaltung der Grafik und der Karten, Wortlaut der Texte im Rahmen der Inhaltsvorgabe,
Aufteilung des Skripts, Namen der i18n-Schlüssel.

## Nachtrag 2026-12-18: Quellenprüfung

Alle Adressen der Quellenliste wurden im Browser geöffnet und passen zum Titel. Der GoDrone-User-Guide (PDF) wurde nicht geprüft und entfällt. Die Regierungsseite „Where can I fly a drone?“ nennt für die offene Kategorie noch pauschal „areas around airports“ und ist bei den Flughafenzonen womöglich nicht auf dem Stand vom 26.11.2026; sie wird nur für die allgemeinen Regeln verlinkt. Telefonnummern kommen nicht auf die Seite. Die bestätigte Liste und die Kernsätze stehen im Plan.
