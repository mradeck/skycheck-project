# Geocoding-Umbau (v26.12.126.0) — Entwurf

Stand: 2026-12-21. Auftrag des Nutzers: „die jetzige Variante ist viel zu primitiv und genügt maximal als hinterer fallback“; gewählt wurde **Weg B: eigene Function** (wie Hoverpoint), mit der Browser-Kette als Rückfall.

## Absicht

Die Adresssuche soll Treffer so aufbereiten, dass man die richtige Adresse sicher erkennt (Straße, Hausnummer, Postleitzahl, Ortsteil, Region), gleichnamige Orte unterscheiden kann und sieht, welcher Dienst geliefert hat. Sie soll auch dann Tippvorschläge liefern, wenn Photon aus dem Netz des Nutzers nicht erreichbar ist (so geschehen im Oktober 2026).

## Ausgangslage (gemessen 2026-12-21)

- Heute: `geocodePhoton` (Tippvorschläge und Suche) → bei Photon-Ausfall nur in `doCheck` `geocodeNominatim` (mit Wort-Rückbau) → sonst Auswahlliste `showRescue` (Open-Meteo-Ortsmitten, gemerkte Ortsmitten, Verlauf). `reverseGeocode` nur Photon.
- Photon liefert `name`, `street`, `housenumber`, `postcode`, `district`, `city`, `county`, `state`, `country`, `countrycode`, `type`, `osm_key`, `osm_value`. Die App nutzt davon nur `name`, `city|town`, `state`.
- Photon `lang`: `de`, `en`, `fr` antworten; `it` → 400. `es`/`pl` gelten als nicht unterstützt.
- Photon, Nominatim und Open-Meteo senden `Access-Control-Allow-Origin: *`. JSONP ist unnötig.
- Nominatim-Nutzungsregeln: keine Tippvorschläge (Autocomplete), höchstens 1 Anfrage je Sekunde, aussagekräftiger User-Agent.
- Photon wackelt weiterhin (einzelne 503 im Test).

## Ziele

1. Einheitliches, reiches Trefferformat aus allen Diensten.
2. Tippvorschläge und Suche laufen zuerst über eine eigene Netlify Function (Server fragt Photon, bei Suche zusätzlich Nominatim).
3. Fällt die Function aus, läuft die Kette direkt im Browser (Photon → bei Suche Nominatim → Auswahlliste mit Open-Meteo), mit demselben Trefferformat.
4. Gleichnamige Treffer werden gekennzeichnet und unterscheidbar gemacht.
5. Die Vorschlagsliste nennt den liefernden Dienst.
6. Rückwärtssuche (Kartenklick, Standort-Knopf) bekommt denselben Weg und damit erstmals einen Ausweichdienst.

## Nicht-Ziele

- Kein dritter Dienst mit Schlüssel (geocode.maps.co), kein eigener Photon-/Nominatim-Server.
- Kein Umbau von `showRescue`, `detectPlaces`, `learnCenter`, Verlauf (nur Anpassung an das neue Format, wo nötig).
- Keine Tippvorschläge über Nominatim, auch nicht über die Function.

## Anti-Ziele

- Die Suche darf durch den Umbau nie langsamer hängen als heute (Zeitlimits unten) und nie ohne Ergebnisweg enden.
- Kein offener Geocoding-Proxy für fremde Seiten.

## Trefferformat (Function und Browser-Kette identisch)

```
{ name, detail, postal, lat, lon, kind, cc, hint, city, region }
```

- `name`: Hauptzeile. Adresse ohne Eigennamen: `Straße Hausnummer`. Objekt mit Eigennamen (POI): der Name. Ort: Ortsname.
- `detail`: Teile mit ` · ` verbunden, ohne Wiederholung von `name` und ohne Dubletten: bei POI zuerst `Straße Hausnummer`; dann Ortsteil (`district`), Ort (`city|town|village`), Region (`state`); das Land nur, wenn `cc` nicht das aktive Land ist.
- `postal`: `Straße Hausnummer, PLZ Ort` (nur vorhandene Teile; leer, wenn weder Straße noch PLZ vorhanden).
- `kind`: `house` | `street` | `place` | `poi` | `other` (aus Photon `type`/`osm_key`; Nominatim aus `addresstype`/`category`).
- `cc`: Ländercode in Großbuchstaben oder `''`.
- `hint`: nur bei Mehrdeutigkeit gesetzt (siehe unten), sonst `''`.
- `city`: Ort (`city|town|village|municipality`), sonst `''`. `region`: Region (`state`), sonst `''`.
- `lat`, `lon`: endliche Zahlen; Treffer ohne solche entfallen.
- Alle Textfelder sind Zeichenketten, auf 120 Zeichen gekappt; die Function liefert nur diese Felder.

