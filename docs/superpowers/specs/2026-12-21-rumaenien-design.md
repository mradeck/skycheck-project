# Rumänien (`skycheck-ro`) — Entwurf

Stand 2026-12-21. Zielversion v26.12.123.0. Branch `feature/v123-rumaenien`.

## Zweck

Rumänien wird die fünfzehnte Länder-Variante. Wer in Rumänien eine Drohne fliegen
will (Touristen, Hobby-Piloten, Profis), soll an einem Punkt sehen, ob dort eine
amtliche Zone liegt, wer zuständig ist und ob gerade ein befristetes Flugverbot
(NOTAM) gilt. Anlass: Der Nutzer hat nach den Zonen der rumänischen Flugsicherung
ROMATSA gefragt; sie liegen amtlich und frei abrufbar vor.

## Ziele

1. `skycheck-ro.netlify.app` und `?country=ro` zeigen die amtlichen ROMATSA-Zonen
   (Punktabfrage, Zonenliste, Karten-Overlay, Ampel).
2. Die Ampel folgt den vier Gruppen der amtlichen Karte (Entscheidung des Nutzers).
3. Befristete NOTAM-Sperrgebiete gehen bei jeder Prüfung automatisch in die Ampel ein.
4. Die Zonendaten werden wöchentlich automatisch aktualisiert.

## Nicht-Ziele

- Keine rumänische Oberflächensprache (Startsprache Englisch, wie NL/NO/EE).
- Keine eigene Regelseite für Rumänien.
- Keine Auswertung von Tageszeiten oder Höhenbändern im NOTAM-Text.
- Keine Zusatzebenen (Schutzgebiete, Autobahnen …) für Rumänien.
- Keine Aussage zu einer Nachnutzungslizenz (ROMATSA nennt keine).

## Was nicht passieren darf

- Ein Punkt in einer Zone oder in einem laufenden NOTAM-Gebiet zeigt Grün.
- Ein fehlgeschlagener NOTAM-Abruf sieht aus wie „keine NOTAMs“ (Grün).
- Die App nennt eine Zone großzügiger, als der amtliche Text erlaubt
  (z. B. „Anmeldung genügt“, wo eine Genehmigung nötig ist).
- Der Wochenlauf überschreibt den Snapshot mit unvollständigen oder falsch
  gelesenen Daten.

## Quellen (am 2026-12-21 im Browser geprüft)

| Was | Adresse | Befund |
|---|---|---|
| Zonenkarte | `https://flightplan.romatsa.ro/init/drones` | „Valid from 2026-04-30“, Änderungsliste, Hinweis auf `https://aerofoto.mapn.ro/` |
| Zonendatei | `https://flightplan.romatsa.ro/init/static/zone_restrictionate_uav.json` | GeoJSON-FeatureCollection, EPSG:4326, 1272 Features, alle `Polygon`, rund 2,2 MB, 69.102 Stützpunkte, `timeStamp` 2026-12-09 |
| NOTAM-Gebiete | `https://flightplan.romatsa.ro/init/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=carto:restrictii_notam_pt_uav&outputFormat=application/json` | GeoJSON, 126 Features, alle `Polygon` |
| Rechtslage | AACR-Merkblatt „Condițiile legale de zbor cu aeronave fără pilot la bord ulterior datei de 01 ianuarie 2024“ (`caa.ro/uploads/pages/…_NB.pdf`), Punkt 4 | siehe unten |

**Felder der Zonendatei** (`properties`): `zone_id` („RZ 1001“), `lower_lim`,
`upper_lim`, `contact` (Freitext mit Stelle, E-Mail, teils Telefon), `status`
(bei allen 1272: `RESTRICTED`).

**Felder der NOTAM-Gebiete:** `serie` („D4484/2026“), `dfrom`, `dto` (ISO, UTC),
`mesaj` (voller NOTAM-Text mit Zeilenumbrüchen `\r`), `tip` (Werte noch nicht
gesichtet; der Bau sieht sie sich an und bricht bei einem Wert, der die Einstufung
ändern müsste, nicht still ab, sondern meldet ihn).

