#!/bin/sh
# Builds public/heute-opener.apk. Needs (Ubuntu): aapt apksigner dalvik-exchange zipalign libandroid-23-java and a JDK.
# The signing key is made for this one build and then deleted, so nobody can publish an update in its name.
# After a rebuild, the old helper has to be uninstalled before the new one can be installed.
set -eu
cd "$(dirname "$0")"
SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
OUT=$(mktemp -d)
trap 'rm -r "$OUT"' EXIT
javac -nowarn --release 8 -cp "$SDK" -d "$OUT" Open.java
(cd "$OUT" && dalvik-exchange --dex --output=classes.dex o/Open.class)
aapt package -f -M AndroidManifest.xml -S res -I "$SDK" -F "$OUT/a.apk"
(cd "$OUT" && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 "$OUT/a.apk" "$OUT/b.apk"
PASS=$(head -c 24 /dev/urandom | base64)
export PASS
keytool -genkeypair -keystore "$OUT/key" -storepass:env PASS -keyalg RSA -keysize 3072 -validity 20000 -alias heute -dname "CN=Heute opener"
apksigner sign --ks "$OUT/key" --ks-pass env:PASS --v4-signing-enabled false --out ../public/heute-opener.apk "$OUT/b.apk"
apksigner verify --min-sdk-version 23 ../public/heute-opener.apk
