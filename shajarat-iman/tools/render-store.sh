#!/bin/bash
# Renders the pages made by make-store-screens.py with headless Edge (run from the project root).
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
mkdir -p docs/store/screens
for f in tools/icon-src/store-0*.html; do
  n=$(basename "$f" .html); n=${n#store-}
  "$EDGE" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1080,1920 \
    --screenshot="$(pwd -W)/docs/store/screens/$n.png" "file:///$(pwd -W)/$f" >/dev/null 2>&1
  echo "$n"
done
"$EDGE" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1024,500 \
  --screenshot="$(pwd -W)/docs/store/feature-graphic.png" "file:///$(pwd -W)/tools/icon-src/store-feature.html" >/dev/null 2>&1
echo feature-graphic
