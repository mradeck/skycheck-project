// Netlify-Bauschritt ([build] command). Auf durchreichenden Seiten: _redirects schreiben
// und die eigenen Functions entfernen, damit auch /.netlify/functions/* durchgereicht wird.
import { existsSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redirectsText, siteRole } from './netlify-site.mjs';

export function runBuild({ siteName, cwd }) {
  const role = siteRole(siteName);
  if (role === 'primary') return { role, wrote: false, removed: false };
  writeFileSync(join(cwd, '_redirects'), redirectsText());
  const functions = join(cwd, 'netlify', 'functions');
  const removed = existsSync(functions);
  rmSync(functions, { recursive: true, force: true });
  return { role, wrote: true, removed };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siteName = process.env.SITE_NAME;
  const { role, removed } = runBuild({ siteName, cwd: process.cwd() });
  if (role === 'primary') {
    console.log(`netlify-build: ${siteName || '(ohne SITE_NAME)'} liefert selbst aus, nichts zu tun.`);
  } else {
    console.log(`netlify-build: ${siteName} reicht durch: _redirects geschrieben, netlify/functions ${removed ? 'entfernt' : 'nicht vorhanden'}.`);
  }
}
