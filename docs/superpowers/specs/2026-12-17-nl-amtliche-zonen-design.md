# SkyCheck v120 — Niederlande auf die amtliche Zonendatei umstellen

Stand: 2026-12-17 · Branch `feature/v120-nl-amtliche-zonen` · Zielversion `v26.12.120.0`

## Anlass

Seit dem 26.11.2026 sind die zivilen Kontrollzonen der Niederlande (Schiphol, Rotterdam,
Lelystad, Maastricht, Groningen Eelde) in die Zonen 1, 2A, 2B, 3 und 4 unterteilt
(Regeling zonering onbemande luchtvaartuigen). SkyCheck-NL liest die Zonen bisher aus dem
EASA Common Repository (`Netherlands_ED318/FeatureServer/93`). Diese Ebene

- wurde zuletzt am 2025-05-05 geändert und kennt die neue Zonierung nicht,
- enthält nur 162 von 761 amtlichen Zonen (alle 546 Kreiszonen fehlen),
- ist an den Flughäfen falsch: Am Flughafen Schiphol, in Amsterdam, am Flughafen Rotterdam
  und in Rotterdam liefert sie keine Zone. SkyCheck zeigt dort „keine Einschränkung“.

## Ziel

SkyCheck-NL liest die Zonen aus einem wöchentlichen Snapshot der amtlichen ED-318-Datei des
Ministerie van Infrastructuur en Waterstaat, über die bestehende Snapshot-Strecke der Länder
LU/NO/EE/SE/BE. Die Ampel bewertet aus Sicht der offenen Kategorie.

### Erfolgskriterien (Snapshot vom Stand 26.11.2026, Suchradius 100 m)

| Punkt | lat / lon | Zonen in der Liste | Ampel (Zonen) |
|---|---|---|---|
| Flughafen Schiphol | 52.3086 / 4.7634 | CTR Zone 1 Schiphol, CTR Zone 4 Schiphol | rot |
| Amstelveen | 52.30 / 4.86 | CTR Zone 2A, 2B, 4 Schiphol | rot |
| Amsterdam Noord | 52.401 / 4.895 | CTR Zone 3, 4 Schiphol | gelb |
| Amsterdam Dam | 52.3731 / 4.8932 | CTR Zone 3, 4 Schiphol; Gedenktag-Gebiet „derzeit inaktiv“ | gelb (außer um den 4. Mai: rot) |
| Flughafen Rotterdam | 51.9569 / 4.4379 | CTR Zone 1 Rotterdam, CTR zone 4 | rot |
| Rotterdam Zentrum | 51.9225 / 4.4792 | CTR Zone 2A, 2B Rotterdam, zone 4 | rot |
| Delft | 52.011 / 4.357 | CTR Zone 3 Rotterdam, zone 4 | gelb |
| Amsterdam IJburg | 52.355 / 4.97 | keine | grün |

Bei CTR Zone 3 steht in der Beschreibung, dass die offene Kategorie erlaubt ist, nicht der
fehlerhafte amtliche Text.

## Nicht im Umfang

- Live-Abruf befristeter Gebiete (NOTAM) für die Niederlande.
- Auswertung von Wochentags-/Uhrzeit-Zeitplänen (`schedule`) in Gültigkeitsfenstern; bleibt
  die bekannte Grenze aller Snapshot-Länder.
- Höhenabhängige Ampel (SkyCheck kennt keine geplante Flughöhe).
- Irland und Portugal, die weiter aus dem EASA Common Repository lesen (Aktualität dort ist
  ein eigenes Folgethema).
- Release-Schritte (Versions-Bump, README, CLAUDE.md, Wiki, Tag, Merge, Push): erst auf
  ausdrückliche Ansage des Nutzers. Der Plan enthält sie als letzten, getrennten Abschnitt.

## Was auf keinen Fall passieren darf

- Ein Punkt in Zone 1, 2A oder 2B zeigt Gelb oder Grün.
- Ein kaputter, abgeschnittener oder unerwartet aufgebauter Download ersetzt einen guten
  Snapshot.
- Eine unbekannte Form von `restrictionConditions` wird stillschweigend als „erlaubt“ gelesen.

## Quelle und Rechtslage

