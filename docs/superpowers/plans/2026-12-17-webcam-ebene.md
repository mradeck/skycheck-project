# Webcam-Ebene (Windy) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein Knopf „Webcams“ blendet in der Karte die Windy-Kameras im Umkreis von 30 km um den Prüfpunkt ein; ein Klick zeigt Vorschaubild, Bildalter und Link.

**Architecture:** Neue Netlify Function `webcams` hält den Schlüssel (`WINDY_WEBCAMS_KEY`), fragt Windy ab und liefert reduzierte Felder. Der Client (`skycheck.html`) ruft sie nur nach Knopfdruck auf (same-origin auf `skycheck-de` und lokal, sonst zentral bei `skycheck-de`) und zeichnet eine eigene Leaflet-Ebene. Kein Einfluss auf die Ampel.

**Tech Stack:** Single-File-HTML/JS (Leaflet), Netlify Functions (CommonJS, `exports.handler`), Node-Tests (`node --test "tests/*.test.mjs"`).

**Spec:** `docs/superpowers/specs/2026-12-17-webcam-ebene-design.md` (bindend; Abschnitt „Ergebnis der Vorab-Prüfung“ enthält die echten Feldnamen).

## Global Constraints

- Der Schlüssel steht nie im Client, im Repository, in Logs, Fehlermeldungen oder Testdateien. Die Datei `.env` wird nicht gelesen, ausgegeben oder committet; Tests setzen `process.env.WINDY_WEBCAMS_KEY = 'test-key'`.
- Tests rufen Windy nie echt auf (`globalThis.fetch` wird ersetzt).
- Windy wird nie ohne Knopfdruck des Nutzers gefragt; der Knopf ist beim Seitenstart und nach jedem Neuaufbau der Karte aus.
- Alle Fremdtexte laufen durch `escapeHtml`; Adressen nur `https://` mit Host `imgproxy.windy.com` (Bild) bzw. `windy.com`/`www.windy.com` (Link).
- Kein Einfluss auf `evalZoneStatus`, Banner oder Ampel.
- Texte in fünf Sprachen (DE/EN/FR/ES/PL), nach dem vorhandenen i18n-Muster.
- `APP_VER` und `sw.js` NICHT anheben (gehört zum Release, Task 3).
- Kein Push, kein Merge, kein Tag. Commits enden mit `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Bestehende Tests bleiben grün (Start: 494).

## Review Focus

1. Kameratitel mit HTML/Skript (`<img onerror>`): Popup zeigt ihn als Text. → Task 2, Test `webcamPopupHtml maskiert`.
2. Knopf aus, während die Anfrage noch läuft: die späte Antwort zeichnet nichts. → Task 2, Test Sequenzzähler.
3. Popup nach mehr als 6 Minuten: Liste wird vorher frisch geholt. → Task 2, Test `webcamsStale`.
4. Aufruf der Function von fremder Herkunft oder ohne Schlüssel: 403 bzw. 503, Windy wird nicht gefragt. → Task 1.
5. Windy liefert unerwartete Typen (Titel als Objekt, Koordinate als Text, Bild-Adresse von fremdem Host): Kamera entfällt, kein Absturz. → Task 1.

---

### Task 1: Function `webcams` und Sicherheitsregeln

**Files:**
- Create: `netlify/functions/webcams.js`
- Create: `tests/webcams.test.mjs`
- Modify: `netlify.toml` (CSP-Zeile)

**Interfaces:**
- Produces: `GET /.netlify/functions/webcams?lat=<lat>&lon=<lon>` →
  200 `{ fetchedAt: <ISO-Zeit>, cams: [{ id: string, title: string, lat: number, lon: number, updatedAt: string, image: string, w: number, h: number, url: string }] }`;
  400 `{ error: 'invalid_params' }`; 403 `{ error: 'forbidden_origin' }`; 503 `{ error: 'not_configured' }`; 429 `{ error: 'rate_limited' }`; 502 `{ error: 'upstream_unavailable' }`.

- [ ] **Step 1: Tests schreiben** (`tests/webcams.test.mjs`, Bauart wie `tests/adsb.test.mjs`: `createRequire`, `globalThis.fetch` ersetzen, `afterEach` zurücksetzen; Handler-Aufruf mit `{ queryStringParameters, headers }`). Prüfpunkte:
  - Upstream-Adresse exakt `https://api.windy.com/webcams/api/v3/webcams?nearby=47.42,10.98,30&limit=50&include=images,location,urls` für `lat=47.4211`, `lon=10.9839` (Rundung auf zwei Nachkommastellen); Kopfzeile `x-windy-api-key: test-key`; `User-Agent: SkyCheck (+https://skycheck-de.netlify.app)`.
  - 200: Feldreduktion aus der echten Form (`webcamId` → `id` als Text, `title`, `location.latitude/longitude`, `lastUpdatedOn` → `updatedAt`, `images.current.preview` → `image`, `images.sizes.preview.width/height` → `w`/`h`, `urls.detail` → `url`); `Cache-Control: public, max-age=60`; `Vary: Origin`; `fetchedAt` ist eine lesbare ISO-Zeit.
  - Entfallen: `status !== 'active'`; Koordinate nicht endlich oder außerhalb; `title` kein Text (leerer Titel → `'Webcam'`); `image` nicht `https://imgproxy.windy.com/…`; `url` nicht `https://windy.com/…` oder `https://www.windy.com/…`; `lastUpdatedOn` nicht als Datum lesbar. Titel wird auf 120 Zeichen gekürzt. `w`/`h` fehlen oder sind unbrauchbar → `400`/`224`.
  - 400 bei fehlendem/nicht numerischem/außerhalb liegendem `lat`/`lon` (|lat| ≤ 90, |lon| ≤ 180); Windy wird nicht gefragt.
  - 503 ohne `WINDY_WEBCAMS_KEY`; Windy wird nicht gefragt.
  - Herkunft: erlaubt sind `https://skycheck-<cc>.netlify.app` für alle Länder aus `COUNTRY_VARIANTS` in `skycheck.html` (der Test liest die Liste aus `skycheck.html` und vergleicht sie mit der Liste der Function), `https://enchanting-stardust-f713da.netlify.app`, `http://localhost:<port>`, `http://127.0.0.1:<port>` → `Access-Control-Allow-Origin` = genau diese Herkunft. Andere `Origin` (auch `https://deploy-preview-1--skycheck-de.netlify.app`, `https://skycheck-de.netlify.app.evil.com`) → 403, Windy wird nicht gefragt. Ohne `Origin` → 200 ohne `Access-Control-Allow-Origin`. `Vary: Origin` in jeder Antwort. Kopfzeilenname `origin`/`Origin` beide.
  - Upstream 429 → 429 `rate_limited`; Upstream 500, Netzfehler, Abbruch nach Zeitlimit, Nicht-JSON, `webcams` keine Liste → 502 `upstream_unavailable`; alle mit `Cache-Control: no-store`.
  - In keiner Antwort (Rumpf und Kopfzeilen, auch im Fehlerfall, auch wenn der Upstream-Fehlertext den Schlüssel enthält) steht `test-key`.
