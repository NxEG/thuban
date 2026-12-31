/* عامل خدمة للعمل بدون إنترنت. الكاش بنفس الأصل فقط، وببادئة اسم التطبيق.
   قاعدة القالب: أى أصل بيتطلب بـ?v= لازم يتخزن بنفس الـ?v= بالحرف.
   عشان كده الـprecache بيقرا index.html نفسه ويستخرج الروابط الحقيقية،
   مش قايمة مكتوبة بإيد بتتقادم مع أول build. */
var CACHE = 'thuban-v2';
var PREFIX = 'thuban-';

function urlsFrom(html) {
  var out = {}, m, re = /(?:href|src)\s*=\s*["']([^"'#?][^"'#]*)["']/g;
  while ((m = re.exec(html))) {
    var u = m[1];
    if (/^(https?:|data:|mailto:|#|\/\/)/.test(u)) continue;
    out[u] = 1;
  }
  out['./'] = 1;
  out['index.html'] = 1;
  return Object.keys(out);
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    fetch('index.html', { cache: 'reload' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .catch(function (err) { console.warn('تعذّر قراءة index.html للـprecache:', err); return ''; })
      .then(function (html) {
        var list = urlsFrom(html || '');
        ['privacy.html', 'manifest.webmanifest', 'icons/icon.svg'].forEach(function (u) {
          if (list.indexOf(u) < 0) list.push(u);
        });
        return caches.open(CACHE).then(function (c) {
          return Promise.all(list.map(function (u) {
            return c.add(new Request(u, { cache: 'reload' })).catch(function (err) {
              console.warn('تعذّر تخزين أصل:', u, err);
            });
          }));
        });
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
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
      /* نفس المسار بـ?v= تانى: نستخدم اللى فى الكاش لو الملف واحد */
      return caches.match(req, { ignoreSearch: true }).then(function (same) {
        if (same) return same;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function (err) { console.warn('تعذّر تخزين الطلب:', err); });
          }
          return res;
        }).catch(function (err) {
          console.warn('فشل الشبكة والملف مش فى الكاش:', req.url, err);
          /* مش بنرجّع HTML مكان CSS/JS: ده بيكسر التطبيق ويسيب الصفحة شغالة */
          return new Response('', { status: 504, statusText: 'offline', headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        });
      });
    })
  );
});
