# SkyCheck — API-Dokumentation

Übersicht aller Datenschnittstellen, die in SkyCheck für die Drohnenflugprüfung eingesetzt werden. Geeignet als Referenz für die Entwicklung eigener Tools.

---

## 1. Geocoding — Photon (Komoot)

**Zweck:** Ortssuche (Freitext → Koordinaten) und Reverse Geocoding (Koordinaten → Ortsname)

**Basis-URL:** `https://photon.komoot.io`

**Kein API-Key erforderlich · CORS erlaubt · kostenlos**

**Seit v26.12.126.0:** Die App fragt Photon (und den Ausweichdienst Nominatim) zuerst über die eigene Netlify Function `geocode` (siehe Abschnitt 15). Die in diesem Abschnitt beschriebenen direkten Browser-Abfragen sind nur noch der Rückfall, wenn die Function nicht erreichbar ist (zum Beispiel in der lokalen Vorschau ohne Functions).

**Verfügbarkeit:** Öffentlicher Demo-Server ohne Verfügbarkeitszusage. Seit v26.10.118.7 laufen alle Photon-Abfragen mit 6 s Zeitlimit; fällt Photon beim Klick auf „Prüfen“ aus, springt Nominatim ein (`https://nominatim.openstreetmap.org/search?q=…&format=jsonv2&addressdetails=1&limit=5&countrycodes=<cc>`). Nominatim wird wegen seiner Nutzungsregeln (max. 1 Anfrage/s, keine Tippvorschläge) nie für das Autocomplete verwendet. In der direkten Browser-Kette (Rückfall) hat die Rückwärtssuche keinen Ausweichdienst; über die Function `geocode` hat sie seit v26.12.126.0 einen (Nominatim `/reverse`).

### Vorwärts-Geocoding (Freitext-Suche)

```
GET https://photon.komoot.io/api/?q={suchbegriff}&lang=de&limit=5
```

| Parameter | Typ    | Beschreibung                        |
|-----------|--------|-------------------------------------|
| `q`       | string | Suchbegriff (URL-encoded)           |
| `lang`    | string | Sprache der Ergebnisse (`de`, `en`) |
| `limit`   | int    | Maximale Anzahl Treffer             |

**Antwort (GeoJSON FeatureCollection):**
```json
{
  "features": [
    {
      "geometry": { "coordinates": [11.5755, 48.1374] },
      "properties": {
        "name": "München",
        "country": "Deutschland",
        "state": "Bayern",
        "type": "city"
      }
    }
  ]
}
```

**Verwendung in SkyCheck:** `features[0].geometry.coordinates` → `[lon, lat]`

### Reverse Geocoding

```
GET https://photon.komoot.io/reverse?lat={lat}&lon={lon}&lang=de
```

**Antwort:** Gleiche Struktur wie oben — `features[0].properties.name` liefert den Ortsnamen.

---

## 2. Wetterdaten — DWD BrightSky

**Zweck:** Stündliche Wetterdaten (aktuell + 7 Tage Vorschau) vom Deutschen Wetterdienst

**Basis-URL:** `https://api.brightsky.dev/weather`

**Kein API-Key erforderlich · CORS erlaubt · kostenlos (DWD Open Data)**

### Endpunkt

```
GET https://api.brightsky.dev/weather?lat={lat}&lon={lon}&date={YYYY-MM-DD}&last_date={YYYY-MM-DD}&units=si
```

| Parameter   | Typ    | Beschreibung                                            |
|-------------|--------|---------------------------------------------------------|
| `lat`       | float  | Breitengrad                                             |
| `lon`       | float  | Längengrad                                              |
| `date`      | string | Startdatum `YYYY-MM-DD`                                 |
| `last_date` | string | Enddatum `YYYY-MM-DD` (max. 10 Tage in der Zukunft)    |
| `units`     | string | `si` = m/s für Wind; **Achtung: Temperatur in Kelvin** |

**Antwort:**
```json
{
  "weather": [
    {
      "timestamp": "2026-04-04T10:00:00+00:00",
      "temperature": 283.15,
      "dew_point": 276.15,
      "wind_speed": 4.2,
      "wind_gust_speed": 7.1,
      "wind_direction": 225,
      "precipitation": 0.0,
      "cloud_cover": 80,
      "visibility": 15000,
      "pressure_msl": 1015.3,
      "condition": "cloudy",
      "icon": "cloudy"
    }
  ]
}
```

**Wichtige Hinweise:**
- `units=si` liefert Temperatur in **Kelvin** → Umrechnung: `°C = K − 273.15`
- `cloud_cover` in Prozent (0–100)
- `visibility` in Metern
- `wind_gust_speed` ist der entscheidende Wert für Drohnenflug (Grenzwert: 10 m/s)
- Aktuellen Stundenwert ermitteln: Eintrag mit `timestamp` am nächsten zu `Date.now()` per `reduce()`

---

## 3. Geomagnetischer Index — GFZ Potsdam

**Zweck:** Kp-Index und Hp30-Index (30-Minuten-Auflösung) für GPS-Zuverlässigkeitsbewertung

**Basis-URL:** `https://kp.gfz.de/app/json/`

**Kein API-Key erforderlich · kostenlos · ⚠️ kein CORS-Header** (Browser-Fetch nur über Proxy möglich)

### Endpunkt

```
GET https://kp.gfz.de/app/json/?start={ISO8601Z}&end={ISO8601Z}&index={Kp|Hp30|Hp60}&status=nowcast
```

| Parameter | Typ    | Beschreibung                                                    |
|-----------|--------|-----------------------------------------------------------------|
| `start`   | string | Startzeitpunkt, Format: `2026-04-04T10:00:00Z`                  |
| `end`     | string | Endzeitpunkt, Format: `2026-04-04T12:00:00Z`                    |
| `index`   | string | `Kp` (3h-Index), `Hp30` (30-min), `Hp60` (60-min)              |
| `status`  | string | `nowcast` (aktuelle Messung) oder `definitive` (archiviert)     |

**Antwort:**
```json
{
  "datetime": ["2026-04-04T10:00:00Z", "2026-04-04T10:30:00Z"],
  "Hp30":     [2.333, 3.0],
  "status":   ["nowcast", "nowcast"],
  "meta": { "source": "GFZ Potsdam", "license": "CC BY 4.0" }
}
```

**Bewertungsskala:**

| Kp / Hp30  | Bedeutung                    | GPS-Auswirkung             |
|------------|------------------------------|----------------------------|
| 0 – 3.3    | Ruhig                        | Keine                      |
| 3.3 – 5.0  | Leicht erhöht                | GPS leicht beeinträchtigt  |
| > 5.0      | Erhöht / Sturm               | GPS unzuverlässig          |

### CORS-Problem und Lösungsstrategien

Da die GFZ-API keine CORS-Header sendet, schlägt `fetch()` direkt aus dem Browser fehl. SkyCheck verwendet eine 3-stufige Fallback-Kette:

```
1. Direkt (schlägt in Browsern fehl, klappt in Node.js/Server)
2. /.netlify/functions/gfz  (eigene Serverless-Function als Proxy)
3. https://api.allorigins.win/raw?url={encoded_url}  (öffentlicher CORS-Proxy, instabil)
```

**Netlify Serverless Function** (`netlify/functions/gfz.js`; der folgende Ausschnitt ist vereinfacht, die echte Function enthält zusätzlich Validierung, Fehlerbehandlung und Caching):
```javascript
exports.handler = async (event) => {
  const { start, end, index } = event.queryStringParameters;
  const url = `https://kp.gfz.de/app/json/?start=${start}&end=${end}&index=${index}&status=nowcast`;
  const r = await fetch(url);
  const data = await r.json();
  return {
    statusCode: 200,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(data)
  };
};
```

**Typische Zeitfenster in SkyCheck:**
- Letzter Kp3h-Wert: `now − 9h` bis `now`, `index=Kp`
- Letzte 4 × Hp30-Werte: `now − 2.5h` bis `now`, `index=Hp30`

---

## 4. Luftverkehr — adsb.lol / adsb.fi (ADS-B, über Function)

**Zweck:** Echtzeit-Flugbewegungen im Umkreis (Transponder-Daten)

**Quellen:** `https://api.adsb.lol/v2/point/{lat}/{lon}/{dist}` (primär) und `https://opendata.adsb.fi/api/v3/lat/{lat}/lon/{lon}/dist/{dist}` (Reserve)

**Kein API-Key erforderlich · kostenlos · ⚠️ kein CORS-Header bei den Quellen** (Browser-Zugriff nur über die SkyCheck-Function, same-origin)

Hintergrund: airplanes.live hat seine öffentliche API 2026 geschlossen (jede Anfrage HTTP 403, „Please contact us“). Die Function `adsb` ersetzt deshalb die frühere Direktabfrage.

### Endpunkt (SkyCheck-Function)

```
GET /.netlify/functions/adsb?lat={lat}&lon={lon}&dist={radius_nm}
```

| Parameter   | Typ   | Beschreibung                                     |
|-------------|-------|--------------------------------------------------|
| `lat`       | float | Breitengrad (4 Dezimalstellen)                   |
| `lon`       | float | Längengrad (4 Dezimalstellen)                    |
| `dist`      | int   | Radius in Nautischen Meilen (Standard 108 = ~200 km, zulässig 1–250) |

