#!/usr/bin/env python3
"""stamp_version.py <appdir> — بيدى كل أصل رقم إصدار مشتق من محتواه (مش بإيد).

V = أول ٨ حروف من sha256 لمحتوى الأصول القابلة للكاش (css/js/woff2/svg) ما عدا index.html نفسه
    (عشان مايبقاش فيه دوران: نكتب V جوه index.html، ولو حسبناه من index.html مش هيستقر).
بيحط ?v=V على كل <link href> و<script src> محلى، وبيحدّث تسجيل الـservice worker بجوه index.html.
"""
import hashlib, os, re, sys

d = os.path.abspath(sys.argv[1])
ASSET_EXT = ('.css', '.js', '.woff2', '.svg')
SKIP_DIRS = {'.git', 'node_modules'}

def assets():
    out = []
    for dp, dn, fn in os.walk(d):
        dn[:] = [x for x in dn if x not in SKIP_DIRS]
        for f in fn:
            rel = os.path.relpath(os.path.join(dp, f), d).replace(os.sep, '/')
            if rel == 'index.html' or rel.endswith('.min.js') and False:
                continue
            if rel.endswith(ASSET_EXT) and rel not in ('sw.js',):
                out.append(rel)
    return sorted(out)

h = hashlib.sha256()
for rel in assets():
    h.update(rel.encode())
    h.update(open(os.path.join(d, rel), 'rb').read())
V = h.hexdigest()[:8]

# كل ملف .css/.js التطبيق بيخدمه (مش قايمة بإيد) — أى حاجة تحت vendor/ بتاخد الـstamp أوتوماتيك
served = []
for dp, dn, fn in os.walk(d):
    dn[:] = [x for x in dn if x not in SKIP_DIRS]
    for f in fn:
        rel = os.path.relpath(os.path.join(dp, f), d).replace(os.sep, '/')
        if rel.endswith(('.css', '.js')):
            served.append(rel)
served.sort()

pages = [f for f in sorted(os.listdir(d)) if f.endswith('.html')]
for page in pages:
    p = os.path.join(d, page)
    s = open(p, encoding='utf-8').read()
    for a in served:
        s = re.sub(r'((?:href|src)=")' + re.escape(a) + r'(?![^"]*\?v=)(")',
                   lambda m, a=a: m.group(1) + a + '?v=' + V + m.group(2), s)
        s = re.sub(r'((?:href|src)=")' + re.escape(a) + r'\?v=[0-9a-f]+(")',
                   lambda m, a=a: m.group(1) + a + '?v=' + V + m.group(2), s)
    s = re.sub(r"register\('sw\.js(?:\?v=[0-9a-f]+)?'\)", "register('sw.js?v=" + V + "')", s)
    open(p, 'w', encoding='utf-8').write(s)

# تسجيل الـSW: لازم يكون فى index.html عشان يحمل V (app.js نفسه جزء من حساب V)
ip = os.path.join(d, 'index.html')
s = open(ip, encoding='utf-8').read()
if "serviceWorker" not in s:
    s = s.replace('</body>', """<script>
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js?v=%s').catch(function () {}); });
  }
</script>
</body>""" % V)
    open(ip, 'w', encoding='utf-8').write(s)

# شيل التسجيل القديم من app.js لو لسه موجود (مش عايزين تسجيلين بعنوانين مختلفين)
ap = os.path.join(d, 'app.js')
a = open(ap, encoding='utf-8').read()
a2 = re.sub(r"\n\s*if \('serviceWorker' in navigator\) \{\n\s*window\.addEventListener\('load', function \(\) \{ navigator\.serviceWorker\.register\('sw\.js'\)\.catch\(function \(\) \{\}\) \}\);\n\s*\}\n", "\n", a)
if a2 != a:
    open(ap, 'w', encoding='utf-8').write(a2)
    print('app.js: اتشال منه تسجيل الـSW القديم')

print('V=%s  (من %d أصل)' % (V, len(assets())))