**Rechtslage (AACR, Punkt 4, sinngemäß):** Unabhängig von der Kategorie
(offen/speziell) muss der Betreiber für einen Flug in einer Zone mit beschränktem
Luftraum eine Genehmigung („aprobare“) der Stelle besitzen, die die Beschränkung
eingerichtet hat; sie wird vor dem Flug beantragt und eingeholt; Kontaktdaten stehen
auf der ROMATSA-Karte. Eine bloße Anmeldung nennt der Text nicht; eine Frist nennt
er nicht.

**Technische Eigenheit des Servers:** Er bietet eine veraltete
Schlüsselaustausch-Art an („dh key too small“); Standard-`curl` und Node lehnen ab.
Mit einer Liste ohne DHE (`ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-GCM-SHA256`)
gelingt der Abruf, das Zertifikat wird dabei normal geprüft (getestet mit `curl
--ciphers` und Node `https.request({ ciphers })`). Die Zertifikatsprüfung wird
nirgends abgeschaltet.

## Die vier Gruppen und die Ampel

Die amtliche Karte färbt nach dem Kontaktfeld; SkyCheck übernimmt genau diese
Regel (Reihenfolge wie dort, Vergleich ohne Groß-/Kleinschreibung):

| Gruppe | Regel (Kontaktfeld) | Anzahl heute | `restriction` im Snapshot | Ampel | Polygon |
|---|---|---|---|---|---|
| Flughafen-Kontrollzone | enthält `@romatsa.ro` | 36 | `REQ_AUTHORISATION` | gelb | gelb |
| Nur bei NOTAM-Aktivierung | enthält `activated by notam` | 90 | `CONDITIONAL` | gelb | orange |
| Sperrzone (Rest) | alles andere | 1146 | `PROHIBITED` | rot | rot |
| NOTAM-Gebiet (live) | eigene Ebene | 126 | `PROHIBITED` | rot, solange das Fenster läuft | rot gestrichelt |

Entscheidungen des Nutzers: Ampel nach den vier Gruppen; Flughäfen gelb.

Feste Sätze je Gruppe. Der Snapshot trägt je Zone `extendedProperties.group`
(`ctr`, `notam`, `restricted`, `noaccess`) und `extendedProperties.contact`; die
Function reicht beide als `group` und `contact` durch. Der Client baut daraus für
Rumänien die Beschreibung und den Grund im Banner aus i18n-Schlüsseln (5 Sprachen).
Im Snapshot steht derselbe Satz zusätzlich englisch als `message` (Rückfall, auch
für den lokalen Fallback). Englische Fassung:

- Flughafen: „Airport control zone. A flight needs prior approval from the tower:
  <contact>“ — das Wort „approval“, nie „notification“.
- NOTAM-Aktivierung: „Military zone. Approval is needed only while the zone is
  activated by NOTAM. Contact: <contact>“
- Sperrzone: „Restricted zone. A flight needs prior approval from: <contact>“;
  beginnt der Kontakt mit „NO ACCESS“, lautet der Satz „No access. <contact>“.

Der Kontakt wird unverändert aus den amtlichen Daten übernommen (Leerraum
zusammengezogen), weil man ihn für die Genehmigung braucht. Er ist Fremdtext und
wird im Client wie alle Zonentexte maskiert.

Wie die Ampel entsteht (am Code geprüft): `zones-ed269.js` setzt `type` auf den Wert
von `restriction`; `evalZoneStatus` macht aus `PROHIBITED` Rot, aus
`REQ_AUTHORISATION` und `CONDITIONAL` Gelb. Bei Gelb stünde im Banner sonst nur die
Kennung („RZ 1001“). Deshalb bekommt `evalZoneStatus` für Zonen mit `group` einen
eigenen Zweig: Grund im Banner je Gruppe („Airport control zone — tower approval
needed“, „Military zone — only when activated by NOTAM“, bei Rot wie bisher
„Flugverbot“-Text plus Kennung nicht nötig). Die Farbe bleibt allein an `restriction`.
Ein Test prüft Ampel und Grund je Gruppe über den echten Client-Code.

Zuständige Stelle: Im Feld „Rechtsgrundlage/Stelle“ der Zonenliste steht „ROMATSA“
als Herausgeber der Daten (mein Entscheid); die für die Genehmigung zuständige
Stelle steht im festen Satz mit dem amtlichen Kontakt. Der Kontakt wird nicht
zerlegt, weil er Freitext ist.

