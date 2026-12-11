DOMAIN ?= threejs.solaymanbuilds.com
EMAIL ?= elmouden00den@gmail.com
APP_PORT ?= 3010
DEV_PORT ?= 5173
PM2_APP_NAME ?= madewith-threejs
WORLD ?=
REBUILD ?= 0

.PHONY: help dev vps-setup update build start restart stop status logs health ssl-renew

help:
	@echo ""
	@echo "MadeWith-ThreeJS Local & Production Commands"
	@echo "--------------------------------------------"
	@echo "  make dev                 Local dev: install deps, build missing worlds, list world URLs & run Vite"
	@echo "  make dev REBUILD=1       Local dev: force-rebuild every world from source before starting Vite"
	@echo "  make dev WORLD=<slug>    Local dev: run a single world with instant Vite HMR (e.g. WORLD=island-world)"
	@echo "  make vps-setup           Full Ubuntu/Debian VPS bootstrap (Node 22, PM2, Nginx, SSL, UFW, Build & Start)"
	@echo "  make update              Git pull latest changes, install deps, rebuild all worlds, reload PM2 & verify"
	@echo "  make build               Build all Three.js worlds and root showcase platform"
	@echo "  make restart             Reload PM2 production server"
	@echo "  make status              Show PM2 & Nginx service status"
	@echo "  make logs                Tail PM2 production logs"
	@echo "  make health              Check local and HTTPS /healthz endpoints"
	@echo "  make ssl-renew           Test/run Certbot SSL renewal"
	@echo ""
	@echo "Defaults: DEV_PORT=$(DEV_PORT) | DOMAIN=$(DOMAIN) | APP_PORT=$(APP_PORT)"
	@echo ""

dev:
	@chmod +x scripts/dev-local.sh
	@DEV_PORT="$(DEV_PORT)" WORLD="$(WORLD)" REBUILD="$(REBUILD)" bash scripts/dev-local.sh

vps-setup:
	@chmod +x scripts/vps-setup.sh scripts/vps-update.sh
	@DOMAIN="$(DOMAIN)" EMAIL="$(EMAIL)" APP_PORT="$(APP_PORT)" PM2_APP_NAME="$(PM2_APP_NAME)" bash scripts/vps-setup.sh

update:
	@chmod +x scripts/vps-update.sh
	@DOMAIN="$(DOMAIN)" APP_PORT="$(APP_PORT)" PM2_APP_NAME="$(PM2_APP_NAME)" bash scripts/vps-update.sh

build:
	@npm install --no-audit --no-fund
	@npm run build:all

start:
	@APP_PORT="$(APP_PORT)" PORT="$(APP_PORT)" pm2 start ecosystem.config.cjs --update-env
	@pm2 save

restart:
	@APP_PORT="$(APP_PORT)" PORT="$(APP_PORT)" pm2 reload ecosystem.config.cjs --update-env || APP_PORT="$(APP_PORT)" PORT="$(APP_PORT)" pm2 start ecosystem.config.cjs --update-env
	@pm2 save

stop:
	@pm2 stop $(PM2_APP_NAME) || true

status:
	@pm2 status
	@sudo systemctl status nginx --no-pager -l | head -n 12 || true

logs:
	@pm2 logs $(PM2_APP_NAME) --lines 80

health:
	@echo "Local health:"
	@curl -fsS http://127.0.0.1:$(APP_PORT)/healthz && echo ""
	@echo "Public HTTPS health:"
	@curl -fsS https://$(DOMAIN)/healthz && echo ""

ssl-renew:
	@sudo certbot renew --nginx