**Antwort:**
```json
{
  "source": "adsb.lol",
  "now": 1763280000000,
  "ac": [
    {
      "hex":      "3c6581",
      "flight":   "DLH123 ",
      "lat":      48.12,
      "lon":      11.45,
      "alt_baro": 8500,
      "alt_geom": 8600,
      "gs":       420.5,
      "track":    275.0,
      "category": "A3"
    }
  ]
}
```

Die Function antwortet mit `source` (die Quelle, die geantwortet hat: `adsb.lol` oder `adsb.fi`) und einer Liste `ac` mit nur den Feldern `hex, flight, lat, lon, alt_baro, alt_geom, gs, track, category`. Antwortet keine der beiden Quellen, liefert sie HTTP 502 mit `upstream_unavailable`.

**Wichtige Felder und Umrechnungen:**

| Rohfeld    | Einheit        | Umrechnung für SkyCheck  |
|------------|----------------|--------------------------|
| `alt_baro` | Fuß oder `"ground"` | `× 0.3048` → Meter  |
| `alt_geom` | Fuß            | `× 0.3048` → Meter       |
| `gs`       | Knoten         | `× 1.852` → km/h         |
| `track`    | Grad (0–360)   | Kurs direkt verwendbar   |
| `category` | ICAO-Kategorie | `A7` / `B*` = Hubschrauber |

**Höhenfarben in SkyCheck:**
- `<= 0 m` (Boden): grau
- `1–300 m` (Risikobereich): rot
- `300–1000 m`: orange
- `> 1000 m`: cyan

**Caching:** SkyCheck cached die Antwort 60 Sekunden und ruft die API erst neu ab, wenn der Standort sich um mehr als 2 km verschoben hat.

---

## 5. Luftraumzonen — DiPUL WMS (uas-betrieb.de)

**Zweck:** Gesetzliche Drohnen-Flugbeschränkungszonen in Deutschland (§ 21h LuftVO)

**Basis-URL:** `https://uas-betrieb.de/geoservices/dipul/wms`

**Kein API-Key erforderlich · CORS erlaubt · offiziell (LBA-Daten)**

### Endpunkt: WMS GetFeatureInfo

```
GET https://uas-betrieb.de/geoservices/dipul/wms
  ?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo
  &QUERY_LAYERS={layer_liste}&LAYERS={layer_liste}
  &CRS=EPSG:4326&BBOX={lat-δ},{lon-δ},{lat+δ},{lon+δ}
  &WIDTH=101&HEIGHT=101&I=50&J=50
  &INFO_FORMAT=text/html&FEATURE_COUNT=50
  &FORMAT=image/png&TRANSPARENT=true
```

**Wichtige Parameter:**

| Parameter      | Beschreibung                                                  |
|----------------|---------------------------------------------------------------|
| `BBOX`         | Bounding Box: `lat−0.01,lon−0.01,lat+0.01,lon+0.01` (~1 km) |
| `I=50, J=50`   | Pixelkoordinate = Mittelpunkt des 101×101-Rasters             |
| `FEATURE_COUNT`| Max. zurückgegebene Zonen                                     |
| `QUERY_LAYERS` | Komma-getrennte Layer-Liste (siehe unten)                     |

**Antwort:** HTML mit `<table class="featureInfo">` — wird per DOMParser geparst.

**Relevante HTML-Felder:**

| Feldname                 | Bedeutung            |
|--------------------------|----------------------|
| `name` / `bezeichnung`   | Zonenname            |
| `type_code` / `geozone_art` | Zonentyp          |
| `lower_limit_m_agl`      | Untere Grenze in m über Grund |
| `lower_limit_ft_msl`     | Untere Grenze in ft MSL (0 = Boden) |
| `upper_limit_ft_msl`     | Obere Grenze in ft MSL |
| `upper_limit_fl_pa`      | Obere Grenze als Flugfläche |
| `legal_ref`              | Rechtsgrundlage      |
| `external_reference`     | Externe ID           |

**Wichtigste Layer (Auswahl):**

```
flugbeschraenkungsgebiete   – Flugverbotszonen (§ 21h)
flughaefen                  – Kontrollzone um Flughäfen
kontrollzonen               – CTR
nationalparks               – Naturschutzgebiete
naturschutzgebiete          – NSG
temporaere_betriebseinschraenkungen – Aktuelle TEBs (type_code U_NFZ)
inaktive_temporaere_betriebseinschraenkungen – TEBs außerhalb ihres Zeitfensters
flugplaetze                 – Segelflugplätze etc.
industrieanlagen            – Industrieanlagen
kraftwerke                  – Kraftwerke
```

**Vollständige Layer-Liste:** 33 Layer insgesamt (in `DIPUL_ALL_LAYERS` in skycheck.html).

**Temporäre Betriebseinschränkungen (`U_NFZ`):** Die beiden TEB-Ebenen liefern Zonen mit `start_time` und `end_time` (GFI-Form `Oct 31, 2026, 7:00:00 AM`, explizit als UTC gelesen). Die Inaktiv-Ebene hat keine `type_code`-Spalte; erkannt wird eine U_NFZ dort über den `fid`-Präfix. Die Statuslogik bewertet eine U_NFZ so:

- Fenster läuft oder beginnt binnen 24 Stunden → aktiv, rot („Flugverbot/-beschränkung“, No-Go)
- Fenster beendet oder beginnt später → inaktiv, grau („derzeit inaktiv“), mit Start-/Endhinweis in UTC; Höhengrenzen der Inaktiv-Ebene werden angezeigt
- Zeit unlesbar oder `recurrence_rule` gesetzt → aktiv (sicherer Standard)

Flugplatz-Codes (`INT_APT`, `CIVIL`, `GLIDING`, `LIGHT_AIRCRAFT`, `OTHER`) bleiben bewusst gelb.

**WFS im Höhengitter (`temporaere_betriebseinschraenkungen`):** Das DE-Höhengitter holt die U_NFZ-Polygone per WFS (`dipul:temporaere_betriebseinschraenkungen`, GeoJSON) für die gesamte CTR-Fläche und aktualisiert die Liste bei jedem Check, ohne das Raster neu aufzubauen. Aktive Flugverbote liegen als roter Vektor-Layer über dem Raster; der Hover nennt dort „Temporäres Flugverbot · <Name>“ statt einer Flughöhe. Die Inaktiv-Ebene `inaktive_temporaere_betriebseinschraenkungen` ist nur per WMS abrufbar. Eine Zeile, die die Zonenliste als aktiv wertet, ist dem Höhengitter deshalb unbekannt (bekannte Grenze). Schlägt der WFS-Abruf fehl, bleiben die bekannten Zonen, und Legende sowie Hover zeigen „Temporäre Flugverbote nicht prüfbar“. Der wöchentliche Schema-Wächter (`scripts/check-dipul-schema.mjs`) prüft Felder und Ebenen dieses Abrufs.

### WMS GetMap (Kartendarstellung)

```
L.tileLayer.wms('https://uas-betrieb.de/geoservices/dipul/wms', {
  layers: layer_liste,
  format: 'image/png',
  transparent: true,
  version: '1.3.0',
  crs: L.CRS.EPSG4326
})
```

---

## 6. Kp-Index Fallback — NOAA SWPC

**Zweck:** Fallback wenn GFZ Potsdam nicht erreichbar

**Basis-URL:** `https://services.swpc.noaa.gov`

**Kein API-Key erforderlich · CORS erlaubt · kostenlos**

### Endpunkt

```
GET https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json
```

**Antwort (Array):**
```json
[
  ["time_tag", "Kp", "Kp_fraction", "a_running", "station_count"],
  ["2026-04-04 09:00:00", "2.33", "2.333", "7", "13"],
  ["2026-04-04 12:00:00", "3.00", "3.000", "15", "13"]
]
```

**Hinweis:** Erster Eintrag ist Header-Zeile. Letzter Eintrag = aktuellster Wert. Feld `Kp` (Index 1) oder `last[1]` verwenden.

---

## 7. Kartenhintergrund — OpenStreetMap-Kacheln (Leaflet)

**Zweck:** Kartenhintergrund für die Drohnen-Karte. Der Stil „Dark“ nutzt dieselben OSM-Kacheln, die per CSS-Filter invertiert werden (Klasse `.tiles-dark`); CARTO (`basemaps.cartocdn.com`) wurde in v26.08.116.1 entfernt, weil es ohne API-Key nur noch Kacheln mit Wasserzeichen lieferte. Der dritte Stil „Satellit“ nutzt Esri World Imagery.

```javascript
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap',
  subdomains: 'abc',
  maxZoom: 19,
  className: 'tiles-dark'   // nur beim Stil „Dark“: CSS-Filter invertiert die Kacheln
})
```

**Kein API-Key erforderlich · es gilt die [Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) von OpenStreetMap (Fair Use)**

---

## 8. Luftraumzonen Luxemburg, Norwegen, Estland, Schweden, Belgien, Niederlande, Rumänien, Finnland, Island, Bulgarien, Slowenien, Slowakei — `zones-ed269` (SkyCheck-Netlify-Function)

