#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="$HOME/Applications/Magic Class Kit.app"
mkdir -p "$HOME/Applications"
if [[ -e "$out" && ! -f "$out/Contents/Resources/desktop.cjs" ]]; then exit 1; fi
if [[ ! -e "$out" ]]; then osacompile -o "$out" launcher.applescript; fi
cp desktop.cjs '../Magic Class Kit.html' "$out/Contents/Resources/"
tmpdir=$(mktemp -d)
osacompile -o "$tmpdir/main.scpt" launcher.applescript
cp "$tmpdir/main.scpt" "$out/Contents/Resources/Scripts/main.scpt"
mkdir "$tmpdir/kit.iconset"
for n in 16 32 128 256 512; do
 sips -z $n $n ../icons/icon128.png --out "$tmpdir/kit.iconset/icon_${n}x${n}.png" >/dev/null
 sips -z $((n*2)) $((n*2)) ../icons/icon128.png --out "$tmpdir/kit.iconset/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$tmpdir/kit.iconset" -o "$out/Contents/Resources/applet.icns"
codesign --force --sign - "$out"
