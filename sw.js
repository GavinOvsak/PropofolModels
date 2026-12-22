// Offline support. Bump VERSION when you change any cached file so installed copies pick up the update.
var VERSION = 'v17';
var CACHE = 'propofol-sim-' + VERSION;
var FONT_CACHE = 'propofol-sim-fonts';
var SHELL = ['./', 'index.html', 'models.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== FONT_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // Google Fonts: serve from cache, refresh in the background.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  if (url.origin !== location.origin) return;

  // Page: try the network first so updates show up, fall back to the cached copy offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      var key = url.pathname.slice(-11) === 'models.html' ? 'models.html' : 'index.html';
      caches.open(CACHE).then(function (c) { c.put(key, copy); });
      return res;
    }).catch(function () { return caches.match(url.pathname.slice(-11) === 'models.html' ? 'models.html' : 'index.html'); }));
    return;
  }

  // Everything else on this site: cache first.
  e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
});