**Zweck:** Amtliche UAS-Geozonen (EU-Format ED-269) für **Luxemburg** (`lu`), **Norwegen** (`no`), **Estland** (`ee`), **Schweden** (`se`), **Belgien** (`be`) die **Niederlande** (`nl`), **Rumänien** (`ro`), **Finnland** (`fi`), **Island** (`is`), **Bulgarien** (`bg`), **Slowenien** (`si`) und **Slowakei** (`sk`). Die Function liest die Snapshots `data/uas-zones-<cc>.json`, die wöchentlich per GitHub Action aktualisiert werden (Quellen: DAC Luxemburg CC0, Luftfartstilsynet / dronesoner.no NLOD 2.0, EANS, LFV / Transportstyrelsen CC BY 4.0, BCAA / skeyes Droneguide ohne vom Herausgeber angegebene Lizenz, Ministerie van Infrastructuur en Waterstaat CC0, Traficom ohne vom Herausgeber genannte Lizenz, Samgöngustofa, bulgarische Zivilluftfahrtbehörde, CAA Slovenia und Dopravný úrad ohne genannte Nachnutzungslizenz). Snapshot-Größen: LU 43, NO 1390, EE 241, SE 390, BE 582 (Stand 2026-10-09), NL 761 (Stand 2026-11-26), RO 1272 (Datei Stand 2026-12-09), FI 746 (Datei Stand 2026-12-21), IS 171, BG 894 (Stand 2026-12-21), SI 130, SK 274 (Stand 2026-12-21) Zonen. Die Client-App nennt die Quelle des jeweiligen Landes in der Leaflet-Attribution der Haupt- und der Alarmkarte (`ZONE_ATTRIBUTION`); bei Schweden mit Link auf CC BY 4.0 und dem Vermerk „adapted“.

**Schweden:** sieben LFV-WFS-Layer (`mais:RSTA`, `DAIM_TOPO:RWY5K`, `mais:CTR`, `mais:ATZ`, `mais:TIZ`, `DAIM_TOPO:HKP1K`, `mais:DNGA`) plus die ED-318-Zonendatei der Transportstyrelsen (68 UAS-Zonen mit ihren Gültigkeitsfenstern). Einstufung: Restriktionsgebiete (ab Boden) = `PROHIBITED`, außer denen, die eine Genehmigung nur bei Bekanntgabe per NOTAM oder AIP SUP verlangen (14) = `REQ_AUTHORISATION`; 5-km-Flughafenbereiche = `REQ_AUTHORISATION`; Kontrollzonen, Verkehrs(informations)zonen, 1-km-Heliport-Bereiche und Gefahrengebiete = `CONDITIONAL`; die UAS-Zonen wie in der Datei angegeben.

**Belgien:** Droneguide-WFS (skeyes, im Auftrag der BCAA). Der Snapshot enthält weder Welt-Zeitzonen-Polygone noch NOTAM- und temporäre Flugverbotszonen (die kommen live über `notam-be`) und lässt Zonen weg, deren Untergrenze über 120 m AGL liegt (wie die Standardansicht der amtlichen Karte). Fehlt der Text der Quelle, dient der lesbare Zonenart-Code (z. B. `CIV HELISTRIP`) als Beschreibung. Die Weiterverwendung stützt sich auf die dokumentierte Auskunft der BCAA (Az. G26-187 vom 2026-09-16, wiedergegeben in github.com/CallMarcus/dji-drone-metadata-embedder/issues/562); die BCAA empfiehlt vier Hinweise, die die App dauerhaft unter der Zonenliste zeigt.

**Niederlande:** amtliche Zonendatei des Ministerie van Infrastructuur en Waterstaat (ED-318-GeoJSON, CC0, Stand 2026-11-26; Seite https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart), erzeugt mit `scripts/build-eu-zones.mjs nl <in> <out>` (`nl-link <seite.html>` findet den Download-Link und verlangt genau eine Adresse). 761 Zonen, davon 674 rot (`PROHIBITED`). Ampel-Regel nur für NL: amtlich gesperrt = rot; Untergrenze ab 120 m = amtliche Einstufung; Zonen unter 120 m, die die offene Kategorie ausschließen (Bedingungsformen SPEC_AUTH/SPEC), = rot mit Hinweissatz zur Umstufung (664 Zonen); sonst amtliche Einstufung (CTR Zone 1, 2A, 2B rot; Zone 3 und 4 gelb). Widersprüchliche amtliche Zone-3-Texte werden durch feste Sätze ersetzt (5 von 6). Gedenktag-Gebiete („Dodenherdenking 4 mei“) sind nur vom 3. Mai 22:00 UTC bis 4. Mai 22:00 UTC aktiv. Unbekannte Bedingungsform, Typ, Höhenbezug oder Einheit, fehlende Metadaten und Geometrieverlust brechen den Bau ab (der alte Snapshot bleibt). `?all=1` lässt für NL Lufträume mit Untergrenze ab 120 m weg (14 Zonen; 747 gezeichnet); die Punktabfrage behält sie.

**Rumänien:** amtliche Zonendatei der Flugsicherung ROMATSA (`https://flightplan.romatsa.ro/init/drones`, Datei `zone_restrictionate_uav.json`, „Valid from 2026-04-30“, Stand der Datei 2026-12-09), erzeugt mit `scripts/build-eu-zones.mjs ro <in> <out>`. 1272 Zonen. Die Ampel richtet sich nach der Gruppe, die sich aus dem Kontaktfeld ergibt: Kontakt mit `@romatsa.ro` = Flughafen-Kontrollzone (36 Zonen, `REQ_AUTHORISATION`, gelb); Kontakt mit `activated by notam` = Militärzone nur bei NOTAM-Aktivierung (90 Zonen, `CONDITIONAL`, gelb); sonst Sperrzone (1146 Zonen, davon 1 „NO ACCESS“, `PROHIBITED`, rot). Höhen werden aus den amtlichen Schreibweisen gelesen (`GND`, `m AGL`, `FT`, `FL`, `BY NOTAM`); jede andere Schreibweise bricht den Bau ab. Im Kartenausschnitt werden nur Zonen mit Untergrenze 0 m AGL gezeichnet (`GROUND_ONLY_IN_OVERLAY`); die Punktabfrage nennt alle. ROMATSA nennt keine Nachnutzungslizenz; die Kartenattribution lautet „© ROMATSA“.

**Finnland:** amtliche maschinenlesbare Datei der Verkehrsbehörde Traficom (Seite `https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa`, Datei `https://eservices.traficom.fi/Ilmatilasovellus/api/uas-reservations/json?lang=fi`, Titel „Finnish UASZoneVersion 2026-12-21“), erzeugt mit `scripts/build-eu-zones.mjs fi <in> <out>`. 746 Zonen. Ampel nach vier Gruppen (aus `restriction` und `reason`, als `extendedProperties.group` gespeichert): verbietende Zonen (`PROHIBITED`, 35, rot); beschränkende Zonen an sensiblen Orten (`REQ_AUTHORISATION` + `SENSITIVE`, 425, im Snapshot `PROHIBITED`, rot); beschränkende Zonen um Flugplätze und Heliports (`AIR_TRAFFIC`, 166, `REQ_AUTHORISATION`, gelb); erlaubende Zonen (`NO_RESTRICTION`, 120, ohne Einfluss auf die Ampel). Der amtliche finnische Text aus `exceptionPermit` steht als `extendedProperties.official`. Zonen mit Untergrenze ab 120 m werden im Overlay nicht gezeichnet (`HIDE_HIGH_IN_OVERLAY.fi`), die Punktabfrage nennt sie. Doppelte Kennungen bekommen `-2`, `-3` …; Abbruch bei unbekannter Kombination.

**Island:** amtliche Drohnenkarte der Verkehrsbehörde Samgöngustofa (`https://kort.gis.is/mapview/?app=dronar`, verlinkt von `https://island.is/dronakort`). Quelle ist der GeoServer `https://gis.natt.is/geoserver/wfs`, Ebene `samgongustofa:dronemap_ice_geom` (Dauerzonen), erzeugt mit `scripts/build-eu-zones.mjs is <in> <out>`. 171 Zonen (180 Flächen; zwei Zonen bestehen aus mehreren Teilen, jeder Teil wird ein Volumen ab 0 m AGL ohne Obergrenze). Felder der Quelle: Kennung „UGZ-n“, Name, `restriction` (alle `REQ_AUTHORISATION`), amtlicher Text „No drone flights allowed in this area.“; die Quelle liefert keine Höhen. Ampel: 13 Flugplätze (Name enthält „flugvöllur“) gelb (`isAirfield`), 158 übrige Zonen rot (`isArea`, im Snapshot `PROHIBITED`). Der Bau bricht ab bei anderem Land, Typ oder `restriction`, fremder Geometrie und beim Verlust einer Zone oder eines MultiPolygon-Teils (`MIN_ZONES.is = 100`). Die Kurzzeit-Sperrungen (Ebene `samgongustofa:skyndilokanir_dronar`) stehen nicht im Snapshot, sondern kommen über `notam-is` (Abschnitt 14).

