# Webcam-Ebene in der Karte (Windy) — Entwurf

Datum: 2026-12-17 · Zielversion: v26.12.121.0 · Branch: `feature/v121-webcam-ebene`

## Absicht

Der Nutzer will beim Flugcheck **das aktuelle Wetter und die Sicht vor Ort sehen**. Die Wetterkarten
der App liefern Messwerte und Vorhersagen; ein Kamerabild aus der Nähe zeigt zusätzlich, wie es
gerade wirklich aussieht (Nebel, tiefe Wolken, Schnee). Dafür bekommt die Karte einen Knopf
„Webcams“, der Kameras im Umkreis des geprüften Punkts als klickbare Icons einblendet. Ein Klick
zeigt das aktuelle Bild in der Karte.

Quelle ist die Webcam-Schnittstelle von Windy (Gratis-Stufe). Sie erlaubt die Einbindung in fremde
Anwendungen ausdrücklich, verlangt aber einen geheimen Zugangsschlüssel und untersagt Massenabruf
und Weitergabe der Daten.

## Ziele

- Ein Knopf „Webcams“ in der Kartenleiste, in allen vierzehn Länder-Varianten.
- Icons für die Kameras im Umkreis von 30 km um den geprüften Punkt.
- Klick auf ein Icon: Popup mit Name, aktuellem Vorschaubild, Alter des Bildes und Link zu Windy.
- Funktioniert in der normalen Karte und im Karten-Vollbild, auf Handy und Desktop.
- Ein Ausfall der Webcam-Daten stört den übrigen Check nicht.

## Nicht-Ziele

- Kein gespeicherter Bestand aller Kamerastandorte (Windy untersagt Massenabruf und Weitergabe).
- Keine Webcam-Karte im Ergebnisbereich („nächste Webcam“), kein Zeitraffer-Player.
- Kein Einfluss auf die Ampel.
- Keine Kameras beim Verschieben der Karte nachladen; geladen wird nur um den geprüften Punkt.
- Keine Einbindung in die Flugzeug-Alarm-Ansicht.
- Keine zweite Quelle (foto-webcam.eu, bergfex).

## Was nicht passieren darf

- Der Zugangsschlüssel erscheint im Client, im Repository, in Logs oder in Fehlermeldungen.
- Die App fragt Windy ab, ohne dass der Nutzer den Knopf eingeschaltet hat.
- Das Kamerabild wirkt wie eine amtliche Sichtangabe.
- Fremddaten (Kameraname, Adressen) gelangen ungefiltert ins HTML.

## Randbedingungen

- Windy-Bedingungen (gelesen 2026-12-17): Gratis-Stufe ohne Entgelt; Bild-Links verfallen nach
  10 Minuten (Doku) bzw. 15 Minuten (Preisseite) — die App rechnet mit 10; Bildgröße begrenzt;
  kein fortlaufendes Abfragen vieler Kameras, keine intensive automatische Nutzung, keine
  Weitergabe der Inhalte, Schlüssel nicht veröffentlichen, Bilder nicht größer als geliefert zeigen.
- Der Schlüssel wird als Kopfzeile `x-windy-api-key` gesendet.
- Die App ist eine einzelne Datei `skycheck.html`; Fremddienste mit Schlüssel laufen über Netlify
  Functions. Die Sicherheitsregeln der Seite (CSP in `netlify.toml`) lassen nur genannte Hosts zu.
- Es gibt vierzehn Netlify-Seiten aus demselben Repository.
- Jede Änderung an `skycheck.html` hebt die Version; Texte in fünf Sprachen (DE/EN/FR/ES/PL).

## Wege

| Weg | Was passiert | Abwägung |
|---|---|---|
| **A – Icon mit Vorschaubild im Popup** (gewählt) | Klick zeigt Bild, Alter und Link in der Karte | erfüllt den Zweck in der App; Windy wird nur auf Knopfdruck gefragt; Bild klein, Link kurzlebig |
| B – wie A, dazu „nächste Webcam“ als Ergebniskarte | Bild erscheint bei jedem Check | Sicht steht neben den Wetterwerten; aber jede Prüfung fragt Windy ab, nah an der untersagten automatischen Nutzung |
| C – nur Icons mit Link | Klick öffnet Windy in neuem Tab | am einfachsten; man verlässt die App für jede Kamera |

Der Nutzer hat **Weg A** gewählt (2026-12-17). B kann später folgen, wenn klar ist, wie Windy mit
der Abfragemenge umgeht.

## Aufbau

### 1. Vorab: Schnittstelle mit dem echten Schlüssel prüfen

Die technische Beschreibung der Schnittstelle ist ohne Schlüssel nicht lesbar. Vor dem Bau wird mit
dem Schlüssel des Nutzers einmal geprüft und im Plan festgehalten:

- ob `GET https://api.windy.com/webcams/api/v3/webcams` eine Umkreis-Abfrage kennt (erwartet:
  `nearby=<lat>,<lon>,<km>`), sonst Abfrage über einen Kartenausschnitt (`bbox`);