- Seite: `https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart`
  Satz mit dem Link: „Deze geografische zones zijn ook te downloaden via een
  [JSON-bestand](…) (versie november 2026).“ Es ist der einzige Datei-Download der Seite.
- Datei (Stand heute):
  `https://www.nieuwsienw.nl/api/documents/downloadfile?sectionid=178144&fileid=1864793&forcedownload=true`
  → `ED318zoneringsbestand_v3.7_26-nov-2026.json`, 3 784 593 Bytes, `application/json`.
  Die `fileid` wechselt mit jeder Fassung; `sectionid` ist bisher gleich geblieben, gilt aber
  nicht als gesichert.
- Lizenz: `https://www.luchtvaartindetoekomst.nl/service/copyright` — „Tenzij anders vermeld
  is op de inhoud van deze website de Creative Commons zero verklaring (CC0 1.0) van
  toepassing.“ Die Datei liegt auf `nieuwsienw.nl` und wird dort nicht eigens genannt.
  SkyCheck behandelt sie als CC0 und nennt das Ministerium als Quelle.
- Kein fester Aktualisierungstakt angegeben. Die Fassung vom 26.11. wurde am 18.11.
  ausgestellt, also vor Inkrafttreten veröffentlicht.

### Aufbau der Datei (ED-318 „layered GeoJSON“)

`FeatureCollection` mit `metadata` (`validFrom` 2026-11-26T00:00:00Z, `validTo`
2027-12-31T23:59:59Z, `issued`) und 761 Features. Dasselbe Format wie die schwedische
ED-318-Datei, die `seEd318()` in `scripts/build-eu-zones.mjs` bereits liest.

- `geometry`: 215 × `Polygon`, 546 × `Point` mit `extent: { subType: 'Circle', radius }`
  (Meter). Höhenband in `geometry.layer`: `lower`, `upper`, `uom` (`m` oder `ft`),
  beide Bezüge immer `AGL`.
- `properties.identifier` (eindeutig, z. B. `7.108`), `name` (nur `nl-NL`), `message`
  (`nl-NL` und `en-GB`), `type` (`CONDITIONAL` 699, `REQ_AUTHORIZATION` 52, `PROHIBITED` 10),
  `reason` (`SENSITIVE` 587, `AIR_TRAFFIC` 122, `OTHER` 52), `restrictionConditions`,
  `limitedApplicability` (je genau ein Fenster, Ende 2099-12-31; 17 Zonen mit `schedule`),
  `zoneAuthority` (Name als Sprach-Liste; `siteURL` nur bei der ILT).

`restrictionConditions` kommt in genau sechs Formen vor:

| Form | Anzahl | Bedeutung |
|---|---|---|
| `(UAS_CATEGORY=[SPECIFIC,CERTIFIED] AND AUTHORIZED)` | 615 | offene Kategorie ausgeschlossen |
| `UAS_CATEGORY=[SPECIFIC,CERTIFIED]` | 55 | offene Kategorie ausgeschlossen |
| `AUTHORIZED` | 52 | nur mit Genehmigung (militärische Übungsgebiete) |
| `(UAS_CATEGORY=[SPECIFIC,CERTIFIED] OR ((UAS_CATEGORY=OPEN) AND (UAS_CLASS=[C0,C1,C2])))` | 23 | offene Kategorie mit Klassen-Auflage (Tiefflugstrecken) |
| `SPECIALOPERATION` | 10 | amtlich gesperrte Gebiete |
| `(UAS_CATEGORY=[OPEN,SPECIFIC,CERTIFIED] AND AUTHORIZED)` | 6 | offene Kategorie erlaubt (CTR Zone 3) |

Höhenbänder der neuen CTR-Zonen: Zone 1 und Zone 3 0–120 m, Zone 2A 0–45 m, Zone 2B
45–120 m (gleiche Fläche wie 2A), Zone 4 394 ft bis CTR-Obergrenze (6 Flächen).

### Zwei Fehler in der amtlichen Datei

1. Bei CTR Zone 3 von Schiphol, Rotterdam, Lelystad (zwei Flächen) und Maastricht lautet
   `message` „Flights in the OPEN cat. are not allowed in SPEC cat. a privilege on the OA is
   required“, obwohl `restrictionConditions` die offene Kategorie erlaubt. Nur Groningen
   (7.93) trägt den passenden Text („Contact the police immediately in the event of loss of
   control over the unmanned aircraft“).