**Bulgarien:** Portal der bulgarischen Zivilluftfahrtbehörde (`https://uas.caa.bg/`), GeoServer-WFS `https://uas.caa.bg/geoserver/caa-uas/wfs` mit den Ebenen `caa-uas:VGeoCAAZonesPublic` (890 Zonen) und `caa-uas:VGeoBULATSAZonesPublic` (Zonen der Flugsicherung; 4 nicht gelöschte ab Boden übernommen), erzeugt mit `scripts/build-eu-zones.mjs bg <verzeichnis> <out>` (das Verzeichnis enthält `VGeoCAAZonesPublic.json` und `VGeoBULATSAZonesPublic.json`). 894 Zonen in fünf Gruppen: `bgProhibited` (224, rot), `bgAuth` (551, genehmigungspflichtig ab Boden, im Snapshot `PROHIBITED`, rot), `bgAuthHigh` (31, genehmigungspflichtig erst ab 50 m, gelb), `bgNotify` (84, Meldepflicht, gelb), `bgAtc` (4, Flugsicherungs-Zonen, gelb, solange das Fenster läuft). Elf Zonen sind in der Quelle nur Punkte oder Linien; sie werden als Kreis ausgegeben (Mittelpunkt der Punkte, Radius = größter Abstand + 25 m, also 25 bis 31 m; Feld `pointGeometry`), mehr als 30 solcher Zonen brechen den Bau ab. Die Felder `contact_name`, `contact_email`, `contact_phone`, `information` und `applicant` werden nicht übernommen. Gelöschte Zonen entfallen; Abbruch bei unbekanntem `restriction_code`, fremder Geometrie, nicht-numerischer Höhe, doppelter Kennung oder Polygon ohne Koordinaten (`MIN_ZONES.bg = 500`).

**Slowenien:** öffentliche ArcGIS-FeatureServer der slowenischen Zivilluftfahrtbehörde (CAA Slovenia; Seite `https://caa.si/geografske-omejitve-za-uas.html`, Ebenenliste der Webmap „UAS GEO ZONES - May 2026“ auf `services6.arcgis.com/1F2lR3M9nMUYDj5l`), erzeugt mit `scripts/build-eu-zones.mjs si <verzeichnis> <out>` (das Verzeichnis enthält eine GeoJSON-Datei je Ebene; die feste Ebenentabelle `SI_LAYERS` legt Ebenen und Gruppen fest; `si-urls` gibt je Zeile `<dateiname> <adresse>` für den Abruf aus). 130 Zonen in sechs Gruppen (`extendedProperties.group`): `siProhibited` (73, rot), `siSpecific` (4 IFR-Flughäfen, im Snapshot `PROHIBITED`, rot), `siAirfield` (40: 12 VFR-Flugplätze, 23 Flugfelder, 5 Heliports; gelb), `siCtr` (4 Kontrollzonen, gelb), `siNotam` (6 Beschränkungs- und Gefahrengebiete, nur bei Aktivierung per NOTAM, gelb), `siModel` (3 Modellflug-Zonen, gelb). Nicht die Ebene, sondern der englische Ausnahmetext je Zone entscheidet zwischen `siAirfield` und `siSpecific` (nennt er „operator“ oder „approval from (the) heliport/aerodrome/airfield/airport“, gilt `siAirfield`). Die Quelle hat keine Höhenfelder (Volumen ab Boden ohne Obergrenze); der amtliche Text (englisch, sonst slowenisch) wird auf 600 Zeichen gekappt, Kontaktfelder werden nicht übernommen. Nicht geladen: die Ebene „bebautes Gebiet“ (rund 190.000 Flächen) und die FIR. Abbruch bei fehlender Datei, leerer Ebene, mehr als 2000 Treffern je Ebene, unpassendem Einstufungstext einer Verbots-Ebene und fremder Geometrie (`MIN_ZONES.si = 80`).

**Slowakei:** Seite des Verkehrsamts Dopravný úrad (`https://letectvo.nsat.sk/bezpilotne-letectvo/zemepisne-oblasti-uas/`) mit einem ZIP, das eine KML-Datei (Dateiname mit Datum) enthält; erzeugt mit `scripts/build-eu-zones.mjs sk <datei.kml> <out>` (KML ohne XML-Bibliothek gelesen; `sk-link <seite.html>` findet die ZIP-Adresse und verlangt genau eine Adresse auf einem Host `*.nsat.sk`). 274 Zonen in fünf Gruppen: `skProhibited` (3, rot), `skSpecific` (5, nur spezielle Kategorie, im Snapshot `PROHIBITED`, rot), `skAuth` (261, amtlich „bedingt“, Flug nur mit vorheriger Zustimmung einer Stelle, im Snapshot `PROHIBITED`, rot), `skHigh` (5 Kontrollzonen mit Untergrenze 30 m, gelb), `skConditional` (0, bleibt für künftige Zonen im Code, gelb). Reihenfolge der Prüfung: verboten → `skHigh` → `skSpecific` → `skAuth` → `skConditional`. Höhen aus dem amtlichen Höhentext (`GND - n m AGL`, `n - n m AGL`, `GND - n ft AMSL`); Zeitfenster (Angaben in GMT+1) werden in UTC umgerechnet, abgelaufene oder erst in mehr als 24 Stunden beginnende Fenster gelten als inaktiv. Abbruch bei unbekannter Überschrift, unbekannter Höhenschreibweise, mehr als 5 doppelten Kennungen und mehr als 20 Placemarks ohne Fläche (`MIN_ZONES.sk = 150`). Der Wochen-Workflow lädt die Seite, ermittelt die Adresse mit `sk-link`, lädt das ZIP, entpackt es mit `unzip -j -o` in ein leeres Verzeichnis, lehnt alles außer regulären Dateien ab und verlangt genau eine `.kml`.

**Liechtenstein:** hat keinen eigenen Snapshot. Die Variante `skycheck-li` nutzt den Schweizer Zonendienst des BAZL (WMS-Layer `ch.bazl.einschraenkungen-drohnen` und Identify auf `api3.geo.admin.ch`), den die BAZL-Seite „Geografische UAS-Gebiete“ (`https://www.bazl.admin.ch/de/geografische-uas-gebiete`) mit der räumlichen Ausdehnung „Schweiz und Liechtenstein“ führt (Aktualisierung viermal täglich). Im Landesgebiet liefert der Dienst u. a. „Schloss Vaduz“ und „LSXB Balzers“. Im Client entscheidet `usesSwissZones()` (`ch` oder `li`) über diesen Pfad.

**Basis-URL:** `/.netlify/functions/zones-ed269` (Same-Origin; Antwort mit `Access-Control-Allow-Origin: *` bei HTTP 200)

**Kein API-Key erforderlich · kostenlos · Antwort im JSON-Format**

### Endpunkt

```
GET /.netlify/functions/zones-ed269?country={lu|no|ee|se|be|nl|ro|fi|is|bg|si|sk}&lat={lat}&lon={lon}&radius={m}&lang={xx}
GET /.netlify/functions/zones-ed269?country={lu|no|ee|se|be|nl|ro|fi|is|bg|si|sk}&all=1
```

**Parameter:**

| Parameter | Pflicht | Beschreibung |
|-----------|---------|--------------|
| `country` | ja      | `lu`, `no`, `ee`, `se`, `be`, `nl`, `ro`, `fi`, `is`, `bg`, `si` oder `sk`; alles andere → HTTP 400 |
| `lat`     | ja (Punktabfrage) | Breitengrad, −90 … 90 |
| `lon`     | ja (Punktabfrage) | Längengrad, −180 … 180 |
| `radius`  | nein    | Suchradius in Metern, auf 1 … 5000 begrenzt; Standard 100 (auch bei ungültigem Wert) |
| `lang`    | nein    | Zweibuchstabiges Sprachkürzel für die Beschreibung (`desc`); Standard `en`, Rückfall auf Englisch bzw. Originaltext |
| `all`     | nein    | `1` oder `true`: alle Zonen des Landes statt Punktabfrage (für das Kartenoverlay); `lat`/`lon` entfallen |

**Trefferlogik:** Eine Zone trifft, wenn der Punkt in einem ihrer Polygone liegt oder ein Polygonrand bzw. kreisförmiger Bereich innerhalb des Suchradius liegt (exakter Flächentest, kein reiner Bounding-Box-Filter). Es werden höchstens **50 Treffer** zurückgegeben. Die Sortierung ist: einschränkende Zonen zuerst (auch `NO_RESTRICTION`), dann inaktive (`inactive: true`).

**Antwort (Punktabfrage, gekürzt):**

```json
{
  "country": "LU",
  "zones": [
    {
      "name": "Beispielzone",
      "type": "PROHIBITED",
      "lower": "GND",
      "upper": "120 m AGL",
      "legal": "Beispielbehörde",
      "legalUrl": "https://example.org/",
      "desc": "Beispielbeschreibung",
      "color": "#ef4444",
      "geometry": [
        { "type": "Polygon", "coordinates": [[[6.10, 49.60], [6.11, 49.60], [6.11, 49.61], [6.10, 49.60]]] }
      ]
    }
  ]
}
```

