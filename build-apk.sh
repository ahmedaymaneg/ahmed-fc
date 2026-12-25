#!/usr/bin/env bash
# Build AHMED FC debug-signed APK without Gradle, using only the Android SDK build-tools.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
PLATFORM="$(ls -d "$SDK"/platforms/android-* 2>/dev/null | sort -V | tail -1)"
JAR="$PLATFORM/android.jar"
APP="$ROOT/android"
OUT="$ROOT/build"
echo "build-tools: $BT"
echo "platform:    $PLATFORM"
[ -x "$BT/aapt2" ] || { echo "aapt2 missing"; exit 1; }
[ -f "$JAR" ] || { echo "android.jar missing"; exit 1; }

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"

# 1. web assets into the APK assets
rm -rf "$APP/assets/www"
mkdir -p "$APP/assets/www"
cp "$ROOT/index.html" "$ROOT/manifest.json" "$APP/assets/www/"
cp -r "$ROOT/css" "$ROOT/js" "$ROOT/assets" "$APP/assets/www/"
rm -f "$APP/assets/www/assets/fonts/OFL.txt" || true

# 2. launcher icons
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  den="${d%%:*}"; size="${d##*:}"
  mkdir -p "$APP/res/mipmap-$den"
  python3 - "$ROOT/assets/icon-512.png" "$APP/res/mipmap-$den/ic_launcher.png" "$size" <<'PY'
import sys
from PIL import Image
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
Image.open(src).convert('RGBA').resize((size, size), Image.LANCZOS).save(dst)
PY
done

# 3. compile + link resources
"$BT/aapt2" compile --dir "$APP/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" \
  -I "$JAR" \
  --manifest "$APP/AndroidManifest.xml" \
  -R "$OUT/res.zip" \
  -A "$APP/assets" \
  --java "$OUT/gen" \
  --min-sdk-version 26 --target-sdk-version 34 \
  --version-code 1 --version-name 1.0 \
  --auto-add-overlay

# 4. java -> dex
javac -source 1.8 -target 1.8 -nowarn -bootclasspath "$JAR" -d "$OUT/classes" \
  $(find "$APP/src" "$OUT/gen" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 26 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')

# 5. pack
cp "$OUT/base.apk" "$OUT/unsigned.apk"
( cd "$OUT/dex" && zip -q -X "$OUT/unsigned.apk" classes.dex )
( cd "$APP" && zip -q -r -X "$OUT/unsigned.apk" assets )

# 6. align + sign
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KS="$OUT/ahmedfc.keystore"
keytool -genkeypair -keystore "$KS" -storepass ahmedfc -keypass ahmedfc \
  -alias ahmedfc -keyalg RSA -keysize 2048 -validity 12000 \
  -dname "CN=AHMED FC, O=Ahmed Ayman, C=EG" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:ahmedfc --key-pass pass:ahmedfc \
  --out "$ROOT/AHMED-FC.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$ROOT/AHMED-FC.apk" | head -5
ls -l "$ROOT/AHMED-FC.apk"
