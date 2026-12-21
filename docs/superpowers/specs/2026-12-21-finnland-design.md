# Finnland (`skycheck-fi`) — Entwurf

Stand 2026-12-21. Ziel-Version v26.12.124.0. Auftrag des Nutzers: „Finnland entwerfen“, dann
„mach mit finnland weiter“ (ohne die Ampel-Frage zu beantworten → Ampel nach meiner Empfehlung
„wie Rumänien“, als meine Entscheidung markiert; der Nutzer kann sie vor dem Release ändern).

## Absicht

Finnland wird die sechzehnte Länder-Variante. Piloten (vor allem Touristen, offene Kategorie)
sollen am Prüfpunkt sehen, ob eine amtliche finnische UAS-Zone gilt und wer zustimmen muss.

## Quelle (am 2026-12-21 abgerufen)

- Herausgeber: Traficom (Liikenne- ja viestintävirasto). Seite:
  `https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa`
- Datei: `https://eservices.traficom.fi/Ilmatilasovellus/api/uas-reservations/json?lang=fi`
  (1,7 MB, gzip rund 83 KB; kein CORS-Kopf; `lang=en` liefert dieselben finnischen Texte).
- Aufbau: `{ title: "Finnish UASZoneVersion <Datum>", description, features: [...] }`, je Zone
  `identifier, country ("FIN"), name, type ("COMMON"), restriction, reason[1], applicability[1],
  zoneAuthority [{name:"Traficom"}], extendedProperties.exceptionPermit (finnischer Text, fehlt
  bei 39), geometry[1] { uomDimensions M|FT, lowerVerticalReference/upperVerticalReference
  AGL|AMSL (immer gleich), lowerLimit? , upperLimit?, horizontalProjection Polygon }`.
- 746 Zonen: `PROHIBITED` 35 (alle SENSITIVE), `REQ_AUTHORISATION` 591 (425 SENSITIVE,
  166 AIR_TRAFFIC), `NO_RESTRICTION` 120 (alle SENSITIVE; „erlaubende“ Zonen, v. a. Modellflugplätze).
- Untergrenze: fehlt bei 702; 50 m bei 25 Zonen, 120 m bei 19 Zonen (Flugplatz-Zonen C und D).
- Gültigkeit: jede Zone hat ein Fenster (`startDateTime`, meist `endDateTime` 2027-04 oder 2050);
  2 Fenster beginnen in der Zukunft, 2 Zonen haben Wochentags-Zeitpläne.
- Lizenz: keine genannt; die Seite untersagt rechtswidrige Nutzung und Nutzung, die die
  Privatsphäre gefährdet. Die Datei ist laut Seite für externe Dienstanbieter gedacht.
- Regeln (Traficom, „How to apply UAS geographical zones“, „Airspace restrictions“): Zonen sind
  verbietend, beschränkend oder erlaubend. In erlaubenden Zonen gelten Sonderrechte für den
  Antragsteller; alle anderen fliegen nach den normalen Regeln der offenen Kategorie.
  Nicht in der Datei: R- und P-Gebiete, Luftbild-Beschränkungszonen, NOTAMs (Traficom verweist
  auf ais.fi).

## Ziele / Nicht-Ziele

- Ziel: Snapshot wie LU/NO/EE/RO, Punktabfrage und Karten-Overlay, wöchentliche Aktualisierung.
- Nicht-Ziel: NOTAMs, R-/P-Gebiete, Luftbildzonen (keine abrufbare Quelle geklärt → fester Hinweis);
  höhenabhängige Ampel; Auswertung von Wochentags-Zeitplänen; Finnisch als Oberflächensprache.
- Anti-Ziel: Grün, wo eine verbietende oder beschränkende Zone gilt. Gelb/Rot allein wegen einer
  erlaubenden Zone.

## Wege

1. **Snapshot über den vorhandenen ED-269-Pfad (gewählt).** Datei passt fast unverändert;
   kein CORS → Function nötig; `group`-Mechanik von Rumänien trägt die Ampel.
2. Live-Proxy je Abfrage: frischer, aber 1,7 MB je Aufruf und abhängig vom Traficom-Server.
3. Direkt im Browser: scheidet aus (kein CORS).