**Felder einer Zone:**

| Feld       | Bedeutung |
|------------|-----------|
| `name`     | Zonenname |
| `type`     | Einschränkungsart: `PROHIBITED`, `REQ_AUTHORISATION`, `CONDITIONAL`, `NO_RESTRICTION`, `TEMPORARY_INACTIVE` (inaktive Zone) oder `UAS_ZONE` (unbekannte Art). `NO_RESTRICTION`-Zonen sind gewöhnliche Zonen (blau, gelbe Ampel), weil z. B. Estland den Wert auch für genehmigungspflichtige Gebiete verwendet |
| `lower`, `upper` | Untere/obere Grenze, z. B. `GND` oder `120 m AGL` |
| `legal`, `legalUrl` | Zuständige Behörde und Link (leer, wenn kein gültiger `http(s)`-Link vorliegt) |
| `desc`     | Beschreibung in der angeforderten Sprache |
| `color`    | Anzeigefarbe: `PROHIBITED` `#ef4444`, `REQ_AUTHORISATION` `#f59e0b`, `CONDITIONAL` `#f97316`, `NO_RESTRICTION` `#3b82f6` (blau), sonst `#64748b` |
| `geometry` | Array aus `{type:"Polygon", coordinates}` oder `{type:"Circle", center:[lon,lat], radius}` (Meter); Koordinaten immer `[lon, lat]` |
| `inactive` | Nur vorhanden, wenn `true`: Jedes Aktivierungsfenster der Zone ist abgelaufen oder beginnt erst in mehr als 24 Stunden; ein Fenster, das binnen 24 Stunden beginnt, gilt schon als laufend (die Zone ist dann nicht inaktiv). Die Zone bleibt sichtbar; `desc` beginnt bei abgelaufenen Fenstern mit „Activation window ended <YYYY-MM-DD>. May be reactivated — check the official source.“, bei künftigen mit „Not yet active — starts <YYYY-MM-DD HH:mm> UTC. May change — check the official source.“ Die Ampel wird gelb statt rot; Banner und Karten-Panel kennzeichnen die Zone als „derzeit inaktiv“. Ein laufendes Fenster, eines ohne Grenzen oder mit unlesbaren Daten macht die Zone aktiv |

**Antwort mit `all=1`:** `{ "country": "LU", "all": true, "zones": [...] }`. Jede Zone enthält hier nur `name`, `type`, `color`, `geometry` sowie ggf. `inactive`.

**Caching:** Punktabfrage 300 s (`Cache-Control: public, max-age=300`), `all=1` 3600 s.

**Fehlercodes:**

| HTTP | Body (Text) | Ursache |
|------|-------------|---------|
| 400  | `Unknown country` | `country` fehlt oder ist nicht `lu`/`no`/`ee`/`se`/`be` |
| 400  | `Missing or invalid lat/lon` | Punktabfrage ohne gültige Koordinaten |
| 500  | `Data file unavailable` | Snapshot `data/uas-zones-<cc>.json` fehlt oder ist nicht lesbar |

---

## 9. Norwegische NOTAM-Sperrgebiete — `notam-no` (SkyCheck-Netlify-Function)

**Zweck:** Befristete NOTAM-Sperrgebiete für Norwegen als Live-Proxy für `dronesoner.no`. Diese Zonen sind **nicht** im Snapshot enthalten. Der Proxy existiert, weil der Upstream keinen CORS-Header sendet. Die Function wird bewusst nur auf **Nutzerklick** aufgerufen („NOTAM-Sperrgebiete laden“).

**Upstream:** `https://dronesoner.no/data/forbud_notam.geojson` (Luftfartstilsynet, NLOD 2.0)

**Basis-URL:** `/.netlify/functions/notam-no` (Same-Origin; Antwort mit `Access-Control-Allow-Origin: *`)

**Kein API-Key erforderlich · kostenlos**

### Endpunkt

```
GET /.netlify/functions/notam-no
```

**Keine Parameter.** Der Upstream-Abruf hat einen Timeout von 8 s. Erfolgreiche Antworten werden 300 s gecacht, Fehlerantworten nicht (`no-store`).

**Antwort (gekürzt):**

```json
{
  "country": "NO",
  "fetchedAt": "2026-10-09T10:00:00.000Z",
  "zones": [
    {
      "name": "Beispiel-NOTAM",
      "type": "PROHIBITED",
      "lower": "0",
      "upper": "120",
      "legal": "NOTAM",
      "legalUrl": "https://dronesoner.no/",
      "desc": "Beispielbemerkung",
      "color": "#ef4444",
      "geometry": [
        { "type": "Polygon", "coordinates": [[[10.70, 59.90], [10.72, 59.90], [10.72, 59.92], [10.70, 59.90]]] }
      ],
      "notam": true
    }
  ]
}
```

**Hinweise:**
- `fetchedAt` ist der Zeitpunkt des Abrufs (ISO 8601, UTC). Die Client-App zeigt ihn auf dem Knopf an und wertet geladene Daten 5 Minuten lang für die Ampel aus.
- Jede Zone trägt `notam: true`. Alle Zonen sind `PROHIBITED` und rot.
- Nur Features mit `Polygon` oder `MultiPolygon` werden übernommen; andere Geometrien werden verworfen.

**Fehlercodes:** Alle Fehler kommen als **HTTP 502** mit JSON `{ "error": "…" }`:

| `error` | Ursache |
|---------|---------|
| `Upstream HTTP <Status>` | dronesoner.no antwortet mit Fehlercode |
| `Upstream timeout` | Keine Antwort innerhalb von 8 s |
| `Upstream unreachable` | Verbindungsfehler |
| `Upstream returned invalid JSON` | Upstream-Antwort ist kein gültiges JSON |
| `Upstream returned no feature list` | JSON ohne `features`-Liste |

---

## 10. Schwedische NOTAM- und SUP-Gebiete — `notam-se` (SkyCheck-Netlify-Function)

**Zweck:** Befristete Restriktionsgebiete für Schweden als Live-Proxy für den LFV-GeoServer (`daim.lfv.se`). Diese Gebiete sind **nicht** im Snapshot enthalten. Der Upstream sendet keinen CORS-Header; die Function wird nur auf **Nutzerklick** aufgerufen („NOTAM-Sperrgebiete laden“).

**Upstream (zwei WFS-Abrufe, parallel):**
- `dynais:NOTAM` mit dem Filter der amtlichen Drönarkartan `(CODE23 ilike 'R%' OR CODE23 ilike 'W%') AND CODE45 <> 'TT'`; zusätzlich werden nur Gebiete ab Boden (`LOWER = 0`) übernommen.
- `DAIM_TOPO:SUP` (AIP SUP): nur aktuell gültige Gebiete (`FROM` ≤ jetzt ≤ `TO`, unlesbare Grenzen blenden nicht aus), deren Untergrenze am Boden oder höchstens bei 120 m (400 ft) liegt; Flugflächen und höhere Untergrenzen entfallen.

Lizenz der Daten: LFV / Transportstyrelsen, CC BY 4.0. **Basis-URL:** `/.netlify/functions/notam-se` (Same-Origin; Antwort mit `Access-Control-Allow-Origin: *`)

**Kein API-Key erforderlich · kostenlos**

### Endpunkt

```
GET /.netlify/functions/notam-se
```

**Keine Parameter.** Der Upstream-Abruf hat einen Timeout von 12 s. Erfolgreiche Antworten werden 300 s gecacht, Fehlerantworten nicht (`no-store`).

**Antwort (gekürzt):**

```json
{
  "country": "SE",
  "fetchedAt": "2026-10-09T10:00:00.000Z",
  "zones": [
    {
      "name": "NOTAM A1234/26",
      "type": "PROHIBITED",
      "lower": "GND",
      "upper": "FL100",
      "legal": "NOTAM",
      "legalUrl": "https://dronechart.lfv.se/",
      "desc": "Valid 2026-10-09 06:00 – 2026-10-09 18:00 UTC. Beispieltext",
      "color": "#ef4444",
      "geometry": [
        { "type": "Polygon", "coordinates": [[[17.90, 59.60], [17.95, 59.60], [17.95, 59.65], [17.90, 59.60]]] }
      ],
      "notam": true
    }
  ]
}
```

