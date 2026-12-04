/* Haptic Talk service worker: cache the app shell so it works offline. Bump VERSION on every change. */
var VERSION = 'ht-v1';
var SHELL = ['./', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/timeline.js', 'js/detector.js', 'js/audio.js', 'js/mic.js', 'js/captions.js', 'js/scope.js', 'js/app.js',
  'fonts/plex-serif-600.woff2', 'fonts/plex-serif-400i.woff2', 'fonts/plex-sans-var.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match('index.html'); });
  }));
});
