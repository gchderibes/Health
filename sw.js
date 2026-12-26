/* Service worker : l'app s'ouvre même sans réseau.
   Réseau d'abord (pour recevoir les mises à jour), copie locale sinon.
   Les appels à GitHub (données) ne passent jamais par ce cache. */
const CACHE = 'sante-v11';
const COQUILLE = ['./', 'index.html', 'css/base.css', 'css/style.css', 'css/app.css',
  'js/d3.min.js', 'js/engine.js', 'js/fond.js', 'js/app.js', 'js/forms.js', 'js/aliments.js', 'js/visuel.js', 'js/seance.js', 'js/dictee.js',
  'oura.html', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'img/fond.jpg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, {cache: 'no-cache'}).then((r) => {
      if (r && r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); }
      return r;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then((r) => r || caches.match('index.html')))
  );
});