**Hinweise:**
- Jede Zone trägt `notam: true`. Name der NOTAM-Gebiete: `NOTAM <SERIES><NO>/<YEAR>`; Name der SUP-Gebiete: `<DESIG> <NAME>` (`legal`: `AIP SUP`).
- Einstufung der NOTAM-Gebiete nach `CODE23`: `RD` und `W…` = `CONDITIONAL` (orange `#f97316`); jedes andere `R…` (`RP`, `RR`, `RT`, `RA`, `RM`, `RO`, …) = `PROHIBITED` (rot `#ef4444`). SUP-Gebiete sind `PROHIBITED`; ihr `legalUrl` ist die einmal dekodierte SUP-URL (der Client wendet `encodeURI` an), bei fehlender, kaputter oder nicht-`http(s)`-URL die Karten-URL `https://dronechart.lfv.se/`.
- `desc` beginnt mit der Gültigkeit („Valid <von> – <bis> UTC.“, ggf. „Schedule: <Zeitplan>.“), danach folgt der Beschreibungstext. Der Text wird **nicht** ausgewertet: Ein NOTAM, das eine Aufhebung ankündigt, erscheint weiter als aktiv; Zeitpläne innerhalb des Gültigkeitsfensters (Wochentage, Uhrzeiten) werden nicht geprüft.
- NOTAM-Gebiete, deren Gültigkeit erst in mehr als 24 Stunden beginnt, kommen als `type: "TEMPORARY_INACTIVE"` (grau `#64748b`) mit `inactive: true`; `desc` beginnt mit „Not yet active — starts <YYYY-MM-DD HH:mm> UTC.“ Beginnt die Gültigkeit binnen 24 Stunden, gilt das Gebiet als aktiv. Abgelaufene Gebiete entfallen. Nur Gebiete mit `LOWER` gleich 0 (Zahl oder Zeichenkette `"0"`) werden übernommen.
- Nur `Polygon` und `MultiPolygon` werden übernommen (MultiPolygon wird zu mehreren Polygonen).
- `fetchedAt` ist der Abrufzeitpunkt (ISO 8601, UTC); die Client-App wertet geladene Daten 5 Minuten lang für die Ampel aus.
- Scheitert einer der beiden Abrufe, gibt es **kein Teilergebnis**, sondern HTTP 502.

**Fehlercodes:** Alle Fehler kommen als **HTTP 502** mit JSON `{ "error": "…" }`:

| `error` | Ursache |
|---------|---------|
| `Upstream HTTP <Status>` | daim.lfv.se antwortet mit Fehlercode |
| `Upstream body unreadable` | Antwortkörper nicht lesbar |
| `Upstream timeout` | Keine vollständige Antwort innerhalb von 12 s |
| `Upstream unreachable` | Verbindungsfehler |
| `Upstream returned invalid JSON` | Upstream-Antwort ist kein gültiges JSON |
| `Upstream returned no feature list` | JSON ohne `features`-Liste |

---

## 11. Belgische NOTAM-Zonen und temporäre Flugverbotszonen — `notam-be` (SkyCheck-Netlify-Function)

**Zweck:** Befristete Gebiete für Belgien als Live-Proxy für den Droneguide-WFS (`map.droneguide.be`, skeyes im Auftrag der BCAA). Diese Zonen sind **nicht** im Snapshot enthalten. Der Upstream sendet keinen CORS-Header; die Function wird nur auf **Nutzerklick** aufgerufen.

**Upstream:** `https://map.droneguide.be/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=geo_zone_fast&srsName=EPSG:4326&outputFormat=application/json&cql_filter=type_code IN ('NOTAM','TEMPORARY-NO-FLY-ZONE')`. **Jede** Abfrage an diesen Layer muss einen `cql_filter` tragen: Ungefiltert enthält er rund 149 MB Welt-Zeitzonen-Polygone. Zonen, deren Untergrenze über 120 m AGL liegt, entfallen (wie in der Standardansicht der amtlichen Karte). Lizenz: vom Herausgeber nicht angegeben (Weiterverwendung laut BCAA-Auskunft Az. G26-187).

**Basis-URL:** `/.netlify/functions/notam-be` (Same-Origin; Antwort mit `Access-Control-Allow-Origin: *`)

**Kein API-Key erforderlich · kostenlos**

### Endpunkt

```
GET /.netlify/functions/notam-be
```

**Keine Parameter.** Der Upstream-Abruf hat einen Timeout von 12 s. Erfolgreiche Antworten werden 300 s gecacht, Fehlerantworten nicht (`no-store`).

**Antwort (gekürzt):**

```json
{
  "country": "BE",
  "fetchedAt": "2026-10-09T10:00:00.000Z",
  "zones": [
    {
      "name": "Beispielzone",
      "type": "PROHIBITED",
      "lower": "GND",
      "upper": "120 m AGL",
      "legal": "BCAA / skeyes (Droneguide)",
      "legalUrl": "https://map.droneguide.be/",
      "desc": "Beispielbeschreibung",
      "color": "#ef4444",
      "geometry": [
        { "type": "Polygon", "coordinates": [[[4.48, 50.90], [4.50, 50.90], [4.50, 50.92], [4.48, 50.90]]] }
      ],
      "notam": true
    }
  ]
}
```

**Hinweise:**
- Jede Zone trägt `notam: true`. `type` ist der Wert `restriction` der Quelle (`PROHIBITED`, `REQ_AUTHORISATION` oder `CONDITIONAL`); fehlt er oder ist unbekannt, gilt `PROHIBITED`. Die Farbe folgt dem Typ (rot, bernstein, orange).
- Name und Beschreibung stehen in der Quelle teils als JSON-Text mit Sprachen; gewählt wird `en`, sonst `nl`, `fr`, sonst der erste Wert, sonst der Klartext.
- Höhen kommen aus den Feldern `lower_limit_altitude_meter_agl` / `upper_limit_altitude_meter_agl` (gerundet, `GND` bei 0, fehlende Untergrenze zählt als 0).
- Nur `Polygon` und `MultiPolygon` werden übernommen. `fetchedAt` ist der Abrufzeitpunkt (ISO 8601, UTC); die Client-App wertet geladene Daten 5 Minuten lang für die Ampel aus.

**Fehlercodes:** Alle Fehler kommen als **HTTP 502** mit JSON `{ "error": "…" }`:

| `error` | Ursache |
|---------|---------|
| `Upstream HTTP <Status>` | map.droneguide.be antwortet mit Fehlercode |
| `Upstream body unreadable` | Antwortkörper nicht lesbar |
| `Upstream timeout` | Keine Antwort innerhalb von 12 s |
| `Upstream unreachable` | Verbindungsfehler |
| `Upstream returned invalid JSON` | Upstream-Antwort ist kein gültiges JSON |
| `Upstream returned no feature list` | JSON ohne `features`-Liste |

---

## 12. Rumänische NOTAM-Gebiete — `notam-ro` (SkyCheck-Netlify-Function)

**Zweck:** Befristete Gebiete für Rumänien als Live-Proxy für den WFS-Dienst des ROMATSA-GeoServers. Anders als in Norwegen, Schweden und Belgien wird die Function **bei jeder Zonenabfrage in Rumänien automatisch** aufgerufen, weil NOTAMs große Flächen sperren (Grenze zur Ukraine). Diese Gebiete sind nicht im Snapshot enthalten.

**Upstream:** `https://flightplan.romatsa.ro/init/geoserver/ows`, WFS-Ebene `carto:restrictii_notam_pt_uav` (GeoJSON, `srsName=EPSG:4326`). Die Verbindung nutzt eine feste Chiffrenliste ohne DHE, weil der Server einen zu schwachen DH-Schlüssel anbietet; die Zertifikatsprüfung bleibt an.

**Basis-URL:** `/.netlify/functions/notam-ro` (Same-Origin)

**Kein API-Key erforderlich**

**Keine Parameter.** Der Upstream-Abruf hat einen Timeout von 8 s. Erfolgreiche Antworten werden 300 s gecacht (`Cache-Control: public, max-age=300`).

**Antwort (gekürzt):** `{ "country": "RO", "fetchedAt": …, "zones": [ … ] }`. Je Gebiet: Name „NOTAM <serie>“, Beschreibung aus Gültigkeit und E)-Abschnitt (höchstens 400 Zeichen).

**Ampel (in der App):** Ein NOTAM-Gebiet ist rot, solange sein Zeitfenster läuft; ein Start in mehr als 24 Stunden macht es inaktiv, abgelaufene entfallen. Scheitert der Abruf und liegen keine Daten jünger als 5 Minuten vor, zeigt die App mindestens Gelb („NOTAM-Sperrgebiete nicht prüfbar“) statt Grün.

**Fehlercodes:** Fehler kommen als **HTTP 502** mit `Cache-Control: no-store` und JSON `{ "error": "…" }`.

---

## 13. Webcams — Windy Webcams API (über `webcams`, SkyCheck-Netlify-Function)

**Zweck:** Webcams im Umkreis des Prüfpunkts, um aktuelles Wetter und Sicht vor Ort zu sehen (seit v26.12.121.0). Wird nur auf Knopfdruck („Cams“) abgefragt, nie beim Start.

**Quelle:** `https://api.windy.com/webcams/api/v3/webcams?nearby={lat},{lon},30&limit=50&include=images,location,urls` (Windy Webcams API v3, Gratis-Stufe)

**API-Schlüssel erforderlich** (Kopfzeile `x-windy-api-key`). Der Schlüssel steht in der Netlify-Umgebungsvariable `WINDY_WEBCAMS_KEY` und nur bei der Netlify-Seite `skycheck-de`; er gelangt nie in den Browser. Alle anderen Länder-Varianten rufen die Function bei `skycheck-de` auf (`webcamsEndpoint` im Client). **Kein CORS bei der Quelle** — der Browser spricht nur mit der SkyCheck-Function.

