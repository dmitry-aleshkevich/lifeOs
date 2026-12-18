#!/bin/bash
# Собирает «LifeOS Фокус» и ставит в ~/Applications. Автозапуск программа включает себе сама при первом старте.
set -e
cd "$(dirname "$0")"; DIR="${1:-$HOME/Applications}"; APP="$DIR/LifeOS Фокус.app"; T=$(mktemp -d)
mkdir -p "$DIR" "$T/a.app/Contents/MacOS" "$T/a.app/Contents/Resources"
swiftc -O main.swift -o "$T/a.app/Contents/MacOS/LifeOSFocus"
mkdir "$T/i.iconset"; for s in 16 32 128 256 512; do sips -z $s $s ../../icon-512.png --out "$T/i.iconset/icon_${s}x${s}.png" >/dev/null; done
iconutil -c icns "$T/i.iconset" -o "$T/a.app/Contents/Resources/icon.icns"
cat > "$T/a.app/Contents/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>local.lifeos.focus</string>
<key>CFBundleName</key><string>LifeOS Фокус</string>
<key>CFBundleExecutable</key><string>LifeOSFocus</string>
<key>CFBundleIconFile</key><string>icon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>LSUIElement</key><true/>
</dict></plist>
P
codesign --force -s - "$T/a.app"
rm -rf "$APP"; mv "$T/a.app" "$APP"; rm -rf "$T"
echo "Готово: $APP"