## Ampel (meine Entscheidung nach Empfehlung „wie Rumänien“)

| Gruppe (`extendedProperties.group`) | Bedingung in der Quelle | Anzahl | `restriction` im Snapshot | Ampel |
|---|---|---|---|---|
| `fiProhibited` | `PROHIBITED` | 35 | `PROHIBITED` | rot |
| `fiSensitive` | `REQ_AUTHORISATION` + `SENSITIVE` | 425 | `PROHIBITED` | rot („nur mit Zustimmung“) |
| `fiAirfield` | `REQ_AUTHORISATION` + `AIR_TRAFFIC` | 166 | `REQ_AUTHORISATION` | gelb |
| `fiPermissive` | `NO_RESTRICTION` | 120 | `NO_RESTRICTION` | kein Einfluss, blauer Info-Eintrag |

Jede andere Kombination aus `restriction` und `reason` bricht den Bau ab.

## Bau (`scripts/build-eu-zones.mjs fi <in> <out>`)

- `MIN_ZONES.fi = 500`. Neuer Zweig `buildFiZones(data, opts)`.
- Abbruch (alter Snapshot bleibt) bei: `country` ≠ `FIN`, `type` ≠ `COMMON`, unbekannter
  `restriction`/`reason`-Kombination, `reason` nicht genau ein Eintrag, nicht genau ein
  Geometrie-Volumen, Projektion ≠ Polygon, `uomDimensions` ∉ {M, FT}, Höhenbezug ∉ {AGL, AMSL},
  nicht genau ein `applicability`-Eintrag mit lesbarem `startDateTime`, Geometrieverlust beim Säubern.
- Je Zone: `identifier` `FI-<amtliche Kennung>`, `country: 'FIN'`, `name` (amtlich, getrimmt),
  `type: 'COMMON'`, `restriction` laut Tabelle, `reason`, `applicability` (nur
  `permanent`, `startDateTime`, `endDateTime`; `schedule` entfällt), `zoneAuthority`
  `[{ name: 'Traficom', siteURL: <Seite oben> }]`, `geometry` (ein Volumen; fehlt `lowerLimit`
  und ist der Bezug AGL, wird `lowerLimit: 0` gesetzt; sonst Werte unverändert),
  `extendedProperties: { group, official }` (`official` = `exceptionPermit`, Leerraum zu einem
  Leerzeichen, getrimmt; fehlt er, leerer String),
  `message` = fester englischer Satz der Gruppe, danach bei vorhandenem `official`
  ` Official text (Finnish): <official>`.
- Feste englische Sätze: `fiProhibited` „Prohibited UAS zone. Drone flights are not allowed.“ ·
  `fiSensitive` „Restricted UAS zone. A flight needs the prior consent of the body named in the official text.“ ·
  `fiAirfield` „Restricted UAS zone around an aerodrome or heliport. A flight needs an agreement with the aerodrome operator or air traffic services, or must follow the published local procedures.“ ·
  `fiPermissive` „Permissive UAS zone. It grants special rights to its applicant (for example a model flying club); everyone else flies under the normal open category rules.“
- Doppelte amtliche Kennung: das erste Vorkommen behält `FI-<Kennung>`, jedes weitere bekommt in Dateireihenfolge `-2`, `-3`, …; mehr als 5 Dubletten in einer Datei brechen den Bau ab (`fi: zu viele doppelte Kennungen`).
- Reihenfolge: erst nicht-`PROHIBITED`, dann `PROHIBITED` (wie Rumänien).
- Konsole: `fi Gruppen: fiProhibited n, fiSensitive n, fiAirfield n, fiPermissive n`.

## Auslieferung

- `netlify/functions/zones-ed269.js`: `fi: 'FI'`; `HIDE_HIGH_IN_OVERLAY.fi` (Volumen mit
  Untergrenze ab 120 m fehlen im Overlay, die Punktabfrage behält sie); `ext.official` wird als
  `official` durchgereicht (wie `contact`). `netlify.toml` `included_files` um
  `data/uas-zones-fi.json`.
