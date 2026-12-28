# SkyCheck — Roadmap

Offene Ideen und geplante Verbesserungen. Kein festes Datum; Priorität nach Bedarf.

## Datenquellen

- [ ] **Frankreich — präzisere Geozonen-Quelle.** Aktuell verlinkt die Quellenleiste
      (`COUNTRY_ZONE_SOURCES.fr`) generisch auf „Géoportail Drones"
      (https://www.geoportail.gouv.fr/donnees/restrictions-pour-drones-de-loisir).
      Die tatsächlich verarbeiteten Zonendaten stammen aus einem ED-269-Snapshot
      (`data/uas-zones-fr.json`). Ziel: die **autoritative Bezugsquelle** ermitteln und
      verlinken (SIA/DGAC bzw. der offizielle ED-269-Feed der französischen
      Luftfahrtbehörde) und — analog zu Österreich (`.github/workflows/update-at-zones.yml`) —
      ein **monatliches Auto-Update** einrichten, damit der FR-Datensatz nicht manuell
      gepflegt werden muss. (Notiert 2026-07-17 auf Nutzerwunsch.)

## Österreich-Zusatzebenen (v0.96)

- [ ] **Schutzgebiete aus offizieller UBA-Quelle statt OSM.** v0.96 bezieht die AT-Schutzgebiete
      (wie Autobahnen/Stromleitungen/Bahn) aus **OpenStreetMap** — zuverlässig via Overpass, aber
      nicht die amtliche Quelle. Das **Umweltbundesamt** (data.gv.at / INSPIRE-WFS) wäre autoritativer
      und sauberer kategorisiert; die Endpoints waren aus der Build-Umgebung nicht erreichbar
      (`gis.umweltbundesamt.at` DNS-Fehler). Ziel: UBA-Schutzgebiete anbinden, sobald erreichbar.
- [ ] **Optional: Auto-Update der AT-Zusatzebenen** (derzeit einmaliger Snapshot). Analog zur
      AT-ED-269-Pipeline ein monatlicher GitHub-Action-Refresh der `data/at-*.json` aus Overpass.
- [ ] Dieselben Zusatzebenen ggf. auf weitere Länder ausrollen (OSM ist länderübergreifend).

## Weitere Länder

- [ ] Prüfen, welche weiteren EU-Staaten ihre Geozonen gemäß Art. 15(3) VO (EU) 2019/947
      offen (ED-269/ED-318) bereitstellen und als neue `skycheck-<xx>`-Variante anbinden.

- [ ] **Tschechien (skycheck-cz) — offizielle ŘLP-ED-269-Quelle.** Recherche 2026-08:
      Die offizielle CZ-Drohnenkarte ist **dronemap.gov.cz** (früher DronView / dron.rlp.cz),
      betrieben von der Flugsicherung **ŘLP ČR**, GIS-Backend **`aimgis.rlp.cz`** (ArcGIS,
      WMS/WFS, ohne Auth). Problem: Die zusammengesetzte „alle Geozonen"-Geometrie holt DronMap
      über `getGJ.php` mit **AES-verschlüsselten** Requests/Responses (Obfuskation) — kein sauberer
      Endpoint. Die offenen `aimgis`-WMS-Dienste sind **fragmentiert** (ein Layer je Service:
      `zony`/AD_inner_zones, `Gridy`/GRID_CTR+GRID_ATZ, `ODOS`, …) — kein einzelner Geozonen-Layer
      wie DiPUL. Der kommerzielle „Dronecharts"-WMS (`gis.lagunasolutions.cz/geoserver/dronecharts/wms`,
      Layer `dronecharts:dronecharts_cz`, anonymes GetMap möglich) ist © Dronecharts/CopterShop.cz →
      Weiterverwendung nur mit Erlaubnis.
      **Amtliche Quelle gefunden (Update 2026-08):** ŘLP AIM publiziert die UAS-Geozonen offiziell im
      **ED-318-Format** — Seite **`aim.rlp.cz/?lang=en&p=uas-gz`** (UAS – Geo zones). Zwei ZIP-Pakete
      **`ed_318_a1_a2.zip`** (Kategorien A1/A2, inkl. HOP „dicht besiedeltes Gebiet") und
      **`ed_318_a3.zip`** (Kategorie A3, inkl. „Settled Area"), plus **`.geojson`-Referenzdateien** mit
      den exakten, rechtsverbindlichen Grenzen (die ED-318-ZIPs sind für Geoawareness generalisiert;
      in nummerierte Kacheln mit 2,3 km Überlappung zerlegt; AIRAC-Update). **Aber:** Die Download-
      Tabelle auf der Seite ist **derzeit leer** — ŘLP baut die Website gerade um („changes to the
      website structure … easier access to published data packages"); Datei-Links weder im DOM noch im
      Web-Archiv, geratene Pfade 404. Gelände-/Hindernisdaten laufen dort ohnehin „On Request"
      (`aim@ans.cz`). **Nächster Schritt:** nach Abschluss des Umbaus die `.geojson`-Referenzdateien
      (bzw. `ed_318_*.zip`) von `aim.rlp.cz/?p=uas-gz` ziehen und wie FR/AT als Datei bündeln — ODER
      direkt bei `aim@ans.cz` anfragen. Damit wäre skycheck-cz sauber und lizenzkonform baubar.
      (Notiert 2026-08 auf Nutzerwunsch; NL + PT via EASA umgesetzt; NL seit v26.12.120.0 aus der amtlichen Zonendatei.)

- [x] **Lücken gegenüber Hoverpoint (LU, NO, EE, SE, BE) — Quellenrecherche 2026-10-09.**
      Anlass: web.hoverpoint.info bindet 13 Länder an (DE, CH/LI, LU, NL, BE, FR, ES, DK, SE, NO,
      EE, IE; FI gelistet, aber inaktiv), jeweils direkt bei der nationalen Stelle (Quellenliste
      auf `web.hoverpoint.info/status`; die Abfragen laufen dort serverseitig, die konkreten URLs
      sind nicht einsehbar). SkyCheck hat 9 (DE, FR, AT, CH, ES, DK, IE, NL, PT) (Stand vor v26.10.117.0; seitdem hat SkyCheck zwölf, mit v26.10.118.0 vierzehn und mit v26.12.123.0 fünfzehn; NL liest seit v26.12.120.0 die amtliche Datei statt des EASA-Repositorys). Das EASA Common
      Repository (`services-eu1.arcgis.com/71Lfb7umh2boMcWI`) enthält nur PT, NL, DK, IE, ES —
      für die fünf Lücken hilft es nicht. Stand je Land (Endpunkte per HTTP-Abruf geprüft):
  - [x] **Luxemburg (skycheck-lu).** Direction de l'Aviation Civile, Datensatz „UAS Geographical
        Zones" auf data.public.lu, Lizenz **CC0**. Datei: `https://drones.geoportail.lu/zones`
        (ED-269-JSON mit UTF-8-BOM, ~80 KB, 43 Zonen, Polygone in `geometry[].horizontalProjection`).
        Kein CORS-Header → wie AT als Datei bündeln (`data/uas-zones-lu.json` + Function/Workflow) — **umgesetzt in v26.10.117.0**
  - [x] **Norwegen (skycheck-no).** Luftfartstilsynet / dronesoner.no, Lizenz **NLOD 2.0**
        (Weiterverwendung auch in Drittanwendungen erlaubt; Kreditierung „Kilde: Luftfartstilsynet /
        dronesoner.no"). Tagesaktuelle Dateien mit Datum im Namen:
        `https://dronesoner.no/Downloads/NOR_ED269_compliant_geozones_<YYYY-MM-DD>.json` (~2,9 MB,
        1394 Zonen) und `NOR_ED318_compliant_geozones_<YYYY-MM-DD>.json`. Enthält auch die zum
        Bauzeitpunkt aktiven NOTAM-Zonen. Kein CORS-Header → bündeln. Wegen Größe wäre Kacheln wie bei FR denkbar — **umgesetzt in v26.10.117.0 als ungekachelter Snapshot (1390 dauerhafte Zonen)**
  - [x] **Estland (skycheck-ee).** EANS: `https://utm.eans.ee/avm/utm/uas.geojson`
        (GeoJSON-FeatureCollection, ohne Key). **umgesetzt und veröffentlicht in v26.10.117.0 (Entscheidung des Nutzers; Lizenz vom Herausgeber nicht angegeben; Hinweis auf bis zu 7 Tage alte Kurzzeitzonen)**
  - [x] **Schweden (skycheck-se).** LFV-GeoServer `https://daim.lfv.se/geoserver/wfs` (offener WFS,
        Lizenz **CC BY 4.0**) plus ED-318-Zonendatei der Transportstyrelsen
        (`https://dronechart.lfv.se/data/uas_zones_ED318.json`, 68 UAS-Zonen). Der Snapshot setzt
        sich aus sieben Layern (`mais:RSTA`, `mais:DNGA`, `mais:ATZ`, `mais:TIZ`, `mais:CTR`,
        `DAIM_TOPO:HKP1K`, `DAIM_TOPO:RWY5K`) und der ED-318-Datei zusammen (390 Zonen); befristete
        Gebiete (NOTAM, AIP SUP) kommen live per Knopf über `notam-se`. **umgesetzt in v26.10.118.0**
  - [x] **Belgien (skycheck-be).** Droneguide-WFS `https://map.droneguide.be/ows` (skeyes im Auftrag
        der BCAA, anonym abrufbar, jede Abfrage mit `cql_filter` wegen 149 MB Welt-Zeitzonen).
        Lizenz vom Herausgeber nicht angegeben; Weiterverwendung laut dokumentierter BCAA-Auskunft
        (Az. G26-187 vom 2026-09-16, wiedergegeben in
        github.com/CallMarcus/dji-drone-metadata-embedder/issues/562): keine Einzelgenehmigung nötig,
        vier empfohlene Hinweise (Quelle Droneguide/skeyes im Auftrag der BCAA; keine offizielle
        Anwendung der BCAA oder belgischer Behörden; maßgeblich nur die amtlichen Kanäle; Verantwortung
        bleibt beim Fernpiloten und UAS-Betreiber), die die App dauerhaft unter der Zonenliste zeigt.
        Snapshot 582 Zonen (ohne Zonen über 120 m AGL); NOTAM-Zonen und temporäre Flugverbotszonen
        live per Knopf über `notam-be`. **umgesetzt in v26.10.118.0**
  - [x] **Finnland** — Quelle gefunden, siehe „Neun weitere Länder“ unten (Stufe 1). erledigt mit v26.12.124.0.

- [ ] **Neun weitere Länder gegenüber Hoverpoint (LI, FI, IS, BG, SI, GB, CZ, LV, SK) — Quellenrecherche 2026-12-21.**
      Anlass: hoverpoint.info nennt „amtliche Geozonen aus 24 Ländern“; SkyCheck hat seit v26.12.127.0 einundzwanzig
      (DE, FR, AT, CH, ES, DK, IE, NL, PT, LU, NO, EE, SE, BE, RO, FI, LI, IS, BG, SI, SK). Es fehlen drei
      (CZ, GB, LV; Stand v26.12.127.0 siehe „Nachtrag 2026-12-21, Umsetzung v127“ unten). Hoverpoint nennt
      seine Abruf-Adressen nicht; das EASA Common Repository enthält weiterhin nur PT, NL, DK, IE, ES
      (Dienstliste am 2026-12-21 abgerufen). Die Quellen unten stammen von den nationalen Stellen.
      „Abgerufen“ heißt: Adresse am 2026-12-21 selbst geöffnet und Inhalt gesehen. Reihenfolge =
      empfohlene Reihenfolge der Umsetzung (leichteste zuerst), je Land ein eigener Funktionsstand
      (v124 ff.) nach dem Muster Entwurf → Freigabe → Bau → Test → „push“.

  **Stufe 1 — Quelle bestätigt, Format passt zum vorhandenen Muster**
  - [x] **Liechtenstein (kein eigener Datensatz nötig).** erledigt mit v26.12.125.0. Das Schweizer BAZL deckt Liechtenstein
        mit ab: Die Identify-Abfrage auf `api3.geo.admin.ch` (Layer `ch.bazl.einschraenkungen-drohnen`)
        liefert für das Landesgebiet u. a. „Schloss Vaduz“ und „LSXB Balzers“ (abgerufen). SkyCheck
        nutzt diesen Dienst schon für die Schweiz. Zu tun: Adresssuche und Ländergrenze von `skycheck-ch`
        auf LI erweitern (Bounding-Box, Ländercode `LI` neben `CH`) oder eine Variante `skycheck-li`
        anlegen, die denselben Adapter nutzt; Rechtshinweis prüfen (in LI gilt Schweizer Luftfahrtrecht
        per Notenwechsel, laut Drittquelle — amtlichen Beleg vor dem Bau suchen). Aufwand: klein.
  - [x] **Finnland (skycheck-fi).** erledigt mit v26.12.124.0. Traficom, Seite „UAS-ilmatilavyöhykkeet koneluettavassa muodossa“.
        Datei: `https://eservices.traficom.fi/Ilmatilasovellus/api/uas-reservations/json?lang=en`
        (abgerufen: 1,7 MB, Titel „Finnish UASZoneVersion 2026-12-21“, 746 Zonen, davon 591
        `REQ_AUTHORISATION`, 120 `NO_RESTRICTION`, 35 `PROHIBITED`; Aufbau wie ED-269:
        `identifier, country, name, type, restriction, reason, applicability, zoneAuthority,
        extendedProperties, geometry`). Kein CORS-Kopf → Snapshot wie LU/NO/EE (`build-eu-zones.mjs fi`,
        `zones-ed269`, Wochenlauf). Offen: keine Lizenz genannt (Hinweis wie Estland); Bedeutung von
        `NO_RESTRICTION` prüfen (in Estland steht der Wert auch für genehmigungspflichtige Gebiete);
        `applicability` mit Zeitplänen (`schedule`) wird wie bisher nicht ausgewertet; Texte finnisch
        (`lang=en` liefert dieselbe Struktur — englische Texte vor dem Bau prüfen). Aufwand: klein bis mittel.
  - [x] **Island (skycheck-is).** erledigt mit v26.12.125.0. Samgöngustofa, Karte `kort.gis.is/mapview/?app=dronar` (von
        `island.is/dronakort` verlinkt). Die Karte lädt vom GeoServer `gis.natt.is` die Ebenen
        `samgongustofa:dronemap_ice_geom` (Dauerzonen) und `samgongustofa:skyndilokanir_dronar`
        (Kurzzeit-Sperrungen). WFS abgerufen:
        `https://gis.natt.is/geoserver/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=samgongustofa:dronemap_ice_geom&outputFormat=application/json&srsName=EPSG:4326`
        → 584 KB, 171 Zonen (MultiPolygon), Felder `identifier, country, name, type, restriction, message`
        (z. B. „UGZ-1 · Akurey · REQ_AUTHORISATION“). Kurzzeit-Ebene am 2026-12-21 leer (0 Features).
        CORS offen (`Access-Control-Allow-Origin: *`). Keine Höhenangaben in den Feldern (Höhen aus
        dem Text oder pauschal). Umsetzung: Snapshot plus Kurzzeit-Ebene live (automatisch wie Rumänien
        oder per Knopf). Offen: keine Lizenz gefunden; Island ist EWR-, nicht EU-Mitglied (EU-Drohnenrecht
        gilt dort über das EWR-Abkommen — vor dem Bau belegen). Aufwand: klein bis mittel.
  - [x] **Bulgarien (skycheck-bg).** erledigt mit v26.12.125.0. Zivilluftfahrtbehörde (ГД ГВА), Portal `https://uas.caa.bg/`
        („GeoJSON-Datei mit allen aktiven geografischen Zonen“). GeoServer-WFS
        `https://uas.caa.bg/geoserver/caa-uas/wfs`, Ebenen `caa-uas:VGeoCAAZonesPublic` (abgerufen:
        1,2 MB, 890 Zonen, Polygon; Felder u. a. `name, zone_type, restriction_code, is_permanent,
        message, restriction_conditions, vertical_min_agl, vertical_max_agl, immediate_period_start,
        immediate_period_end`) und `caa-uas:VGeoBULATSAZonesPublic` (9 Zonen der Flugsicherung mit
        `activation_status` und Zeitfenster; ein Eintrag trug `is_deleted: true` → Filter nötig);
        `VGeoAirspaceZonesPublic` und `VGeoFlightZonesPublic` waren leer. Kein CORS-Kopf → Snapshot,
        die BULATSA-Ebene eher live. **Datenschutz:** Die Zonen enthalten Kontaktfelder mit Namen,
        E-Mail-Adressen und Telefonnummern einzelner Personen (`contact_name`, `contact_email`,
        `contact_phone`, `applicant`) — diese Felder nicht übernehmen. Texte bulgarisch (kyrillisch);
        die App hätte nur die amtlichen Texte plus eigene feste Sätze. Keine Lizenz gefunden.
        Aufwand: mittel.

  **Stufe 2 — Quelle bestätigt, aber eigenes Format oder Rechtsfrage**
  - [x] **Slowenien (skycheck-si).** erledigt mit v26.12.127.0 (130 Zonen in sechs Gruppen, siehe Abschnitt „Slowenien, Slowakei (v26.12.127.0)“). CAA Slovenia, `https://www.caa.si/geografske-omejitve-za-uas.html`,
        ArcGIS-Webkarte „GEOGRAFSKA OBMOČJA UAS GEO ZONES“ (Webmap-Item `14c35a6c4d5a472ea2ed5b2a75abc690`,
        abgerufen). Rund zwanzig einzelne FeatureServer-Ebenen auf `services6.arcgis.com/1F2lR3M9nMUYDj5l`
        (u. a. `CTR_WGS_24`, `UAS_GEO_ZONES___March_2022_WFL1` mit Nationalpark Triglav, Kernkraftwerk,
        Gefahrengebiet, Sperrgebiet; Flugplätze IFR/VFR, Heliports, Hafen Koper, `ModelarskeCone`,
        `Pozidano_built_May24` = bebaute Gebiete mit rund 190.000 Objekten, laut Karte nur informativ).
        CORS offen, Koordinaten teils EPSG:32633. Kein ED-269: Jede Ebene hat eigene Felder
        (slowenisch/englisch gemischt), die Ampel muss je Ebene festgelegt werden (Entscheidung des
        Nutzers nötig). Ebenen-Stände reichen von 2022 bis 2025 — Aktualität vor dem Bau mit der
        Behörde oder der Verordnung abgleichen. Keine Lizenz angegeben. Umsetzung nach dem Muster
        Dänemark (ArcGIS, mehrere Ebenen), bebaute Gebiete zunächst weglassen. Aufwand: mittel.
  - [ ] **Vereinigtes Königreich (skycheck-gb).** NATS AIS, Seite „Digital Datasets“: Datensatz
        „UAS Flight Restrictions“ als ZIP in AIXM 5.1 (XML) und KML, je AIRAC-Zyklus (28 Tage), z. B.
        `…/digital-datasets/UAS_AREA_1/EG_UAS_FR_DS_AREA1_FULL_20261224_XML.zip` (Seite abgerufen, ZIP
        nicht geöffnet). Laut CAA gibt es im UK keine UAS-Geozonen im EU-Sinn, sondern Flight
        Restriction Zones um Flugplätze und Sperr-/Gefahrengebiete (AIP ENR 5.1). **Rechtsfrage zuerst:**
        „© NATS Limited“, keine offene Lizenz genannt, AGB nicht gelesen → vor jedem Bau Nutzungsrecht
        klären (AGB lesen, sonst bei NATS anfragen). Technisch: KML-Auswertung (Kreise sind dort als
        Linienzüge angenähert) oder AIXM-Parser; Dateiname wechselt je Zyklus → Link-Suche wie bei den
        Niederlanden (`nl-link`). Eigenes Regelwerk (CAA, nicht EASA) → eigene Texte nötig.
        Aufwand: mittel bis groß.

  **Nachtrag 2026-12-21 (Abgleich mit der Quellenliste des Nutzers `hoverpoint-quellen.md`):**
  - **Tschechien ist machbar (Stufe 1 bis 2).** Die tschechische Fassung der Seite
    (`https://aim.rlp.cz/?lang=cz&p=uas-gz`) verlinkt die Dateien; nur die englische Fassung hat die
    Tabelle auskommentiert. Abgerufen: je Zone eine Datei unter
    `/data/uas/<AIRAC-Datum>/actual/` (z. B. `LKR311A.json` … `LKR320A.json`, `GRID_ATZ.json`,
    `GRID_CTR.json`, `OOPUAS-0055.json`), dazu `geozones_geojson.zip`, `ed_318_a1_a2_all.json` und
    `ed_318_a1_a2_tiles.zip`; ein zweiter Ordner enthält den kommenden Stand. Der Pfad enthält das
    AIRAC-Datum → Link-Suche auf der Seite nötig (wie `nl-link`). Inhalt und Lizenz der Dateien
    noch nicht ausgewertet. Der Eintrag „Tschechien“ in Stufe 3 unten ist damit überholt.
  - **Slowakei hat eine Datei.** Die Seite der Verkehrsbehörde
    `https://letectvo.nsat.sk/bezpilotne-letectvo/zemepisne-oblasti-uas/` verlinkt ein ZIP
    („Aktuálne-19.11.2026.zip“, Dateiname mit Datum → Link-Suche nötig). Inhalt (vermutlich KML)
    und Lizenz noch nicht ausgewertet. Der Eintrag „Slowakei“ in Stufe 3 unten ist damit überholt.
  - **Lettland unverändert:** Auch `droni.caa.gov.lv/uas-geografiskas-zonas` verweist nur auf
    `ais.lgs.lv/page/UAS_geozones`, dort gibt es keinen Download.
  - **Liechtenstein belegt:** Die BAZL-Seite „Geografische UAS-Gebiete“ nennt als räumliche
    Ausdehnung „Schweiz und Liechtenstein“, Aktualisierung viermal täglich.
  - Neue Reihenfolge nach Liechtenstein, Island, Bulgarien: Tschechien, Slowakei, Slowenien,
    Vereinigtes Königreich; Lettland wartet.

  **Nachtrag 2026-12-21, Umsetzung v127 (Slowenien, Slowakei) und Befunde zu den übrigen Ländern:**
  - **Slowenien und Slowakei sind erledigt (v26.12.127.0).**
  - **Tschechien: technisch machbar, nicht gebaut.** Rund 131.000 Zonen; die amtlichen Kacheln sind
    rund 38 MB als ZIP, nach Rundung wären es etwa 23 MB gzip als Kacheln nach dem Frankreich-Muster
    (Rasterwert = Höhe, die ohne Koordination erlaubt ist); Aufwand etwa 4 bis 5 Tage. Nicht gebaut,
    weil die Nutzungsbedingungen der Seite der Flugsicherung laut Prüfung die Weitergabe in anderen
    Produkten ohne schriftliche Zustimmung untersagen. Nächster Schritt: Anfrage beim Betreiber
    (stellt der Nutzer).
  - **Vereinigtes Königreich: technisch machbar, nicht gebaut.** Amtliche AIXM-5.1-Datei von NATS
    mit rund 1069 Lufträumen (Bögen und Kreise). Nicht gebaut, weil die Metadaten den Vermerk „For
    aviation use only“ und „Not for resale“ tragen; die Nutzung ist ungeklärt.
  - **Lettland: nicht möglich.** Kein öffentlicher Download, die Daten werden nur mit Konto verteilt.

  **Nachtrag 2026-12-23 (v26.12.128.0):**
  - **Tschechien: Regelseite erledigt (v26.12.128.0).** `cz-ctr-drone-rules.html` erklärt die
    Flugplatz-Zonen mit Grid; die Länder-Variante `skycheck-cz` bleibt offen.
  - **Anfrage-Entwürfe liegen vor.** Für Tschechien, das Vereinigte Königreich und Lettland gibt es
    Entwürfe an die Herausgeber; das Senden ist Sache des Nutzers (Adressen der zuständigen Stellen
    stehen auf deren Kontaktseiten).

  **Stufe 3 — derzeit keine abrufbare amtliche Datei**
  - [ ] **Tschechien (skycheck-cz).** Siehe Nachtrag Umsetzung v127 (machbar, Nutzungsbedingungen verlangen Zustimmung). Älterer Stand: unverändert zum Eintrag oben: `aim.rlp.cz/?lang=en&p=uas-gz`
        beschreibt die ED-318-Pakete (`ed_318_a1_a2.zip`, `ed_318_a3.zip`) und GeoJSON-Referenzdateien,
        die Download-Tabelle ist im Seitenquelltext aber weiterhin auskommentiert (abgerufen 2026-12-21);
        geratene Pfade liefern 404. Nächster Schritt: Seite in Abständen prüfen oder bei der
        Flugsicherung nach den Dateien fragen (Anfrage stellt der Nutzer).
  - [ ] **Lettland (skycheck-lv).** LGS zeigt die Zonen nur als Karte (`https://airspace.lv/drones`);
        die Seite `ais.lgs.lv/page/UAS_geozones` verweist allein auf diese Karte, ohne Download
        (abgerufen). Die Karte bezieht ihre Ebenen (`DRONES/…`, u. a. `NOTAM_drones`, dynamische
        Zonen mit Feldern wie `geom_lower_limit_val`) über einen internen ArcGIS-Server hinter einem
        Zwischendienst; eine offene Dienst-Adresse habe ich nicht gefunden. Nächster Schritt: bei LGS
        nach einer ED-269-/ED-318-Datei fragen (Anfrage stellt der Nutzer) oder die Netzabrufe der
        Karte genauer untersuchen und die Nutzungsbedingungen klären.
  - [x] **Slowakei (skycheck-sk).** erledigt mit v26.12.127.0 (274 Zonen aus der KML-Datei im ZIP der Seite `letectvo.nsat.sk`, siehe unten). Ursprünglicher Stand: keine bestätigte Quelle: Die Seite der Verkehrsbehörde
        (`nada.gov.sk`) war am 2026-12-21 nicht erreichbar; `gis.lps.sk` zeigte keine Drohnenzonen.
        Eine Drittquelle nennt eine KML-Datei der Behörde mit 165 Zonen (unbestätigt); die Zonen
        entstehen durch Einzelbeschlüsse. Nächster Schritt: Seite erneut prüfen, sonst Anfrage.

  **Zusätzlich bei Hoverpoint, bei SkyCheck nicht geplant:** Monaco, San Marino und Vatikanstadt
  („ganzes Land als eine Zone nach Landesrecht“, ohne amtliche Geodaten) sowie Regelhinweise für
  Malta und Andorra. Das wäre eine eigene Art von Eintrag (Text statt Zonendaten) und bräuchte je
  Land einen amtlichen Rechtstext als Beleg.

  **Für alle neuen Länder gilt:** Ampel-Regel je Land vom Nutzer entscheiden lassen; amtlichen
  Regeltext vor dem Bau lesen (Erfahrung Rumänien: Ratgeber widersprachen dem amtlichen Merkblatt);
  fehlende Lizenz als festen Hinweis zeigen; personenbezogene Kontaktangaben nicht übernehmen; je
  Land eine Netlify-Seite `skycheck-<cc>` (legt der Nutzer an) und `ro`-artige Einträge in
  Ländertabellen, Wochenlauf, Webcam-Herkunftsliste und Doku.

- [ ] **Irland/Portugal: Aktualität der EASA-Ebenen prüfen.** Die Niederlande lasen bis v26.12.120.0 eine veraltete EASA-Ebene (`Netherlands_ED318`, ~162 Zonen); die amtliche Zonendatei enthält 761 Zonen. Irland (`ie_geozones`, offiziell „preliminary“) und Portugal (`Portugal_Geo_Zones_Polygons`) lesen weiter aus dem EASA Common Repository; ob die Ebenen mit den nationalen Quellen (IAA bzw. ANAC) übereinstimmen, ist ungeprüft. Folgepunkt: Stand vergleichen und bei Abweichung auf die amtliche Datei umstellen (Muster: `zones-ed269` + Snapshot + Workflow).

## Webcams (v26.12.121.0)

- [ ] **Webcams: letztes Tageslichtbild als zweites Bild.** Nachts sind die Webcam-Bilder dunkel. Windy liefert zu jeder Kamera auch ein letztes Tageslichtbild; die App zeigt es bisher nicht. Folgepunkt: im Popup zusätzlich das Tageslichtbild anbieten (nur nachts oder auf Wunsch).
- [ ] **Webcams: „nächste Webcam“ als Ergebniskarte (Weg B).** Statt der zuschaltbaren Kartenebene eine Karte in der Ergebnisliste, die die nächstgelegene Kamera mit Vorschaubild und Entfernung zeigt. Offen: Platz in der Ergebnisliste, Verhalten ohne Kamera in der Nähe, Abfrage ohne Knopfdruck (Windy-Nutzungsbedingungen und Abfragegrenze der Gratis-Stufe vorher prüfen).

## Niederlande-Regelseite (v26.12.122.0)

- [ ] **Niederlande-Regelseite: Kartenbilder der fünf Flughäfen mit den Zonen (Weg B).** Zu Schiphol, Rotterdam, Lelystad, Maastricht und Groningen Eelde je ein Kartenbild mit den Zonen 1, 2A, 2B, 3 und 4, damit Piloten sehen, wo die Grenzen verlaufen. Bisher zeigt die Seite nur eine Querschnitts-Grafik.
- [ ] **Niederlande-Regelseite: Übersetzungen prüfen lassen.** Die Fassungen fr, es, it, nl und pl von `nl-ctr-drone-rules.html` sind nicht von Muttersprachlern geprüft.
- [ ] **Niederlande-Regelseite: amtliche Zonenkarten (bijlage 1a) auswerten.** Die Entfernungen der Zonen (etwa 2 km, etwa 5 km) stammen aus der Begründung und stehen als „ungefähr“ da; die amtlichen Zonenkarten (bijlage 1a) auswerten und die Angaben ersetzen.

## Rumänien (v26.12.123.0)

- [ ] **Rumänien: die 90 „nur bei NOTAM“-Zonen mit den aktiven NOTAMs verknüpfen.** Eine aktivierte Militärzone erscheint bisher nur dann rot, wenn ROMATSA sie als eigenes NOTAM-Gebiet liefert.
- [ ] **Rumänien: Tageszeiten und Höhen aus dem NOTAM-Text auswerten.** Bisher gelten NOTAM-Gebiete für ihr ganzes Zeitfenster (eher zu streng).
- [ ] **Rumänien: rumänische Oberflächensprache.** Die Oberfläche ist für Rumänien bisher nur in den bestehenden Sprachen verfügbar.
- [ ] **Rumänien: Regelseite.** Eine Erklärseite für Rumänien nach dem Muster der Niederlande-Regelseite fehlt noch.

## Finnland (v26.12.124.0)

- [ ] **Finnland: NOTAM-, R- und P-Gebiete.** Die Traficom-Datei enthält keine NOTAMs, militärischen Sperr- und Beschränkungsgebiete und keine Luftbild-Verbotszonen. Quelle ais.fi klären und, falls abrufbar, wie Norwegen, Schweden oder Rumänien live anbinden.
- [ ] **Finnland: höhenabhängige Ampel für gestufte Flugplatz-Zonen.** Zone C gilt erst ab 50 m, erscheint aber gelb; eine Ampel nach Höhe würde das abbilden.
- [ ] **Finnland: eigener Typtext statt „PROHIBITED“ bei sensiblen Orten.** Die Zonenliste nennt dort bisher „PROHIBITED“, obwohl die amtliche Einstufung „beschränkend“ ist.
- [ ] **Finnland: Wochentags-Zeitpläne auswerten.** Die Zone C Utti existiert doppelt (Wochenende ab 50 m, werktags ab Boden); beide gelten bisher dauerhaft.

## Liechtenstein, Island, Bulgarien (v26.12.125.0)

- [ ] **Bulgarien: Kontaktstelle für Meldepflicht-Zonen klären.** Die Kontaktfelder der Quelle (Namen, E-Mail-Adressen, Telefonnummern einzelner Personen) werden bewusst nicht übernommen; die App verweist auf die amtliche Karte. Prüfen, ob die Behörde eine allgemeine Kontaktstelle veröffentlicht, die die App nennen darf.
- [ ] **Bulgarien: höhenabhängige Ampel.** Genehmigungspflichtige Zonen ab Boden sind rot (auch Flughäfen), die 31 Zonen ab 50 m gelb; eine Ampel nach Flughöhe würde das genauer abbilden.
- [ ] **Bulgarien: NOTAMs und Flugsicherungs-Zonen live.** Die vier Flugsicherungs-Zonen stammen aus dem Wochen-Snapshot und können veraltet sein; NOTAMs fehlen.
- [ ] **Bulgarien: elf Punkt- und Linienzonen.** Sie erscheinen als kleiner Kreis (25 bis 31 m) und entsprechen nicht der amtlichen Form; prüfen, ob die Quelle Flächen nachliefert.
- [ ] **Island: Kurzzeit-Ebene beobachten.** Die Ebene `samgongustofa:skyndilokanir_dronar` war am 2026-12-21 leer und ist nur per Test erprobt; sobald sie Daten liefert (z. B. bei einem Vulkanausbruch), Darstellung, Zeitfenster und Ampel im Browser prüfen.
- [ ] **Island: EWR-Rechtslage belegen.** Island gehört zum EWR, nicht zur EU; amtlich belegen, ob und in welcher Form EU-Drohnenrecht dort gilt, bevor die App Regeln dazu nennt.
- [ ] **Island: Flugplätze nicht mehr am Namen erkennen.** Die 13 gelben Flugplatz-Zonen werden am Namen („flugvöllur“) erkannt; eine Quelle mit echter Typangabe würde das ersetzen. Höhen liefert die Quelle nicht.
- [ ] **Liechtenstein: Zusatzebenen und eigene Vorschriften.** Die Variante hat keine Zusatzebenen und erklärt keine liechtensteinischen Vorschriften; die Zonentexte kommen vom BAZL.

## Adresssuche (v26.12.126.0)

- [ ] **Eigener Geocoder-Server oder Schlüssel-Dienst als dritte Stufe.** Alle Nutzer teilen sich über die Function `geocode` eine Absenderadresse bei Photon und Nominatim, und die Nominatim-Drossel gilt je Function-Instanz, nicht global; Tippvorschläge hängen allein an Photon. Ein eigener Geocoder oder ein Dienst mit Schlüssel würde beides entlasten.
- [ ] **Abzeichen mit Kreis statt Region, wenn die Region schon in der Zeile steht.** Das Abzeichen wiederholt teils die Region, die schon in der Detailzeile steht.
- [ ] **Sichtprüfung Dunkelmodus der Vorschlagsliste.** Die Liste wurde bei 375 px und 1024 px im hellen Modus geprüft, den Dunkelmodus hat bisher niemand gesehen.
- [ ] **Nominatim-Pfad und Rückwärtssuche im echten Betrieb prüfen.** Beides ist bisher nur per Test erprobt.
- [ ] **Gesamtfrist auch für Tippvorschläge.** Die Gesamtfrist von 15 Sekunden gilt nur für „Prüfen“.
- [ ] **„Nicht gefunden“ statt „gestört“ klären.** Hat die Function Nominatim schon erfolglos versucht und Photon antwortet direkt leer, meldet die App „nicht gefunden“ statt „gestört“.
- [ ] **Spanisch und Polnisch bei Photon.** Photon kennt nur de, en, fr; Spanisch und Polnisch bekommen englische Ortsnamen.

## Slowenien, Slowakei (v26.12.127.0)

- [ ] **Slowakei: Wochenlauf prüfen.** Der Workflow-Schritt „Slovakia“ (Seite laden, `sk-link`, ZIP laden, `unzip -j -o`, genau eine `.kml`) und der Schritt „Slovenia“ sind noch nicht gelaufen; ersten Lauf abwarten und das Ergebnis ansehen.
- [ ] **Slowakei: Zustimmungs-Zonen rot.** 269 von 274 Zonen sind rot (261 davon als `skAuth`, amtlich „bedingt“); prüfen, ob eine feinere Einstufung (z. B. nach Art der Stelle) sinnvoll ist.
- [ ] **Slowakei: Betriebszeiten der Kontrollzonen.** Sie werden nicht ausgewertet (gelten dauerhaft); die amtliche Datei wird unregelmäßig erneuert, kurzfristige Zonen können fehlen; keine NOTAMs.
- [ ] **Slowenien: bebautes Gebiet und Höhen.** Die Ebene „bebautes Gebiet“ (rund 190.000 Flächen) fehlt, die Quelle hat keine Höhenfelder; Gebiete „nur bei NOTAM“ bleiben gelb; die Ebenenliste ist fest und muss bei neuen amtlichen Ebenen gepflegt werden (amtliche Daten zuletzt im Mai 2026 geändert).
- [ ] **Slowenien: Flugplätze gelb.** Flugplätze sind gelb trotz amtlich „verboten ohne Zustimmung“; Entscheidung gegebenenfalls neu bewerten.
- [ ] **Beide: Lizenz und Sichtprüfung.** Keine Nachnutzungslizenz genannt; Stand nach den letzten Korrekturen, Karte im Vollbild und Dunkelmodus nicht im Browser gesehen; fr, es, pl ohne Muttersprachler-Prüfung.

## Tschechien-Regelseite (v26.12.128.0)

- [x] **Regelseite für die tschechischen Flugplatz-Zonen (Grid).** `cz-ctr-drone-rules.html`, acht Sprachen, verlinkt aus der deutschen und der niederländischen Regelseite. Erledigt mit v26.12.128.0.
- [ ] **Tschechien-Regelseite: Übersetzungen prüfen lassen.** Die Fassungen fr, es, it, nl, pl und cs sind nicht von Muttersprachlern geprüft.
- [ ] **Tschechien-Regelseite: Verfügung LKR314 beobachten.** Die Seite altert, wenn die Verfügung geändert wird (Prüfdatum in der Fußzeile: 2026-12-23).
- [ ] **Tschechien-Regelseite: Sichtprüfung der übrigen Ansichten.** fr, es, it, nl, pl und en wurden nur gemessen, ein breites Handy wurde nicht angesehen.

## Gebündelte Netlify-Auslieferung (v26.12.128.1)

- [x] **Nur `skycheck-de` liefert aus.** Die anderen Seiten reichen durch (`[build]` in `netlify.toml`, drei Skripte unter `scripts/`). Erledigt mit v26.12.128.1.
- [ ] **Abbruch-Regel im Produktionsbetrieb prüfen.** Nach dem Release an einem weiteren Push ansehen, ob die durchreichenden Seiten abbrechen und nichts kosten.
- [ ] **Credit-Verbrauch ansehen.** Nach einigen Tagen prüfen; die Umstellung selbst kostet einmalig rund 315 Credits.
- [ ] **Luxemburg-Server beobachten.** `drones.geoportail.lu` antwortet nicht (Wochenlauf am 2026-12-21 und 2026-12-28 rot); der Luxemburg-Snapshot steht auf dem Stand vom 2026-11-30.
