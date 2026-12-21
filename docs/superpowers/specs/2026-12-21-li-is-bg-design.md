# Liechtenstein, Island, Bulgarien — Entwurf und Umsetzungsplan

Stand 2026-12-21. Auftrag des Nutzers: „mach dann mit Lichtenstein weiter, danach island und
bulgarien, mach das alleine fertig“. Alle Entscheidungen hier sind deshalb Entscheidungen von
Claude (im Bericht an den Nutzer zu nennen). Drei Funktionsstände nacheinander:
v26.12.125.0 Liechtenstein, v26.12.126.0 Island, v26.12.127.0 Bulgarien; Branches
`feature/v125-liechtenstein`, `feature/v126-island`, `feature/v127-bulgarien` (aufeinander gestapelt).

Nachtrag: Alle drei Länder werden gemeinsam als v26.12.125.0 veröffentlicht (ein Funktionsstand), weil die Korrekturen ineinandergreifen; v126 und v127 entfallen als eigene Versionen.

## Gemeinsame Regeln (für alle drei, bindend)

- Keine Versionsänderung (`APP_VER`, `sw.js`), keine README/CLAUDE.md/Wiki-Edits — das macht der Release-Schritt.
- `.env` nicht lesen. Keine Netzabrufe in Tests. Nichts pushen. Keine Subagenten starten.
- Alle vorhandenen Länder verhalten sich unverändert; alle vorhandenen Tests bleiben grün.
- Fremdtext (amtliche Texte, Zonennamen) wird im Client immer mit `escapeHtml` ausgegeben.
- Nach jeder Änderung an `skycheck.html`: JS-Syntaxcheck aus `CLAUDE.md` („3 Blöcke, 0 Fehler“),
  Temp-Datei ins Scratchpad `/private/tmp/claude-501/s/004383464781/scratchpad` statt `/tmp`.
- Testgetrieben: Tests zuerst, rot sehen, dann umsetzen. Gesamte Suite `node --test "tests/*.test.mjs"`.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Muster im Code: Rumänien (`ro`) und Finnland (`fi`) — Ländertabellen, `roZoneText`/`fiZoneText`,
  `evalZoneStatus`-Zweige über `z.group`, `renderZones`, `roNotice`/`fiNotice`, lokaler Fallback
  `normalizeLocalEd269Zone`/`ed269OverlayFeature`, `LIVE_NOTAM.ro` (`auto: true`), `notam-ro.js`,
  Workflow-Schritte „Romania“/„Finland“, `webcams.js` `COUNTRIES`, `netlify.toml` `included_files`.
- Jede neue Variante steht in ALLEN Ländertabellen des Clients: Erkennung (Hostname
  `skycheck-<cc>` und `?country=<cc>`), `COUNTRY_DEFAULT_LANG`, `COUNTRY_LANDMARK`, `COUNTRY_BBOX`,
  `COUNTRY_CC`, `COUNTRY_NAMES` (de, en, fr, es, pl), `COUNTRY_ZONE_SOURCES`, `COUNTRY_VARIANTS`
  (Kachel mit Flagge), dazu `netlify/functions/webcams.js` `COUNTRIES` (Test
  `ALLOWED_HOSTS entspricht COUNTRY_VARIANTS` muss grün sein).
- Personenbezogene Kontaktangaben (Namen, E-Mail-Adressen, Telefonnummern) kommen nicht neu in
  Snapshots oder Doku, außer sie stehen im amtlichen Fließtext einer Zone.

## 1. Liechtenstein (`li`, v125)

**Quelle.** Das Schweizer BAZL deckt Liechtenstein mit ab: Seite „Geografische UAS-Gebiete“
(`https://www.bazl.admin.ch/de/geografische-uas-gebiete`) nennt als räumliche Ausdehnung „Schweiz
und Liechtenstein“, Aktualisierung viermal täglich. Der Dienst, den SkyCheck für die Schweiz
nutzt (WMS-Layer `ch.bazl.einschraenkungen-drohnen` plus Identify auf `api3.geo.admin.ch`),
liefert im Landesgebiet Zonen (abgerufen 2026-12-21: u. a. „Schloss Vaduz“, „LSXB Balzers“).