**Mehrdeutigkeit:** Haben zwei oder mehr Treffer einer Antwort denselben `name` (ohne Groß-/Kleinschreibung und Akzente) und gleiche `kind`-Klasse, bekommt jeder als `hint` das erste Merkmal, das ihn von den anderen unterscheidet, in dieser Reihenfolge: Region (`state`), Kreis (`county`), PLZ, Ortsteil. Unterscheidet nichts, bleibt `hint` leer. Treffer, die in `name`, `detail` und auf 3 Nachkommastellen gerundeten Koordinaten übereinstimmen, werden zu einem zusammengefasst.

**Anzeigename** (für Suchfeld, Verlauf, `S.name`, `learnCenter`): `name`, `city`, `region`, ohne leere Teile und ohne Dubletten (bei `kind: 'place'` mit `name` = `city` also „München, Bayern“). Das ist wieder das alte Format (Name, Ort, Region); `learnCenter` bekommt damit die Stadt als zweiten Teil.

## Function `netlify/functions/geocode.js`

Aufruf same-origin: `/.netlify/functions/geocode`

| Parameter | Bedeutung |
|---|---|
| `q` | Suchtext, 3 bis 200 Zeichen (nach `trim`), sonst 400 `bad_query` |
| `mode` | `suggest` (Standard) oder `search` |
| `country` | einer der neunzehn Ländercodes der App, sonst 400 `bad_country` |
| `lang` | `de`, `en`, `fr`, `es`, `pl`; andere Werte → `en` |
| `lat`, `lon` | statt `q`: Rückwärtssuche (`mode=reverse`); endliche Zahlen in gültigem Bereich, sonst 400 `bad_coords` |

Ablauf:
- **suggest:** eine Photon-Anfrage (`limit=8`, `bbox` und Länderfilter des Landes wie heute im Client, `lang` nur `de|en|fr`, sonst `en`), Zeitlimit 3500 ms. Kein Nominatim.
- **search:** Photon wie oben. Scheitert Photon (Netz, Zeitlimit, Nicht-2xx, unlesbar) **oder** liefert es null Treffer, folgt Nominatim (`format=jsonv2&addressdetails=1&limit=5`, `countrycodes`, `accept-language`) mit dem heutigen Wort-Rückbau (bis zu zwei weitere Anfragen ohne das letzte Wort, 1100 ms Abstand, weggelassene Wörter müssen als Wortanfang im Treffer vorkommen), solange das Gesamtbudget von 8500 ms reicht.
- **reverse:** Photon `/reverse`, Zeitlimit 3500 ms; scheitert es, Nominatim `/reverse` (`format=jsonv2&addressdetails=1&zoom=18`). Ergebnis: ein Treffer im Trefferformat oder leere Liste.
- Länder-Tabellen (`bbox`, Ländercode) stehen in der Function als eigene Tabelle; ein Test prüft, dass sie mit `COUNTRY_BBOX`/`COUNTRY_CC` in `skycheck.html` übereinstimmt.
- Nominatim-Drossel: je Function-Instanz mindestens 1100 ms zwischen zwei Nominatim-Anfragen (Modul-Variable); User-Agent `SkyCheck (+https://skycheck-de.netlify.app)`.