2. Die fünf Gedenktag-Gebiete „Verboden gebied tijdens Dodenherdenking 4 mei …“ (7.82,
   7.84–7.87, Kreise bis 3704 m, eines über dem Dam in Amsterdam) sind `PROHIBITED` mit
   einem Dauerfenster bis 2099 und leerem `schedule: []`. Wörtlich gelesen wäre die
   Amsterdamer Innenstadt ganzjährig gesperrt.

## Bauwege

Technisch gibt es einen sinnvollen Weg: Die Niederlande werden sechstes Land der
Snapshot-Strecke. Verworfen: ein eigener Client-Adapter, der die 3,8-MB-Datei im Browser
lädt (kein CORS gesichert, wechselnde Adresse), und Warten auf die EASA-Ebene (seit 19
Monaten unverändert, zudem lückenhaft).

Zur Einstufung standen drei Wege zur Wahl:

| Weg | Rot wird | Abwägung |
|---|---|---|
| 1 — überall nach der Bedingung | jede Zone unter 120 m, die die offene Kategorie ausschließt (664 Zonen) | einheitlich, unabhängig von Namen; viel Rot, auch Hafen- und Industriegebiete |
| 2 — nur Luftverkehr | wie 1, aber nur `reason` `AIR_TRAFFIC` (87 Zonen) | Rot nur bei Kollisionsgefahr mit bemannter Luftfahrt |
| 3 — nur die benannten CTR-Zonen | „CTR Zone 1/2A/2B“ per Namensvergleich | kleinste Abweichung; Eindhoven bliebe gelb, hängt an Namenstexten |

**Entscheidung des Nutzers: Weg 1.** Vorangegangene Entscheidung des Nutzers: Zone 1, 2A
und 2B rot, Zone 3 gelb.

## Entwurf

### Einstufung (`restriction`) im Build-Skript

Rot und Gelb entstehen allein im Snapshot. Die Ampel der Snapshot-Länder wird rot, wenn der
Zonentyp `PROHIBITED` ist, sonst gelb (`evalZoneStatus`); der Client bekommt dafür keine
neue Logik. Regel je Zone, in dieser Reihenfolge:

1. Amtlich `PROHIBITED` → `PROHIBITED`.
2. Untergrenze ab 120 m über Grund (Fuß × 0,3048, auf ganze Meter gerundet; 394 ft zählt
   als 120 m) → amtliche Einstufung. Betrifft heute 14 Zonen: die 6 Flächen der Zone 4 und
   8 militärische Übungsgebiete, die erst in der Höhe beginnen.
3. `restrictionConditions` schließt die offene Kategorie aus (Formen 1 und 2 der Tabelle:
   eine `UAS_CATEGORY`-Liste ohne `OPEN` und kein eigener `UAS_CATEGORY=OPEN`-Zweig)
   → `PROHIBITED`.
4. Sonst amtliche Einstufung (`REQ_AUTHORIZATION` → `REQ_AUTHORISATION`).

Ergebnis für die heutige Datei: 674 rot (10 amtlich + 664 nach Regel 3), 87 nicht rot
(52 militärische Übungsgebiete, davon 8 erst ab 120 m; 23 Tiefflugstrecken; 6 × Zone 4;
6 × Zone 3).

Eine `restrictionConditions`-Form, die nicht zu den sechs bekannten gehört, bricht den Bau
ab (der alte Snapshot bleibt). Verglichen wird nach Entfernen aller Leerzeichen wörtlich
gegen die sechs Formen der Tabelle; es gibt keinen allgemeinen Parser, der eine neue Form
als bekannt durchlassen könnte. Eine rein kosmetische Änderung des Ministeriums macht den
Wochenlauf also rot; das ist gewollt (Festlegung des Entwurfs). Ebenso brechen ab: ein
unbekannter `type`, ein Höhenbezug ungleich `AGL`, eine andere Einheit als `m`/`ft`. Diese
Prüfungen gelten nur für die Niederlande; Schwedens Zweig prüft Einheit und Bezug heute
nicht und bleibt so.

### Texte

- `name`: der niederländische Name.
- `message` (englisch, Standard) und `extendedProperties.localizedMessages` (`nl`, `en`):
  die amtlichen Texte.