**Weg.** Neue Variante `li`, die den vorhandenen Schweiz-Adapter unverändert nutzt (gewählt).
Verworfen: nur die Bounding-Box der Schweiz erweitern (kein eigener Einstieg, Adresssuche
bliebe auf `CH` beschränkt); eigener Snapshot (unnötig, Live-Dienst existiert).

**Umsetzung (ein Task, nur `skycheck.html`, `netlify/functions/webcams.js`, Tests).**
- Überall, wo der Client `COUNTRY === 'ch'` bzw. `COUNTRY !== 'ch'` prüft (Verteiler
  `fetchZones` → `fetchZonesCH`, WMS-Layer in `initMap`, Overlay-Ausnahmen), gilt dasselbe für
  `li`. Dafür eine kleine Helferfunktion `usesSwissZones()` (`COUNTRY === 'ch' || COUNTRY === 'li'`).
- Ländertabellen: Startsprache `de`; Wahrzeichen `Regierungsgebäude, Vaduz`; Bounding-Box
  `9.47,47.04,9.64,47.28`; Ländercode `LI`; Namen de Liechtenstein, en Liechtenstein, fr
  Liechtenstein, es Liechtenstein, pl Liechtenstein; Quellen-Chip wie Schweiz
  (`BAZL / geo.admin.ch`, Link `https://www.bazl.admin.ch/de/geografische-uas-gebiete`); Kachel 🇱🇮.
  `CONTEXT_COUNTRIES` NICHT erweitern (es gibt keine `data/li-*.json`).
- Tests (`tests/client-li.test.mjs`, Muster `tests/client-fi.test.mjs`): Ländertabellen enthalten
  `li`; `usesSwissZones` wahr für `ch` und `li`, falsch für `de`; der Verteiler ruft für `li`
  `fetchZonesCH` (bestehenden Test in `tests/client-zone-status.test.mjs` um `['li','fetchZonesCH']`
  ergänzen, falls dessen Aufbau das zulässt); Webcam-Herkunft `https://skycheck-li.netlify.app`.

**Bekannte Grenzen.** Keine Zusatzebenen (Schutzgebiete usw.); die Texte der Zonen kommen vom
BAZL; ob in Liechtenstein zusätzlich eigene Vorschriften gelten, erklärt die App nicht.

## 2. Island (`is`, v126)

**Quelle (abgerufen 2026-12-21).** Samgöngustofa (isländische Verkehrsbehörde), Karte
`https://kort.gis.is/mapview/?app=dronar` (verlinkt von `https://island.is/dronakort`). GeoServer
`https://gis.natt.is/geoserver/wfs`, CORS offen:
- Dauerzonen `samgongustofa:dronemap_ice_geom`:
  `…/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=samgongustofa:dronemap_ice_geom&outputFormat=application/json&srsName=EPSG:4326`
  → 171 Features, Geometrie MultiPolygon (169 mit einem Teil, je eines mit 2 und 9 Teilen),
  Koordinaten lon/lat, Felder `identifier` („UGZ-1“ …, eindeutig), `country` („ISL“), `name`,
  `type` („COMMON“), `restriction` (alle `REQ_AUTHORISATION`), `message` (alle „No drone flights
  allowed in this area.“). Keine Höhenangaben. 13 Namen enthalten `flugvöllur` (Flugplatz).
- Kurzzeit-Sperrungen `samgongustofa:skyndilokanir_dronar`: am 2026-12-21 leer; Felder laut
  Schema `geom` (MultiPolygon), `zoneType`, `effectiveDate`, `expirationDate`, `contact`.
- Keine Lizenz gefunden.

**Ampel (Entscheidung Claude, Muster Rumänien/Finnland).**

| Gruppe | Bedingung | Anzahl | `restriction` im Snapshot | Ampel |
|---|---|---|---|---|
| `isAirfield` | Name enthält `flugvöllur` (ohne Groß-/Kleinschreibung) | 13 | `REQ_AUTHORISATION` | gelb |
| `isArea` | alle anderen | 158 | `PROHIBITED` | rot („nur mit Genehmigung“) |
| Kurzzeit-Sperrung (live) | Zeitfenster läuft | heute 0 | — | rot |

