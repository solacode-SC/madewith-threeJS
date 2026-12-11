#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${DOMAIN:-threejs.solaymanbuilds.com}"
APP_PORT="${APP_PORT:-3010}"
PM2_APP_NAME="${PM2_APP_NAME:-madewith-threejs}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "${EUID}" -eq 0 ]]; then
  SUDO=""
else
  SUDO="sudo"
fi

echo ""
echo "=================================================================="
echo "  MadeWith-ThreeJS — Production Update"
echo "  Domain   : ${DOMAIN}"
echo "  Directory: ${REPO_DIR}"
echo "=================================================================="
echo ""

cd "${REPO_DIR}"

echo "[1/5] Pulling latest changes from Git..."
CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
git fetch origin "${CURRENT_BRANCH}"
git pull --ff-only origin "${CURRENT_BRANCH}"
echo "  ✔ Updated branch '${CURRENT_BRANCH}' to $(git rev-parse --short HEAD)"

echo "[2/5] Installing/updating root dependencies..."
npm install --no-audit --no-fund

echo "[3/5] Rebuilding all Three.js worlds & showcase platform..."
npm run build:all

echo "[4/5] Reloading PM2 production server on port ${APP_PORT}..."
if pm2 describe "${PM2_APP_NAME}" >/dev/null 2>&1; then
  pm2 delete "${PM2_APP_NAME}" >/dev/null 2>&1 || true
fi
APP_PORT="${APP_PORT}" PORT="${APP_PORT}" pm2 start ecosystem.config.cjs --update-env
pm2 save

NGINX_SITE="/etc/nginx/sites-available/${DOMAIN}"
if [[ -f "${NGINX_SITE}" ]]; then
  $SUDO sed -i -E "s|proxy_pass http://127\.0\.0\.1:[0-9]+;|proxy_pass http://127.0.0.1:${APP_PORT};|g" "${NGINX_SITE}"
fi
if command -v nginx >/dev/null 2>&1; then
  $SUDO nginx -t >/dev/null 2>&1 && $SUDO systemctl reload nginx || true
fi

echo "[5/5] Verifying live production health..."
sleep 2
curl -fsS "http://127.0.0.1:${APP_PORT}/healthz" && echo ""
if curl -fsS "https://${DOMAIN}/healthz" >/dev/null 2>&1; then
  echo "  ✔ Live production updated: https://${DOMAIN}"
else
  echo "  ✔ Local production server updated on port ${APP_PORT}"
fi

echo ""
echo "✦ Production update complete!"
echo ""