- [ ] **Step 2: Tests laufen lassen, sie schlagen fehl** — `node --test tests/webcams.test.mjs` → FAIL (Modul fehlt).
- [ ] **Step 3: `netlify/functions/webcams.js` schreiben** — `exports.handler = async (event) => …`; Konstanten `RADIUS_KM = 30`, `LIMIT = 50`, `TIMEOUT_MS = 8000`; `AbortController`; exportiere zusätzlich `ALLOWED_HOSTS` (Liste der Hostnamen) für den Test.
- [ ] **Step 4: `netlify.toml`** — in der CSP-Zeile `img-src` um `https://imgproxy.windy.com` und `connect-src` um `https://skycheck-de.netlify.app` ergänzen. Ein Test in `tests/webcams.test.mjs` liest `netlify.toml` und prüft beide Einträge in der richtigen Direktive.
- [ ] **Step 5: Alle Tests** — `node --test "tests/*.test.mjs"` → 0 fail.
- [ ] **Step 6: Commit** — `feat(webcams): Function für Windy-Webcams im Umkreis`.

### Task 2: Client — Knopf, Ebene, Popup

**Files:**
- Modify: `skycheck.html`
- Create: `tests/client-webcams.test.mjs` (Bauart wie `tests/client-aircraft.test.mjs`: Funktionen per Namenssuche aus `skycheck.html` ziehen)

