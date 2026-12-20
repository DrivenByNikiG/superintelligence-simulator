#!/bin/zsh
set -eu
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
mkdir -p .cache/tmp
export TMPDIR="$PWD/.cache/tmp"
export npm_config_cache="$PWD/.cache/npm"
if command -v npm >/dev/null && command -v node >/dev/null; then
  echo "Installing local packages, checking the project, then starting Next.js on port 3001."
  npm install
  npm test
  npm run lint
  npm run build
  exec npm run dev -- --hostname 127.0.0.1
fi
echo "npm is unavailable. Using the standalone preview with the same simulation engine."
if command -v node >/dev/null; then
  exec node scripts/serve-offline.mjs
elif [[ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" ]]; then
  exec "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" scripts/serve-offline.mjs
fi
echo "Open Simulator.html directly to use the offline application."
exit 1