- welche Felder die Antwort trägt (erwartet über `include=images,location,urls`: Kennung, Titel,
  Status, Zeitpunkt der letzten Aktualisierung, Koordinaten, Vorschaubild-Adresse, Windy-Seite);
- von welchem Host die Bilder kommen (für die CSP);
- ob die Antwort Angaben zu Abfragegrenzen trägt.

Weicht die Schnittstelle so ab, dass Umkreis oder Vorschaubild nicht möglich sind, geht die Frage
zurück an den Nutzer, bevor gebaut wird.

### 2. Function `netlify/functions/webcams.js`

- Aufruf: `/.netlify/functions/webcams?lat=<lat>&lon=<lon>`.
- Prüft `lat`/`lon` (Zahlen im gültigen Bereich), sonst 400.
- Rundet die Koordinaten auf zwei Nachkommastellen (rund 1 km). Das schont die Privatsphäre des
  Nutzers gegenüber Windy und lässt den Zwischenspeicher öfter greifen.
- Fragt Windy mit Umkreis 30 km und höchstens 50 Kameras, Zeitlimit 8 Sekunden.
- Schlüssel aus der Umgebungsvariable `WINDY_WEBCAMS_KEY`. Fehlt sie: 503 `not_configured`.
- Antwort, auf das Nötige reduziert und typgeprüft:
  `{ fetchedAt, cams: [{ id, title, lat, lon, updatedAt, image, url }] }`.
  Nur aktive Kameras mit Koordinaten und Bild-Adresse; `image` und `url` nur, wenn sie mit
  `https://` beginnen und der Host zu Windy gehört (Liste aus Schritt 1).
- `Cache-Control: public, max-age=60` und `Vary: Origin` — kurz, damit ein zwischengespeichertes
  Ergebnis noch lange gültige Bild-Links trägt, und nach Herkunft getrennt, damit die Antwort für
  eine Variante nicht an eine andere ausgeliefert wird. Fehler: `no-store`.
- Windy-Fehler, Zeitüberschreitung, unlesbare Antwort: 502 `upstream_unavailable`; Windy meldet
  „zu viele Anfragen“: 429 `rate_limited`. Der Schlüssel steht in keiner Antwort.
- Herkunftsprüfung: Erlaubt sind die vierzehn `skycheck-<cc>.netlify.app`, die Alt-Adresse und
  lokale Entwicklung (`localhost`, `127.0.0.1`); sie bekommen `Access-Control-Allow-Origin` mit
  ihrer eigenen Herkunft. Eine Anfrage mit anderer `Origin`-Kopfzeile wird mit 403 abgelehnt, bevor
  Windy gefragt wird. Vorschau-Adressen von Netlify bekommen bewusst keine Webcams. Grenze: Aufrufe
  ganz ohne `Origin` (etwa per Kommandozeile) lassen sich so nicht abwehren. Im Repository gibt es
  dafür noch kein Vorbild (`notam-no` erlaubt jede Herkunft, `adsb` keine fremde); die Liste ist neu.

### 3. Ein Schlüssel für vierzehn Seiten

Der Schlüssel liegt nur bei der Seite `skycheck-de`. Alle Varianten rufen die Function dort auf
(`https://skycheck-de.netlify.app/.netlify/functions/webcams`); auf `skycheck-de` selbst und lokal
wird sie same-origin aufgerufen. Dafür kommt `https://skycheck-de.netlify.app` in `connect-src`.
So trägt der Nutzer den Schlüssel einmal ein statt vierzehnmal. (Entscheidung des Entwurfs.)

### 4. Client

- Knopf „Webcams“ (i18n-Key `mapWebcams`), sichtbar in allen Ländern: auf dem Desktop in der
  Kartenleiste `#map-controls`, auf dem Handy im aufklappbaren Zusatzstreifen
  (`#mobile-radius-panel`) mit Kurzbeschriftung, weil die Ein-Zeilen-Leiste schon voll ist. Der
  Knopf hat einen eigenen Handler (wie der Höhengitter-Knopf, ohne `data-layer`), weil er Daten
  lädt. Er ist beim Seitenstart und nach jedem Neuaufbau der Karte (`initMap`, Zurück-Knopf,
  Quellenwechsel) aus; es gibt keine gespeicherte Einstellung, damit Windy nie ohne Klick gefragt
  wird.
- Einschalten lädt die Kameras um den aktuellen Prüfpunkt und zeichnet sie als Icons in eine eigene
  Ebene `S.layers.webcams`. Ein neuer Prüfpunkt bei eingeschalteter Ebene lädt neu; Ausschalten
  entfernt die Icons. Veraltete Antworten werden per Sequenzzähler verworfen.
- Popup beim Klick: Kameraname, Vorschaubild (nicht größer als geliefert, `referrerpolicy=
  "no-referrer"`), „Bild von vor … Minuten/Stunden“ aus `updatedAt`, Link „Bei Windy öffnen“
  (`target="_blank" rel="noopener"`), darunter klein: „Kamerabild, keine Sichtmessung“.