**Bau (`scripts/build-eu-zones.mjs is <in> <out>`).** `MIN_ZONES.is = 100`, `buildIsZones`.
Abbruch bei: `country` ≠ `ISL`, `type` ≠ `COMMON`, `restriction` ≠ `REQ_AUTHORISATION`, Geometrie
weder Polygon noch MultiPolygon, leerem Namen/Kennung, Geometrieverlust. Je Zone:
`identifier` `IS-<amtlich>`, `country: 'ISL'`, `name`, `type: 'COMMON'`, `restriction` laut
Tabelle, `zoneAuthority [{ name: 'Samgöngustofa', siteURL: 'https://island.is/dronakort' }]`,
`geometry`: je Polygon-Teil ein Volumen `{ uomDimensions: 'M', lowerLimit: 0,
lowerVerticalReference: 'AGL', horizontalProjection: Polygon }` (keine Obergrenze),
`extendedProperties: { group, official }` (`official` = amtliche `message`, getrimmt),
`message` = fester englischer Satz der Gruppe + ` Official text: <official>`.
Feste Sätze: `isAirfield` „UAS zone around an aerodrome. A flight needs the permission of the
aerodrome operator or air traffic services.“ · `isArea` „UAS geographical zone. Drone flights are
not allowed here without the permission of the responsible body.“
Reihenfolge: erst nicht-`PROHIBITED`, dann `PROHIBITED`. Konsole: `is Gruppen: isAirfield n, isArea n`.

**Auslieferung.** `zones-ed269.js`: `is: 'IS'` (reicht `group`, `official` schon durch).
`netlify.toml` `included_files` um `data/uas-zones-is.json`. `webcams.js`: `is`.
Neue Function `netlify/functions/notam-is.js` nach dem Muster `notam-ro.js` (gleiche
Antwortform, damit der Client sie unverändert verarbeitet), aber mit normalem `fetch`
(8 s Zeitlimit, kein Chiffren-Umweg), Abruf
`…/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=samgongustofa:skyndilokanir_dronar&outputFormat=application/json&srsName=EPSG:4326`;
je Feature: Name `Skyndilokun` + (falls vorhanden) ` · <zoneType>`, Fenster `effectiveDate` bis
`expirationDate` (fehlendes Ende = offen), Text nennt Fenster in UTC und `contact`; abgelaufene
entfallen, Start in mehr als 24 h = inaktiv; `Cache-Control: public, max-age=300`; Fehler,
Nicht-2xx oder Antwort ohne `features`-Liste → 502 `no-store`; leere Liste ist ein gültiges
Ergebnis (200, keine Gebiete).
Workflow: Schritt „Iceland“ (`id: is`, einfacher `curl` der Dauerzonen-Adresse, dann Bau), `is`
an jeder Aufzählung.

**Client.** Ländertabellen: Startsprache `en`; Wahrzeichen `Hallgrímskirkja, Reykjavík`;
Bounding-Box `-24.7,63.2,-13.2,66.7`; Ländercode `IS`; Namen de Island, en Iceland, fr Islande,
es Islandia, pl Islandia; Quellen-Chip „Samgöngustofa“ (Link `https://island.is/dronakort`);
Kachel 🇮🇸; `ZONE_ATTRIBUTION.is = '© Samgöngustofa'`; `ED269_COUNTRIES`, `OVERLAY_ALL`;
`LIVE_NOTAM.is = { url: '/.netlify/functions/notam-is', source: 'https://island.is/dronakort', auto: true }`
(automatisch wie Rumänien, inkl. „nicht prüfbar“ = mindestens Gelb bei gescheitertem Abruf).
`isZoneText(zone)` → `{ desc, reason }` (Satz der Gruppe, übersetzt, + Einleitung „Amtlicher
Text:“ + Original); `evalZoneStatus`: `isAirfield` gelb mit Grund `isAirfieldReason` (ohne Namen,
ein Grund auch bei mehreren Zonen), `isArea` rot mit Grund `isAreaReason`; `renderZones` wählt
`isZoneText` für is-Gruppen. Fester Hinweis `isNotice` (wie `fiNotice`), deutsch: „Quelle:
Samgöngustofa (keine Nachnutzungslizenz genannt); Stand der Dauerzonen bis zu 7 Tage alt,
Kurzzeit-Sperrungen werden bei jeder Prüfung geladen. Die Daten nennen keine Höhen. In jeder Zone
ist die Genehmigung der zuständigen Stelle nötig; maßgeblich ist die amtliche Drohnenkarte.“
i18n-Keys (de, en, fr, es, pl): `isAirfield`, `isArea`, `isOfficial`, `isAirfieldReason`,
`isAreaReason`, `isNotice`.

