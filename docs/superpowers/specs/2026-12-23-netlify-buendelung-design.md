# Gebündelte Netlify-Auslieferung (Entwurf und Plan)

Stand: 2026-12-23. Kurzentwurf vom Nutzer freigegeben („Weg A: Durchreichen“).

## Anlass

Jede erfolgreiche Produktions-Auslieferung kostet bei Netlify 15 Credits. Ein Push geht an alle
Netlify-Seiten des Repositorys (einundzwanzig `skycheck-<cc>` plus ggf. die Alt-Adresse) und kostet
damit mindestens 315 Credits; der Tarif hat 1.000 im Monat. Am 2026-12-23 brach Netlify die
Auslieferung von v26.12.128.0 bei neun Seiten ab (Guthaben aufgebraucht). Auch der Wochenlauf der
Zonendaten löst bei Datenänderung alle Auslieferungen aus.

## Ziel

Ein Push liefert nur noch bei `skycheck-de` aus (15 Credits). Alle anderen Seiten reichen jede
Anfrage unsichtbar an `https://skycheck-de.netlify.app` durch (Netlify-Rewrite mit Status 200).
Die Adresse im Browser bleibt gleich, die Länder-Erkennung über den Hostnamen bleibt wirksam.

## Nicht-Ziele

- Keine Änderung an `skycheck.html`, an den Functions oder an den Adressen.
- Keine eigene Domain, kein Zusammenlegen der Netlify-Seiten.
- Kein Push, kein Deploy in diesem Arbeitspaket. Veröffentlicht wird erst auf Ansage des Nutzers
  (einmalig rund 315 Credits für die Umstellung; zuerst eine Pilot-Seite).

## Wege (erwogen)

- A Durchreichen (gewählt): Adressen bleiben, 15 Credits je Push.
- B eigene Domain mit Unteradressen: Adressen ändern sich, Domain nötig.
- C alles lassen und Credits nachkaufen: 315 Credits je Push.

## Belegte Netlify-Regeln (Dokumentation, gelesen 2026-12-23)

- Nur erfolgreiche Produktions-Auslieferungen kosten Credits; abgebrochene und fehlgeschlagene nicht.
- `[build] ignore`: Exit-Code 0 bricht den Bau ab, Exit-Code 1 baut. Läuft mit Bash, Node.js 18 ist
  verfügbar, ein Skriptpfad muss mit `./` beginnen. Bricht keine per Build-Hook ausgelösten Bauten ab.
  Umgebungsvariablen u. a. `SITE_NAME`, `CACHED_COMMIT_REF`, `COMMIT_REF`.
- Rewrite an eine andere Netlify-Seite desselben Teams: `/pfad/*  https://andere.netlify.app/:splat  200`.
  Nur ein „Hop“ erlaubt; Zeitlimit 26 Sekunden; eigene Kopfzeilen der durchreichenden Seite gelten
  nicht für durchgereichte Inhalte.
- Am 2026-12-28 an Vorschau-Adressen belegt: Netlify lehnt Umleitungsregeln ab, deren Quelle unter `/.netlify` liegt; Function-Aufrufe werden über `/*` durchgereicht.

## Entwurf

Drei neue Dateien, eine geänderte:

