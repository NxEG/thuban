/* ثُعبان — عامل خدمة للعمل بدون إنترنت. الكاش بنفس الأصل فقط، وببادئة اسم التطبيق. */
var CACHE = 'thuban-v1';
var PREFIX = 'thuban-';
var ASSETS = [
  './',
  'index.html',
  'privacy.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon-180.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      /* بادئة التطبيق فقط — مش كاش التطبيقات التانية على نفس النطاق */
      return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
                            .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isNavigation(req) {
  if (req.mode === 'navigate') return true;
  var acc = req.headers.get('accept') || '';
  return acc.indexOf('text/html') >= 0;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  if (isNavigation(req)) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function (err) { console.warn('تعذّر تخزين الصفحة:', err); });
        }
        return res;
      }).catch(function (err) {
        console.warn('الشبكة وقعت، بنجيب الصفحة من الكاش:', err);
        return caches.match(req).then(function (hit) {
          return hit || caches.match('index.html') || caches.match('./');
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function (err) { console.warn('تعذّر تخزين الطلب:', err); });
        }
        return res;
      }).catch(function (err) {
        console.warn('فشل الشبكة والملف مش فى الكاش:', req.url, err);
        return caches.match('index.html');
      });
    })
  );
});
