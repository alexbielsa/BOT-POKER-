#!/bin/sh
# Reconstruye index.html a partir de src/
cd "$(dirname "$0")"
{ cat src/head.html src/asesor.html src/mesa.html src/body.html; echo '<script>{'; cat src/engine.js src/solver.js src/advisor.js src/history.js src/ui.js src/hu.js src/asesor-ui.js; echo 'huScore();'; echo '}</script></body></html>'; } > index.html