1. `scripts/netlify-site.mjs` — reine Logik, ohne Seiteneffekte beim Import:
   - `export const PRIMARY_SITE = 'skycheck-de'`
   - `export const PRIMARY_ORIGIN = 'https://skycheck-de.netlify.app'`
   - `export const PROXY_WATCH = ['scripts/netlify-site.mjs', 'scripts/netlify-build.mjs', 'scripts/netlify-ignore.mjs']`
     (Dateien, deren Änderung die durchreichenden Seiten neu ausliefern lässt)
   - `export function siteRole(siteName)` → `'primary'` für `skycheck-de`; `'primary'` auch für
     leeren/fehlenden Namen (lokal, unbekannt: verhält sich wie heute); sonst `'proxy'`. Verglichen
     wird `(siteName ?? '').trim().toLowerCase()`.
   - `export function redirectsText()` → Inhalt der `_redirects`-Datei einer durchreichenden Seite,
     genau diese zwei Regeln in dieser Reihenfolge, mit Zeilenende:
     ```
     /  https://skycheck-de.netlify.app/skycheck.html  200!
     /*  https://skycheck-de.netlify.app/:splat  200!
     ```
     (Die Startseite ausdrücklich, weil `skycheck-de` `/` selbst intern auf `/skycheck.html`
     umschreibt und Netlify nur einen Hop erlaubt.)
   - `export function shouldBuild({ siteName, cachedRef, commitRef, changed })` → boolean.
     `primary` → immer `true`. `proxy`: `true`, wenn `cachedRef` oder `commitRef` fehlt oder
     beide gleich sind (erste Auslieferung bzw. Bau ohne Cache: Netlify setzt dann
     `CACHED_COMMIT_REF` gleich `COMMIT_REF`); sonst `changed(cachedRef, commitRef, PROXY_WATCH)` — eine übergebene Funktion,
     die `true` (geändert), `false` (unverändert) liefert oder wirft; wirft sie, gilt `true`
     (lieber einmal bauen als eine veraltete Regel behalten).
2. `scripts/netlify-build.mjs` — Bauschritt (`[build] command`). Liest `process.env.SITE_NAME`.
   `primary`: tut nichts, meldet das in einer Zeile. `proxy`: schreibt `_redirects` (aus
   `redirectsText()`) in das Arbeitsverzeichnis und entfernt das Verzeichnis `netlify/functions`
   (rekursiv, falls vorhanden), damit die Seite keine eigenen Functions ausliefert und auch
   `/.netlify/functions/*` durchgereicht wird (über die Regel `/*`); meldet beides. Die Arbeit steckt in einer
   exportierten Funktion `runBuild({ siteName, cwd })` (gibt `{ role, wrote, removed }` zurück);
   das Skript ruft sie nur auf, wenn es direkt gestartet wurde. Schreibt nie außerhalb von `cwd`.
3. `scripts/netlify-ignore.mjs` — Abbruch-Regel (`[build] ignore`). Ruft `shouldBuild` mit
   `SITE_NAME`, `CACHED_COMMIT_REF`, `COMMIT_REF` und einer `changed`-Funktion, die
   `git diff --quiet <cached> <commit> -- <dateien>` per `execFileSync` (Argumentliste, keine
   Shell) ausführt: Exit 0 → `false`, Exit 1 → `true`, alles andere → wirft. Refs werden vor dem
   Aufruf gegen `/^[0-9a-f]{7,40}$/i` geprüft; passt einer nicht → wie „fehlt“ behandeln.
   Beendet sich mit Exit-Code 1 (bauen) oder 0 (abbrechen) und meldet die Entscheidung in einer Zeile mit Seite, Rolle und beiden Refs
   (ungültige nur als „ungültig“, fehlende als „fehlt“, nie der Rohwert).
4. `netlify.toml` — neuer Abschnitt ganz oben, sonst unverändert:
   ```toml
   [build]
     publish = "."
     command = "node scripts/netlify-build.mjs"
     ignore = "node ./scripts/netlify-ignore.mjs"
   ```

Die bestehenden `[[redirects]]`, `[[headers]]` und `[functions."…"]`-Abschnitte bleiben. Auf den
durchreichenden Seiten greifen die `_redirects`-Regeln zuerst (erzwungen mit `!`).

## Tests (`tests/netlify-bundle.test.mjs`, Node-Testläufer wie die übrigen)

- `siteRole`: `skycheck-de` → primary; `skycheck-fr`, `skycheck-sk`, `enchanting-stardust-f713da` →
  proxy; `''`, `undefined`, `'  '`, `Skycheck-DE`, ` skycheck-de ` → primary; `SkyCheck-FR` → proxy.
- `redirectsText`: genau zwei Regelzeilen in der Reihenfolge `/` (auf `/skycheck.html`),
  `/*` (mit `:splat`), beide `200!`, beide auf `PRIMARY_ORIGIN`, keine Quelle unter `/.netlify`,
  kein anderer Host.
- `shouldBuild`: primary immer true (auch wenn `changed` false liefert oder wirft); proxy ohne
  `cachedRef` → true; gleiche Refs → true, ohne `changed` aufzurufen; proxy unverändert → false; proxy geändert → true; proxy, `changed` wirft → true;
  `changed` bekommt genau `PROXY_WATCH`.
