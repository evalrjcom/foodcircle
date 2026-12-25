#!/usr/bin/env bash
set -euo pipefail
destination=${1:?Supply a staging directory}
mkdir -p "$destination"
cp -r vendor assets "$destination/"
touch "$destination/.nojekyll"
cp index.html start.html launch-042.html launch-041.html launch-040.html launch-039.html launch-038.html launch-037.html launch-036.html foodcircle-037.js foodcircle-038.js foodcircle-039.js foodcircle-040.js foodcircle-041.js foodcircle-042.js \
  recovery.html boot.js start.mjs recovery.js style.css app.js model.mjs sqlite.mjs engines.mjs features.mjs \
  menu-import.mjs exchange.mjs local-tools.mjs toolkit.mjs planning.mjs toolkit-ui.mjs store-adapter.mjs db-worker.js db-client.mjs manifest.webmanifest icon.svg sw.js "$destination/"