## Wege

| | Was | Preis |
|---|---|---|
| **A (gewählt)** | Wochen-Snapshot der Zonen wie bei LU/NO/EE/SE/BE/NL, dazu NOTAM-Gebiete live über eine Function, automatisch bei jeder Prüfung | eine Function mehr; jede Prüfung in Rumänien fragt (zwischengespeichert) ROMATSA |
| B | wie A, aber NOTAMs nur auf Knopfdruck (wie NO/SE/BE) | einheitlich mit den anderen Ländern, aber bis zum Klick steht in großen NOTAM-Gebieten (Grenze zur Ukraine) fälschlich Grün |
| C | alles live durchreichen, kein Snapshot | 2,2 MB je Abruf von einem Server mit veralteter Verschlüsselung; fällt er aus, fehlt alles |

A ist gewählt, weil die NOTAM-Gebiete in Rumänien große Flächen sperren und ein
übersehenes Gebiet der teuerste Fehler wäre.

## Aufbau

### 1. Snapshot (`scripts/build-eu-zones.mjs ro <in.json> <out.json>`)

- Eingabe: die ROMATSA-FeatureCollection. Ausgabe: `data/uas-zones-ro.json` im
  Format der anderen Snapshot-Länder (`identifier`, `country: 'ROU'` bzw. wie die
  anderen Länder ihr Feld füllen, `name`, `type`, `restriction`, `message`,
  `zoneAuthority`, `geometry[]`, `applicability`), plus `.version`.
- `identifier` und `name`: die Kennung ohne Leerraum-Varianten („RZ 1001“ und
  „RZ1001“ gelten als gleich; Ausgabe „RZ 1001“). Doppelte Kennungen brechen den
  Bau ab (vorhandene Prüfung in `finish`).
- Gruppe und `restriction` nach der Tabelle oben. `status` ungleich `RESTRICTED`
  bricht den Bau ab.
- Höhen: `lower_lim`/`upper_lim` sind uneinheitlich geschrieben. Zu lesen sind
  (ohne Groß-/Kleinschreibung, Leerzeichen optional): `GND`; `<n> m AGL`;
  `<n> FT AGL`; `<n> FT AMSL`; `<n> FT STD`; `FL<n>`; `<n>ft` ohne Bezug
  (als AMSL, im Text als „ft“ belassen); `BY NOTAM` (nur als Obergrenze:
  keine Zahl, Text „upper limit by NOTAM“). Jede andere Schreibweise bricht den
  Bau ab. Bezüge werden in die ED-269-Felder der anderen Länder abgebildet;
  die Zonenliste zeigt die amtliche Schreibweise sinngemäß weiter.
- Geometrie: nur `Polygon`; anderes bricht ab. Koordinaten auf 5 Nachkommastellen
  gerundet. Weniger Zonen in der Ausgabe als Features in der Eingabe bricht ab.
- `MIN_ZONES.ro = 900`.
- `zoneAuthority`: Name „ROMATSA“, Seite `https://flightplan.romatsa.ro/init/drones`.
- Der Bau meldet am Ende die Anzahl je Gruppe.

### 2. Auslieferung (`netlify/functions/zones-ed269.js`)

- `ro` in `COUNTRIES`; `netlify.toml` `included_files` um `data/uas-zones-ro.json`.
- Overlay: Für `ro` entfällt im Overlay jede Zone, deren Untergrenze nicht am Boden
  liegt (alles außer `GND` und `0 m AGL`, unabhängig von Einheit und Bezug); die
  Punktabfrage behält sie. Heute betrifft das 16 Flughafen-Zonen (Test). Die
  NL-Schwelle (120 m, nur Meter) reicht dafür nicht; es braucht eine eigene Regel
  in der Function und im lokalen Fallback `ed269OverlayFeature`.

### 3. NOTAM-Gebiete (`netlify/functions/notam-ro.js`, neu)

- Holt die WFS-Adresse oben mit `https.request` und der Chiffrenliste ohne DHE;
  Zeitlimit 8 s; Antwort `{ country: 'RO', fetchedAt, zones }`,
  `Cache-Control: public, max-age=300`; Fehler oder unlesbare Antwort: 502 mit
  `no-store` (Muster `notam-no.js`/`notam-se.js`).
