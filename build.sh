#!/bin/sh
# Reconstruye index.html a partir de src/
cd "$(dirname "$0")"
{ cat src/head.html src/body.html; echo '<script>{'; cat src/engine.js src/solver.js src/ui.js src/hu.js; echo 'huScore();'; echo '}</script></body></html>'; } > index.html