**Interfaces:**
- Consumes: die Function aus Task 1 (Antwortform siehe dort).
- Produces (Namen fest, damit die Tests sie finden):
  - `const WEBCAMS = { on: false, state: 'off', seq: 0, list: [], fetchedAt: 0, lat: null, lon: null }` — `state` ∈ `'off' | 'loading' | 'ok' | 'empty' | 'down'`.
  - `const WEBCAMS_STALE_MS = 6 * 60 * 1000;` `const WEBCAMS_TIMEOUT_MS = 10000;`
  - `function webcamsEndpoint(hostname)` → `'/.netlify/functions/webcams'` für `skycheck-de.netlify.app`, `localhost`, `127.0.0.1`; sonst `'https://skycheck-de.netlify.app/.netlify/functions/webcams'`.
  - `function webcamUrlOk(u, kind)` → `kind` `'image'` (Host `imgproxy.windy.com`) oder `'link'` (`windy.com`, `www.windy.com`); nur `https:`; alles andere `false` (auch Nicht-Text, `javascript:`, Host-Anhängsel).
  - `function webcamAgeText(updatedAt, nowMs)` → lokalisierter Text „Bild von vor N Minuten/Stunden/Tagen“; unlesbares Datum → leerer Text.
  - `function webcamsStale(nowMs)` → `true`, wenn `nowMs - WEBCAMS.fetchedAt > WEBCAMS_STALE_MS`.
  - `function webcamPopupHtml(cam, nowMs)` → HTML des Popups.
  - `async function loadWebcams(lat, lon, fresh)` → lädt, setzt `WEBCAMS.state`/`list`/`fetchedAt`, verwirft Antworten mit veraltetem `seq` und Antworten, die nach dem Ausschalten eintreffen; wirft nie.
  - `function drawWebcams()`, `function webcamsReset()`, `function webcamsHintHtml()`.

- [ ] **Step 1: Tests schreiben** (`tests/client-webcams.test.mjs`):
  - `webcamsEndpoint`: die drei same-origin-Hosts; `skycheck-nl.netlify.app` und `enchanting-stardust-f713da.netlify.app` → zentrale Adresse.
  - `webcamUrlOk`: gültige Bild-/Link-Adresse `true`; `http://`, `javascript:alert(1)`, `https://imgproxy.windy.com.evil.com/x`, `https://evil.com/?u=imgproxy.windy.com`, `null`, `42` → `false`; Bild-Adresse als `'link'` → `false`.
  - `webcamAgeText`: 5 Minuten, 3 Stunden, 2 Tage (jeweils die Zahl im Text), unlesbar → `''`.
  - `webcamPopupHtml maskiert`: Titel `<img src=x onerror=alert(1)>` erscheint maskiert (`&lt;img`), kein rohes `<img src=x`; ungültige Bild-Adresse → kein `<img`, dafür der Text aus `wcNoImage`; ungültige Link-Adresse → kein `href`; Bild älter als 24 h → Text aus `wcOld` enthalten; `<img>` trägt `referrerpolicy="no-referrer"`, `width`/`height` höchstens die gelieferten Werte; Link trägt `target="_blank"` und `rel="noopener"`; Hinweis aus `wcNote` enthalten.
  - `webcamsStale`: 5 min → `false`, 7 min → `true`.
  - `loadWebcams` mit gestubbtem Abruf: Erfolg mit Kameras → `state 'ok'`; leere Liste → `'empty'`; HTTP 502/503/429, Netzfehler, Rumpf ohne `cams`-Liste → `'down'`, wirft nicht; Sequenzzähler: zwei Aufrufe, der erste antwortet später → das Ergebnis des zweiten bleibt; `WEBCAMS.on = false` vor Eintreffen der Antwort → Liste bleibt leer, `state 'off'`; `fresh === true` → Adresse trägt einen Zeitstempel-Parameter und der Abruf `cache: 'no-store'`.
  - i18n: jeder neue Key existiert in allen fünf Sprachblöcken.
