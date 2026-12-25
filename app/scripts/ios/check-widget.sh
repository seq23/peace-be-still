#!/bin/sh
# The built iPhone app must hold the home-screen widget, and both must be allowed into the App Group her choice is
# kept in: without either, it ships as an empty tile. Usage: sh scripts/ios/check-widget.sh <the .app folder>
app="$1"
widget="$app/PlugIns/ExpoWidgetsTarget.appex"
group="group.com.peacebestillapp.mobile"
[ -d "$widget" ] || { echo "NAMED STOP IPA_WIDGET_MISSING"; exit 3; }
id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$widget/Info.plist")
[ "$id" = "com.peacebestillapp.mobile.ExpoWidgetsTarget" ] || { echo "NAMED STOP IPA_WIDGET_BUNDLE_ID $id"; exit 3; }
entitlements=$(mktemp)
trap 'rm -f "$entitlements"' EXIT
for bundle in "$app" "$widget"; do
  codesign -d --entitlements - --xml "$bundle" > "$entitlements" 2>/dev/null
  /usr/libexec/PlistBuddy -c 'Print :com.apple.security.application-groups' "$entitlements" 2>/dev/null | grep -qx " *$group" \
    || { echo "NAMED STOP IPA_WIDGET_GROUP_MISSING $(basename "$bundle")"; exit 3; }
done
echo "OUTPUT ipa widget: extension inside, App Group on both"
