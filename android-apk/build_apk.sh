#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="/home/antigravity"
APK_DIR="$ROOT_DIR/android-apk"
BUILD_DIR="$APK_DIR/build"
SDK="/opt/android-sdk"
BT="$SDK/build-tools/35.0.0"
PLATFORM_JAR="$SDK/platforms/android-35/android.jar"
KEYSTORE="$APK_DIR/vectoria-release.keystore"
OUT_APK="$ROOT_DIR/Vectoria-Royale.apk"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/res" "$BUILD_DIR/compiled_res" "$BUILD_DIR/gen" "$BUILD_DIR/obj" "$BUILD_DIR/dex" "$BUILD_DIR/assets/www"

# 1. Copy built Vite web bundle into APK assets/www/ (excluding any previously staged APK binary)
cp -r "$ROOT_DIR/dist/." "$BUILD_DIR/assets/www/"
rm -f "$BUILD_DIR/assets/www/Vectoria-Royale.apk"

# 2. Generate crisp Royal Blue & Gold Shield Launcher Icons (mdpi..xxxhdpi) from hero_knight.webp
python3 - <<'PY'
import os
from PIL import Image, ImageDraw

root = "/home/antigravity"
build_res = f"{root}/android-apk/build/res"
knight = Image.open(f"{root}/public/art/hero_knight.webp").convert("RGBA")

sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

# Build a clean 512x512 master icon first
master = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
draw = ImageDraw.Draw(master)
# Rounded Royal Blue & Gold crest badge
draw.rounded_rectangle([12, 12, 500, 500], radius=104, fill=(29, 78, 216, 255), outline=(250, 204, 21, 255), width=24)
draw.rounded_rectangle([40, 40, 472, 472], radius=82, fill=(37, 99, 235, 255), outline=(254, 240, 138, 255), width=8)

# Fit knight portrait cleanly inside badge
knight_copy = knight.copy()
knight_copy.thumbnail((410, 410), Image.Resampling.LANCZOS)
kx = (512 - knight_copy.width) // 2
ky = (512 - knight_copy.height) // 2 + 10
master.alpha_composite(knight_copy, (kx, ky))

for folder, px in sizes.items():
    d = os.path.join(build_res, folder)
    os.makedirs(d, exist_ok=True)
    master.resize((px, px), Image.Resampling.LANCZOS).save(os.path.join(d, "ic_launcher.png"), "PNG")
print("Generated launcher icons successfully.")
PY

# 3. Compile Android resources with aapt2
"$BT/aapt2" compile --dir "$BUILD_DIR/res" -o "$BUILD_DIR/compiled_res/res.zip"

# 4. Link resources + AndroidManifest + assets/ into base unsigned APK & generate R.java
"$BT/aapt2" link \
  -o "$BUILD_DIR/unsigned.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$APK_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  -A "$BUILD_DIR/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 5 \
  --version-name "4.0.0" \
  "$BUILD_DIR/compiled_res/res.zip"

# 5. Compile Java sources -> .class (Java 11 bytecode for d8)
javac -source 11 -target 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_DIR/obj" \
  "$APK_DIR/src/com/vectoria/royale/MainActivity.java" \
  "$BUILD_DIR/gen/com/vectoria/royale/R.java"

# 6. Convert .class -> classes.dex via Android d8
"$BT/d8" \
  --min-api 24 \
  --lib "$PLATFORM_JAR" \
  --output "$BUILD_DIR/dex" \
  "$BUILD_DIR/obj/com/vectoria/royale/"*.class

# 7. Inject classes.dex into unsigned.apk
python3 - <<'PY'
import zipfile
apk_path = "/home/antigravity/android-apk/build/unsigned.apk"
dex_path = "/home/antigravity/android-apk/build/dex/classes.dex"
with zipfile.ZipFile(apk_path, "a", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(dex_path, "classes.dex")
print("Injected classes.dex into APK.")
PY

# 8. Zipalign APK
"$BT/zipalign" -f -p 4 "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

# 9. Create signing keystore if not present
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias vectoria \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass vectoria2026 \
    -keypass vectoria2026 \
    -dname "CN=VECTORIA Royale, OU=Mobile, O=Vectoria, L=Berlin, C=DE"
fi

# 10. Sign & verify final installable APK (v1 + v2 + v3 signatures for all Android versions!)
"$BT/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias vectoria \
  --ks-pass pass:vectoria2026 \
  --key-pass pass:vectoria2026 \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

"$BT/apksigner" verify --verbose "$OUT_APK"
ls -lh "$OUT_APK"