**Tests.** `tests/build-eu-zones.test.mjs` (Gruppen, MultiPolygon → mehrere Volumen, Abbrüche),
`tests/is-snapshot.test.mjs`, `tests/notam-is.test.mjs` (Muster `tests/notam-ro.test.mjs`: leere
Liste = 200; laufendes Fenster aktiv; abgelaufen entfällt; Start in 48 h inaktiv; Nicht-2xx und
Nicht-JSON → 502), `tests/client-is.test.mjs`, Ergänzungen in `tests/zones-ed269.test.mjs`,
`tests/webcams.test.mjs`, Workflow-Test nach dem Muster `tests/fi-delivery.test.mjs`.

**Bekannte Grenzen.** Flugplätze werden am Namen erkannt; keine Höhen; die Kurzzeit-Ebene war
beim Bau leer und ist nur per Test erprobt; Island gehört zum EWR, nicht zur EU (EU-Drohnenrecht
gilt dort über das EWR-Abkommen — nicht selbst belegt); keine Lizenz genannt.

## 3. Bulgarien (`bg`, v127)

**Quelle (abgerufen 2026-12-21).** Zivilluftfahrtbehörde (ГД ГВА), Portal `https://uas.caa.bg/`.
GeoServer-WFS `https://uas.caa.bg/geoserver/caa-uas/wfs` (GeoJSON, lon/lat):
- `caa-uas:VGeoCAAZonesPublic`: 890 Polygon-Features. Felder: `id`, `zone_id` (eindeutig),
  `name` (eindeutig, z. B. „AEC-0000002“, „Бургас (LBBG)-0000684“), `zone_type`,
  `restriction_code` (`REQ_AUTHORISATION` 582, `PROHIBITED` 224, `CONDITIONAL` 84), `is_deleted`
  (alle false), `region`, `purpose` (`AUTHORIZATION` 644, `INFORMATION` 167, `NOTIFICATION` 79),
  `is_uspace`, `is_permanent` (alle true), `contact_name`, `contact_email`, `contact_phone`,
  `information`, `message` (bulgarisch, fehlt bei 125), `restriction_conditions` (selten),
  `vertical_min_agl` (0 oder 50), `vertical_max_agl` (Meter), `immediate_period_start`
  (alle gesetzt), `immediate_period_end` (leer), `applicant` (Kürzel der Stelle, z. B. „ГД ГВА“).
- `caa-uas:VGeoBULATSAZonesPublic`: 9 Polygon-Features der Flugsicherung (5 mit
  `is_deleted: true`). Felder u. a. `name`, `identifier`, `activation_status` (alle „ACTIVE“),
  `bflip_vertical_lower` („GND“, „3000FT AMSL“, „5000FT AMSL“), `bflip_vertical_upper`
  („5000FT“, „FL105“, „9000FT“, „1200FT“), `immediate_period_start`, `immediate_period_end`.
- Abruf je Ebene:
  `…/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=caa-uas:<Ebene>&outputFormat=application/json&srsName=EPSG:4326`
- Amtliche Texte: `PROHIBITED` „Flüge mit unbemannten Systemen sind in der Zone verboten“;
  `REQ_AUTHORISATION` „Flüge nur nach Genehmigung der ГД ГВА, Antrag mindestens 5 (bzw. 7)
  Arbeitstage vorher“; `CONDITIONAL` „Kontaktperson N Tage vorher über die Tätigkeit informieren“.
- Keine Lizenz gefunden.

**Ampel (Entscheidung Claude).**

