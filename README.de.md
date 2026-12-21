**🌍 Sprache:** [English](README.md) · **Deutsch** · [Français](README.fr.md) · [Español](README.es.md) · [Polski](README.pl.md)

---

# SkyCheck — Drohnenflugprüfung (DE · FR · AT · CH · ES · DK · IE · NL · PT · LU · NO · EE · SE · BE)

**SkyCheck** ist eine kostenlose Single-Page Web-App zur schnellen Vorabprüfung von Drohnenflügen. Die App aggregiert Echtzeit-Daten aus mehreren offiziellen Quellen und gibt eine sofortige Flugempfehlung. Unser Verwendungszweck: Vermessung, Inspektion, Imagefilm, TV- & Filmproduktionen sowie Schulungen für den Drohnenführerschein A2/STS bei [www.multikopterschule.de](https://www.multikopterschule.de).

> 🔒 **Datenschutz zuerst · läuft im Browser · nichts zu installieren.**
> SkyCheck sammelt keine Daten, setzt kein Tracking und braucht weder Konto noch Anmeldung — die App kann Sie gar nicht ausspähen, weil es kein Backend gibt, das irgendetwas speichert. Alles läuft direkt in Ihrem Browser; die angezeigten Daten werden live geladen und sind in dem Moment weg, in dem Sie den Tab schließen. Zu installieren gibt es ebenfalls nichts: Das „Hinzufügen zum Startbildschirm" (als PWA) erzeugt lediglich eine Verknüpfung, die diese Webseite öffnet — im Grunde ein Lesezeichen mit Icon. Es wird kein App-Paket heruntergeladen, keine Berechtigungen werden erteilt, kein Hintergrundprozess läuft.

Wetter, Luftverkehr, METAR/TAF, Kp-Index und Geocoding sind überall identisch; nur die **Geozonen-Quelle** ist länderspezifisch und wird automatisch anhand des Hostnamens gewählt.

## 🌐 Live-Seiten

| Land | Live-App | Geozonen-Quelle |
|---|---|---|
| 🇩🇪 **Deutschland** | [skycheck-de.netlify.app](https://skycheck-de.netlify.app/) | DiPUL WMS — `uas-betrieb.de` |
| 🇫🇷 **Frankreich** | [skycheck-fr.netlify.app](https://skycheck-fr.netlify.app/) | ED-269-Datensatz (französische UAS-Zonen) |
| 🇦🇹 **Österreich** | [skycheck-at.netlify.app](https://skycheck-at.netlify.app/) | Austro Control ED-269 — monatlich automatisch aktualisiert |
| 🇨🇭 **Schweiz** | [skycheck-ch.netlify.app](https://skycheck-ch.netlify.app/) | BAZL / geo.admin.ch — WMS + Identify-API |
| 🇪🇸 **Spanien** | [skycheck-es.netlify.app](https://skycheck-es.netlify.app/) | EASA Common Repository (Vektor) **oder** ENAIRE servAIS (WMS) — auf dem Startbildschirm umschaltbar, Default EASA |
| 🇩🇰 **Dänemark** | [skycheck-dk.netlify.app](https://skycheck-dk.netlify.app/) | Trafikstyrelsen — ArcGIS FeatureServer (Vektor) |
| 🇮🇪 **Irland** | [skycheck-ie.netlify.app](https://skycheck-ie.netlify.app/) | EASA Common Repository — ArcGIS (Vektor, vorläufig) |
| 🇳🇱 **Niederlande** | [skycheck-nl.netlify.app](https://skycheck-nl.netlify.app/) | Ministerie van Infrastructuur en Waterstaat — amtliche ED-318-Datei als Snapshot (wöchentlich aktualisiert; CC0) |
| 🇵🇹 **Portugal** | [skycheck-pt.netlify.app](https://skycheck-pt.netlify.app/) | EASA Common Repository — ArcGIS (Vektor) |
| 🇱🇺 **Luxemburg** | [skycheck-lu.netlify.app](https://skycheck-lu.netlify.app/) | DAC Luxemburg — ED-269-Snapshot (wöchentlich aktualisiert) |
| 🇳🇴 **Norwegen** | [skycheck-no.netlify.app](https://skycheck-no.netlify.app/) | Luftfartstilsynet / dronesoner.no — ED-269-Snapshot (wöchentlich aktualisiert); NOTAM-Sperrgebiete auf Klick |
| 🇪🇪 **Estland** | [skycheck-ee.netlify.app](https://skycheck-ee.netlify.app/) | EANS (utm.eans.ee) — ED-269-Snapshot (wöchentlich aktualisiert); Kurzzeitzonen können bis zu 7 Tage alt sein |
| 🇸🇪 **Schweden** | [skycheck-se.netlify.app](https://skycheck-se.netlify.app/) | LFV / Transportstyrelsen (daim.lfv.se, CC BY 4.0) — ED-269-Snapshot (wöchentlich aktualisiert); NOTAM- und AIP-SUP-Gebiete per Klick |
| 🇧🇪 **Belgien** | [skycheck-be.netlify.app](https://skycheck-be.netlify.app/) | BCAA / skeyes Droneguide (map.droneguide.be) — ED-269-Snapshot (wöchentlich aktualisiert); NOTAM-Zonen und temporäre Flugverbotszonen per Klick; BCAA-Hinweis dauerhaft unter der Zonenliste |
| 🇷🇴 **Rumänien** | [skycheck-ro.netlify.app](https://skycheck-ro.netlify.app/) | ROMATSA — amtliche Zonendatei (Snapshot, wöchentlich aktualisiert); NOTAM-Gebiete werden automatisch geladen |
| 🇫🇮 **Finnland** | [skycheck-fi.netlify.app](https://skycheck-fi.netlify.app/) | Traficom — amtliche Zonendatei (Snapshot, wöchentlich aktualisiert); keine NOTAMs und keine Militärgebiete |

> Alle sechzehn sind **dasselbe** Deployment von `skycheck.html` aus diesem Repo, jeweils auf einer eigenen Netlify-Site ausgeliefert. Länder-Erkennung: Hostname (`skycheck-<xx>.netlify.app`) oder der URL-Parameter `?country=de|fr|at|ch|es|dk|ie|nl|pt|lu|no|ee|se|be|ro|fi`. Default: `de`. Jede Länder-Variante setzt zusätzlich die **UI-Sprache**, einen **Hauptstadt-Wahrzeichen-Suchhinweis** sowie eine **länderabhängige Adresssuche** voreingestellt.

📦 **Aktuelle Version:** v26.12.124.0

---

## Features

| Bereich | Details |
|---|---|
| **Flugempfehlung** | Ampel-System (Go / Warn / No-Go) basierend auf Wind, Böen, Niederschlag und Kp-Index |
| **Wetter** | Windböen, Windgeschwindigkeit, Windrichtung, Temperatur, Taupunkt, Sichtweite, Bewölkung, Niederschlag — Daten von DWD via BrightSky |
| **METAR / TAF** | Echtzeit-Flugwetterdaten von nahegelegenen Flugplätzen (NOAA Aviation Weather Center), inkl. Flugkategorie-Ampel VFR / MVFR / IFR / LIFR |
| **Windprofil** | Hochrechnung der Windgeschwindigkeit nach Höhe (10 / 60 / 120 / 150 m AGL) via Potenzgesetz |
| **Kp-Index** | Aktueller Kp-Wert von NOAA + GFZ Potsdam Hp30-Balkengrafik (letzten 4 × 30 min + Forecast) |
| **Luftverkehr** | ADS-B Echtzeit-Flugbewegungen im Umkreis mit Höhenfarben und Radar-Icons (adsb.lol, Reserve adsb.fi) |
| **Webcams** | Zuschaltbare Ebene mit Webcams im Umkreis von 30 km um den Prüfpunkt: Vorschaubild, Alter des Bildes und Link zu Windy (Windy Webcams API; per Knopf „Cams“, ohne Einfluss auf die Ampel) |
| **Flugzeug-Alarm-View** | Vollbild-Karte mit akustischem Fluggeräusch-Alarm: meldet anfliegende Maschinen im einstellbaren Radius akustisch |
| **Luftraumkarte** | Länderspezifische Drohnen-Geozonen (DE: DiPUL · FR/AT: ED-269 · CH: geo.admin.ch · ES: ENAIRE · DK/IE: ArcGIS) — Flugverbotszonen, Kontrollzonen, Naturschutzgebiete; Suchradius zwischen 5 m und 100 m umschaltbar |
| **48 h Vorschau** | Stündliche Wettervorschau über 2 Tage (scrollbar, Drohnenflug-Ampel je Stunde) |
| **5-Tage-Überblick** | Tagesübersicht mit Min/Max-Temperatur, Wind und Ampelbewertung |
| **Hinweise & Warnungen** | Kontextuelle Warnungen (GPS-Störung bei hohem Kp, erhöhter Luftverkehr, No-Fly-Begründung) |
| **5 Sprachen** | Deutsch, Englisch, Französisch, Spanisch, Polnisch — umschaltbar auf der Landing-Page |
| **PWA** | Als Web-App installierbar (Install-Banner mit 30-Tage-Cooldown), funktioniert offline für statische Inhalte |

---

## Technologie

- **Single-File HTML/JS/CSS** — keine Build-Tools, keine Dependencies, kein Framework
- **Leaflet.js** für die interaktive Karte
- **Service Worker** (`sw.js`) + **Web App Manifest** (`manifest.json`) für PWA-Unterstützung
- **Netlify** für Hosting + Serverless Functions (CORS-Proxies)

---

## Datenquellen

| Quelle | Daten | CORS |
|---|---|---|
| [DWD BrightSky](https://brightsky.dev/) | Wetterdaten (stündlich, 7 Tage) | ✅ |
| [NOAA Aviation Weather Center](https://aviationweather.gov/) | METAR / TAF | ❌ → Netlify Function `awc.js` |
| [GFZ Potsdam](https://kp.gfz.de/) | Kp-Index, Hp30 (30-min-Auflösung) | ❌ → Netlify Function `gfz.js` |
| [NOAA SWPC](https://www.swpc.noaa.gov/) | Kp-Index Fallback | ✅ |
| [adsb.lol](https://adsb.lol/) / [adsb.fi](https://adsb.fi/) | ADS-B Flugbewegungen | ❌ → Netlify Function `adsb.js` |
| [Windy Webcams API](https://api.windy.com/webcams) | Webcams im Umkreis von 30 km (Vorschaubild, Link); nur auf Knopfdruck | ❌ → Netlify Function `webcams.js` (Schlüssel nur bei `skycheck-de`) |
| [Photon (Komoot)](https://photon.komoot.io/) | Geocoding / Ortssuche | ✅ |
| [Nominatim (OSM)](https://nominatim.openstreetmap.org/) | Ausweichdienst für die Ortssuche bei Photon-Ausfall (nur bei „Prüfen“, nie für Tippvorschläge) | ✅ |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Ortssuche (Städte und Gemeinden mit Mittelpunkt): Sprung zur Ortsmitte, wenn eine Adresse nicht gefunden wird | ✅ |
| [Windy.com](https://www.windy.com/) | Externer Link für detaillierte Bewölkungsansicht | — |
| **Geozonen 🇩🇪** [DiPUL / uas-betrieb.de](https://uas-betrieb.de/) | Drohnen-Luftraumzonen (WMS + GetFeatureInfo) | ✅ |
| **Geozonen 🇫🇷** ED-269-Datensatz | Französische UAS-Zonen (`data/uas-zones-fr.json`) | via `zones-fr.js` |
| **Geozonen 🇦🇹** [Austro Control / dronespace.at](https://www.dronespace.at/) | Österreichische UAS-Zonen, ED-269 (`data/uas-zones-at.json`) | via `zones-at.js` |
| **Geozonen 🇨🇭** [BAZL / geo.admin.ch](https://www.geo.admin.ch/) | Schweizer UAS-Zonen `ch.bazl.einschraenkungen-drohnen` (WMS + Identify) | ✅ |
| **Geozonen 🇪🇸** [ENAIRE servAIS](https://www.enaire.es/) / [EASA Common Repository](https://www.easa.europa.eu/) | Spanische UAS-Zonen — ENAIRE `SRV_UAS_ZG_V0` (WMS + ArcGIS Identify) **oder** EASA `geozone_EASA` (ArcGIS-Vektor, viewport-basiert); umschaltbar, Default EASA | ✅ |
| **Geozonen 🇩🇰** [Trafikstyrelsen](https://www.droneregler.dk/) | Dänische UAS-Zonen (ArcGIS FeatureServer, GeoJSON) | ✅ |
| **Geozonen 🇮🇪** [EASA Common Repository](https://www.easa.europa.eu/) | Irische UAS-Zonen `ie_geozones` (ArcGIS, ED-318, vorläufig) | ✅ |
| **Geozonen 🇳🇱** [Ministerie van Infrastructuur en Waterstaat](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart) | Niederländische UAS-Zonen, amtliche ED-318-Datei als Snapshot (`data/uas-zones-nl.json`, 761 Zonen, davon 674 rot; Lizenz CC0; Stand 2026-11-26); Ampel-Regel für NL im Build-Skript (CTR Zone 1, 2A, 2B rot, Zone 3 und 4 gelb); Lufträume mit Untergrenze ab 120 m fehlen im Karten-Overlay, bleiben aber in der Punktabfrage | via `zones-ed269.js` |
| **Geozonen 🇵🇹** [EASA Common Repository](https://www.easa.europa.eu/) / [ANAC](https://www.voanaeuropa.eu/) | Portugiesische UAS-Zonen `Portugal_Geo_Zones_Polygons` (ArcGIS-Vektor, ~314 Zonen; KML-abgeleitetes Schema) | ✅ |
| **Geozonen 🇱🇺** [DAC Luxemburg](https://drones.geoportail.lu/) | Luxemburgische UAS-Zonen, ED-269-Snapshot (`data/uas-zones-lu.json`, 43 Zonen; Lizenz CC0) | via `zones-ed269.js` |
| **Geozonen 🇳🇴** [Luftfartstilsynet / dronesoner.no](https://dronesoner.no/) | Norwegische UAS-Zonen, ED-269-Snapshot (`data/uas-zones-no.json`, 1390 Zonen; Lizenz NLOD 2.0); befristete NOTAM-Sperrgebiete auf Klick (`notam-no.js`) | via `zones-ed269.js` |
| **Geozonen 🇪🇪** [EANS](https://utm.eans.ee/) | Estnische UAS-Zonen, ED-269-Snapshot (`data/uas-zones-ee.json`, 241 Zonen; Lizenz: vom Herausgeber nicht angegeben); Kurzzeitzonen können bis zu 7 Tage alt sein | via `zones-ed269.js` |
| **Geozonen 🇸🇪** [LFV / Transportstyrelsen](https://dronechart.lfv.se/) | Schwedische UAS-Zonen, ED-269-Snapshot (`data/uas-zones-se.json`, 390 Zonen; Lizenz CC BY 4.0), zusammengesetzt aus sieben LFV-WFS-Layern und der ED-318-Zonendatei der Transportstyrelsen; NOTAM- und AIP-SUP-Gebiete per Klick geladen (`notam-se.js`) | via `zones-ed269.js` |
| **Geozonen 🇧🇪** [BCAA / skeyes Droneguide](https://map.droneguide.be/) | Belgische UAS-Zonen, ED-269-Snapshot (`data/uas-zones-be.json`, 582 Zonen; Lizenz: vom Herausgeber nicht angegeben); Zonen mit Untergrenze über 120 m AGL entfallen, wie in der Standardansicht der amtlichen Karte; Weiterverwendung laut dokumentierter BCAA-Auskunft (Az. G26-187 vom 2026-09-16), mit vier Hinweisen, die dauerhaft unter der Zonenliste stehen; NOTAM-Zonen und temporäre Flugverbotszonen per Klick geladen (`notam-be.js`) | via `zones-ed269.js` |
| **Geozonen 🇷🇴** [ROMATSA](https://flightplan.romatsa.ro/init/drones) | Rumänische UAS-Zonen, amtliche Datei als Snapshot (`data/uas-zones-ro.json`, 1272 Zonen); NOTAM-Gebiete werden automatisch geladen (`notam-ro.js`) | über `zones-ed269.js` |
| **Geozonen 🇫🇮** [Traficom](https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa) | Finnische UAS-Zonen, amtliche maschinenlesbare Datei als Snapshot (`data/uas-zones-fi.json`, 746 Zonen) | über `zones-ed269.js` |

---

## Architektur

```
skycheck.html               ← gesamte App (HTML + CSS + JS, ~9.4k Zeilen)
coordinates.html            ← GPS2UTM-Koordinatenseite: GPS → ETRS89/UTM, Gauß-Krüger, DHHN2016
coordinate-tools.js         ← Rechenkern dazu (UTM, Gauß-Krüger-Näherung, GCG2016-Geoid)
ctr-hoehenregeln.html       ← Infoseite: DFS-/DAS-CTR-Höhenregeln (NfL 2026-1-3960/-3981), Querschnittsgrafik und Flughafen-Galerie
nl-ctr-drone-rules.html    ← Infoseite: Regeln für die niederländischen Flughafen-Zonen (Artikel 3a–3c, sieben Sprachen) für Touristen und Hobby-Piloten, Gegenstück zur deutschen Höhenregeln-Seite
img/                        ← WebP-Bilder dafür (Höhengitter-Anleitung + Flughafen-Galerie)
manifest.json               ← PWA Web App Manifest
sw.js                       ← Service Worker (Caching)
icon-192x192.png            ← App-Icon (klein)
icon-512x512.png            ← App-Icon (groß)
skycheck-icon.svg           ← Quell-Icon (Vektor)
netlify.toml                ← Netlify-Config (Function-Bundle-Includes + Root-URL-Rewrite)
netlify/
  functions/
    awc.js                  ← NOAA AWC Proxy für METAR/TAF (CORS-Umgehung)
    gfz.js                  ← GFZ Potsdam Proxy für Kp-Index/Hp30
    zones-fr.js             ← Frankreich UAS-Zonen (liest räumliche 2°-Kacheln, bbox-gefiltert)
    zones-at.js             ← Österreich UAS-Zonen (liest data/uas-zones-at.json; ?all=1 = vollständiges Overlay)
    zones-ed269.js          ← LU/NO/EE/SE/BE/NL UAS-Zonen (liest data/uas-zones-<cc>.json; exakter Flächentest; ?all=1 = vollständiges Overlay)
    notam-no.js             ← Norwegen: Live-Proxy für temporäre NOTAM-Sperrgebiete (dronesoner.no, nur auf Klick)
    notam-se.js             ← Schweden: Live-Proxy für NOTAM- und AIP-SUP-Sperrgebiete (LFV, nur auf Klick)
    notam-be.js             ← Belgien: Live-Proxy für NOTAM-Zonen und temporäre Flugverbotszonen (Droneguide, nur auf Klick)
    notam-ro.js             ← Rumänien: Live-Proxy für NOTAM-Gebiete (ROMATSA-WFS, bei jeder Zonenabfrage automatisch)
    webcams.js              ← Webcams: Proxy für die Windy Webcams API (Windy Webcams im Umkreis von 30 km; Schlüssel nur bei skycheck-de; nur auf Knopfdruck)
data/
  uas-zones-fr.json         ← ED-269 Frankreich UAS-Zonen (monatlicher Snapshot, austauschbar)
  fr-zones-tiles/           ← daraus erzeugter räumlicher Index für die Netlify-Function
  context/fr/               ← gebündelte Viewport-Kacheln der vier Frankreich-Kontextlayer
  uas-zones-at.json         ← ED-269 Österreich UAS-Zonen (ca. 290 Zonen, automatisch aktualisiert)
  uas-zones-at.version      ← Marker des zuletzt importierten Austro-Control-Release (Idempotenz)
  uas-zones-{lu,no,ee,se,be,nl,ro,fi}.json ← ED-269 UAS-Zonen Luxemburg / Norwegen / Estland / Schweden / Belgien / Niederlande / Rumänien / Finnland (wöchentliche Snapshots)
  uas-zones-{lu,no,ee,se,be,nl}.version ← Marker des zuletzt importierten Snapshots je Land (Idempotenz)
  dipul-airac/              ← extrahierte DiPUL-AIRAC-Luftverkehrslayer (wöchentliche Prüfung)
  <cc>-protected.json       ← Kontext: Schutzgebiete (OSM, ODbL) — cc ∈ at,ch,es,dk,ie,fr
  <cc>-motorways.json       ← Kontext: Autobahnen (OSM, ODbL)
  <cc>-powerlines.json      ← Kontext: Hochspannungsleitungen (OSM, ODbL)
  <cc>-rail.json            ← Kontext: Hauptbahnstrecken (OSM, ODbL)
  gcg2016v2023-cm.i16       ← kompaktes GCG2016-Quasigeoid-Raster (Int16, cm) für die Koordinatenseite
scripts/
  build-eu-zones.mjs        ← erzeugt die ED-269-Snapshots für LU/NO/EE/SE/BE/NL aus den amtlichen Quellen
  gen-context.mjs           ← wiederverwendbarer Generator: Overpass → vereinfachtes GeoJSON (Linien + Polygone)
  fetch-context.sh          ← robuster Treiber: curl-Abruf (Retry) + gen-context je Layer, idempotent
  build-fr-spatial-data.mjs ← erzeugt die räumlichen 2°-Kacheln für Frankreich (Zonenindex + Kontextlayer)
  build-gcg-web-grid.mjs    ← wandelt das amtliche GCG2016-GeoTIFF in das kompakte Web-Raster um
  check-dipul-schema.mjs    ← wöchentlicher DiPUL-Schemawächter (`node scripts/check-dipul-schema.mjs`, nur lesend)
  README.md                 ← Anleitung: Kontextlayer für ein neues Land ergänzen
  test-coordinate-tools.cjs ← Node-Prüfung für coordinate-tools.js (`node scripts/test-coordinate-tools.cjs`)
tests/                      ← Node-Tests (`node --test "tests/*.test.mjs"`)
.github/
  workflows/
    update-at-zones.yml     ← monatlicher Job: neuestes Austro-Control-ED-269 abrufen → Datendatei committen
    update-eu-zones.yml     ← wöchentlicher Job (montags): ED-269-Snapshots für LU/NO/EE/SE/BE/NL aktualisieren → Datendateien committen
    update-de-airac.yml     ← wöchentlicher Job: Mobilithek-AIRAC-Angebot prüfen → DiPUL-Luftverkehrslayer extrahieren
    check-dipul-schema.yml  ← wöchentlicher Job (mittwochs): DiPUL-Schema- und Dienstprüfung, kein Commit
redirect.html               ← optionale Weiterleitungsseite
```

> 🇨🇭 **CH braucht nichts davon** — das Karten-Overlay ist der geo.admin.ch-WMS-Layer und das Zonen-Detail kommt aus der geo.admin.ch-Identify-REST-API, beide direkt aus dem Browser aufgerufen (CORS-offen). Keine Netlify-Function, keine gehostete Datendatei, kein Update-Workflow.

### Multi-Country-Support (seit v0.73)

SkyCheck nutzt ein **Adapter-Pattern** für länderspezifische Geozonen-Quellen. Das Land wird aus dem Hostname (z. B. `skycheck-ch.netlify.app`) oder dem URL-Parameter `?country=de|fr|at|ch|es|dk|ie|nl|pt|lu|no|ee|se|be|ro|fi` erkannt. Default: `de`. Wetter, ADS-B, METAR/TAF und Kp-Index sind global; die **UI-Sprache, das Suchhinweis-Wahrzeichen und die Geocoding-Bounding-Box** werden pro Land gesetzt.

| Land | Geozonen-Quelle | Overlay | Detailliste / Status | Daten & Updates |
|---|---|---|---|---|
| 🇩🇪 **DE** (Default) | DiPUL WMS (`uas-betrieb.de`) | WMS-Kacheln | WMS GetFeatureInfo | Live-Dienst (offiziell, stets aktuell) |
| 🇫🇷 **FR** | ED-269-Datensatz | client-seitige Polygone/Kreise | `zones-fr.js` (bbox-Filter) | `data/uas-zones-fr.json` (~3,6k Zonen, austauschbar) |
| 🇦🇹 **AT** | Austro Control ED-269 | alle Zonen client-seitig gezeichnet (ca. 290) | `zones-at.js` (bbox-Filter) | `data/uas-zones-at.json` — **monatlich automatisch aktualisiert** via GitHub Actions (`update-at-zones.yml`) |
| 🇨🇭 **CH** | BAZL / geo.admin.ch `ch.bazl.einschraenkungen-drohnen` | WMS-Kacheln | geo.admin.ch **Identify** REST-API | Live-Dienst (CORS-offen) — **keine Function, keine Datei, kein Workflow** |
| 🇪🇸 **ES** | ENAIRE servAIS `SRV_UAS_ZG_V0` | WMS-Kacheln | ArcGIS **Identify** REST-API | Live-Dienst (CORS-offen) — **keine Function, keine Datei, kein Workflow** |
| 🇩🇰 **DK** | Trafikstyrelsen ArcGIS FeatureServer | client-seitige Vektor-Polygone (~870, farbkodiert) | ArcGIS-Abfrage (bbox) | Live-Dienst (CORS-offen) — **keine Function, keine Datei, kein Workflow** |
| 🇮🇪 **IE** | EASA Common Repository `ie_geozones` | client-seitige Vektor-Polygone (76) | ArcGIS-Abfrage (bbox) | Live-Dienst (CORS-offen, **vorläufige** EASA-Daten) |
| 🇳🇱 **NL** | Ministerie van IenW (ED-318) | 747 Zonen client-seitig gezeichnet (Lufträume mit Untergrenze ab 120 m entfallen) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-nl.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`); CTR Zone 1, 2A, 2B rot, Zone 3 und 4 gelb |
| 🇵🇹 **PT** | EASA Common Repository / ANAC `Portugal_Geo_Zones_Polygons` | client-seitige Vektor-Polygone (~314) | ArcGIS-Abfrage (bbox) | Live-Dienst (CORS-offen) — **keine Function, keine Datei, kein Workflow** |
| 🇱🇺 **LU** | DAC Luxemburg ED-269 | alle Zonen client-seitig gezeichnet (43) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-lu.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`) |
| 🇳🇴 **NO** | Luftfartstilsynet / dronesoner.no ED-269 | alle Zonen client-seitig gezeichnet (1390) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-no.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`); NOTAM-Gebiete live auf Klick (`notam-no.js`) |
| 🇪🇪 **EE** | EANS ED-269 | alle Zonen client-seitig gezeichnet (241) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-ee.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`); kurzfristige Gebiete können bis zu 7 Tage alt sein |
| 🇸🇪 **SE** | LFV / Transportstyrelsen ED-269 (CC BY 4.0) | alle Zonen client-seitig gezeichnet (390) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-se.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`); NOTAM- und AIP-SUP-Gebiete live per Klick (`notam-se.js`) |
| 🇧🇪 **BE** | BCAA / skeyes Droneguide | alle Zonen client-seitig gezeichnet (582) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-be.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`); NOTAM- und temporäre Flugverbotszonen live per Klick (`notam-be.js`); Hinweis unter der Zonenliste |
| 🇫🇮 **FI** | Traficom UAS-Zonen (amtliche Datei) | Zonen client-seitig aus dem Snapshot gezeichnet (Untergrenze ab 120 m nicht gezeichnet) | `zones-ed269.js` (exakter Flächentest) | `data/uas-zones-fi.json` — **wöchentlich automatisch aktualisiert** via GitHub Actions (`update-eu-zones.yml`); keine NOTAMs |

Drei Integrationsstile: **WMS + Punktabfrage** (DE, CH, ES — offizielle Live-Dienste rendern das ganze Land und beantworten Punktabfragen direkt), **client-seitiger ArcGIS-Vektor** (DK, IE, PT — GeoJSON live von einem ArcGIS-FeatureServer geladen, als farbkodierte Polygone gezeichnet) und **gehostete ED-269-Datei + Netlify-Function** (FR, AT, LU, NO, EE, SE, BE, NL — ein JSON-Datensatz im Repo, server-seitig gefiltert; AT aktualisiert sich monatlich selbst, LU/NO/EE/SE/BE/NL wöchentlich).

### Wie viele Geozonen pro Land?

Zonen-Anzahlen direkt aus der jeweiligen Live-Quelle des Landes gezogen (DE via DiPUL WFS über alle 31 Kategorien; ES via ENAIRE ArcGIS; FR/AT aus den ED-269-Datensätzen; CH aus dem geo.admin.ch-GeoJSON; DK/IE via ArcGIS FeatureServer; LU/NO/EE/SE/BE/NL aus den wöchentlichen ED-269-Snapshots in `data/`), normalisiert auf die Landesfläche:

| Land | Geozonen | Fläche (km²) | Zonen pro 1 000 km² |
|---|--:|--:|--:|
| 🇩🇪 **Deutschland** | **88 635** | 357 592 | **≈ 248** |
| 🇪🇸 Spanien | 15 787 | 505 990 | ≈ 31 |
| 🇨🇭 Schweiz | 1 232 | 41 285 | ≈ 30 |
| 🇩🇰 Dänemark | 870 | 42 952 | ≈ 20 |
| 🇧🇪 Belgien | 582 | 30 689 | ≈ 19 |
| 🇱🇺 Luxemburg | 43 | 2 586 | ≈ 17 |
| 🇫🇷 Frankreich | 3 642 | 551 695 | ≈ 6,6 |
| 🇪🇪 Estland | 241 | 45 339 | ≈ 5,3 |
| 🇳🇴 Norwegen | 1 390 | 385 207 | ≈ 3,6 |
| 🇦🇹 Österreich | ca. 290 | 83 879 | ≈ 3,4 |
| 🇮🇪 Irland\* | 76 | 70 273 | ≈ 1,1 |
| 🇸🇪 Schweden | 390 | 450 295 | ≈ 0,9 |

\* Irlands Zahl stammt aus dem EASA Common Repository, das noch **vorläufig** ist (der nationale IAA-Datensatz nennt ~87) — die Angabe ist also indikativ, nicht vollständig.

**Deutschland sticht drastisch hervor** — rund **5,6×** die absolute Menge des nächsten Landes (Spanien) und etwa **8×** die Zonendichte von Spanien/Schweiz, **37×** die von Frankreich und **73×** die von Österreich. Der Grund ist Deutschlands einzigartig feingranulare Verzonung: Es weist Zonen für Kategorien aus, die die anderen weitgehend nicht verzonen — z. B. **Industrieanlagen (24 482), Wohngrundstücke (10 793), Bahnanlagen (9 819), Naturschutzgebiete (9 012), sogar Freibäder (6 600)**. (Die Zählgranularität unterscheidet sich zwischen den nationalen Datensätzen, was selbst der Punkt ist: Deutschland verzont weit mehr Kategorien in weit feinerer Auflösung.)

### Rechtsgrundlage — die Zonen sind per EU-Recht öffentlich

Nach **Artikel 15 Absatz 3 der Durchführungsverordnung (EU) 2019/947** muss jeder Mitgliedstaat, der UAS-Geozonen festlegt, **diese Informationen in einem gemeinsamen einheitlichen digitalen Format öffentlich zugänglich machen** — dem EUROCAE-Standard **ED-269 / ED-318** — ausdrücklich *zu Zwecken der Geo-Sensibilisierung*, also damit Apps und Systeme wie SkyCheck Piloten informieren können. Die **Open-Data-Richtlinie (EU) 2019/1024** rahmt solche Behörden-Geodaten zusätzlich als weiterverwendbar ein (Georaum ist eine „hochwertige Datensatz"-Kategorie). Kurz: Die Daten müssen von Gesetzes wegen offen zugänglich sein; SkyCheck zeigt lediglich die jeweils offizielle Quelle des Landes an — mit Quellenangabe. Die genauen Nutzungsbedingungen werden national festgelegt, daher sind die einzelnen Datenquellen oben genannt.

### Netlify Functions (CORS-Proxies)

Die Aviation-Weather- und GFZ-APIs senden keine CORS-Header, daher laufen sie über Netlify Functions:

- `awc.js` — leitet `aviationweather.gov/api/data/{metar,taf}` durch, fügt CORS-Header hinzu, 10 s Timeout, 90 s Cache
- `gfz.js` — leitet `kp.gfz.de`-Anfragen durch (Kp-Index, Hp30)

### Asynchrones Laden

Wetter, Luftverkehr, METAR/TAF und Kp-Index werden parallel geladen. Die GFZ-Hp30-Kachel lädt asynchron im Hintergrund nach, ohne die Hauptanzeige zu blockieren — die Statusseite erscheint dadurch in ~1 Sekunde.

### Geozonen-Detektion (DiPUL WMS GetFeatureInfo)

Die WMS-`GetFeatureInfo`-Anfrage nutzt ein 101×101-Pixel-Raster. Der effektive Suchradius wird über die Bounding-Box-Größe `δ` gesteuert:

```javascript
δ = Math.max(0.001134, radiusM * 101 / (4 * 111320))
```

Damit lässt sich der Suchradius zwischen 5 m und 100 m präzise skalieren (empirisch kalibriert).

---

## Lokale Entwicklung

```bash
# Einfacher HTTP-Server (Python)
python3 -m http.server 8091
# → http://localhost:8091/skycheck.html

# Mit Netlify Functions (empfohlen — sonst kein METAR/TAF/Kp)
npm install -g netlify-cli
netlify dev
# → http://localhost:8888/skycheck.html
```

> **Hinweis:** Ohne `netlify dev` schlagen die METAR/TAF- und GFZ-Kachel auf localhost fehl, da `/.netlify/functions/*` nicht verfügbar ist. Wetter, ADS-B und Luftraum funktionieren auch mit dem einfachen HTTP-Server.

---

## Flugempfehlung — Bewertungslogik

| Kriterium | Warnung | No-Go |
|---|---|---|
| Windböen | > 7 m/s | > 10 m/s |
| Kp-Index | > 3,3 (GPS beeinträchtigt) | > 5,0 (GPS unzuverlässig) |
| Niederschlag | > 0 mm | > 0,3 mm |
| Geozone | ohne Auflagen, Naturschutz-Pufferzone | aktive Flugverbotszone |

---

## Versionshistorie (Auszug)

| Version | Änderung |
|---|---|
| v26.12.124.0 | 🇫🇮 **Finnland (`skycheck-fi`) mit den amtlichen Traficom-Zonen.** Sechzehnte Länder-Variante (`?country=fi`). Snapshot `data/uas-zones-fi.json` (746 Zonen) aus der amtlichen maschinenlesbaren Datei der Verkehrsbehörde Traficom; Ampel nach vier Gruppen (verbietende und sensible Orte rot, Flugplatz-Zonen gelb, erlaubende Modellflug-Zonen blau nur als Information); Zonen ab 120 m Untergrenze nicht auf der Karte; fester Hinweis (keine NOTAMs, Militärgebiete oder Luftbild-Verbote). Build `scripts/build-eu-zones.mjs fi`, `zones-ed269` erweitert, amtlicher finnischer Text je Zone. 680 Node-Tests. Bekannte Grenzen: amtliche Texte nur Finnisch; keine NOTAMs und Militärgebiete; keine höhenabhängige Ampel. Versionssprung auf 26.12.124.0 als neuer Funktionsstand. Vorgänger: v26.12.123.0 (Rumänien). |
| v26.12.123.0 | 🇷🇴 **Rumänien (`skycheck-ro`) mit den amtlichen ROMATSA-Zonen und automatischen NOTAMs.** Rumänien ist die fünfzehnte Länder-Variante (`?country=ro`). Die Zonen stammen aus der amtlichen Datei der Flugsicherung ROMATSA als Snapshot (1272 Zonen, rund 400 KB gzip). Die Ampel folgt den vier Gruppen der amtlichen Karte: Flughafen-Kontrollzonen und Militärzonen nur bei NOTAM sind gelb, Sperrzonen rot. NOTAM-Gebiete sind rot für ihr Zeitfenster und werden bei jeder Zonenabfrage automatisch geladen; ohne frische Daten (jünger als 5 Minuten) zeigt die App mindestens Gelb statt Grün. Bekannte Grenzen: Zonen haben nur Kennungen, keine Namen; NOTAM-Gebiete gelten für ihr ganzes Zeitfenster, Tageszeiten und Höhen im NOTAM-Text werden nicht ausgewertet; die „nur bei NOTAM“-Zonen sind nicht mit NOTAMs verknüpft; die Aktualisierung hängt an einem Server mit veralteter Verschlüsselung (der Umweg ist lokal erprobt, bei Netlify und im Wochenlauf erst nach dem Release); die Netlify-Site `skycheck-ro` ist noch anzulegen. Versionssprung auf 26.12.123.0 als neuer Funktionsstand. |
| v26.12.122.0 | 🇳🇱 **Regelseite für die niederländischen Flughafen-Zonen.** Neue Seite `nl-ctr-drone-rules.html` (Gegenstück zu `ctr-hoehenregeln.html`) erklärt die seit 2026-11-26 geltende Zonierung der CTR von Schiphol, Rotterdam, Lelystad, Maastricht und Groningen Eelde (Zonen 1, 2A, 2B, 3, 4) für Touristen und Hobby-Piloten (offene Kategorie): Kurzantwort, Querschnitts-Grafik (Tower, Zone 3 grün, Zone 4 orange), Zonentabelle, Regelkarten mit Verweisen auf Artikel 3a–3c der Regeling zonering onbemande luchtvaartuigen (BWBR0044597, Staatscourant 2026, 33389), neun amtliche Quellen, Knopf zur Live-Karte. Sieben Sprachen (en, de, fr, es, it, nl, pl; Englisch Rückfall), Hell/Dunkel, Speicher-Schlüssel `nlctr-lang`/`nlctr-theme`. App: nur `skycheck-nl` zeigt auf der Startseite „CTR drone rules“ (`ctrRulesLink`, i18n `ctrRulesNl`); `ctr-hoehenregeln.html` verlinkt die neue Seite in der Fußzeile. Tests `tests/nl-ctr-page.test.mjs`, `tests/client-nl-ctr-link.test.mjs`; 591 Node-Tests. Bekannte Grenzen: Entfernungen aus der Begründung statt aus den amtlichen Karten; fr, es, it, nl, pl ohne Muttersprachler-Prüfung; keine Kartenbilder je Flughafen; Seite altert bei Rechtsänderung; Farben weichen von der Live-Karte ab. |
| v26.12.121.0 | 🎥 **Webcam-Ebene in der Karte.** In allen vierzehn Länder-Varianten lässt sich eine Ebene mit Webcams zuschalten, um aktuelles Wetter und Sicht vor Ort mit eigenen Augen zu sehen. Der Knopf „Cams“ liegt im aufklappbaren Streifen der Kartenleiste (über den Radius-Knopf „100m ⌄“ erreichbar) und ist beim Start und nach jedem Neuaufbau der Karte aus. Beim Einschalten lädt die App die Kameras im Umkreis von 30 km um den Prüfpunkt (höchstens 50, nur aktive) und zeigt sie als Icons; ein Klick öffnet ein Popup mit Name, Vorschaubild (400 × 224 Pixel), „Bild von vor … Minuten“, dem Hinweis „Kamerabild, keine Sichtmessung“ und dem Link „Bei Windy öffnen“. Die Infotafel nennt die Anzahl („39 Webcams im Umkreis von 30 km“), sonst „Keine Webcam im Umkreis von 30 km“ oder „Webcams derzeit nicht verfügbar“. Die Ebene hat keinen Einfluss auf die Ampel. Quelle: Windy Webcams API (Gratis-Stufe; Einbindung laut Nutzungsbedingungen erlaubt, untersagt sind Massenabruf und Weitergabe der Daten; 300 Anfragen je 60 Sekunden laut Antwort-Kopfzeilen). Windy wird nie ohne Knopfdruck gefragt. Technik: neue Netlify Function `netlify/functions/webcams.js` (`/.netlify/functions/webcams?lat=…&lon=…`); der Schlüssel steht in der Umgebungsvariable `WINDY_WEBCAMS_KEY` (fehlt sie: 503 `not_configured`) und nur bei der Netlify-Seite `skycheck-de`, alle anderen Varianten rufen die Function dort auf (`webcamsEndpoint`). Die Function rundet Koordinaten auf zwei Nachkommastellen, fragt Windy mit 8 s Zeitlimit, liefert nur reduzierte, typgeprüfte Felder, lässt Bilder nur von `imgproxy.windy.com` und Links nur auf `windy.com` zu, cached 60 s und weist fremde `Origin` mit 403 ab, bevor Windy gefragt wird (429 `rate_limited`, 502 `upstream_unavailable`). Client: `WEBCAMS`, `loadWebcams` (Sequenzzähler, Zeitlimit 10 s, wirft nie), `drawWebcams`, `webcamPopupHtml`, `webcamsStale` (eine Liste älter als 6 Minuten wird vor dem Popup frisch geholt, weil Windy-Bildadressen ablaufen), `webcamImageFailed`, `webcamPanTop`; neue i18n-Keys `mapWebcamsShort`, `wc*` (5 Sprachen); Attribution „Webcams: Windy.com“, Quellen-Chip „Windy Webcams“, ein Satz im Datenschutz-Abschnitt; CSP `img-src` + `imgproxy.windy.com`, `connect-src` + `skycheck-de.netlify.app`. 532 Node-Tests. Bekannte Grenzen: Der Knopf liegt nur im aufklappbaren Streifen (schwerer zu finden); nachts sind die Bilder dunkel; das Vorschaubild ist klein; die Grenzen der Gratis-Stufe können sich ändern; fällt `skycheck-de` aus oder fehlt dort der Schlüssel, fehlt die Ebene in allen Varianten; Aufrufe ohne `Origin` (Kommandozeile) lassen sich nicht abwehren; beim Verschieben der Karte wird nicht nachgeladen (nur um den Prüfpunkt); Netlify-Vorschau-Adressen bekommen keine Webcams; ein offenes Popup behält bei einem Sprachwechsel die alte Sprache. |
| v26.12.120.0 | 🇳🇱 **Niederlande mit der amtlichen Zonendatei.** `skycheck-nl` liest die Zonen nicht mehr aus dem EASA Common Repository (Ebene `Netherlands_ED318`, veraltet, ~162 Zonen), sondern aus einem Snapshot der amtlichen Zonendatei des Ministerie van Infrastructuur en Waterstaat (ED-318-GeoJSON, CC0, Stand 2026-11-26). Anlass: die neue CTR-Zonierung seit 2026-11-26 um Schiphol, Rotterdam, Lelystad, Maastricht und Groningen Eelde (Zonen 1, 2A, 2B, 3, 4). Snapshot `data/uas-zones-nl.json`: 761 Zonen, davon 674 rot. Ampel-Regel (nur NL, im Build-Skript): amtlich gesperrt = rot; Untergrenze ab 120 m = amtliche Einstufung; Zonen unter 120 m, die die offene Kategorie ausschließen, = rot, mit Hinweis zur Umstufung (664 Zonen); sonst die amtliche Einstufung. Ergebnis: CTR Zone 1, 2A, 2B rot; Zone 3 und 4 gelb. Widersprüchliche amtliche Zone-3-Texte werden durch feste Sätze ersetzt (5 von 6); Gedenktag-Gebiete („Dodenherdenking 4 mei“) sind nur vom 3. Mai 22:00 UTC bis 4. Mai 22:00 UTC aktiv, sonst „derzeit inaktiv“. Das Karten-Overlay lässt Lufträume mit Untergrenze ab 120 m weg (14 Zonen; 747 gezeichnet); die Punktabfrage behält sie. Die wöchentliche Aktualisierung (montags 04:00 UTC) umfasst jetzt sechs Snapshot-Länder (LU/NO/EE/SE/BE/NL); eine unbekannte Bedingungsform, ein unbekannter Typ, Höhenbezug oder eine unbekannte Einheit, fehlende Metadaten oder Geometrieverlust brechen den Bau ab, der alte Snapshot bleibt. 494 Node-Tests. Bekannte Grenzen: Militärgebiete mit Wochentags-Zeitplan bleiben dauerhaft gelb (Zeitpläne werden nicht ausgewertet); keine höhenabhängige Ampel; Betreiber der speziellen Kategorie sehen Rot, wo sie fliegen dürften; die Aktualisierung hängt an der Ministeriumsseite; der Wochenlauf führt die Tests nicht aus; die Punktabfrage kappt bei 50 Treffern (NL heute höchstens 6 je Punkt); das Banner nennt zwei Gründe nebeneinander; Irland und Portugal lesen weiter aus dem EASA Common Repository (Aktualität ungeprüft). |
| v26.12.119.0 | 🧭 **Sprung zur Ortsmitte statt Sackgasse.** Wird eine Adresse nicht gefunden oder ist die Adresssuche gestört, erscheint statt eines Dialogs eine Auswahlliste unter dem Suchfeld: in der Eingabe erkannte Orte („München · Ortsmitte“), gemerkte Ortsmitten und die zuletzt gesuchten Adressen. Ein Klick öffnet dort die Karte; der genaue Punkt wird dann per Kartenklick gewählt. Die Orte stammen von einem dritten, unabhängigen Dienst (Open-Meteo-Ortssuche: nur Orte, keine Straßen). Nach jeder erfolgreichen Suche merkt sich die App die Mitte der gefundenen Stadt im Browser (bis zu zehn), sodass diese Notfall-Liste auch ohne erreichbaren Suchdienst funktioniert. Fällt der Vorschlagsdienst aus, erscheinen beim Tippen Ortsvorschläge. Bekannte Grenzen: Ortsnamen sind mehrdeutig (es gewinnt der einwohnerstärkste Treffer im aktiven Land); die Liste liegt nur in diesem Browser. |
| v26.10.118.9 | 🔎 **Hinweis statt leerer Vorschlagsliste.** Solange der Vorschlagsdienst (Photon) nicht erreichbar ist, wirkte die Adresseingabe, als passiere nichts. Das Vorschlagsfeld zeigt jetzt „Vorschläge derzeit nicht verfügbar. Adresse ausschreiben und Enter oder ‚Prüfen‘ drücken“ (5 Sprachen); die Suche selbst läuft dann über den Ausweichdienst. |
| v26.10.118.8 | 🔎 **Ausweich-Adresssuche verträgt unvollständige und zusätzliche Wörter.** Bei Photon-Ausfall beantwortete Nominatim viele alltägliche Eingaben mit „nicht gefunden“, weil dort jedes Wort zum selben Objekt passen muss und Teilwörter unbekannt sind („geschwister scholl platz mün“, „geschwister scholl platz lmu münchen“). Bei null Treffern fragt die App jetzt bis zu zweimal ohne das jeweils letzte Wort nach (1,1 s Abstand, gemäß Nutzungsregeln); die weggelassenen Wörter müssen als Wortanfang im Treffer vorkommen, damit kein gleichnamiger Ort anderswo zurückkommt. Die Meldung „Standort nicht gefunden“ ist jetzt übersetzt (5 Sprachen) und bittet um eine ausgeschriebene Eingabe. Bekannte Grenze: Solange Photon ausfällt, gibt es keine Tippvorschläge. |
| v26.10.118.7 | 🔎 **Adresssuche hängt bei Photon-Ausfall nicht mehr.** Der öffentliche Photon-Geocoder (photon.komoot.io) war instabil; weil die Abfrage kein Zeitlimit hatte, konnte die Sanduhr nach der Adresseingabe endlos laufen. Adresssuche und Rückwärtssuche brechen jetzt nach 6 Sekunden ab. Fällt Photon beim Klick auf „Prüfen“ aus, springt Nominatim (OpenStreetMap) ein, beschränkt auf das aktive Land; Tippvorschläge nutzen Nominatim nie (Nutzungsregeln). Fallen beide Dienste aus, erscheint eine verständliche Meldung statt eines rohen Fehlertexts. Bekannte Grenzen: Die Rückwärtssuche (Standort-Knopf, Kartenklick) hat keinen Ausweichdienst und zeigt dann Koordinaten statt eines Ortsnamens; die Meldung „Standort nicht gefunden.“ ist in allen Sprachen deutsch. |
| v26.10.118.6 | ✈️ **Hauptansicht warnt bei fehlenden Luftverkehrsdaten.** Bisher schaltete sich die Tiefflieger-Warnung der Hauptansicht bei einem Datenausfall still ab. Jetzt erscheint ein oranges Banner „Keine Luftverkehrsdaten – Tiefflieger-Warnung nicht aktiv“ ohne Ton, das sich schließen lässt; es erscheint an einem neuen Standort wieder und verschwindet, sobald Daten zurückkommen. Der Zurück-Knopf zur Startseite setzt Banner und Glocke jetzt zurück. |
| v26.10.118.5 | ✈️ **Luftverkehr über adsb.lol/adsb.fi.** airplanes.live hat seine öffentliche API geschlossen, daher fehlte der Luftverkehr in allen Länder-Varianten, und die App zeigte den irreführenden Hinweis „Rate Limit“. Eine neue Netlify Function `adsb` fragt jetzt adsb.lol ab und fällt auf adsb.fi zurück. Die Meldung lautet nun „Luftverkehrsdaten derzeit nicht verfügbar“. Die Flugzeug-Alarm-Ansicht fragt alle 5 Sekunden ab, zeigt „Verbinde“, bis die ersten Daten da sind, und nach zwei fehlgeschlagenen Abfragen einen orangen Hinweis „Keine Luftverkehrsdaten – Flugzeug-Alarm nicht aktiv“, statt still zu versagen. Bekannte Grenze: Im Hauptfenster schaltet sich der Tiefflieger-Alarm bei einem Ausfall weiterhin still ab; nur die Karte „Luftverkehr“ zeigt den Ausfall. |
| v26.10.118.4 | 🇩🇪 **Höhengitter: aktives temporäres Flugverbot hat Vorrang; wöchentlicher DiPUL-Schema-Wächter.** Aktive temporäre Flugverbote (U_NFZ, WFS `dipul:temporaere_betriebseinschraenkungen`) liegen als eigener roter Vektor-Layer über dem Raster, statt Zellen zu färben (kleine Zonen fielen durchs Raster). Der Hover nennt im aktiven Flugverbot „Temporäres Flugverbot · <Name>“ statt einer Flughöhe. Die Liste wird über die gesamte CTR-Fläche abgefragt und bei jedem Check aktualisiert, ohne das Raster neu aufzubauen. Schlägt der Abruf fehl, bleiben die bekannten Zonen, und Legende sowie Hover zeigen „Temporäre Flugverbote nicht prüfbar“. Bekannte Grenze: Die Inaktiv-Ebene ist nur per WMS abrufbar; eine Zeile, die die Zonenliste als aktiv wertet, ist dem Hover und dem Vektor-Layer deshalb unbekannt. Neu: `.github/workflows/check-dipul-schema.yml` und `scripts/check-dipul-schema.mjs` (mittwochs 06:23 UTC, ohne Artefakte und Cache) prüfen Felder, Ebenen, Werte, GetFeatureInfo-Pfad und BBOX-Reihenfolge. Ein roter Lauf ist der Alarm (Schemaänderung, Blockade, Totalausfall); ein Teilausfall ist nur eine Warnung. |
| v26.10.118.3 | 🇩🇪 **Temporäre DiPUL-Flugverbote (U_NFZ) zeigen Rot.** Temporäre Betriebseinschränkungen fielen in der Statuslogik auf Gelb, weil der Typ dort nicht bekannt war. Eine aktive U_NFZ ist jetzt rot und zählt als No-Go („Flugverbot/-beschränkung“). Die Gültigkeit richtet sich nach Beginn und Ende: läuft die Zone oder beginnt sie binnen 24 Stunden, gilt sie als aktiv; ist sie beendet oder beginnt sie später, erscheint sie grau als „derzeit inaktiv“ mit Start- bzw. Endzeit in UTC, und die Höhengrenzen der Inaktiv-Ebene werden angezeigt. Unlesbare Zeiten oder eine gesetzte Wiederholungsregel bleiben aktiv (sicherer Standard). No-Go-Gründe stehen jetzt im Banner und im Kartenstatus an erster Stelle. Flugplatz-Codes (`INT_APT`, `CIVIL`, `GLIDING`, `LIGHT_AIRCRAFT`, `OTHER`) bleiben bewusst gelb. |
| v26.10.118.2 | 🇩🇪 **CTR-Höhen nach DiPUL-Schemawechsel.** DiPUL hat seine Höhengrenz-Felder umbenannt (`lower_limit_altitude`/`_alt_ref`/`_unit` u. a. → `lower_limit_ft_msl`, `lower_limit_m_agl`, `upper_limit_ft_msl`, `upper_limit_fl_pa`), sodass SkyCheck keine MSL-Grenze mehr bekam: das Höhengitter färbte nur Zone 1, die maximale Höhe in Metern fehlte an allen Flughäfen. Der neue Helfer `dipulLimits()` liest beide Formate; die Höhenformel ist unverändert. Ober- und Untergrenze im Zonen-Panel zeigen wieder Werte. |
| v26.10.118.1 | 🇸🇪 **Schwedens dauerhafte Sperrgebiete zeigen Rot.** 146 der 160 Restriktionsgebiete (LFV-Layer `mais:RSTA`, ab Boden) sind jetzt als verboten eingestuft (rote Ampel, rotes Polygon) statt genehmigungspflichtig (gelb) — einheitlich mit den befristeten Sperrgebieten aus NOTAM und AIP SUP. Die Beschreibungen aus den Daten, auch die Hinweise auf mögliche Genehmigungen der Transportstyrelsen, bleiben unverändert; 5-km-Flughafenbereiche bleiben genehmigungspflichtig. Die 14 Gebiete, deren amtliche Beschreibung eine Genehmigung nur bei Bekanntgabe per NOTAM oder AIP SUP verlangt (u. a. südlicher Stockholmer Schärengarten, Nord-Gotland), bleiben genehmigungspflichtig (gelb); einmal aktiviert erscheinen sie über den Live-Knopf rot. Entscheidung des Nutzers; Snapshot `data/uas-zones-se.json` neu erzeugt, keine Client-Änderung. |
| v26.10.118.0 | 🇸🇪🇧🇪 **Schweden und Belgien.** Zwei neue Länder-Varianten (`skycheck-se`, `skycheck-be`) mit amtlichen Zonen als wöchentlich aktualisierte ED-269-Snapshots (`data/uas-zones-{se,be}.json`, 390 / 582 Zonen). **Schweden:** sieben LFV-WFS-Layer plus die ED-318-Zonendatei der Transportstyrelsen (CC BY 4.0); Restriktionsgebiete und 5-km-Flughafenbereiche = genehmigungspflichtig; Kontrollzonen, Verkehrs(informations)zonen, 1-km-Heliport-Bereiche und Gefahrengebiete = bedingt; die 68 UAS-Zonen mit ihren Gültigkeitsfenstern wie in der Datei angegeben. **Belgien:** Droneguide-WFS (skeyes, im Auftrag der BCAA), ohne die Welt-Zeitzonen-Polygone und ohne Zonen mit Untergrenze über 120 m AGL (wie die Standardansicht der amtlichen Karte); Lizenz vom Herausgeber nicht angegeben; Weiterverwendung laut dokumentierter BCAA-Auskunft (Az. G26-187 vom 2026-09-16) mit vier Hinweisen, die die App dauerhaft unter der Zonenliste zeigt. **Live-Knopf** jetzt auch für Schweden (`notam-se`: NOTAM-Gebiete mit dem Filter der amtlichen Karte, nur ab Boden, dazu aktuell gültige AIP-SUP-Gebiete in Bodennähe) und Belgien (`notam-be`: NOTAM-Zonen und temporäre Flugverbotszonen), neben Norwegen. **Neue Regel für alle fünf ED-269-Länder:** Eine Zone gilt als „aktuell inaktiv“, wenn jedes Aktivierungsfenster abgelaufen ist oder erst in mehr als 24 Stunden beginnt („Not yet active — starts <YYYY-MM-DD HH:mm> UTC“); Fenster mit Start binnen 24 Stunden gelten als laufend. Build-Skript und Workflow decken `se` (Verzeichnis mit acht Dateien) und `be` (eine Datei) ab; unbekannte Einschränkungswerte oder Höhenangaben brechen den Bau dieses Landes ab. 299 Node-Tests. **Fixwelle nach dem Gesamt-Review:** Quellenangabe der fünf Snapshot-Länder (Schweden mit CC-BY-4.0-Link und „adapted“) in der Kartenattribution; schwedische SUP-Rechtslinks korrekt kodiert; NOTAM-Einstufung RD/W… bedingt, jedes andere R… gesperrt; Live-Treffer in der Reihenfolge aktiv – Snapshot-Zonen – inaktiv; Belgien-Einzeiler im Kartenpanel vor dem NOTAM-Hinweis; Workflow mit Zeitlimit je Land. |
| v26.10.117.2 | **Installierte App startet hell.** `manifest.json` Splash- und Theme-Farben von Dunkel auf das helle `#eef4fb` gestellt, iOS-Statusleiste von `black-translucent` auf `default`, passend zum hellen Standard-Interface seit v26.10.117.0. Bereits installierte Apps übernehmen die neuen Farben je nach Betriebssystem verzögert oder nach Neuinstallation. |
| v26.10.117.1 | 🛟 **Zonendaten-Ausfall wird sichtbar.** Schlägt der Geozonen-Abruf fehl (HTTP-Fehler, Timeout, offline), zeigt SkyCheck jetzt **„Zonendaten nicht verfügbar“** mit **gelber** Ampel statt „keine Einschränkungen“ in Grün — in allen zwölf Ländern. Die Zonenliste zeigt einen Hinweiskasten mit Link zur amtlichen Quelle, das Kartenpanel einen grauen Eintrag. Ein erfolgreicher Abruf ohne Treffer bleibt grün; lokale Datei-Fallbacks bleiben erhalten. Ein hängender Dienst läuft nach **20 Sekunden** in den Ausfall-Hinweis; solange der Abruf läuft, zeigt das Banner **„Luftraum wird geprüft …“** statt „keine Einschränkungen“. Deutschland: eine 200-Antwort, die keine GeoServer-Ausgabe ist, gilt als Ausfall; Dänemark und Deutschland zeigen Teilergebnisse zusammen mit dem Ausfall-Hinweis. Nicht abgedeckt: (1) das flächige Karten-Overlay; (2) Deutschland: ein DiPUL-Layer, der mit einem Serverfehler antwortet, wird für den Rest der Sitzung übersprungen, seine Zonen fehlen dann ohne Hinweis; (3) während eines laufenden Abrufs zeigen Zonenliste und Kartenpanel noch die Einträge des vorigen Punkts; (4) die Wetterzeile des Banners behält nach einem Sprachwechsel bis zur nächsten Prüfung die alte Sprache. 147 Node-Tests. |
| v26.10.117.0 | 🇱🇺🇳🇴🇪🇪 **Luxemburg, Norwegen und Estland.** Drei neue Länder-Varianten (`skycheck-lu`, `skycheck-no`, `skycheck-ee`) mit offiziellen ED-269-Geozonen als wöchentlich aktualisierte Snapshots (`data/uas-zones-{lu,no,ee}.json`, 43 / 1390 / 241 Zonen; Quellen: DAC Luxemburg CC0, Luftfartstilsynet / dronesoner.no NLOD 2.0, EANS). Neue Netlify-Funktion `zones-ed269` mit exaktem Flächentest (Punkt im Polygon bzw. Kante innerhalb des Suchradius). Zonen, deren Aktivierungsfenster alle abgelaufen sind, bleiben als „aktuell inaktiv" sichtbar (gelb statt rot). **Norwegen:** temporäre NOTAM-Sperrgebiete werden per Klick live über die neue Funktion `notam-no` geladen, gestrichelt rot gezeichnet und 5 Minuten lang in die Ampel einbezogen. **Estland:** ein fester Hinweis, dass Kurzzeitzonen bis zu 7 Tage alt sein können. Zonennamen werden im Statusbanner und im Kartenpanel HTML-escaped. **Die Oberfläche startet jetzt standardmäßig im hellen Modus** (eine gespeicherte Wahl, auch Dunkel, wird respektiert). 39 Node-Tests. |
| v26.08.116.8 | 🌍 **CTR-Höhenregeln-Seite: 5 weitere Sprachen (FR/ES/IT/NL/PL), SVG-Flaggen-Sprachumschalter + Grafik-Überarbeitung.** `ctr-hoehenregeln.html`. **(1) Sprachen:** jetzt in **7 Sprachen** — Deutsch, Englisch und neu **Französisch, Spanisch, Italienisch, Niederländisch, Polnisch** (vollständige i18n aller Texte, HTML-Blöcke, Tabellen, SVG-Grafik-Labels und Karten; aviatische Fachterminologie). **(2) Sprachumschalter:** der DE/EN-Text-Button wurde durch ein **SVG-Flaggen-Dropdown** ersetzt — zeigt die aktive Flagge, Klick zur Auswahl; robuste Inline-SVG-Flaggen (kein Emoji-Fallback-Problem); Erkennung über `?lang=`, localStorage und `navigator.language`. **(3) Grafik:** der Querschnitt wurde für Klarheit überarbeitet — Zone-2-Hügel → flaches Plateau geringer Flughöhe, Flughafen liegt jetzt auf seiner eigenen Bezugshöhe (flach), **Zone-1-Höhenbalken entfernt** (keine generelle Freigabe → keine Höhenregel), verwirrende schwebende Flugplatzhöhen-Bezugslinie entfernt, flache Deckel-Linie „Deckel = Flugplatzhöhe + 25 m" ergänzt, Gebäude-Cluster als breitere Skyline über die Zone-2/3-Grenze neu gezeichnet, irreführender „maßstabsgetreu"-Hinweis am 800-m-Marker entfernt. |
| v26.08.116.7 | 🇩🇪 **CTR-Höhenregeln-Seite: NfL 2026-1-3959 (BMV-Grundsätze) ergänzt — allgemeine Betriebsbedingungen + 800-m-Sicht-Annotation.** `ctr-hoehenregeln.html` (DE+EN). Ergänzt das übergeordnete **NfL 2026-1-3959** (BMV-Grundsätze für UAS in Lufträumen der Klasse D, Basis für 3960/3981) als erste Referenz. Neue **„Weitere Bedingungen"-Box** mit den allgemeinen 3959-Bedingungen, angeführt von einem hervorgehobenen **See-and-Avoid-Warnhinweis**: Die Flugsicherung stellt **keine Staffelung** her (auch keine Wirbelschleppenstaffelung) und gibt **keine Verkehrsinformationen** — die Kollisionsvermeidung liegt allein beim Fernpiloten. Außerdem: **Mindestsicht ≥ 800 m** (außer bei Hindernisnähe / individueller Freigabe), autonome Flüge verboten, BVLOS & Schwarm zulässig. Die Querschnitts-SVG erhält eine **maßstabsgetreue „Sicht ≥ 800 m"-Annotation** (oben links im Himmel, bewusst weg von den Hindernis-Szenen, um die Ausnahme nicht fehlzudeuten). Nur `ctr-hoehenregeln.html`; APP_VER-Bump. |
| v26.08.116.6 | 🇩🇪 **CTR-Höhenregeln-Seite: Galerie auf alle 24 CTR-D erweitert, nach DFS/DAS gruppiert + selbst-dokumentierendes Dateischema.** `ctr-hoehenregeln.html`. Die Höhengitter-Galerie deckt jetzt **alle 24 deutschen CTR-D** ab — die 6 fehlenden Flughäfen ergänzt: **Erfurt-Weimar (EDDE), München (EDDM)** (DFS) sowie **Dortmund (EDLW), Paderborn-Lippstadt (EDLP), Niederrhein/Weeze (EDLV), Mönchengladbach (EDLN)** (DAS). Die Galerie ist in zwei beschriftete Gruppen geteilt — **DFS-Flugplatzkontrolle · NfL 2026-1-3960 · 15 CTR-D** und **DAS-Flugplatzkontrolle · NfL 2026-1-3981 · 9 CTR-D**. Alle Galerie-Bilder auf ein selbst-dokumentierendes Schema umbenannt `hoehengrid_<nfl>_<dfs\|das>_<slug>_<icao>.webp` (18 bestehende per `git mv`, 6 neue konvertiert); `ports`-Array um NfL- + Behörden-Feld erweitert; Lead-Text 18 → 24. |
| v26.08.116.5 | 🇩🇪 **CTR-Höhenregeln-Seite: zweite Allgemeinverfügung NfL 2026-1-3981 (DAS) + beide NfLs gemeinsam genannt.** `ctr-hoehenregeln.html` (DE+EN). Ergänzt **NfL 2026-1-3981** (CTRs mit DAS-Flugplatzkontrolle, DFS Aviation Services) als Gegenstück zur bestehenden **NfL 2026-1-3960** (DFS). Beide NfLs werden nun an jeder maßgeblichen Stelle **gemeinsam** zitiert (Eyebrow, Subtitle, Freigabe-Box, Genauigkeits-Hinweise, Footer, Meta-Description, Hindernis-Analyse-Link, Referenzliste). Neuer Subtitle-Satz macht den Gesamtumfang explizit: **dieselben Höhen gelten in allen 24 CTR-D — 15 mit DFS-, 9 mit DAS-Flugplatzkontrolle**; plus Lead-Satz zur Unterscheidung DFS/DAS (gleiche Regeln, andere zuständige Flugsicherungsstelle). Nur `ctr-hoehenregeln.html`; APP_VER-Bump. |
| v26.08.116.4 | 🇩🇪 **CTR-Höhenregeln-Grafik: Hindernisregel + Weitere-Dokumente-Liste.** `ctr-hoehenregeln.html` (DE+EN). Die Querschnitts-SVG visualisiert jetzt die Hindernisregel (grüner ±30-m/+15-m-Hüllraum): Windrad (Zone 4, über dem Deckel), Funkmast (Zone 3, lokal erhöht → sonst 0 m/rot, „sonst = 0 m"), Gebäude-Cluster aus 3 Gebäuden auf flachem Zone-3-Plateau (höchstes im 30-m-Umkreis = +15-m-Referenz) — jeweils ✓-Drohne, plus ⚠-Drohne knapp außerhalb (>30 m). Neue Sektion „Weitere Dokumente" (`.reflist`) mit 3 neuen DFS-Referenzen (DFS-Neuregelung-PDF, DFS-AS-Kurzinfo-PDF, DFS-AS-Webseite) neben den bestehenden Kerndokumenten. |
| v26.08.116.3 | 🇩🇪 **CTR-Höhenregeln-Link auf der Startseite.** Die Quellen-/Button-Reihe der Landing-Page (`.l-sources`) zeigt jetzt als erstes Element ein akzentuiert umrandetes Feature-Chip **„📐 CTR-Höhenregeln"** (relativer Link `ctr-hoehenregeln.html`, öffnet im neuen Tab). Neue CSS-Klasse `.l-src-feature` hebt es von den grauen Quellen-Chips ab. Nur Link, keine Logikänderung. |
| v26.08.116.2 | 🇩🇪 **CTR-Höhenregeln-Seite: Hindernisregel-Klarstellung + DFS-Info-Referenz.** `ctr-hoehenregeln.html` (DE+EN), rein additiv: (a) neue Hinweisbox „Hindernisregel: kein pauschales +15 m" (`obstacleNote`) — Hindernisnähe (≤ 30 m seitlich, ≤ 15 m über dem Hindernis) ist der einzige Fall zum Überschreiten der Zonenhöhen; daraus folgt kein Anspruch auf ≥ 15 m über Grund überall (Gelände ist kein Hindernis); verlinkt ein juristisches Analyse-Dokument (Google Doc); (b) Regel-Karte „hindernisnah" präzisiert; (c) **DFS-Verfahrensinfo-PDF** (dipul.de) als „(DFS-Info)"-Link an allen 15 NfL-Hyperlinks angehängt (statisches HTML + i18n DE/EN). |
| v26.08.116.1 | 🔧 **CARTO-Basemap-Ersatz.** CARTO hat die anonyme Nutzung seiner Basemaps beendet (Kacheln zeigen jetzt ein „API KEY REQUIRED"-Wasserzeichen). Der Kartenstil „Dark" nutzt jetzt normale OSM-Tiles, per CSS-Filter invertiert (kein API-Key, Zoom 19); der überflüssige helle CARTO-Stil „Hell" wurde entfernt (Zyklus: Dark → OSM → Satellit). CSP bereinigt. |
| v26.08.116.0 | 🇩🇪 **CTR-Höhenregeln-Seite: Dark-Mode, DE/EN-Umschalter, englische Übersetzung.** `ctr-hoehenregeln.html` bekommt eine Topbar mit **Theme-Toggle** (☀️/🌙; setzt `data-theme`, persistiert in `localStorage`, respektiert `prefers-color-scheme` + `?theme=`; früher Inline-Setter gegen FOUC) und **DE/EN-Sprach-Toggle** (persistiert `ctrhr-lang`, respektiert `?lang=`, Default nach Browsersprache). Vollständiges **i18n-System** (`T={de,en}`, `applyLang`) übersetzt jeden statischen Knoten (`data-i18n`/`data-i18n-html`) und baut SVG-Szene, Regel-Karten und Galerie-Alt-Texte je Sprache neu auf. Der deutsche Text bleibt als No-JS-/SEO-Fallback im HTML. |
| v26.08.115.1 | 🇩🇪 **CTR-Höhenregeln-Seite: Genauigkeits-Kapitel, Sicherheitsreserve, NfL-Links.** `ctr-hoehenregeln.html`: (a) ein Term „− Sicherheitsreserve (≈ 5 m)" in der Erklär-Formel (rot, ausdrücklich als Empfehlung markiert, die das Live-Raster NICHT abzieht — Berechnung in `skycheck.html` unverändert); (b) ein Schlusskapitel „Wie genau sind diese Höhenwerte?" (DEM-Quelle & Zoom→Auflösung-Tabelle, Höhengenauigkeit RMSE/LE90, Wald-/Hang-Effekte, Rundungslogik, DGM1-Verweis); (c) Bugfix: die zwei Fehler-Effekt-Kacheln nutzten fälschlich die nummerierte `.steps`-Klasse (blaues „1"-Badge verdeckte den Titel) → nummernlose `.factgrid`; (d) NfL 2026-1-3960 an allen fünf sichtbaren Stellen verlinkt (zuvor nur Kopf + Fußzeile). |
| v26.08.115.0 | 🇩🇪 **CTR-Höhenregeln-Seite: Anleitung + Flughafen-Galerie.** `ctr-hoehenregeln.html` erhält (1) eine bebilderte Anleitung „So funktioniert das Live-Höhengitter" — annotierter Stuttgart-Screenshot mit fünf nummerierten Callouts (Höhengitter-Button, Farbraster, Legende, Tooltip, Status-Overlay), eine 5-Schritt-Karten-Liste und einen Erklärblock mit der Formel `max. Flughöhe (AGL) = min(Deckel über Grund, Flugplatzhöhe + Deckel − Geländehöhe)`; (2) eine Galerie von 18 deutschen Verkehrsflughäfen mit CTR-D als lazy-loadendes WebP-Raster (`img/hoehengrid-flughoehen-drohnen-<stadt>.webp`, ~2,5 MB gesamt). Alle Screenshots nach WebP rekomprimiert (1600 px). Die NfL 2026-1-3960 ist nun auch im Kopftext verlinkt. |
| v26.08.114.3 | 🇩🇪 **Höhengitter-Legende + Regel-Infografik.** Die Höhengitter-Legende zeigt jetzt Höhen-Ticks unter der Ampel-Skala (`0 · 25 · 45 · ≥65 · 100 m`), ein ⓘ-Button öffnet die neue gehostete Seite **`ctr-hoehenregeln.html`** (Querschnitts-Infografik der maximalen Drohnen-Flughöhen je CTR-Zone nach NfL 2026-1-3960; das amtliche NfL-PDF ist in deren Fußzeile verlinkt), und die Legende wurde über den Vollbild-Button gehoben, sodass sich beide nicht mehr überlappen. CSP um Google Fonts für die neue Seite ergänzt. |
| v26.08.114.2 | 🇩🇪 **Höhen-Datumsangaben.** Die Geländehöhe im Zonen-Panel zeigt jetzt den vertikalen DEM-Bezug („≈ X m MSL (DEM, EGM96)" — Terrarium-Kacheln = EGM96, Open-Meteo-Fallback = EGM2008), und das Hover-Popup des Höhengitters ergänzt die Geländehöhe am Cursor als **DHHN2016** („… m AGL · Geländehöhe ≈ X m DHHN2016"; die orthometrische DEM-MSL entspricht in DE der DHHN2016 innerhalb Sub-Meter, unter der DEM-Eigengenauigkeit). |
| v26.08.114.1 | 🇩🇪 **Punkt-Bodenhöhe aus DEM-Kacheln (zuverlässig).** Die im Zonen-Panel gezeigte Geländehöhe („≈ X m MSL") hing allein an Open-Meteos Elevation-API und blieb bei deren Tageslimit (`Daily API request limit exceeded`) leer („—"); sie kommt jetzt primär aus den **DEM-Höhenkacheln** (kein Tageslimit, konsistent mit dem Höhengitter), Open-Meteo nur noch als toleranter Fallback (Mittelpunkt genügt). Das „m MSL" war schon dahinter. |
| v26.08.114.0 | 🇩🇪 **Höhengitter auf DEM-Höhenkacheln + Check-Robustheit.** Das Höhengitter bezieht das Gelände jetzt aus **DEM-Höhenkacheln** (Terrarium/AWS Open Data, ~25 m/Pixel) statt aus vielen Open-Meteo-Punktabfragen: wenige PNG-Kacheln liefern die volle Geländeauflösung der ganzen CTR → natürliche Höhenzüge, der **Domberg ist jetzt sichtbar**, Build ~1,6 s, und der Hover ist **sofort präzise** (kein Warten mehr). Die Heatmap ist ein einzelnes, scharfes `L.imageOverlay` (keine Kachel-Fugen/Artefakte), die Ampel-Skala ist an die DFS-Deckel geeicht (25 m orange, 45 m gelb). **Robustheit** (behebt Live-Bugs aus 113.2): Wetter/Kp/Luftverkehr sind je nicht-fatal, sodass eine ausgefallene Quelle nicht mehr den ganzen Check blankt; `fetchWeather` nutzt ein 6-Tage-Fenster + Timeout (das 7-Tage-Fenster timeoutete bei BrightSky); der `$alarm`-Tippfehler ist behoben. |
| v26.08.113.2 | 🇩🇪 **Höhengitter verfeinert.** Feine ~300-m-Kacheln auf Canvas-Renderer (statt ~940 m), die sich an die runden CTR-Grenzen schmiegen — grobe Kacheln überlappten die Ränder und konnten an einem Zone-3-Punkt einen grünen Zone-4-Wert zeigen. Das Gelände wird nun aus einem groben Stützgitter bilinear interpoliert, mit Block-Retry und Nearest-Neighbor-Lückenfüllung, sodass eine gedrosselte Höhenabfrage keine halbe CTR mehr leert. Der Hover berechnet jetzt die **maximale Höhe an der exakten Cursorposition** (Sofortwert interpoliert, dann die präzise Open-Meteo-Höhe am Punkt) — auf Hügeln wie dem Domberg sichtbar niedriger — als dunkler Chip unter dem Cursor, damit er den DiPUL-Zonen-Tooltip nicht mehr überlagert. Mobil: das Geozonen-Panel liegt stets unter der (mehrzeiligen) Buttonreihe, kein Überlappen mehr (S24 Ultra und kleiner). Die Höhenformel selbst war bereits korrekt. |
| v26.08.113.0 | 🇩🇪 **Höhengitter jetzt über die gesamte CTR (WFS-Neubau).** Die Ampel-Heatmap deckt nun die **ganze** DFS-Kontrollzone ab (wie die tschechische GRID) statt eines pin-zentrierten 3-km-Gitters und wird **pro CTR einmal berechnet und zwischengespeichert** — das Anklicken neuer Positionen innerhalb derselben CTR baut sie nicht mehr neu auf (behebt das zeitweise Verschwinden von Heatmap/Schaltfläche nach einigen Klicks). Neue Datenquelle: der **DiPUL-WFS** (`dipul:kontrollzonen`) liefert die exakten Sub-Zonen-Polygone (je `U_CONTROL_ZONE_1…4` mit MSL-Untergrenze); jede Zelle wird per Punkt-in-Polygon ihrer **korrekten** Sub-Zone zugeordnet, das Gelände (Open-Meteo) abgerufen und über `computeCtrFlightInfo` eingefärbt — die Stufen 2/3/4 sind damit echt statt einer einzigen erkannten Zone für alles. Der Umschalter bleibt in ganz Deutschland sichtbar; verbindlich bleibt DiPUL / NfL. |
| v26.08.112.0 | 🇩🇪 **Höhengitter (zuschaltbar).** Eine Ampel-Heatmap der maximalen Flughöhe je Zelle innerhalb einer DFS-Kontrollzone (CTR 2–4) — inspiriert von der tschechischen DroneMap GRID. Hybrid: Das DiPUL-WMS zeigt die Sub-Zonen-Grenzen; das neue Overlay färbt ein 13×13-Geländegitter (~3 km, Open-Meteo-Batch) über das bestehende computeCtrFlightInfo anhand der am Standort erkannten CTR-Zone. Eigener Karten-Umschalter samt Legende; erscheint nur innerhalb einer deutschen CTR 2/3/4. Es handelt sich um eine Näherung (eine erkannte Sub-Zone über das gesamte Gitter angewandt — bei flachem Gelände innerhalb einer Zone liest sich das recht einheitlich; die Stufen 2/3/4 treten beim Übergang zwischen Sub-Zonen auf) — verbindlich bleibt DiPUL / NfL. |
| v26.08.111.0 | 🇳🇱🇵🇹 **Niederlande und Portugal ergänzt** (`skycheck-nl`, `skycheck-pt`) über das **EASA Common Repository** (ArcGIS-Vektor, CORS-offen) nach dem IE-Adapter-Muster: NL = ED-318 (~162 Zonen, Farbe nach `restriction`), PT = KML-abgeleitetes Schema (~314 Zonen, Farbe nach `Restriction`, Typ aus `FolderPath` — Aeroportos, CTRs, Zonas Militares, Schutzgebiete — ANAC-Kontakt). Country-Wiring (Erkennung, Namen, Bounding-Box, Wahrzeichen, CC, Quellenleiste, Länderkachel) und das Ganzland-Overlay auf `nl`/`pt` erweitert. Für Tschechien steht der saubere offizielle ED-269-Weg auf der Roadmap (die ŘLP-DronMap-API ist AES-obfuskiert, der kommerzielle Dronecharts-WMS braucht eine Freigabe). |
| v26.08.110.2 | **Reihenfolge der Startseite geklärt.** Die länderspezifischen SkyCheck-Varianten stehen nun zuerst, gefolgt von SkyAlarm, PointCloud Manager, GPS2UTM und MetaLens. |
| v26.08.110.1 | **App-übergreifende Navigation vervollständigt.** SkyCheck enthält nun neben SkyAlarm und GPS2UTM auch eine PointCloud-Manager-Kachel. |
| v26.08.110.0 | **GPS2UTM-Integration und gemeinsames Versionsformat.** Die Startseite verlinkt GPS2UTM mit dem gemeinsamen weiß/rot/cyanfarbenen Schriftzug. SkyCheck nutzt nun `vYY.MM.major.subversion`, vollständig angezeigt im App-Kopf, im Footer und im Browser-Tab. |
| v1.09 | **Ausklappbare Kartensteuerung auf jeder Bildschirmgröße.** Die kompakte einzeilige Werkzeugleiste und die eingeklappten Wetter-/Höhen-/Koordinatendetails ersetzen nun auch die früheren Desktop-Overlays, sodass Splitscreen- und Breitbild-Vorschauen dieselbe Oberfläche wie Smartphones verwenden. |
| v1.08 | **Kompakte mobile Karten-Overlays.** Die Kartenwerkzeugleiste ist auf Smartphones auf eine Zeile reduziert; die Suchradien 5/100/200 m und der 1,5-km-Alarmkreis öffnen sich bei Bedarf. Die Zonenliste bleibt sichtbar, während Wetter, Gelände und Koordinaten einklappbar sind; Adress-Popups verdoppeln die GPS-Koordinaten nicht mehr. |
| v1.07 | **GPS-Koordinatenumrechnung und Höhenbezug.** WGS84/ETRS89-Positionen zeigen nun sofort UTM sowie ausklappbare Gauß-Krüger- und GCG2016/DHHN2016-Details. `coordinates.html` ist ein mobiler Live-GPS-Umrechner mit dem offiziellen Kontrollpunkt Lübben als eingebauter numerischer Kontrolle. |
| v1.06 | **Helle Karten-Overlays überarbeitet:** Bedienkachel, Status-/Infotafel, Vollbild- und Kartenstil-Schalter verwenden auf OSM nun helle, halbtransparente Flächen. Die Buttons folgen einem konsistenten rechteckigen 32-px-System; farbige Kontextlayer behalten ihre Kategoriefarbe. Desktop und 390-px-Mobile visuell geprüft. |
| v1.05 | **Theme/Karte gekoppelt und Österreich lokal repariert:** Helles Interface wählt standardmäßig OSM, dunkles Interface CARTO Dark; der separate Kartenstil-Button bleibt als manuelle Überschreibung erhalten. Lokale Vorschauen laden bei fehlenden Netlify Functions die mitgelieferte Austro-Control-ED-269-Datei, sodass Flughafenzonen, Kontrollzonen und Punktdetails wieder erscheinen. |
| v1.04 | **Globaler Hellmodus:** Ein Sonnen-/Mond-Button auf Startseite und Ergebnisnavigation schaltet die gesamte SkyCheck-Oberfläche um, speichert die Auswahl und hält die integrierte Alarmansicht synchron. Da alle Länder dieselbe Datei verwenden, gilt dies automatisch für alle sieben SkyChecks; der Kartenstil bleibt separat wählbar. |
| v1.03 | Frankreich-Performance: Die vier OSM-Zusatzebenen werden nicht mehr als vollständige Länderdateien geladen, sondern pro 2°-Viewport gebündelt. Für Paris sinkt die Übertragung damit von rund 4,1 MB auf rund 0,25 MB gzip. Auch die französische Zonen-Function liest beim Cold Start nur relevante räumliche Kacheln statt des vollständigen 8,8-MB-Datensatzes. |
| v1.02 | Punktanalyse ohne blockierenden Vollbild-Lader, animierter Analysekreis, parallele Abfragen, räumliche Kurzzeit-Caches, Canvas-Rendering und verbessertes Browser-/CDN-Caching. |
| v0.98 | **Browser-Tab-Titel folgt jetzt der UI-Sprache.** Das `<title>`-Tag war eine statische deutsche Zeichenkette, die nie an die i18n angebunden war — jede Nicht-DE-Seite zeigte einen deutschen Tab-Titel. Nun wird `document.title` aus einem `docTitle`-i18n-Key in `applyLang()` gesetzt — aktualisiert beim Laden (je nach Länder-Standardsprache) und bei jedem Sprachwechsel, in allen fünf Sprachen. |
| v0.97 | Kontextlayer auf CH, ES, DK, IE und FR erweitert. Die in v0.96 eingeführten Österreich-Overlays (Schutzgebiete, Autobahnen, Hochspannungsleitungen, Bahnstrecken) existieren nun für alle Nicht-DE-Länder (DE besitzt sie bereits über DiPUL). Der Client ist verallgemeinert — `CONTEXT_META` + `CONTEXT_COUNTRIES`, eine Datendatei pro Land (`data/<cc>-<layer>.json`); die Toggle-Gruppe erscheint automatisch für jedes gelistete Land. Der Generator ist jetzt ein einziges wiederverwendbares Werkzeug (`scripts/gen-context.mjs` plus ein robuster `fetch-context.sh`-Treiber mit curl-Retry und Resume), das OSM-Segmente zu langen Polylinien zusammenfügt, bevor es vereinfacht — das hat die großen Länder deutlich verkleinert (FR-Autobahnen 9 → 3,5 MB, ES 6 → 2,9 MB vor gzip). Frankreich wird auf eine Bounding-Box des Mutterlandes zugeschnitten (die ISO-Fläche würde Überseegebiete mit hineinziehen). Ein künftiges Land hinzufügen = Daten generieren + den Ländercode zu `CONTEXT_COUNTRIES` ergänzen (siehe `scripts/README.md`). |
| v0.96 | 🇦🇹 Österreich-Kontextlayer. skycheck-at kann nun vier zusätzliche, einzeln zuschaltbare Layer einblenden — Schutzgebiete (Nationalparks, Natura 2000, Naturschutzgebiete, Landschaftsschutzgebiete, Naturparks, Biosphärenreservate, geschützte Landschaftsteile, Naturdenkmäler), Autobahnen, Hochspannungsleitungen und Hauptbahnstrecken. Die Daten stammen aus OpenStreetMap (ODbL) als statische, vorab vereinfachte GeoJSON-Schnappschüsse in `data/at-*.json` (Generatoren unter `scripts/`), werden beim Zuschalten nachgeladen und als farbige clientseitige Vektor-Overlays gezeichnet. Sie sind informativer Kontext (Hilfestellung zur Abstandswahrung) — die verbindliche Zonenprüfung bleibt Austro Control / dronespace.at, sie fließen daher nicht in die Flugstatus-Bewertung ein. Inspiriert von drohnenkarte.at, das dieselben offenen Quellen nutzt. |
| v0.95 | **Hotfix zu v0.94:** Die pauschale Ersetzung `de-DE` → `_locale()` hatte auch die Definition der `_LOCALES`-Map selbst getroffen (`de: _locale()`), die `_LOCALES` las, während diese noch initialisiert wurde — ein Temporal-Dead-Zone-Fehler, der den Start der gesamten App verhinderte. Das Literal `'de-DE'` wurde wiederhergestellt. (`node --check` bestätigt die Syntax; es handelte sich um eine reine Laufzeit-Regression, entdeckt im Live-Smoke-Test.) |
| v0.94 | **Vollständiges i18n-Audit — kein Deutsch sickert mehr in andere Sprachen.** Mehrere dynamisch gerenderte Bereiche (Taupunkt-/Vereisungsanalyse, METAR/TAF-Beschriftungen, geschätzte Wolkenbasis, Lade-/Fehlermeldungen, Fluggerät-Marker-Popups, Warnungen, der „Aktualisiert"-Zeitstempel) waren entweder in Deutsch hartkodiert oder rendern beim Sprachwechsel nur ihre statischen Beschriftungen neu — sodass englisch- und französischsprachige Nutzer weiterhin Deutsch sahen. Nun läuft jede nutzersichtbare Zeichenkette über die i18n-Tabelle (16 neue Schlüssel × 5 Sprachen), ein `_locale()`-Helfer steuert die gesamte Datums-/Zeitformatierung (zuvor hartkodiert `de-DE`), und ein Sprachwechsel rendert alle dynamischen Ergebnisbereiche neu, nicht nur die statischen `data-i18n`-Beschriftungen |
| v0.93 | **Startbildschirm-Feinschliff & länderspezifische Korrektheit.** (1) Neue Startbildschirm-Kachel „SkyCheck in anderen Ländern" listet alle übrigen Ländervarianten als Direktlink auf, gestaltet wie der Wortmarke (Sky weiß · Check cyan · -xx koralle); das aktuelle Land wird ausgelassen, die Beschriftungen folgen der UI-Sprache. (2) Länderspezifische Geozonen-Quellen: Die Quellenleiste auf Start- und Ergebnisseite (sowie der Kartenlayer-Umschalter, vormals „DiPUL-Zonen") zeigt nun statt überall DiPUL den korrekten Anbieter je Land — DE DiPUL/DFS, FR Géoportail, AT Austro Control, CH BAZL, ES ENAIRE/EASA, DK Trafikstyrelsen, IE EASA. (3) Einstellungen vollständig in allen fünf Sprachen lokalisiert (zuvor nur Deutsch); die DiPUL-Layer-Modus-Option — die nur Deutschland betrifft — wird außerhalb DE ausgeblendet, sodass nur die länderunabhängige 48-h-Vorhersage-Einstellung bleibt |
| v0.92 | 🇪🇸 **Spanien-Quellenumschalter**: Auf dem Startbildschirm ist die Geozonen-Datenquelle wählbar — **EASA** Common Repository (clientseitiger ArcGIS-Vektor, nach Zonentyp gefärbt, viewport-basiert; Default) oder **ENAIRE** servAIS (der bisherige amtliche WMS). EASA rendert sauberere, transparente Zonen-Polygone statt des flächigen ENAIRE-WMS-Teppichs; Auswahl in `localStorage` persistiert |
| v0.91 | 🇮🇪 Bugfix: `getLegalLink` stürzte bei numerischen `legal`-Werten ab (Dänemarks `Paragraf`-Feld ist eine Zahl), was die gesamte Render-Pipeline für DK lahmlegte — vor dem Regex-Match in String umgewandelt |
| v0.90 | 🇩🇰 **Dänemark** (`skycheck-dk`) & 🇮🇪 **Irland** (`skycheck-ie`): zwei client-seitige **ArcGIS-Vektor**-Adapter — DK vom FeatureServer der Trafikstyrelsen, IE aus dem EASA Common Repository (ED-318, vorläufig); beide holen GeoJSON direkt (CORS-offen), färben Polygone nach Kategorie und unterstützen das Ganzland-Overlay |
| v0.89 | Adresssuche auf das aktive Land beschränkt via Photon-`countrycode`-Filter (entfernt grenznahe Nachbarn, die die Bounding-Box durchgelassen hatte) |
| v0.88 | **Länderabhängige Adresssuche**: `geocode()` war fest auf Deutschland verdrahtet (`lang=de` + eine deutsche Bounding-Box) — jede Länder-Variante lieferte nur deutsche Vorschläge. Jetzt werden eine länderspezifische Bounding-Box + UI-Sprache verwendet |
| v0.87 | **Länder-spezifische Defaults**: Hauptstadt-Wahrzeichen als Such-Placeholder (DE Brandenburger Tor, FR Eiffelturm, AT Stephansdom, CH Bundeshaus, ES Puerta del Sol) und länderbasierte Standard-UI-Sprache beim Erstbesuch |
| v0.86 | 🇪🇸 **Spanien** (`skycheck-es`): neuer Länder-Adapter nach dem DE/CH-Muster — ENAIRE-servAIS-**WMS**-Layer für das Overlay + ENAIRE-**ArcGIS-Identify** für Detailliste/Status (strukturierte Höhenlimits, Rechtslinks). CORS-offen, keine Function/Datei/Workflow |
| v0.85 | 🇨🇭 **Schweiz** (`skycheck-ch`): neuer Länder-Adapter nach dem DE-Muster — geo.admin.ch-**WMS**-Layer für das Karten-Overlay + geo.admin.ch-**Identify**-REST-API für Detailliste/Status. Beide CORS-offen, daher werden keine Netlify-Function, keine gehostete Datei und kein Update-Workflow benötigt |
| v0.84 | 🇦🇹 AT-Karten-Overlay zeichnet jetzt **alle** österreichischen Zonen (vollständiges Landes-Overlay via `?all=1`, wie das DE-WMS) statt nur der punktgefilterten Zonen am markierten Standort |
| v0.83 | 🇦🇹 **Österreich** (`skycheck-at`): neuer Länder-Adapter. `zones-at.js` parst den Austro-Control-ED-269-Datensatz; `data/uas-zones-at.json` wird durch einen GitHub-Actions-Workflow (`update-at-zones.yml`) **monatlich automatisch aktualisiert** |
| v0.78–v0.82 | Security- & Qualitäts-Durchgang (XSS-Escaping + CSP, METAR-Sichtweiten-Einheitenfix, Vollständigkeit der 5 Sprachen, Alarm-Defekt-Fixes, Eis/Nebel/Sicht in der Live-Ansicht) — siehe `docs/code-review-2026-07-16.md` |
| v0.76 | Fix Race Condition: FR-Zonen-Overlay (Polygone / Kreise) erscheint jetzt direkt beim Erstaufruf (vorher nur nach Doppelklick mit Re-Fetch). Der `drawZoneOverlay`-Aufruf lief vor der Map-Erstellung; nach Map-Init wird jetzt einmal mit dem `lastZones`-Cache nachgezeichnet |
| v0.75 | Country-Name-i18n: Landing-Page-Badge und Footer zeigen den aktiven Country-Namen in der gewählten UI-Sprache (z. B. FR-Domain + ES-UI → „Verificación de vuelo de dron · Francia"). Neue `COUNTRY_NAMES`-Lookup-Tabelle, `_country()`-Helper, `{country}`-Placeholder durch `_t()` interpoliert. `fltcatDisclaimer` entcountrifiziert (EU-weite Regelung, kein Country-Bezug nötig) |
| v0.74 | FR-Map-Overlay: Geozonen im FR-Modus werden jetzt zusätzlich zur Liste als Leaflet-Polygone / -Kreise auf der Karte gezeichnet. `zones-fr.js` liefert Geometrie mit; `drawZoneOverlay()` rendert client-seitig. Zone-Toggle bleibt kompatibel |
| v0.73 | Country-Adapter-Architektur (Stufe 1): Multi-Country-Support für Geozonen. Country-Detection via URL-Param (`?country=fr`) oder Hostname; neue Netlify-Function `zones-fr.js` liest ED-269-JSON für Frankreich (`data/uas-zones-fr.json`, ~3,6k Zonen), DE behält DiPUL-WMS |
| v0.72 | Info-Modal-Text korrigiert (Zielgruppe, Spezifische Kategorie, neuer Datenschutz-Abschnitt); README von nur Deutsch → 5 Sprachen umgestellt |
| v0.71 | 5 Sprachen unterstützt (DE / EN / FR / ES / PL); Sprachbutton auf Landing-Page |
| v0.70 | Flugkategorien-Info-Modal (VFR / MVFR / IFR / LIFR) |
| v0.69 | Bewölkung-Link auf Windy, METAR-Wind mit °-Zeichen und Farbcodes |
| v0.68 | SkyAlarm-Link auf Landing-Page |
| v0.67 | Kartenstil-Button über Leaflet-Attribution gehoben (z-index Fix) |
| v0.66 | Tiefflieger-Overlay verschmälert, Kartenstil-Cycler in Hauptkarte |
| v0.65 | Fix: literale `\n`-Zeichen im HTML der METAR-Sektion |
| v0.64 | Neue Netlify Function `awc.js` als CORS-Proxy für NOAA AWC (METAR/TAF) |
| v0.63 | `fetchZones`-δ-Formel empirisch kalibriert, Default-Radius 100 m |
| v0.58 | Geozonen-Radius-Kopplung 5 m / 100 m |
| v0.57 | PWA-Install-Banner (`beforeinstallprompt`) |
| v0.54 | METAR/TAF-Integration, Flugplatz-Marker auf Karte, METAR-Card |
| v0.35 | Flugzeug-Alarm-View (Fullscreen, ADS-B, Haversine, Web Audio, Leaflet-Map) |
| v0.27 | Sprachumschalter DE/EN, vollständige I18N |
| v0.20 | `APP_VER`-Variable, Kp-Messung Zeitstempel |
| v0.15 | GFZ async geladen, Netlify Function als primärer Proxy, Ladezeit ~1 s |
| v0.14 | Netlify Serverless Function `gfz.js` als zuverlässiger CORS-Proxy |
| v0.10 | GFZ Hp30 Balkengrafik (4 × Messung + Forecast) |

---

## Datenschutz

SkyCheck trackt oder speichert keine Nutzerdaten. Die App ist eine reine Web-Anwendung — auch die „Installation" als PWA legt nur ein App-Icon ab und installiert nichts dauerhaft. Daten werden nur temporär geladen und sind beim Verlassen der App wieder weg.

Einzige Ausnahme ist die Webcam-Ebene, und zwar erst nach Druck auf den Knopf „Cams“: Der auf zwei Nachkommastellen gerundete Standort geht (über die SkyCheck-Function) an Windy, und der Browser lädt die Vorschaubilder direkt von Windy.

---

## Lizenz & Haftung

Deutschland, Frankreich, Österreich, Schweiz, Spanien, Dänemark & Irland · Betrieb in VLOS · Keine Haftung für Vollständigkeit oder Richtigkeit der angezeigten Daten. Die Nutzung der App ersetzt keine erforderliche behördliche Genehmigung. SkyCheck ist eine **Orientierungshilfe** — die gesetzlich vorgeschriebene Genehmigung und finale Luftraumfreigabe erfolgen über die zuständigen nationalen Portale (z. B. **DFS Aviation Services** für DE, **Austro Control Dronespace** für AT, **skyguide** für CH).

Datenquellen unterliegen ihren jeweiligen Lizenzen (DWD Open Data, GFZ CC BY 4.0, adsb.lol (ODbL), adsb.fi, NOAA Public Domain, DiPUL, Austro Control, BAZL / swisstopo geo.admin.ch, ENAIRE, Trafikstyrelsen, Ministerie van Infrastructuur en Waterstaat (CC0), EASA, Windy Webcams (Nutzungsbedingungen von Windy; Bilder © der jeweiligen Kamerabetreiber)).