**Nutzungsbedingungen (Gratis-Stufe):** Einbindung ist erlaubt; untersagt sind Massenabruf und Weitergabe der Daten. Laut Antwort-Kopfzeilen gelten 300 Anfragen je 60 Sekunden. Die Vorschaubild-Adressen laufen nach wenigen Minuten ab; der Client holt deshalb eine Liste, die älter als 6 Minuten ist, vor dem Öffnen eines Popups frisch.

### SkyCheck-Function

```
GET /.netlify/functions/webcams?lat={lat}&lon={lon}
```

| Parameter | Typ    | Beschreibung |
|-----------|--------|--------------|
| `lat`     | number | Breitengrad, wird auf zwei Nachkommastellen gerundet |
| `lon`     | number | Längengrad, wird auf zwei Nachkommastellen gerundet |

**Antwort (200):**
```json
{
  "fetchedAt": 1797000000000,
  "cams": [
    { "id": "1234567890", "title": "Beispielort", "lat": 48.14, "lon": 11.58,
      "updatedAt": "2026-12-18T09:40:00.000Z",
      "image": "https://imgproxy.windy.com/...jpg", "w": 400, "h": 224,
      "url": "https://www.windy.com/webcams/1234567890" }
  ]
}
```

Die Function liefert nur diese reduzierten, typgeprüften Felder (höchstens 50 Kameras, nur aktive). Bilder werden nur von `imgproxy.windy.com` zugelassen, Links nur auf `windy.com` und `www.windy.com`; andere Werte werden verworfen.

**Fehlerfälle:**

| HTTP | `error`                | Bedeutung |
|------|------------------------|-----------|
| 403  | –                      | `Origin` nicht in der Herkunftsliste (einundzwanzig `skycheck-<cc>.netlify.app`, Alt-Adresse, localhost); Windy wird nicht gefragt |
| 429  | `rate_limited`         | Windy meldet Überschreitung der Abfragegrenze |
| 502  | `upstream_unavailable` | Windy nicht erreichbar, Zeitüberschreitung (8 s) oder unbrauchbare Antwort |
| 503  | `not_configured`       | `WINDY_WEBCAMS_KEY` fehlt auf dieser Netlify-Seite |

**Zwischenspeicher:** `Cache-Control: public, max-age=60`, `Vary: Origin`.

**Grenzen:** Aufrufe ohne `Origin` (z. B. Kommandozeile) lassen sich nicht abwehren; Netlify-Vorschau-Adressen stehen nicht in der Herkunftsliste und bekommen keine Webcams.

---

## 14. Isländische Kurzzeit-Sperrungen — `notam-is` (SkyCheck-Netlify-Function)

**Zweck:** Kurzzeit-Sperrungen für Island (z. B. bei Vulkanausbrüchen) als Live-Proxy für den GeoServer der Samgöngustofa. Wie `notam-ro` wird die Function **bei jeder Zonenabfrage in Island automatisch** aufgerufen (`LIVE_NOTAM.is` mit `auto: true`). Diese Gebiete sind nicht im Snapshot enthalten.

**Upstream:** `https://gis.natt.is/geoserver/wfs`, WFS-Ebene `samgongustofa:skyndilokanir_dronar` (GeoJSON, `srsName=EPSG:4326`). Karte der Behörde: `https://kort.gis.is/mapview/?app=dronar`.

**Basis-URL:** `/.netlify/functions/notam-is` (Same-Origin)

**Kein API-Key erforderlich · keine Parameter.** Der Upstream-Abruf hat einen Timeout von 8 s. Erfolgreiche Antworten werden 300 s gecacht (`Cache-Control: public, max-age=300`). Eine leere Liste ist eine gültige Antwort; am 2026-12-21 war die Ebene leer.

**Ampel (in der App):** Ein Gebiet ist rot, solange sein Zeitfenster läuft; ein Start in mehr als 24 Stunden macht es inaktiv, abgelaufene entfallen; ein Enddatum ohne Uhrzeit gilt bis zum Tagesende (UTC). Scheitert der Abruf, zeigt die App mindestens Gelb („nicht prüfbar“) statt Grün.

**Fehlercodes:** Fehler kommen als **HTTP 502** mit `Cache-Control: no-store` und JSON `{ "error": "…" }`.

---

## 15. Adresssuche — `geocode` (SkyCheck-Netlify-Function)

**Zweck:** Eine gemeinsame Adresssuche für Tippvorschläge, die Suche beim Klick auf „Prüfen“ und die Rückwärtssuche (Kartenklick, Standort-Knopf). Die Function fragt Photon, bei „search“ und „reverse“ mit Nominatim als Ausweichdienst, und liefert beide Quellen in einem einheitlichen Trefferformat. Die App ruft sie same-origin auf; ist sie nicht erreichbar, nutzt der Browser die direkte Kette aus Abschnitt 1 (Rückfall).

**Basis-URL:** `/.netlify/functions/geocode` (Same-Origin)

**Kein API-Key erforderlich · kostenlos · Antwort im JSON-Format**

### Endpunkt

```
GET /.netlify/functions/geocode?q={text}&mode={suggest|search}&country={cc}&lang={xx}
GET /.netlify/functions/geocode?mode=reverse&lat={lat}&lon={lon}&country={cc}&lang={xx}
```

| Parameter | Pflicht | Beschreibung |
|-----------|---------|--------------|
| `q` | ja bei `suggest` und `search` | Suchtext, 3–200 Zeichen |
| `mode` | nein | `suggest` (Standard), `search` oder `reverse`; `lat` und `lon` ohne `q` und ohne `mode` gelten als `reverse` |
| `country` | ja | einer der einundzwanzig Ländercodes (`de`, `fr`, `at`, `ch`, `es`, `dk`, `ie`, `nl`, `pt`, `lu`, `no`, `ee`, `se`, `be`, `ro`, `fi`, `li`, `is`, `bg`, `si`, `sk`); bestimmt Begrenzungsrahmen und Länderfilter |
| `lang` | nein | `de`, `en`, `fr`, `es`, `pl`, sonst `en`; Photon bekommt nur `de`, `en`, `fr` (sonst `en`), Nominatim bekommt die Sprache als `accept-language` |
| `lat`, `lon` | ja bei `reverse` | Koordinaten |

### Verhalten je Modus

| Modus | Dienste | Zeitlimit |
|-------|---------|-----------|
| `suggest` | nur Photon (`limit=8`, `bbox` und Länderfilter des Landes); nie Nominatim, weil dessen Nutzungsregeln Tippvorschläge verbieten | 3500 ms |
| `search` | Photon; scheitert es oder liefert es null Treffer, Nominatim (`format=jsonv2&addressdetails=1&limit=5`, `countrycodes`, `accept-language`) mit Wort-Rückbau (bis zu zwei weitere Anfragen ohne das jeweils letzte Wort, 1100 ms Abstand) | Gesamtbudget 8500 ms |
| `reverse` | Photon `/reverse`, bei Ausfall Nominatim `/reverse` | – |

Die Nominatim-Drossel hält je Function-Instanz mindestens 1100 ms zwischen zwei Anfragen ein. Der User-Agent lautet `SkyCheck (+https://skycheck-de.netlify.app)`; der Suchtext wird nicht protokolliert.

### Antwort (HTTP 200)

Schematisches Beispiel (Werte zur Veranschaulichung):

```json
{
  "provider": "photon",
  "results": [
    { "name": "Marienplatz 8", "detail": "Altstadt-Lehel", "postal": "80331",
      "lat": 48.1374, "lon": 11.5755, "kind": "house", "cc": "de",
      "hint": "Bayern", "city": "München", "region": "Bayern" }
  ],
  "tried": ["photon"]
}
```

| Feld | Beschreibung |
|------|--------------|
| `provider` | `photon` oder `nominatim`: der Dienst, der die Treffer geliefert hat |
| `results` | höchstens 5 Treffer; eine leere Liste ist eine gültige Antwort („nichts gefunden“) |
| `tried` | die befragten Dienste in der Reihenfolge der Abfrage |
| Trefferfelder | `name`, `detail`, `postal`, `lat`, `lon`, `kind` (`house`, `street`, `place`, `poi`, `other`), `cc`, `hint`, `city`, `region`; Textfelder sind typgeprüft und auf 120 Zeichen gekappt |

Die Abbildung von Photon- und Nominatim-Antworten auf dieses Format (`photonToHit`, `nominatimToHit`, `markAmbiguous`, `hitDisplayName`) steht im Block zwischen `/* [GEOCODE-MAP] */` und `/* [/GEOCODE-MAP] */`; er ist in `netlify/functions/geocode.js` und `skycheck.html` wortgleich, ein Test vergleicht beide Zeichen für Zeichen. `markAmbiguous` versieht gleichnamige Treffer mit einem Abzeichen (Region, sonst Kreis, sonst Postleitzahl, sonst Ortsteil).

### Caching

| Antwort | `Cache-Control` |
|---------|-----------------|
| Treffer | `public, max-age=3600` |
| leere Liste | `public, max-age=300` |
| `reverse` | `public, max-age=86400` |
| Fehler | `no-store` |

Alle Antworten tragen `Vary: Origin`; ein CDN-Cache-Header wird nicht gesetzt.

### Fehlercodes

