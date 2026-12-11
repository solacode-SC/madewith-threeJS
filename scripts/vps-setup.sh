#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${DOMAIN:-threejs.solaymanbuilds.com}"
EMAIL="${EMAIL:-elmouden00den@gmail.com}"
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
echo "  MadeWith-ThreeJS — Full VPS Production Setup"
echo "  Domain   : ${DOMAIN}"
echo "  SSL Mail : ${EMAIL}"
echo "  Port     : ${APP_PORT}"
echo "  Directory: ${REPO_DIR}"
echo "=================================================================="
echo ""

echo "[1/8] Installing system packages (git, curl, nginx, certbot, ufw, build-essential)..."
$SUDO apt-get update -y
$SUDO apt-get install -y curl git ca-certificates gnupg make build-essential nginx certbot python3-certbot-nginx ufw

echo "[2/8] Ensuring Node.js 22 LTS & PM2 are installed..."
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
  if [[ "${NODE_MAJOR}" -ge 20 ]]; then
    NEED_NODE=0
    echo "  ✔ Node.js $(node -v) already installed"
  fi
fi

if [[ "${NEED_NODE}" -eq 1 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO -E bash -
  $SUDO apt-get install -y nodejs
  echo "  ✔ Installed Node.js $(node -v)"
fi

if ! command -v pm2 >/dev/null 2>&1; then
  $SUDO npm install -g pm2
  echo "  ✔ Installed PM2 $(pm2 -v)"
else
  echo "  ✔ PM2 $(pm2 -v) already installed"
fi

echo "[3/8] Configuring UFW firewall (SSH, HTTP 80, HTTPS 443)..."
$SUDO ufw allow OpenSSH >/dev/null 2>&1 || true
$SUDO ufw allow 'Nginx Full' >/dev/null 2>&1 || true
if $SUDO ufw status | grep -qi "inactive"; then
  echo "y" | $SUDO ufw enable >/dev/null 2>&1 || true
fi
echo "  ✔ Firewall configured"

echo "[4/8] Installing npm dependencies & building all Three.js worlds..."
cd "${REPO_DIR}"
npm install --no-audit --no-fund
npm run build:all

echo "[5/8] Writing Nginx reverse proxy configuration for ${DOMAIN}..."
NGINX_SITE="/etc/nginx/sites-available/${DOMAIN}"
$SUDO tee "${NGINX_SITE}" >/dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    client_max_body_size 32M;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
    }
}
EOF

$SUDO ln -sfn "${NGINX_SITE}" "/etc/nginx/sites-enabled/${DOMAIN}"
if [[ -e /etc/nginx/sites-enabled/default ]]; then
  $SUDO rm -f /etc/nginx/sites-enabled/default
fi
$SUDO nginx -t
$SUDO systemctl enable nginx
$SUDO systemctl reload nginx
echo "  ✔ Nginx configured and reloaded"

echo "[6/8] Starting production server with PM2 on port ${APP_PORT}..."
cd "${REPO_DIR}"
if pm2 describe "${PM2_APP_NAME}" >/dev/null 2>&1; then
  pm2 delete "${PM2_APP_NAME}" >/dev/null 2>&1 || true
fi
APP_PORT="${APP_PORT}" PORT="${APP_PORT}" pm2 start ecosystem.config.cjs --update-env
pm2 save

# Configure PM2 to start automatically on VPS reboot
CURRENT_USER="$(whoami)"
CURRENT_HOME="${HOME}"
$SUDO env PATH="$PATH:/usr/bin:/usr/local/bin" pm2 startup systemd -u "${CURRENT_USER}" --hp "${CURRENT_HOME}" >/dev/null 2>&1 || true
pm2 save
echo "  ✔ PM2 running and persisted for reboot"

echo "[7/8] Provisioning Let's Encrypt HTTPS SSL certificate for ${DOMAIN}..."
if $SUDO certbot --nginx \
  -d "${DOMAIN}" \
  --non-interactive \
  --agree-tos \
  --email "${EMAIL}" \
  --redirect; then
  $SUDO systemctl enable certbot.timer >/dev/null 2>&1 || true
  $SUDO systemctl start certbot.timer >/dev/null 2>&1 || true
  echo "  ✔ HTTPS SSL active with automatic renewal"
else
  echo "  ⚠ Certbot could not issue SSL yet (check that DNS A record for ${DOMAIN} points to this VPS IP)."
  echo "    Once DNS propagates, re-run: make vps-setup"
fi

echo "[8/8] Running live health checks..."
sleep 2
HEALTH_JSON="$(curl -fsS "http://127.0.0.1:${APP_PORT}/healthz" || true)"
if echo "${HEALTH_JSON}" | grep -q "madewith-threejs-platform"; then
  echo "  ✔ Local health verified on port ${APP_PORT}: ${HEALTH_JSON}"
else
  echo "  ✖ Health check failed on port ${APP_PORT}. Got: ${HEALTH_JSON:-<empty>}"
  echo "    Check 'pm2 logs ${PM2_APP_NAME}' or choose a free port with: make vps-setup APP_PORT=3020"
  exit 1
fi
if curl -fsS "https://${DOMAIN}/healthz" 2>/dev/null | grep -q "madewith-threejs-platform"; then
  echo "  ✔ Public HTTPS verified: https://${DOMAIN}"
else
  echo "  • Local server is live on port ${APP_PORT}. Check Nginx proxy for https://${DOMAIN}"
fi

echo ""
echo "✦ VPS setup complete! Future deploys: run 'make update'"
echo ""
