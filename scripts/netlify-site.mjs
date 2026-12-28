// Gebündelte Netlify-Auslieferung: nur skycheck-de liefert selbst aus, alle anderen
// Seiten reichen jede Anfrage dorthin durch. Reine Logik, keine Seiteneffekte beim Import.
//
// ACHTUNG:
// - PRIMARY_SITE ist der Netlify-Name der Hauptseite. Wird die Seite umbenannt, wird sie selbst
//   zum Proxy und alle Länder fallen aus: die Konstante vorher anpassen.
// - Jede Änderung an einer PROXY_WATCH-Datei, auch ein Kommentar, liefert alle durchreichenden
//   Seiten neu aus (15 Credits je Seite).

export const PRIMARY_SITE = 'skycheck-de';
export const PRIMARY_ORIGIN = 'https://skycheck-de.netlify.app';

// Ändert sich eine dieser Dateien, werden die durchreichenden Seiten neu ausgeliefert.
export const PROXY_WATCH = ['scripts/netlify-site.mjs', 'scripts/netlify-build.mjs', 'scripts/netlify-ignore.mjs'];

// Ohne Namen (lokal, unbekannt) verhält sich alles wie die Hauptseite.
export function siteRole(siteName) {
  const name = (siteName ?? '').trim().toLowerCase();
  return !name || name === PRIMARY_SITE ? 'primary' : 'proxy';
}

// "/" steht ausdrücklich da: skycheck-de schreibt "/" selbst um, und Netlify erlaubt nur einen Hop.
// Netlify lehnt Regeln mit Quelle unter /.netlify ab ("Invalid /.netlify path in redirect source");
// Function-Aufrufe laufen über die Regel /*, weil die durchreichende Seite keine eigenen Functions hat.
export function redirectsText() {
  return [
    `/  ${PRIMARY_ORIGIN}/skycheck.html  200!`,
    `/*  ${PRIMARY_ORIGIN}/:splat  200!`,
  ].join('\n') + '\n';
}

export function shouldBuild({ siteName, cachedRef, commitRef, changed }) {
  if (siteRole(siteName) === 'primary') return true;
  // Ohne Cache setzt Netlify CACHED_COMMIT_REF gleich COMMIT_REF: dann ist nichts vergleichbar.
  if (!cachedRef || !commitRef || cachedRef === commitRef) return true;
  try {
    return changed(cachedRef, commitRef, PROXY_WATCH);
  } catch {
    return true; // lieber einmal bauen als eine veraltete Regel behalten
  }
}