- `runBuild` in einem Temp-Verzeichnis (`fs.mkdtempSync` unter `os.tmpdir()`): primary lässt alles
  unberührt (keine `_redirects`, `netlify/functions` bleibt); proxy schreibt `_redirects` mit
  `redirectsText()` und entfernt `netlify/functions`, lässt andere Dateien stehen; proxy ohne
  `netlify/functions` wirft nicht.
- `netlify-build.mjs` direkt als Kindprozess in einem Temp-Verzeichnis: `skycheck-fr` schreibt
  `_redirects` und entfernt `netlify/functions`; `skycheck-de` ändert nichts.
- `netlify-ignore.mjs` als Kindprozess in einem Temp-Git-Repository mit zwei Commits: Exit 0 für
  `skycheck-fr`, wenn sich nur eine andere Datei geändert hat; Exit 1, wenn `scripts/netlify-site.mjs`
  geändert wurde; Exit 1 für `skycheck-de`; Exit 1 für `skycheck-fr` ohne `CACHED_COMMIT_REF`;
  Exit 1 bei einem Ref mit Schadzeichen (z. B. `abc; rm -rf x`), ohne dass etwas ausgeführt wird; Exit 1 bei gleichen Refs; die Meldezeile nennt Seite, Rolle und
  Refs und nie einen ungültigen Rohwert.
- `netlify.toml`: enthält den `[build]`-Abschnitt mit genau diesen drei Werten; `PROXY_WATCH`-Dateien
  existieren; die vorhandenen Abschnitte (Redirect `/` → `/skycheck.html`, CSP-Kopfzeile,
  `included_files`) sind weiter vorhanden.

## Was erst an einer Pilot-Seite belegbar ist (nicht Teil dieses Pakets)

Pilot als Deploy Preview bzw. Branch-Deploy **einer** Seite (kostet keine Credits). Kein Push auf
den Produktionsbranch als Pilot: der erste Push stellt alle Seiten gleichzeitig um.

- P1: Zwei Bauten ohne Regeländerung brechen ab und kosten nichts (Refs im Log).
- P2 (Pflicht): Dieselbe Zonen-Function über die Pilot-Seite binnen 5 Minuten mit zwei Orten und
  zwei Ländern — die Antworten sind verschieden und gleich denen von `skycheck-de` (Cache-Schlüssel
  mit Query); sonst `Netlify-Vary: query` in den Functions setzen.
- P3: Alle 13 Functions über die Pilot-Adresse.
- P4: `/`, `/skycheck.html`, `/?country=fr`, eine 404-Adresse; die Adresszeile bleibt.
- P5: `skycheck-de` selbst per Deploy Preview (13 Functions, `/` geht; in der Netlify-Oberfläche
  gesetzte Werte für Base directory, Publish, Build command ansehen).
- P6: Alle Seiten im selben Team, keine passwortgeschützt.
- P7: CSP und `no-cache` von `/sw.js` kommen an, eine neue Version ist sofort sichtbar, `/data/*`
  prüfen.
- P8: Verbrauch nach einigen Tagen ansehen.

## Bekannte Nachteile

Fällt `skycheck-de` aus, fallen alle Länder aus. Jeder Aufruf zählt bei zwei Seiten. Wird die
Netlify-Seite `skycheck-de` umbenannt, wird sie selbst zum Proxy und alle Länder fallen aus
(`PRIMARY_SITE` vorher anpassen). `PROXY_WATCH`-Dateien sind teuer: jede Änderung, auch ein
Kommentar, liefert alle durchreichenden Seiten neu aus (15 Credits je Seite). Per Build-Hook
ausgelöste Bauten umgehen die Abbruch-Regel; für „Trigger deploy“ ist eine Umgehung nicht belegt.

## Regeln für die Umsetzung

Nur die genannten vier Dateien plus die Testdatei. Keine Abhängigkeiten (kein `package.json`).
Nicht pushen, nichts bei Netlify auslösen, `.env` nicht lesen. Commit-Schlusszeile
`Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
