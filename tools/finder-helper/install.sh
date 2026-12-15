#!/bin/bash
# Ставит помощника «LifeOS Finder» в ~/Applications и регистрирует ссылки lifeos-finder://
set -e
cd "$(dirname "$0")"; APP="$HOME/Applications/LifeOS Finder.app"; mkdir -p "$HOME/Applications"; rm -rf "$APP"
osacompile -o "$APP" main.applescript
P="$APP/Contents/Info.plist"; B=/usr/libexec/PlistBuddy
$B -c "Delete :CFBundleIdentifier" "$P" 2>/dev/null || true
$B -c "Add :CFBundleIdentifier string local.lifeos.finder" -c "Add :LSUIElement bool true" \
  -c "Add :CFBundleURLTypes array" -c "Add :CFBundleURLTypes:0 dict" -c "Add :CFBundleURLTypes:0:CFBundleURLName string LifeOS Finder" \
  -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string lifeos-finder" "$P"
codesign --force --deep -s - "$APP"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
echo "Готово: $APP"