| Gruppe | Bedingung | Anzahl | `restriction` im Snapshot | Ampel |
|---|---|---|---|---|
| `bgProhibited` | `PROHIBITED` | 224 | `PROHIBITED` | rot |
| `bgAuth` | `REQ_AUTHORISATION`, Untergrenze 0 m | 551 | `PROHIBITED` | rot („nur mit Genehmigung der Luftfahrtbehörde“) |
| `bgAuthHigh` | `REQ_AUTHORISATION`, `vertical_min_agl` > 0 (heute 31, alle 50 m) | 31 | `REQ_AUTHORISATION` | gelb („Genehmigungspflichtig erst ab <Untergrenze>“); `PROHIBITED`/`CONDITIONAL` mit Untergrenze > 0 gibt es heute nicht und blieben in ihren Gruppen |
| `bgNotify` | `CONDITIONAL` | 84 | `CONDITIONAL` | gelb („Kontaktstelle vorab informieren“) |
| `bgAtc` | BULATSA-Zone, nicht gelöscht, Untergrenze `GND` | heute ≤ 4 | `CONDITIONAL` | gelb, solange das Fenster läuft |

**Bau (`scripts/build-eu-zones.mjs bg <verzeichnis> <out>`).** Eingabe ist ein Verzeichnis mit
`VGeoCAAZonesPublic.json` und `VGeoBULATSAZonesPublic.json` (wie Schweden über
`buildZonesFromDir`). `MIN_ZONES.bg = 500`.
- CAA-Zonen: gelöschte (`is_deleted === true`) entfallen. Abbruch bei unbekanntem
  `restriction_code`, Geometrie ≠ Polygon, nicht-numerischer Höhe, leerem `name`/`zone_id`,
  doppelter `zone_id`, Geometrieverlust. Je Zone: `identifier` `BG-<zone_id>`, `country: 'BGR'`,
  `name`, `type: 'COMMON'`, `restriction` laut Tabelle, `applicability`
  `[{ permanent: 'YES', startDateTime: <immediate_period_start> }]` (plus `endDateTime`, falls
  gesetzt), `zoneAuthority [{ name: 'CAA Bulgaria (ГД ГВА)', siteURL: 'https://uas.caa.bg/' }]`,
  ein Volumen `{ uomDimensions: 'M', lowerLimit: vertical_min_agl, upperLimit: vertical_max_agl,
  lowerVerticalReference: 'AGL', upperVerticalReference: 'AGL', horizontalProjection }`,
  `extendedProperties: { group, official }`; `official` = `message`, dahinter (falls gesetzt und
  nicht identisch) ` ` + `restriction_conditions`, Leerraum normalisiert; leer, wenn beides fehlt.
  `contact_name`, `contact_email`, `contact_phone`, `information`, `applicant` werden NICHT
  übernommen.
- BULATSA-Zonen: nur `is_deleted !== true` und `bflip_vertical_lower` gleich `GND`
  (ohne Groß-/Kleinschreibung); `identifier` `BG-ATC-<zone_id>`, Gruppe `bgAtc`, `applicability`
  aus `immediate_period_start`/`_end`, Volumen ab 0 m AGL ohne Obergrenze,
  `extendedProperties.upperText` = amtliche Obergrenze im Wortlaut, `official` leer.
- `message` = fester englischer Satz der Gruppe, bei vorhandenem `official`
  ` Official text (Bulgarian): <official>`. Feste Sätze: `bgProhibited` „Prohibited UAS zone.
  Drone flights are not allowed.“ · `bgAuth` „UAS zone requiring authorisation. A flight needs the
  prior permission of the Bulgarian Civil Aviation Administration; apply several working days
  ahead.“ · `bgNotify` „UAS zone with a notification duty. Inform the zone's contact in advance;
  the contact is shown on the official map at uas.caa.bg.“ · `bgAtc` „Air traffic services zone.
  It can be activated at short notice; check the official map and NOTAMs before flying.“
