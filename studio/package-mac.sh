#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="${KIT_APP_OUT:-$HOME/Applications/Magic Class Kit.app}"
mkdir -p "$HOME/Applications"
if [[ -e "$out" && ! -f "$out/Contents/Resources/desktop.cjs" ]]; then exit 1; fi
if [[ ! -e "$out" ]]; then osacompile -o "$out" launcher.applescript; fi
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT
xcrun swiftc -O youtube-keychain.swift -o "$tmpdir/youtube-keychain"
codesign --force --sign - --identifier local.magicclasskit.youtube-keychain "$tmpdir/youtube-keychain"
cp desktop.cjs desktop-youtube.cjs "$tmpdir/youtube-keychain" '../Magic Class Kit.html' "$out/Contents/Resources/"
osacompile -o "$tmpdir/main.scpt" launcher.applescript
cp "$tmpdir/main.scpt" "$out/Contents/Resources/Scripts/main.scpt"
mkdir "$tmpdir/kit.iconset"
for n in 16 32 128 256 512; do
 sips -z $n $n ../icons/icon128.png --out "$tmpdir/kit.iconset/icon_${n}x${n}.png" >/dev/null
 sips -z $((n*2)) $((n*2)) ../icons/icon128.png --out "$tmpdir/kit.iconset/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$tmpdir/kit.iconset" -o "$out/Contents/Resources/applet.icns"
codesign --force --sign - "$out"