- Je Gebiet: Name „NOTAM <serie>“, `type: 'PROHIBITED'`, rot, `notam: true`,
  Beschreibung aus Gültigkeitszeile („Valid <dfrom> – <dto> UTC“) und dem
  E)-Abschnitt des NOTAM-Texts (Zeilenumbrüche zu Leerzeichen, höchstens 400
  Zeichen), Quellen-Link zur ROMATSA-Karte.
- Zeitfenster wie bei Schweden: `dto` vergangen → entfällt; `dfrom` später als in
  24 Stunden → `inactive` (grau, gelbe Ampel, „Not yet active — starts …“);
  sonst aktiv. Unlesbare Zeit → aktiv (fail-safe).
- Kopf `Access-Control-Allow-Origin: *` wie bei den anderen NOTAM-Functions (öffentliche Daten); Zeitlimit 8 s; die Abfrage verlangt `srsName=EPSG:4326`.

### 4. Client (`skycheck.html`)

- Land `ro` in allen Ländertabellen: Hostname `skycheck-ro`, Startsprache `en`,
  Wahrzeichen „Palatul Parlamentului, București“, Bounding-Box Rumänien, `CC: 'RO'`,
  Namen (Rumänien, Romania, Roumanie, Rumanía, Rumunia), Flagge 🇷🇴,
  `ED269_COUNTRIES`, `OVERLAY_ALL`, `COUNTRY_VARIANTS`, Quellen-Chips
  („ROMATSA“, Link zur Karte; „AACR“), `ZONE_ATTRIBUTION.ro = '© ROMATSA'`.
- `LIVE_NOTAM.ro = { url: '/.netlify/functions/notam-ro', source: <Karte>, auto: true }`.
- **Automatisches Laden:** Für ein Land mit `auto: true` sorgt `fetchZones` selbst
  dafür, dass frische NOTAM-Gebiete vorliegen (bestehende 5-Minuten-Regel), und
  wartet höchstens 8 s darauf. Das gilt damit für jeden Aufrufer (Prüfung,
  Kartenklick, Radius-Umschalter, Alarm-Ansicht). Dafür braucht es eine wartbare
  Ladefunktion ohne den Rückruf `refreshZonesAtCurrentPoint()` (das heutige
  `loadNotam` ruft ihn auf und würde eine Schleife erzeugen); gleichzeitige Aufrufe
  teilen sich einen Abruf. Der Knopf bleibt als „neu laden“ mit Abrufzeit und nutzt
  weiter `loadNotam`. Die Ebene wird nach dem Laden ohne Klick gezeichnet.
- **Ausfall:** Liegen keine frischen NOTAM-Daten vor und scheitert das Laden (Fehler
  oder Zeitlimit), bekommt das Ergebnis einen eigenen Platzhalter
  (`unavailable: true` mit `kind: 'notam'`): „NOTAM restrictions could not be
  checked“, mindestens gelbe Ampel, Grund an erster Stelle, Link zur ROMATSA-Karte;
  eigene Darstellung in Ampel, Zonenliste und Kartenpanel. Die Snapshot-Zonen
  werden daneben normal gezeigt. Sind noch frische Daten (jünger als 5 Minuten)
  da, werden sie benutzt und es gibt keinen Platzhalter. Neuer i18n-Schlüssel in
  5 Sprachen.
- **Fester Hinweis** für Rumänien an der Stelle des Estland-Hinweises (`roNotice`,
  5 Sprachen): Jede Zone braucht vor dem Flug die Genehmigung der genannten Stelle
  (AACR); ROMATSA nennt keine Nachnutzungslizenz; Daten bis zu 7 Tage alt;
  maßgeblich ist die ROMATSA-Karte.
- Für NO/SE/BE ändert sich nichts (weiter nur auf Klick).

### 5. Wochenlauf (`.github/workflows/update-eu-zones.yml`)

- Neuer Schritt „Romania“ nach dem Muster der anderen (`continue-on-error`,
  Zeitlimit 4 Minuten): `curl -fsSL --retry 2 --max-time 120 --ciphers '<Liste ohne DHE>'`
  auf die Zonendatei, dann `node scripts/build-eu-zones.mjs ro …`.