- Widerspruchs-Korrektur: Erlaubt die Bedingung die offene Kategorie ohne Auflage (Form 6)
  und sagt der amtliche Text „OPEN cat. … not allowed“ bzw. „OPEN cat. vluchten zijn hier
  verboden“, wird der Text durch einen festen SkyCheck-Satz ersetzt (en/nl), sinngemäß:
  „Offene und spezielle Kategorie bis zur Obergrenze dieser Zone erlaubt, ohne vorherigen
  Kontakt zur Flugsicherung. Bei Kontrollverlust sofort die Polizei verständigen.“
  Passt der amtliche Text (Groningen), bleibt er.
- Hinweis bei Umstufung: Zonen, die nur wegen Regel 3 rot sind, bekommen an den Text
  angehängt (en/nl), sinngemäß: „SkyCheck zeigt diese Zone rot, weil die offene Kategorie
  hier nicht erlaubt ist. Amtliche Einstufung: bedingt.“
- `zoneAuthority[0]`: `name` = amtlicher Behördenname (Text der Sprach-Liste), `siteURL` =
  amtliche `siteURL`, falls `https`, sonst die Ministeriumsseite oben.

### Gedenktag-Gebiete (4. Mai)

Entscheidung des Nutzers (2026-12-17): nur am 4. Mai rot. Zonen, deren Name „Dodenherdenking 4 mei“
enthält, bekommen statt des Dauerfensters ein Fenster für den nächsten 4. Mai, ganzer Tag
nach niederländischer Ortszeit (3. Mai 22:00 UTC bis 4. Mai 22:00 UTC). Geschrieben werden
drei Fenster: der nächste 4. Mai, dessen Ende noch nicht vorbei ist, und die beiden
folgenden Jahre. So bleibt die Sperrung auch dann erhalten, wenn der Wochenlauf länger
ausfällt (Festlegung des Entwurfs). Die bestehende Regel aller Snapshot-Länder macht daraus:
ganzjährig „derzeit inaktiv“ (grau, gelbe Ampel, Hinweis „Not yet active — starts …“), ab
24 Stunden vor Beginn rot. Der wöchentliche Lauf schreibt das Jahr fort. Der Bau-Zeitpunkt
ist für Tests einstellbar.

### Gültigkeit der Datei

`metadata.validFrom` liegt mehr als 24 Stunden in der Zukunft → Bau bricht ab („Fassung gilt
noch nicht“), der alte Snapshot bleibt, der Lauf ist rot. `metadata.validTo` liegt in der
Vergangenheit → ebenso Abbruch. Fehlt `metadata` oder ist ein Datum unlesbar → Abbruch.

### Build-Skript `scripts/build-eu-zones.mjs`

- Neues Land `nl`, Eingabe eine Datei, Mindestzahl `MIN_ZONES.nl = 500`.
- Kennung `NL-<identifier>`, `country: 'NLD'`, `type: 'COMMON'`, `typeCode` = erster
  `reason`-Wert.
- Geometrie und Höhenband wie `seEd318()`; der gemeinsame Teil (Kreis/Polygon plus
  `geometry.layer` → Volumen) wird aus `seEd318()` herausgezogen und von beiden genutzt.
  Schwedens Ausgabe darf sich dadurch nicht ändern (bestehende Tests plus Vergleich des
  neu gebauten SE-Snapshots mit dem eingecheckten, soweit die Eingabedaten vorliegen;
  sonst genügen die Tests).
- `limitedApplicability` → `applicability` wie bei Schweden; `schedule` wird durchgereicht,
  nicht ausgewertet.
- Reihenfolge im Snapshot: nicht rote Zonen zuerst, rote zuletzt, damit Rot im Karten-Overlay
  oben liegt.

### Function `netlify/functions/zones-ed269.js` und `netlify.toml`

- `COUNTRIES` um `nl: 'NL'`; `included_files` um `data/uas-zones-nl.json`.
- Flächiges Overlay (`?all=1`) und der lokale Datei-Fallback im Client lassen für die
  Niederlande Volumen aus, deren Untergrenze bei 120 m oder höher liegt (Zone 4 würde sonst
  jede CTR flächig überdecken). In der Punktabfrage bleiben sie. Andere Länder unverändert.
  Hat eine Zone nur solche Volumen, fehlt sie im Overlay ganz. Function und Client-Fallback
  nutzen dieselbe Rundung wie das Build-Skript (Fuß × 0,3048, ganze Meter).

