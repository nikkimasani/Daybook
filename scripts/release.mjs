// Run after changing anything in public/: node scripts/release.mjs
// Lists every file for offline use and gives the saved copy a new name, so installed apps pick up the change.
import fs from 'node:fs'; import { createHash } from 'node:crypto'
const dir = new URL('../public/', import.meta.url), h = createHash('sha256')
const files = fs.readdirSync(dir).filter(f => f !== 'sw.js' && f !== 'index.html').sort()
for (const f of ['index.html', ...files]) h.update(f).update(fs.readFileSync(new URL(f, dir)))
fs.writeFileSync(new URL('sw.js', dir), `// Made by scripts/release.mjs. Paths are relative because the Toolbox also serves Daybook at /daybook/.
const CACHE = 'daybook-${h.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./', ...files], null, 2)};
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('daybook-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// The saved copy opens first, with or without internet. A new version downloads in the background and shows next time.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : u.origin + u.pathname;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(r => r || fetch(e.request)));
});
`)
console.log(files.length + 1, 'files')
