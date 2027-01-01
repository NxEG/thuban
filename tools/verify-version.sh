#!/bin/sh
# يتأكد إن رقم ?v= اللى فى الصفحات هو نفس الرقم اللى بيتحسب من بايتات الأصول.
# الطريقة: نسخة فى مجلد مؤقت، تشغيل السكربت، ومقارنة الصفحات قبل/بعد.
# لو الصفحة اتغيرت، يبقى الرقم المنشور قديم — exit 1.
set -eu
SRC=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cp -R "$SRC" "$TMP/app"
cd "$TMP/app"
mkdir -p "$TMP/before"
for f in *.html; do cp "$f" "$TMP/before/$f"; done
python3 tools/stamp_version.py . | sed 's/^/  /'
fail=0
for f in *.html; do
  if ! cmp -s "$f" "$TMP/before/$f"; then
    echo "FAIL: $f — الرقم المنشور مش مطابق للمحسوب"
    diff "$TMP/before/$f" "$f" | head -6
    fail=1
  fi
done
if [ "$fail" = "0" ]; then
  V=$(grep -o '?v=[0-9a-f]\{8\}' index.html | head -1 | cut -c4-)
  echo "OK: ?v=$V مطابق للمحسوب من بايتات الأصول"
fi
exit $fail