### Client `skycheck.html`

- `ED269_COUNTRIES` um `nl`.
- Entfernen: `NL_LAYER`, `_mapNL`, `fetchZonesNL`, `fetchAllZonesNL`, die `nl`-Zweige in
  `fetchZones` und `ensureAllZones`, `nl` in der EASA-Attribution der Karte.
- `COUNTRY_ZONE_SOURCES.nl`: „Ministerie van IenW (CC0)“ → Ministeriumsseite.
  `ZONE_ATTRIBUTION.nl`: „© Ministerie van Infrastructuur en Waterstaat (CC0)“.
- Der Grundtext im Banner für rote Zonen ist der vorhandene allgemeine („Flugverbotszone“);
  die Einzelheiten stehen in der Zonenliste. Kein neuer i18n-Schlüssel.
- `APP_VER`, `sw.js`-Cache: im Release-Abschnitt.

### Workflow `.github/workflows/update-eu-zones.yml`

- Neuer Schritt „Netherlands“ (wie die anderen: `continue-on-error`, 4 Minuten): Seite
  laden, den Download-Link suchen (Adresse beginnt mit
  `https://www.nieuwsienw.nl/api/documents/downloadfile?`, `&amp;` zu `&` wandeln). Genau ein
  Treffer ist nötig, sonst Fehler. Datei laden, `build-eu-zones.mjs nl`.
- `nl` in Auswahl, Plan-Schritt, Commit-Liste und Schluss-Prüfung; Titel und Kopfkommentar
  anpassen. Weiter ohne Artefakte und Cache.

### Erster Snapshot

`data/uas-zones-nl.json` und `.version` werden bei der Umsetzung aus der amtlichen Datei
(Stand 26.11.2026) gebaut und eingecheckt. Der Umsetzer lädt die Datei von der oben
genannten Adresse in ein temporäres Verzeichnis (der Nutzer hat diesem Download am
2026-12-17 zugestimmt); die amtliche Datei selbst wird nicht eingecheckt. Als Test-Eingabe
dient eine kleine, selbst geschriebene Datei im selben Format unter `tests/fixtures/`.

### Tests (`node --test "tests/*.test.mjs"`)

- `tests/build-eu-zones.test.mjs`: kleine NL-Eingabe mit allen sechs Bedingungsformen, Kreis
  und Polygon, Fuß und Meter; Einstufungsregel je Fall; Zone 4 bleibt nicht rot;
  Textkorrektur und Umstufungshinweis; Gedenktag-Fenster vor und nach dem 4. Mai;
  Abbruch bei unbekannter Bedingung, bei künftigem `validFrom`, bei abgelaufenem `validTo`,
  bei zu wenigen Zonen; Schweden unverändert.
- `tests/zones-ed269.test.mjs`: `country=nl` Punktabfrage und `all=1` (ohne Volumen ab 120 m).
- Prüfung gegen den eingecheckten Snapshot: die Erfolgskriterien-Tabelle oben
  (Uhr auf einen Tag außerhalb des 4.-Mai-Fensters gestellt).
- Client: `ED269_COUNTRIES` enthält `nl`, kein Verweis mehr auf `NL_LAYER`.

## Dem Umsetzer überlassen

- Genaue Wortlaute der festen Sätze (en/nl), solange der Sinn oben getroffen ist.
- Aufteilung in Hilfsfunktionen, Namen, Reihenfolge der Arbeitsschritte.
- Form der Link-Suche im Workflow (grep/sed), solange „genau ein Treffer“ gilt.

## Bekannte Grenzen nach der Umstellung

- Militärische Übungsgebiete mit Wochentags-Zeitplan bleiben dauerhaft gelb.
- Die Ampel unterscheidet nicht nach Flughöhe: In Zone 2A/2B ist sie rot, auch wenn die
  spezielle Kategorie dort fliegen darf.
- Betreiber der speziellen Kategorie sehen Rot, wo sie mit Berechtigung fliegen dürfen; der
  Zonentext sagt das.
- Der Stand hängt an der Datei des Ministeriums; ändert sich die Seite, wird der
  wöchentliche Lauf rot und der letzte Snapshot bleibt.