| HTTP | `error` | Bedeutung |
|------|---------|-----------|
| 400 | `bad_query` | `q` fehlt oder ist kürzer als 3 oder länger als 200 Zeichen |
| 400 | `bad_country` | `country` fehlt oder ist unbekannt |
| 400 | `bad_mode` | unbekannter `mode` |
| 400 | `bad_coords` | `lat` oder `lon` fehlt oder ist ungültig |
| 403 | `forbidden_origin` | fremde `Origin` (Herkunftsliste aus `webcams.js`, die dafür `COUNTRIES` und `originAllowed` exportiert); die Prüfung läuft, bevor ein Dienst gefragt wird |
| 502 | `upstream_unavailable` | alle befragten Dienste ausgefallen (mit `tried`); auch wenn Photon null Treffer liefert und Nominatim gestört ist, und bei `suggest`, wenn Photon ausfällt |

Fehler kommen als JSON `{ "error": "…" }` mit `Cache-Control: no-store`.

---

## Gesamtübersicht

| Dienst          | URL-Basis                              | CORS | Auth | Limit     |
|-----------------|----------------------------------------|------|------|-----------|
| geocode (alle Länder) | `/.netlify/functions/geocode` | ✅   | –    | eigene Function; fragt Photon und Nominatim |
| Photon (Komoot) | `photon.komoot.io` (über `geocode`, direkt nur als Rückfall) | ✅   | –    | Fair Use  |
| Nominatim (OSM) | `nominatim.openstreetmap.org` (Ausweichdienst, über `geocode`; nie für Tippvorschläge) | ✅ | – | max. 1 Anfrage/s |
| Open-Meteo Ortssuche | `geocoding-api.open-meteo.com/v1/search` (Ortsmitten, seit v26.12.119.0) | ✅ | – | Fair Use |
| DWD BrightSky   | `api.brightsky.dev/weather`            | ✅   | –    | kostenlos |
| GFZ Potsdam Kp  | `kp.gfz.de/app/json/`                  | ❌   | –    | kostenlos |
| NOAA SWPC       | `services.swpc.noaa.gov`               | ✅   | –    | kostenlos |
| adsb.lol / adsb.fi | `api.adsb.lol/v2/point`, `opendata.adsb.fi/api/v3` — über die Function `/.netlify/functions/adsb` | ✅ (über die Function) | – | kostenlos; Function mit 8,5 s Budget, 3 s Cache |
| Windy Webcams   | `api.windy.com/webcams/api/v3/webcams` — über die Function `/.netlify/functions/webcams` (Schlüssel `WINDY_WEBCAMS_KEY` nur bei `skycheck-de`) | ✅ (über die Function) | API-Schlüssel | Gratis-Stufe: 300 Anfragen/60 s; Function mit 8 s Timeout, 60 s Cache, Herkunftsliste |
| DiPUL WMS       | `uas-betrieb.de/geoservices/dipul/wms` | ✅   | –    | kostenlos |
| OSM-Kacheln     | `{s}.tile.openstreetmap.org`           | ✅   | –    | Fair Use (Tile Usage Policy) |
| Esri Satellit   | `server.arcgisonline.com`              | ✅   | –    | kostenlos (Attribution) |
| AWC (METAR/TAF) | `aviationweather.gov/api/data` — über die Function `/.netlify/functions/awc` | ✅ (über die Function) | – | kostenlos; Function mit 10 s Timeout, 90 s Cache |
| Open-Meteo Höhe | `api.open-meteo.com/v1/elevation`      | ✅   | –    | kostenlos |
| Terrain-Kacheln (AWS) | `s3.amazonaws.com/elevation-tiles-prod/terrarium` | ✅   | –    | kostenlos |
| DiPUL WFS       | `uas-betrieb.de/geoservices/dipul/wfs` | ✅   | –    | kostenlos |
| zones-ed269 (LU/NO/EE/SE/BE/NL/RO/FI/IS/BG/SI/SK) | `/.netlify/functions/zones-ed269` | ✅   | –    | eigene Function |
| notam-no (NO)  | `/.netlify/functions/notam-no`         | ✅   | –    | eigene Function, nur auf Klick |
| notam-se (SE)  | `/.netlify/functions/notam-se`         | ✅   | –    | eigene Function, nur auf Klick |
| notam-be (BE)  | `/.netlify/functions/notam-be`         | ✅   | –    | eigene Function, nur auf Klick |
| notam-ro (RO)  | `/.netlify/functions/notam-ro`         | ✅   | –    | eigene Function, bei jeder Zonenabfrage in Rumänien automatisch |
| ROMATSA (RO)   | `flightplan.romatsa.ro/init/drones` (Zonendatei, nur Workflow) und `flightplan.romatsa.ro/init/geoserver/ows` (WFS, nur über `notam-ro`) | – | – | keine Nachnutzungslizenz genannt |
| notam-is (IS)  | `/.netlify/functions/notam-is`         | ✅   | –    | eigene Function, bei jeder Zonenabfrage in Island automatisch |
| Samgöngustofa (IS) | `gis.natt.is/geoserver/wfs` (Ebenen `samgongustofa:dronemap_ice_geom` nur Wochen-Workflow, `samgongustofa:skyndilokanir_dronar` nur über `notam-is`) | – | – | keine Nachnutzungslizenz genannt |
| CAA Bulgarien (BG) | `uas.caa.bg/geoserver/caa-uas/wfs` (Ebenen `caa-uas:VGeoCAAZonesPublic`, `caa-uas:VGeoBULATSAZonesPublic`; nur Wochen-Workflow) | – | – | keine Nachnutzungslizenz genannt; Kontaktfelder werden nicht übernommen |
| CAA Slovenia (SI) | `services6.arcgis.com/1F2lR3M9nMUYDj5l` (öffentliche ArcGIS-FeatureServer-Ebenen der Webmap „UAS GEO ZONES - May 2026“; nur Wochen-Workflow) | – | – | keine Nachnutzungslizenz genannt; Kontaktfelder werden nicht übernommen |
| Dopravný úrad (SK) | `letectvo.nsat.sk/bezpilotne-letectvo/zemepisne-oblasti-uas/` (Seite mit ZIP, darin eine KML-Datei; nur Wochen-Workflow) | – | – | keine Nachnutzungslizenz genannt |
| BAZL (CH/LI) | `api3.geo.admin.ch` (Identify) und `wms.geo.admin.ch` (Overlay), Layer `ch.bazl.einschraenkungen-drohnen`; Liechtenstein nutzt denselben Dienst | ✅ | – | kostenlos |
| Traficom (FI) | `eservices.traficom.fi/Ilmatilasovellus/api/uas-reservations/json` (nur Wochen-Workflow) | – | – | keine Lizenz vom Herausgeber genannt; Snapshot bis zu 7 Tage alt möglich |
| LFV GeoServer (SE) | `daim.lfv.se/geoserver/wfs` (nur über `notam-se` und den Wochen-Workflow), Zonendatei `dronechart.lfv.se/data/uas_zones_ED318.json` (nur Workflow) | ❌ | – | CC BY 4.0; Referenzkarte `dronechart.lfv.se` |
| Droneguide (BE) | `map.droneguide.be/ows` (WFS; nur über `notam-be` und den Wochen-Workflow) | ❌ | – | Lizenz vom Herausgeber nicht angegeben; immer mit `cql_filter` |
| geo.admin.ch (CH) | `api3.geo.admin.ch/rest/services/all/MapServer/identify` (Punktabfrage), `wms.geo.admin.ch` (Karten-Overlay) | ✅ | – | kostenlos |
| ENAIRE servAIS (ES) | `servais.enaire.es/insignia/…/SRV_UAS_ZG_V0/MapServer` (Identify + WMS) | ✅ | – | kostenlos |
| EASA Common Repository (DK/IE/PT/ES-EASA) | `services-eu1.arcgis.com` (ArcGIS FeatureServer) | ✅ | – | kostenlos |
| DFS UTM Wetter | `utm-service.dfs.de/api/weather/v1/weather` (POST, Höhenwetter; Best-Effort) | ✅ (direkter Browser-Aufruf) | – | kostenlos |
| zones-fr (FR)  | `/.netlify/functions/zones-fr`         | ✅   | –    | eigene Function |
| zones-at (AT)  | `/.netlify/functions/zones-at`         | ✅   | –    | eigene Function |

---

## Proxy-Lösung für GFZ (CORS-Problem)

Da `kp.gfz.de` keinen `Access-Control-Allow-Origin`-Header sendet, ist ein serverseitiger Proxy nötig. Empfohlene Lösungen nach Zuverlässigkeit:

1. **Eigene Netlify/Vercel/Cloudflare Function** — zuverlässigste Lösung, kein Drittanbieter
2. **Node.js / Python Backend** — direkter Abruf server-seitig möglich
3. **allorigins.win** (`https://api.allorigins.win/raw?url=…`) — kostenloser CORS-Proxy, instabil
4. **corsproxy.io** (`https://corsproxy.io/?…`) — nur auf localhost, blockiert auf Produktions-Domains

---

*Dokumentation erstellt aus SkyCheck v26.12.127.0 · Dezember 2026*
