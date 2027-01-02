// Orbite — service worker : fonctionnement hors ligne et mises à jour
// Changer le numéro de version à chaque mise à jour des fichiers (et APP_VERSION dans index.html)
const CACHE = 'orbite-v628';
const FILES = ['./', './index.html', './engine.js', './niveaux.js', './editeur.js', './infini.js', './elite.js', './armes.js', './qr.js', './enligne.js', './stats.js', './langues.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', ...['n1', 'n2', 'n3', 'n5', 'n6', 'n7', 'n5b', 'n6b', 'f1', 'f2', 'f3', 'f4', 'e1', 'e2', 'e3', 'e4'].map(k => `./tuto-${k}.jpg`)];

self.addEventListener('install', e => {
  // cache: 'reload' : récupère les fichiers sur le serveur, pas dans le cache du navigateur
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

// hors ligne : tout est servi depuis le cache ; une page demandée (même avec ?paramètres ou une autre adresse)
// retombe sur index.html si le réseau ne répond pas
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() =>
      e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
