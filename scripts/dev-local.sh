#!/usr/bin/env bash
set -euo pipefail

DEV_PORT="${DEV_PORT:-5173}"
WORLD="${WORLD:-}"
REBUILD="${REBUILD:-0}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "${REPO_DIR}"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "✖ Node.js and npm are required. Please install Node.js 20+ and retry."
  exit 1
fi

list_available_worlds() {
  for dir in */; do
    slug="${dir%/}"
    if [[ "${slug}" != "node_modules" && "${slug}" != "dist" && "${slug}" != "src" && "${slug}" != "public" && "${slug}" != "scripts" && -f "${slug}/package.json" ]]; then
      echo "${slug}"
    fi
  done | sort
}

# ── Mode A: Single-world hot-reload (HMR) dev server ────────────────────────
if [[ -n "${WORLD}" ]]; then
  WORLD_DIR="${REPO_DIR}/${WORLD}"
  if [[ ! -f "${WORLD_DIR}/package.json" ]]; then
    echo ""
    echo "✖ Unknown world: '${WORLD}'"
    echo "Available worlds:"
    while IFS= read -r slug; do
      echo "  • ${slug}"
    done < <(list_available_worlds)
    echo ""
    exit 1
  fi

  echo ""
  echo "=================================================================="
  echo "  MadeWith-ThreeJS — Single World Dev (HMR)"
  echo "  World   : ${WORLD}"
  echo "  Node    : $(node -v) | npm $(npm -v)"
  echo "  URL     : http://localhost:${DEV_PORT}/"
  echo "=================================================================="
  echo ""

  cd "${WORLD_DIR}"

  if [[ ! -d "node_modules" ]]; then
    echo "[1/2] Installing dependencies for '${WORLD}'..."
    npm install --no-audit --no-fund
  else
    echo "[1/2] Dependencies for '${WORLD}' already installed."
  fi

  echo "[2/2] Starting Vite HMR dev server for '${WORLD}' on port ${DEV_PORT}..."
  echo ""
  exec npx vite --host 0.0.0.0 --port "${DEV_PORT}"
fi

# ── Mode B: Full showcase platform + all worlds ─────────────────────────────
echo ""
echo "=================================================================="
echo "  MadeWith-ThreeJS — Local Development Server (All Worlds)"
echo "  Node    : $(node -v) | npm $(npm -v)"
echo "  Port    : ${DEV_PORT}"
echo "  Rebuild : ${REBUILD}"
echo "=================================================================="
echo ""

echo "[1/4] Checking root dependencies..."
if [[ ! -d "node_modules" ]]; then
  echo "  ↓ Installing root dependencies..."
  npm install --no-audit --no-fund
else
  echo "  ✔ Root node_modules present"
fi

echo ""
echo "[2/4] Preparing all Three.js worlds (install missing deps & build dist)..."
if [[ "${REBUILD}" == "1" || "${REBUILD}" == "true" ]]; then
  node scripts/bundle-worlds.mjs --rebuild
else
  node scripts/bundle-worlds.mjs
fi

echo "[3/4] Local test URLs ready:"
echo ""
echo "  ✦ Showcase Platform : http://localhost:${DEV_PORT}/"
echo ""
echo "  Interactive Worlds:"
READY_COUNT=0
while IFS= read -r slug; do
  if [[ -f "${slug}/dist/index.html" ]]; then
    READY_COUNT=$((READY_COUNT + 1))
    printf "    %02d. %-22s -> http://localhost:%s/worlds/%s/\n" "${READY_COUNT}" "${slug}" "${DEV_PORT}" "${slug}"
  else
    printf "    ⚠  %-22s -> missing dist/index.html\n" "${slug}"
  fi
done < <(list_available_worlds)

echo ""
echo "  Tips:"
echo "    • Edit a single world with live HMR : make dev WORLD=<slug>"
echo "    • Force rebuild all worlds          : make dev REBUILD=1"
echo "    • Custom port                       : make dev DEV_PORT=5174"
echo ""
echo "[4/4] Starting Vite dev server on http://0.0.0.0:${DEV_PORT} ..."
echo ""

exec npx vite --host 0.0.0.0 --port "${DEV_PORT}"