- Flächenlose CAA-Zonen (nach dem Säubern auf 5 Stellen weniger als 4 verschiedene Punkte, also Punkt oder Linie; heute 11) werden als Kreis ausgegeben: Mittelpunkt der verschiedenen Punkte, Radius = größter Abstand (m, aufgerundet) + 25 m, `extendedProperties.pointGeometry = true`, an die `message` der Satz „The official geometry is a point or line; shown as a small circle.“; mehr als 30 solche Zonen brechen den Bau ab. (`buffer_wkt` ist bei allen 11 leer und wird ignoriert.)
- Reihenfolge: erst nicht-`PROHIBITED`, dann `PROHIBITED`. Konsole:
  `bg Gruppen: bgProhibited n, bgAuth n, bgAuthHigh n, bgNotify n, bgAtc n`.

**Auslieferung.** `zones-ed269.js`: `bg: 'BG'`. `netlify.toml`, `webcams.js` um `bg`.
Workflow: Schritt „Bulgaria“ (`id: bg`): beide Ebenen per `curl` in ein Verzeichnis
`$RUNNER_TEMP/bg/` mit den Dateinamen oben, dann Bau; `bg` an jeder Aufzählung; Job-Zeitlimit
auf 48 Minuten.

**Client.** Ländertabellen: Startsprache `en`; Wahrzeichen `Alexander Nevsky Cathedral, Sofia`;
Bounding-Box `22.3,41.2,28.7,44.3`; Ländercode `BG`; Namen de Bulgarien, en Bulgaria, fr
Bulgarie, es Bulgaria, pl Bułgaria; Quellen-Chip „CAA Bulgaria“ (Link `https://uas.caa.bg/`);
Kachel 🇧🇬; `ZONE_ATTRIBUTION.bg = '© CAA Bulgaria'`; `ED269_COUNTRIES`, `OVERLAY_ALL`.
`bgZoneText(zone)`; `evalZoneStatus`: `bgAuth` rot mit Grund `bgAuthReason`, `bgAuthHigh` gelb mit Grund `bgAuthHighReason(<Untergrenze>)` (maskiert), `bgNotify` und
`bgAtc` gelb mit Grund `bgNotifyReason` bzw. `bgAtcReason` (ohne Namen), `bgProhibited` über den
vorhandenen Zweig (rot, `zoneNoFly`); inaktive Zonen wie bisher. Fester Hinweis `bgNotice`,
deutsch: „Quelle: bulgarische Zivilluftfahrtbehörde (keine Nachnutzungslizenz genannt); Stand bis
zu 7 Tage alt. Amtliche Texte nur auf Bulgarisch; die Kontaktstelle einer Zone steht in der
amtlichen Karte unter uas.caa.bg. NOTAMs sind nicht enthalten.“ i18n-Keys: `bgProhibited`,
`bgAuth`, `bgAuthHigh`, `bgNotify`, `bgAtc`, `bgPoint` (Kreis-Hinweis, über `pointGeometry` durchgereicht), `bgOfficial`, `bgAuthReason`, `bgAuthHighReason`, `bgNotifyReason`, `bgAtcReason`,
`bgNotice`.

**Tests.** wie Island sinngemäß: Bau (Gruppen, Verzeichnis-Eingabe, gelöschte entfallen, BULATSA
nur ab Boden und nicht gelöscht, Kontaktfelder fehlen im Ergebnis, Abbrüche),
`tests/bg-snapshot.test.mjs` (zusätzlich: der Snapshot enthält nirgends ein `@` und keinen
Schlüssel `contact_*`), `tests/client-bg.test.mjs`, Ergänzungen in `tests/zones-ed269.test.mjs`,
`tests/webcams.test.mjs`, Workflow-Test.

**Bekannte Grenzen.** Elf Zonen haben amtlich nur eine Punkt- oder Liniengeometrie und erscheinen als kleiner Kreis (Radius ≥ 25 m), nicht in der amtlichen Form. Genehmigungspflichtige Zonen (582) sind rot, obwohl amtlich
„genehmigungspflichtig“; Flughäfen lassen sich nicht sicher von anderen genehmigungspflichtigen
Zonen trennen; Kontaktangaben fehlen (nur Verweis auf die amtliche Karte); Texte bulgarisch;
keine NOTAMs; BULATSA-Zonen aus dem Wochen-Snapshot können veraltet sein; keine Lizenz genannt.

## Dem Bauer überlassen

Interne Helfernamen, Testaufteilung, Übersetzungen der festen Sätze (sinngemäß zu den englischen
bzw. deutschen Sätzen oben).