Antwort 200: `{ provider: 'photon' | 'nominatim', results: [...], tried: ['photon', 'nominatim'?] }` (höchstens 5 Treffer, im Länderfilter wie heute: nur wenn der Filter nichts übrig ließe, ungefiltert).
- `Cache-Control: public, max-age=3600` für `suggest`/`search` mit Treffern, `max-age=300` bei leerer Liste, `reverse` `max-age=86400`. Ob zusätzlich ein Netlify-CDN-Cache-Header sinnvoll ist, klärt der Umsetzer anhand der aktuellen Netlify-Doku (Entscheidung des Umsetzers, im Bericht nennen).
- Alle befragten Dienste ausgefallen: 502 `{ error: 'upstream_unavailable', tried }`, `no-store`. Das gilt bei `search` auch, wenn Photon leer antwortet und Nominatim gestört ist (`tried: ['photon','nominatim']`); nur ein sauber leeres Nominatim ergibt 200 mit leerer Liste.
- Herkunftsschutz wie `webcams.js`: Ist eine `Origin`-Kopfzeile vorhanden und gehört sie nicht zu den neunzehn `skycheck-<cc>.netlify.app`, der Alt-Adresse oder localhost → 403 `forbidden_origin`, bevor ein Dienst gefragt wird. Kein `Access-Control-Allow-Origin` (nur same-origin).
- Keine Protokollierung des Suchtexts.

## Client (`skycheck.html`)

- Neu `GEOCODE_URL = '/.netlify/functions/geocode'`, `GEOCODE_FN_TIMEOUT_MS = 9500` für `search`, `4500` für `suggest` und `reverse`.
- Neu `geocodeViaFunction(q, mode)` → `{ provider, results }`; wirft bei Netzfehler, Nicht-2xx oder falscher Form (`results` keine Liste).
- `geocode(q, { fallback })` bekommt die Reihenfolge: Function → bei Fehler direkte Kette (`geocodePhoton`; bei `fallback: true` danach `geocodeNominatim`, auch bei null Photon-Treffern). Hat die Function Nominatim schon versucht (502 mit `tried`), fragt die direkte Kette nur noch Photon. Tippvorschläge fragen Nominatim nie. Liefert `{ provider, via: 'function' | 'direct', results }`. Eine Function-Antwort mit leerer Liste ist ein gültiges „nichts gefunden“ (keine zweite Runde direkt).
- **Gesamtfrist** `GEOCODE_TOTAL_MS = 15000` ab Beginn von `geocode(q, { fallback: true })`: danach wird kein weiterer Dienst begonnen, die laufende Anfrage bricht ab, `geocode` wirft, `doCheck` zeigt `showRescue(q, 'down')`.
- **Robustheit der Function-Antwort:** Textfelder nur als Zeichenketten (sonst `''`), auf 120 Zeichen gekappt; `lat` in [-90, 90], `lon` in [-180, 180], sonst entfällt der Treffer.
- `geocodePhoton` und `nominatimSearch` bilden auf das Trefferformat ab (gemeinsame reine Funktionen `photonToHit(properties, coords, activeCc)`, `nominatimToHit(item, activeCc)`, `markAmbiguous(hits)`, `hitDisplayName(hit)`; dieselbe Logik wie in der Function — die Function enthält eine eigene Kopie, ein Test vergleicht beide an gemeinsamen Beispielen).
- `reverseGeocode`: Function → direkt Photon → Koordinaten als Text (wie heute). Koordinaten werden auf 5 Nachkommastellen gerundet; ein kleiner Speicher (höchstens 50 Einträge, Schlüssel gerundeter Punkt + Sprache) hält nur erfolgreiche Treffer.
- Tippvorschläge: Entprellung 380 ms und Sequenz-Guard bleiben (der Zähler zählt auch beim Kürzen unter 3 Zeichen); zusätzlich bricht eine neue Eingabe die laufende Abfrage ab (`AbortController`). Eine abgebrochene Abfrage zeigt keinen Fehlerhinweis.
- Vorschlagszeile: `<strong>name</strong>` und darunter klein `detail`; ist `hint` gesetzt, ein Abzeichen mit dem Text aus `hint` (die Erklärung `geoAmbiguous` als visuell versteckter Zusatztext); `postal` als `title` der Zeile. Alle Fremdtexte maskiert (`escapeHtml`). `data-name` = Anzeigename.
- Fußzeile der Vorschlagsliste (nicht anklickbar, `.sug-src`): „Quelle: Photon“ bzw. „Ausweichdienst: Nominatim“; bei `via: 'direct'` der Zusatz „(direkt)“. Neue i18n-Keys in fünf Sprachen: `geoSrc` (Funktion des Dienstnamens), `geoSrcFallback`, `geoSrcDirect`, `geoAmbiguous` (Text für `aria-label` des Abzeichens, z. B. „mehrere Orte dieses Namens“).
- `doCheck` nutzt den ersten Treffer und `hitDisplayName`; hat der erste Treffer einen `hint` und gibt es mindestens zwei Treffer, zeigt es stattdessen die Treffer in der Vorschlagsliste (wie beim Tippen, mit Fußzeile), blendet die Sanduhr aus und wartet auf die Auswahl; leere Liste → `showRescue(q, 'notFound')`, Ausfall aller Wege → `showRescue(q, 'down')` (unverändert).
- Quellen-Chips unverändert (Photon, Nominatim). Datenschutz-Abschnitt: ein Satz, dass der Suchtext über die SkyCheck-Function bei Netlify an Photon bzw. Nominatim geht (5 Sprachen, falls der Abschnitt übersetzt ist; sonst wie der Abschnitt heute).
- CSP bleibt unverändert (`photon.komoot.io`, `nominatim.openstreetmap.org`, `geocoding-api.open-meteo.com` bleiben für die direkte Kette erlaubt).