- `netlify/functions/webcams.js`: `fi` in `COUNTRIES`.
- Workflow `update-eu-zones.yml`: Schritt „Finland“ nach dem Muster der anderen (einfacher
  `curl`-Abruf der Datei oben, dann Bau); überall, wo die Länder aufgezählt sind, `fi` ergänzen.
  Weiter ohne Artefakte und ohne Cache.

## Client (`skycheck.html`)

- Ländertabellen um `fi`: Erkennung (`skycheck-fi`, `?country=fi`), Startsprache `en`,
  Wahrzeichen `Senaatintori, Helsinki`, Bounding-Box `19.0,59.4,31.7,70.2`, Ländercode `FI`,
  Namen (de Finnland, en Finland, fr Finlande, es Finlandia, pl Finlandia), Quellen-Chip
  „Traficom“ (Link: Seite oben), Länder-Kachel 🇫🇮, `ZONE_ATTRIBUTION.fi = '© Traficom'`,
  `ED269_COUNTRIES`, `OVERLAY_ALL`, lokaler Fallback wie die anderen Snapshot-Länder
  (inkl. Overlay-Filter ab 120 m und Durchreichen von `official`).
- Neue Funktion `fiZoneText(zone)` → `{ desc, reason }`: `desc` = übersetzter Satz der Gruppe,
  bei vorhandenem `zone.official` gefolgt von der übersetzten Einleitung „Amtlicher Text
  (Finnisch):“ und dem Originaltext; `reason` nur für `fiAirfield`. Die Zonenliste nutzt für
  Zonen mit `group` den passenden Textbauer (Rumänien unverändert).
- `evalZoneStatus`: `fiPermissive` beeinflusst weder Stufe noch Gründe (auch nicht, wenn
  inaktiv); `fiAirfield` gelb mit dem festen Grund `fiAirfieldReason` ohne Zonennamen (mehrere
  Flugplatz-Zonen am Punkt ergeben einen einzigen Grund); `fiSensitive` rot mit eigenem Grund
  `fiSensitiveReason` statt „Flugverbot“; `fiProhibited` läuft über den vorhandenen Zweig
  (Typ `PROHIBITED` → rot, `zoneNoFly`). Inaktive Zonen (Fenster noch
  nicht begonnen oder abgelaufen) wie bisher gelb „derzeit inaktiv“.
- Fester Hinweis `fiNotice` in der Infotafel (wie `roNotice`), fünf Sprachen. Deutsch:
  „Quelle: Traficom (keine Nachnutzungslizenz genannt); Stand bis zu 7 Tage alt. Nicht enthalten:
  militärische Sperr- und Beschränkungsgebiete, Luftbild-Verbotszonen und NOTAMs — vor dem Flug
  bei ais.fi prüfen. In beschränkenden Zonen ist die Zustimmung der genannten Stelle nötig.“
- Neue i18n-Keys (de, en, fr, es, pl): `fiProhibited`, `fiSensitive`, `fiAirfield`,
  `fiPermissive`, `fiOfficial` (Einleitung), `fiAirfieldReason`, `fiSensitiveReason`, `fiNotice`.
- Fremdtext (`official`, Name) wird wie bisher maskiert ausgegeben.

## Bekannte Grenzen

- Amtliche Texte nur auf Finnisch; sie nennen teils Ansprechpersonen, E-Mail-Adressen und
  Telefonnummern (amtlich veröffentlicht, unverändert übernommen — meine Entscheidung).
- Keine NOTAMs, R-/P-Gebiete, Luftbildzonen. Keine höhenabhängige Ampel (Zone C gilt erst ab
  50 m, erscheint trotzdem gelb). Wochentags-Zeitpläne nicht ausgewertet (2 Zonen).
- Sensible Orte sind rot, obwohl die amtliche Einstufung „beschränkend“ ist.
- Die Zone C Utti existiert amtlich doppelt (Wochenende ab 50 m, werktags ab Boden); weil Zeitpläne nicht ausgewertet werden, gelten beide dauerhaft.
- Herausgeber nennt keine Lizenz. Netlify-Seite `skycheck-fi` legt der Nutzer an (vor dem Release klären).

## Dem Bauer überlassen

Benennung interner Helfer, Testaufteilung, genaue Stellen im Client nach dem Muster Rumänien.