- Ist die geladene Liste nach ihrem `fetchedAt` älter als 6 Minuten, wird sie vor dem Öffnen des
  Popups neu geholt, damit der Bild-Link noch gilt. Dieser Abruf umgeht die Zwischenspeicher
  (`cache: 'no-store'` und ein Zeitstempel-Parameter). Lädt das Bild trotzdem nicht, zeigt das Popup „Bild nicht verfügbar“
  und den Link.
- Ist das Bild älter als 24 Stunden, steht das deutlich im Popup.
- Zustände als Hinweiszeile im Kartenpanel, mit eigenem gespeichertem Zustand, damit sie ein
  Neuzeichnen des Panels (`renderMapStatus`) übersteht: lädt · „Keine Webcam im Umkreis von
  30 km“ · „Webcams derzeit nicht verfügbar“ (502/503/429/Netzfehler/Zeitlimit 10 s).
- Quellenangabe „Webcams: Windy.com“ (mit Link) in der Leaflet-Attribution, solange die Ebene an
  ist, und als Chip in den Quellenlisten.
- Alle Fremdtexte laufen durch `escapeHtml`; Adressen werden vor der Verwendung erneut geprüft
  (https, Windy-Host).
- Neue i18n-Keys in fünf Sprachen: Knopf, Popup-Texte, Hinweise.
- Datenschutz-Abschnitt im Info-Fenster: ein Satz, dass bei eingeschalteter Webcam-Ebene der
  gerundete Standort an Windy geht und der Browser die Vorschaubilder direkt von Windy lädt.
- Versionssprung in `skycheck.html` (`APP_VER`) und im Cache-Namen von `sw.js`.

### 5. Sicherheitsregeln (`netlify.toml`)

- `img-src`: der Windy-Bildhost aus Schritt 1.
- `connect-src`: `https://skycheck-de.netlify.app`.

### 6. Tests

- `tests/webcams.test.mjs`: Parameterprüfung, fehlender Schlüssel (503), Windy-Fehler (502),
  „zu viele Anfragen“ (429), Feldreduktion und Typprüfung, verworfene Fremd-Adressen,
  Herkunftsprüfung (erlaubt, 403, `Vary: Origin`), Schlüssel in keiner Antwort, Rundung der
  Koordinaten.
- Client-Tests (wie die bestehenden, per Namenssuche aus `skycheck.html`): Popup-HTML maskiert
  Fremdtexte, Altersangabe, Adressprüfung.
- Sichtprüfung: schmales Handy, breites Handy, Desktop; Karte normal und im Vollbild.

## Was der Nutzer selbst tut

- Windy-Konto und Schlüssel „Webcams API“ anlegen (Feld „Domain restrictions“ leer).
- Den Schlüssel bei Netlify in der Seite `skycheck-de` als Umgebungsvariable `WINDY_WEBCAMS_KEY`
  eintragen (Geltungsbereich Functions) und für den lokalen Test in eine Datei `.env`, die nicht
  ins Repository gelangt. Der Schlüssel geht nicht durch den Chat.

## Dem Bau überlassen

Aussehen des Icons, Gestaltung des Popups im Stil der vorhandenen Karten-Popups, genaue Wortlaute
der Übersetzungen, Aufteilung in Hilfsfunktionen.

## Bekannte Grenzen nach dem Bau

- Abfragegrenzen der Gratis-Stufe sind nicht dokumentiert; bei Überschreitung zeigt die Ebene
  „derzeit nicht verfügbar“.
- Das Vorschaubild ist klein; große Bilder gibt es nur bei Windy.
- Kameradichte hängt von Windy ab; in manchen Gegenden gibt es keine Kamera im Umkreis.
- Fällt `skycheck-de` aus, fehlt die Ebene in allen Varianten.
- Windy kann die Gratis-Stufe ändern oder den Schlüssel sperren; die übrige App bleibt davon
  unberührt.

## Ergebnis der Vorab-Prüfung (2026-12-17, mit dem Schlüssel des Nutzers)

- `GET https://api.windy.com/webcams/api/v3/webcams?nearby=<lat>,<lon>,30&limit=50&include=images,location,urls`
  antwortet mit HTTP 200; die Umkreis-Abfrage funktioniert, die Kameras kommen nach Entfernung
  sortiert (nächste zuerst). Testpunkt Zugspitze: 163 Kameras im Umkreis, 50 geliefert.
- Felder je Kamera: `webcamId` (Zahl), `title`, `status` (`active`/`inactive`), `lastUpdatedOn`
  (ISO-Zeit), `location.latitude`/`longitude`, `images.current.preview` (400 × 224 Pixel, Größe in
  `images.sizes.preview`), `urls.detail` (`https://windy.com/webcams/<id>`).
- Bildhost: `imgproxy.windy.com`; das Vorschaubild lädt ohne Schlüssel (HTTP 200, JPEG).
- Abfragegrenze laut Antwort-Kopfzeilen: 300 Anfragen je 60 Sekunden.
- Von 50 gelieferten Kameras waren 18 `inactive`; sie werden ausgefiltert.
- Nicht geprüft: ob die Bild-Adressen tatsächlich nach 10 Minuten verfallen (sie tragen kein
  sichtbares Token). Die Regel „Liste älter als 6 Minuten neu holen“ bleibt als Vorsicht bestehen.
