// Gebündelte Netlify-Auslieferung: nur skycheck-de liefert selbst aus, alle anderen
// Seiten reichen jede Anfrage dorthin durch. Reine Logik, keine Seiteneffekte beim Import.

export const PRIMARY_SITE = 'skycheck-de';
export const PRIMARY_ORIGIN = 'https://skycheck-de.netlify.app';

// Ändert sich eine dieser Dateien, werden die durchreichenden Seiten neu ausgeliefert.
export const PROXY_WATCH = ['scripts/netlify-site.mjs', 'scripts/netlify-build.mjs', 'scripts/netlify-ignore.mjs'];

// Ohne Namen (lokal, unbekannt) verhält sich alles wie die Hauptseite.
export function siteRole(siteName) {
  return !siteName || siteName === PRIMARY_SITE ? 'primary' : 'proxy';
}

// "/" steht ausdrücklich da: skycheck-de schreibt "/" selbst um, und Netlify erlaubt nur einen Hop.
export function redirectsText() {
  return `/  ${PRIMARY_ORIGIN}/skycheck.html  200!\n/*  ${PRIMARY_ORIGIN}/:splat  200!\n`;
}

export function shouldBuild({ siteName, cachedRef, commitRef, changed }) {
  if (siteRole(siteName) === 'primary') return true;
  if (!cachedRef || !commitRef) return true;
  try {
    return changed(cachedRef, commitRef, PROXY_WATCH);
  } catch {
    return true; // lieber einmal bauen als eine veraltete Regel behalten
  }
}
