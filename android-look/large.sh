#!/bin/bash
# Temporary proof only: picture the first screen at the largest Android text, top to bottom.
set -u
APK="$1"; OUT="$2"; PKG="com.peacebestillapp.mobile"
mkdir -p "$OUT/tmp"
adb install -r "$APK" || exit 1
adb shell settings put global hide_error_dialogs 1
adb shell settings put system font_scale 2.0
echo "font_scale: $(adb shell settings get system font_scale)" | tee "$OUT/reach.txt"
calm() { # the launcher's "isn't responding" dialog is the emulator's, not the app's
  if adb shell dumpsys window | grep -q "Application Not Responding: com.google.android.apps.nexuslauncher"; then
    adb shell am force-stop com.google.android.apps.nexuslauncher; echo "cleared the launcher dialog" >> "$OUT/reach.txt"; sleep 5
  fi
}
sleep 60
calm
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 45
prev=""
for i in 1 2 3 4 5 6 7 8; do
  calm
  adb exec-out screencap -p > "$OUT/tmp/now.png"
  if [ -n "$prev" ] && cmp -s "$prev" "$OUT/tmp/now.png"; then break; fi
  cp "$OUT/tmp/now.png" "$OUT/home-$i.png"; prev="$OUT/home-$i.png"
  adb shell input swipe 540 1600 540 850 700; sleep 3
done
if adb shell pidof "$PKG" >/dev/null; then echo "app still running" >> "$OUT/reach.txt"; else echo "APP NOT RUNNING" >> "$OUT/reach.txt"; adb logcat -d -t 300 > "$OUT/logcat.txt"; cat "$OUT/reach.txt"; exit 1; fi
cat "$OUT/reach.txt"