- [ ] **Step 2: Tests laufen lassen, sie schlagen fehl.**
- [ ] **Step 3: Umsetzen in `skycheck.html`:**
  - Knopf: Desktop in `#map-controls` (nach dem `1,5km`-Knopf), Handy in `#mobile-radius-panel`; beide ohne `data-layer`, gemeinsame Klasse `webcam-toggle`; Beschriftung `mapWebcams` („Webcams“), auf dem Handy `mapWebcamsShort`. Eigener Klick-Handler (Vorbild: Höhengitter-Knopf): an → `loadWebcams` für den aktuellen Prüfpunkt, dann `drawWebcams`; aus → Ebene entfernen, `WEBCAMS.on = false`.
  - Ebene `S.layers.webcams` (`L.layerGroup`), Icons als `L.divIcon` (Kamera-Symbol, gut erkennbar auf OSM, Dark und Satellit); Popup über `webcamPopupHtml`. Vor dem Öffnen eines Popups: wenn `webcamsStale(Date.now())`, erst `loadWebcams(lat, lon, true)` und neu zeichnen, dann das Popup derselben Kamera (per `id`) öffnen.
  - Neuer Prüfpunkt bei eingeschalteter Ebene → neu laden. `webcamsReset()` nach jedem Neuaufbau der Karte (`initMap`), beim Zurück-Knopf zur Startseite und beim Quellenwechsel Spanien: Ebene weg, Knöpfe ohne `active`, `WEBCAMS` auf Ausgangszustand, Attribution entfernt.
  - Hinweiszeile: `webcamsHintHtml()` liefert je nach `WEBCAMS.state` den Text (`wcLoading`, `wcNone`, `wcDown`, sonst leer) und wird in `renderMapStatus` eingehängt, damit sie ein Neuzeichnen des Panels übersteht; bei Zustandswechsel wird das Panel aktualisiert.
  - Attribution „Webcams: Windy.com“ (Link `https://www.windy.com/webcams`) in der Leaflet-Attribution, solange die Ebene an ist; Chip „Windy Webcams“ in beiden Quellenlisten (`.l-sources`).
  - i18n-Keys in fünf Sprachen: `mapWebcams`, `mapWebcamsShort`, `wcAgeMin`, `wcAgeHour`, `wcAgeDay`, `wcOld`, `wcOpen`, `wcNote`, `wcNoImage`, `wcLoading`, `wcNone`, `wcDown`. Sprachwechsel aktualisiert Knopf und Hinweiszeile; ein offenes Popup darf bis zum nächsten Öffnen die alte Sprache behalten.
  - Datenschutz-Abschnitt im Info-Fenster (deutscher Fließtext): ein Satz, dass bei eingeschalteter Webcam-Ebene der auf etwa 1 km gerundete Standort an Windy geht und der Browser die Vorschaubilder direkt von Windy lädt.
  - Der Abruf nutzt ein Zeitlimit von `WEBCAMS_TIMEOUT_MS`.
- [ ] **Step 4: Prüfen** — `node --test "tests/*.test.mjs"` → 0 fail; JS-Syntaxcheck mit dem Befehl aus `CLAUDE.md` (Patch-Checkliste Punkt 4) → „0 Fehler“.
- [ ] **Step 5: Commit** — `feat(webcams): Webcam-Ebene in der Karte`.

### Task 3: Release — NUR auf ausdrückliche Ansage des Nutzers („push v121“)

Nicht Teil der Umsetzung. Enthält: `APP_VER = '26.12.121.0'` und `sw.js`-Cache; `CLAUDE.md` (Aktuell, History, Anker-Map, Function-Liste); README (fünf Fassungen); API-Dokumentation; Wiki; Sichtprüfung (schmal, breit, Desktop, Karte normal und Vollbild); Schlüssel bei Netlify `skycheck-de` (durch den Nutzer); Merge `--no-ff` nach `master`, Tag `v26.12.121.0`, Push; Live-Prüfung auf `skycheck-de` und einer weiteren Variante.
