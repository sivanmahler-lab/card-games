// Minimal service worker: caches the app shell (the game pages + icons) so the
// lobby and both games' vs-computer/local modes still open after the first visit, even
// with no connection. Online multiplayer still needs a live network for Firebase either
// way, so this deliberately does NOT try to cache or intercept anything Firebase-related.
// Bump this number whenever a deploy must not be served from an old cache: the activate handler
// below deletes every cache whose name differs from this one.
const CACHE_NAME = 'card-games-v31';
const APP_SHELL = [
  './index.html',
  './whist.html',
  './sheshiyot.html',
  './tv.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './js/ui/turn-alert.js',
  './js/ui/common.js',
  './js/ui/find-table.js',
  './js/ui/salon.js',
  './js/ui/salon.css',
  './js/ui/whist-view.js',
  './js/ui/whist.css',
  './js/ui/sheshiyot-view.js',
  './js/ui/sheshiyot.css',
  './js/ui/tv.js',
  './js/ui/tv.css',
  './js/ui/speech-bubbles.js',
  './js/ai/bot-persona.js',
  './js/online/host-handoff.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Only handle same-origin requests for our own files — everything else (Firebase's
  // SDK scripts, the realtime database connection, Google Fonts, etc.) goes straight to
  // the network untouched.
  if (url.origin !== self.location.origin) return;

  const save = (res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
    }
    return res;
  };
  // Pages, scripts and styles: the network first, so a new version shows on the very next visit and
  // a new page never runs with old scripts. The saved copy is used when there is no connection.
  if (req.mode === 'navigate' || /\.(html|js|css)$/.test(url.pathname) || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then(save).catch(() =>
        caches.match(req, { ignoreSearch: true }).then((c) => c || caches.match('./index.html'))
      )
    );
    return;
  }
  // Pictures and icons: the saved copy first, refreshed in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then(save).catch(() => cached);
      return cached || network;
    })
  );
});
