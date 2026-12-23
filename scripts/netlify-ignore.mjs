// Netlify-Abbruch-Regel ([build] ignore): Exit 1 = bauen, Exit 0 = abbrechen.
import { execFileSync } from 'node:child_process';
import { shouldBuild, siteRole } from './netlify-site.mjs';

const ref = (value) => (/^[0-9a-f]{7,40}$/i.test(value ?? '') ? value : undefined);
// Fürs Log: nie den Rohwert eines ungültigen Refs ausgeben.
const shown = (value) => ref(value) ?? (value ? 'ungültig' : 'fehlt');

// git diff --quiet: Exit 0 = unverändert, Exit 1 = geändert, sonst Fehler.
function changed(cached, commit, files) {
  try {
    execFileSync('git', ['diff', '--quiet', cached, commit, '--', ...files], { stdio: 'ignore' });
    return false;
  } catch (error) {
    if (error.status === 1) return true;
    throw error;
  }
}

const siteName = process.env.SITE_NAME;
const build = shouldBuild({
  siteName,
  cachedRef: ref(process.env.CACHED_COMMIT_REF),
  commitRef: ref(process.env.COMMIT_REF),
  changed,
});
console.log(
  `netlify-ignore: ${siteName || '(ohne SITE_NAME)'} (${siteRole(siteName)}), ` +
  `CACHED_COMMIT_REF=${shown(process.env.CACHED_COMMIT_REF)} COMMIT_REF=${shown(process.env.COMMIT_REF)}: ` +
  `${build ? 'bauen' : 'abbrechen, Durchreich-Regeln unverändert'}.`,
);
process.exitCode = build ? 1 : 0;
