/* دفتر التجار — العمل بدون نت.
   يخزن ملفات البرنامج على الجهاز حتى يفتح بدون إنترنت. بيانات الحسابات ما تمر من هنا ولا تنرفع لأي مكان. */
var VERSION = 'dt-1.0.0-01b79e7f81';
var ASSETS = ["./", "manifest.webmanifest", "fonts/plex-ar-400.woff2", "fonts/plex-lat-400.woff2", "fonts/plex-ar-500.woff2", "fonts/plex-lat-500.woff2", "fonts/plex-ar-600.woff2", "fonts/plex-lat-600.woff2", "fonts/plex-ar-700.woff2", "fonts/plex-lat-700.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('dt-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* فتح البرنامج: نعرض النسخة المخزونة فوراً، ونجلب الأحدث بالخلفية للمرة الجاية */
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match('./', { ignoreSearch: true }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok && !res.redirected) return c.put('./', res.clone()).then(function () { return res; });
          return res;
        });
        if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
        return net;
      });
    }));
    return;
  }

  /* باقي الملفات (خطوط، أيقونات): من المخزون أولاً */
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  }));
});