- `ro` an allen Listenstellen (Name, Eingabe-Optionen, Plan, `git add`,
  Fehler-Schritt). Kein Artefakt-Upload, kein Cache (wie bisher).

### 6. Sonstiges

- `netlify/functions/webcams.js`: `ro` in `COUNTRIES` (Herkunftsliste), sonst
  bekäme `skycheck-ro` keine Webcams.
- CSP unverändert (der Browser spricht nur mit den eigenen Functions).
- Doku beim Release: „fünfzehn“ statt „vierzehn“ an allen Stellen, CLAUDE.md,
  READMEs, API-Dokumentation, ROADMAP, Wiki.

## Tests

- `tests/build-eu-zones.test.mjs`: `ro` — Gruppenregel (je ein Beispiel, dazu
  Groß-/Kleinschreibung), jede Höhenschreibweise aus den echten Daten, Abbruch bei
  fremdem `status`, fremder Höhe, fremder Geometrie, doppelter Kennung, zu wenigen
  Zonen.
- `tests/ro-snapshot.test.mjs`: gegen den echten Snapshot — Anzahl je Gruppe größer
  null und Summe = Zonenzahl; ein Punkt in einer Flughafen-Zone ab Boden ergibt
  gelb, ein Punkt in einer Sperrzone rot (Punkte wählt der Bau aus den Daten).
- `tests/zones-ed269.test.mjs`: `ro` wird ausgeliefert; Overlay ohne Zonen mit
  Untergrenze über Boden.
- `tests/notam-ro.test.mjs`: Umsetzung der Felder, Zeitfenster (abgelaufen, läuft,
  beginnt in 12 h, beginnt in 3 Tagen, unlesbar), E)-Auszug, 502 bei Fehler,
  Zeitlimit, Chiffrenliste wird an die Anfrage übergeben.
- Client (`tests/client-zone-status.test.mjs` o. ä.): Ampel je Gruppe über den
  echten `evalZoneStatus`; automatisches Laden nur bei `auto: true`; Ausfall
  ergibt den Platzhalter und mindestens Gelb; NO/SE/BE laden weiter nur auf Klick.
- `tests/webcams.test.mjs`: `skycheck-ro` ist erlaubte Herkunft.
- Sichtprüfung (schmal, breit, Desktop; Karte normal und Vollbild) mit
  `?country=ro`: Bukarest (viele Zonen), ein Punkt im NOTAM-Gebiet nahe Tulcea,
  ein Punkt ohne Zone.

## Dem Bau überlassen

- Wortlaut der Übersetzungen (fr, es, pl) der festen Sätze.
- Genaue Abbildung der Höhenbezüge auf die ED-269-Felder, solange die Tests oben
  bestehen.
- Aufteilung der Client-Änderung beim automatischen Laden, solange NO/SE/BE
  unverändert bleiben.

## Bekannte Grenzen

- Zonen haben keine Namen, nur Kennungen.
- Rot und Gelb bedeuten in Rumänien rechtlich dasselbe (Genehmigung der Stelle
  nötig); die Farbe sagt, wer zuständig ist. Der feste Satz nennt die
  Genehmigungspflicht in jeder Gruppe.
- NOTAM-Gebiete gelten für ihr ganzes Zeitfenster als gesperrt, auch wenn der Text
  nur bestimmte Tageszeiten oder Höhen nennt (eher zu streng).
- Die 90 „bei NOTAM-Aktivierung“-Zonen werden nicht mit den NOTAMs verknüpft; ist
  eine aktiviert, erscheint sie nur dann rot, wenn ROMATSA sie als eigenes
  NOTAM-Gebiet liefert.
- ROMATSA nennt keine Nachnutzungslizenz.
- Die Aktualisierung hängt an einem Server mit veralteter Verschlüsselung; ändert
  ROMATSA Adresse oder Format, schlägt der Wochenlauf fehl und der alte Snapshot
  bleibt.
- Die Netlify-Seite `skycheck-ro` legt der Nutzer an; bis dahin ist Rumänien nur
  über `?country=ro` erreichbar.
- Weitere Genehmigungen (z. B. Luftbilder: `aerofoto.mapn.ro`) erklärt die App nicht.
