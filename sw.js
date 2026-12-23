// The games moved to salongames.co.il. A phone that kept this address removes the saved copy, so it always follows the way to the new home.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('card-games-')).map((n) => caches.delete(n))))
      .then(() => self.registration.unregister())
  );
});
