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
  - [ ] **Finnland** bleibt offen (bei Hoverpoint gelistet, aber inaktiv).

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
