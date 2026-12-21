#!/bin/sh
# Stamp each CSS/JS link in index.html with a hash of the file (?v=1a2b3c4d), so a
# deploy reaches visitors on their next load instead of after GitHub Pages' 10-minute
# cache. The hash only changes when the file does. Run before committing:
#   sh scripts/stamp.sh
set -e
cd "$(dirname "$0")/.."
for f in css/style.css js/sound.js js/boot.js js/main.js js/cmd.js js/flight.js js/flight3d.js js/network.js js/tours.js js/live.js; do
  [ -f "$f" ] || continue
  v=$(shasum "$f" | cut -c1-8)
  esc=$(printf '%s' "$f" | sed 's/\./\\./g')
  sed -i.bak -E "s|\"$esc(\?v=[0-9a-f]+)?\"|\"$f?v=$v\"|" index.html
  rm -f index.html.bak
done
grep -o '"[a-z]*/[a-z0-9]*\.[a-z]*?v=[0-9a-f]*"' index.html
