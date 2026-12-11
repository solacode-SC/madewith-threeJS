DOMAIN ?= threejs.solaymanbuilds.com
EMAIL ?= elmouden00den@gmail.com
APP_PORT ?= 3000
PM2_APP_NAME ?= madewith-threejs

.PHONY: help vps-setup update build start restart stop status logs health ssl-renew

help:
	@echo ""
	@echo "MadeWith-ThreeJS Production VPS Commands"
	@echo "----------------------------------------"
	@echo "  make vps-setup   Full Ubuntu/Debian VPS bootstrap (Node 22, PM2, Nginx, SSL, UFW, Build & Start)"
	@echo "  make update      Git pull latest changes, install deps, rebuild all worlds, reload PM2 & verify"
	@echo "  make build       Build all Three.js worlds and root showcase platform"
	@echo "  make restart     Reload PM2 production server"
	@echo "  make status      Show PM2 & Nginx service status"
	@echo "  make logs        Tail PM2 production logs"
	@echo "  make health      Check local and HTTPS /healthz endpoints"
	@echo "  make ssl-renew   Test/run Certbot SSL renewal"
	@echo ""
	@echo "Defaults: DOMAIN=$(DOMAIN) | EMAIL=$(EMAIL) | APP_PORT=$(APP_PORT)"
	@echo ""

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
	@pm2 start ecosystem.config.cjs --update-env
	@pm2 save

restart:
	@pm2 reload ecosystem.config.cjs --update-env || pm2 start ecosystem.config.cjs --update-env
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