## Ansätze

- **A — nur im Browser:** reiches Format und Kennzeichnung, aber keine Hilfe, wenn Photon aus dem Netz des Nutzers nicht erreichbar ist. Verworfen als alleiniger Weg, bleibt als Rückfall erhalten.
- **B — eigene Function mit Browser-Rückfall (gewählt vom Nutzer):** Server fragt die Dienste, Zwischenspeicher, einheitliche Aufbereitung; kostet Function-Aufrufe und schickt den Suchtext über Netlify.
- **C — eigener Geocoder-Server:** unabhängig, aber Betrieb und Kosten; nicht Teil dieses Umbaus.

## Tests

- Neu `tests/geocode.test.mjs` (Function): Parameterprüfung (400er), Herkunftsschutz (403 vor jedem Abruf), `suggest` fragt nie Nominatim, `search` fällt bei Photon-Ausfall und bei null Treffern auf Nominatim, Wort-Rückbau, Zeitbudget, 502 bei Totalausfall, Cache-Kopfzeilen, Trefferformat (Haus, Straße, POI, Ort), Mehrdeutigkeit (Region, Kreis, PLZ; nichts unterscheidet), Dubletten, Länderfilter, `lang`-Abbildung, `reverse` mit Ausweichdienst, Kappung auf 120 Zeichen, keine Fremdfelder.
- `tests/client-geocode.test.mjs`: Reihenfolge Function → direkt; leere Function-Antwort löst keine direkte Runde aus; `fallback` nur in `doCheck`; Vorschlagszeile maskiert Fremdtext; Abzeichen bei `hint`; Quellen-Fußzeile; Abbruch der laufenden Abfrage; `reverseGeocode`-Kette; Gleichheit der Abbildung Client/Function an gemeinsamen Beispielen; Länder-Tabellen stimmen überein.
- Bestehende 751 Tests bleiben grün; JS-Syntaxcheck „3 Blöcke, 0 Fehler“.
- Sichtprüfung im Browser: schmales Handy (360–375 px), breites Handy, Desktop, hell und dunkel: Vorschlagsliste mit zweizeiligen Treffern, Abzeichen, Fußzeile, ohne seitlichen Überlauf.

## Bekannte Grenzen (gehören in die Doku)

- Tippvorschläge hängen weiter an Photon; fällt Photon auch für den Server aus, gibt es beim Tippen nur den Hinweis und Ortsmitten (wie heute).
- Alle Nutzer teilen sich über die Function eine Absenderadresse bei Photon und Nominatim; drosselt ein Dienst diese, greift die direkte Kette nur, wenn die Function einen Fehler meldet.
- Die Nominatim-Drossel gilt je Function-Instanz, nicht global.
- Jede Tippsuche ist ein Function-Aufruf (Kontingent der Netlify-Gratis-Stufe).
- Photon kennt nur `de`, `en`, `fr`; Spanisch und Polnisch bekommen englische Ortsnamen.
- Lokale Vorschau ohne Functions nutzt die direkte Kette.

## Dem Umsetzer überlassen

Interner Aufbau der Function, genaue CSS-Werte der zweizeiligen Vorschlagszeile (im Stil der vorhandenen `.sug-item`), Übersetzungen fr/es/pl, CDN-Cache-Kopfzeile.

## Release

Branch `feature/v126-geocoding`; Version 26.12.126.0 (neuer Funktionsstand); Push nur auf Ansage des Nutzers.
