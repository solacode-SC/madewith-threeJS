# MADE WITH THREE.JS — Interactive Concept Sheet & 3D World Discovery Platform

An editorial Japanese game-concept-sheet showcase (`// 作品コンセプト図鑑`) and interactive launcher for all **8 Three.js / React Three Fiber worlds** in this repository:

1. **`01 • AZURE MEDINA!`** ([`blue-medina-road`](./blue-medina-road)) — *Lumina & the Azure Steps*
2. **`02 • SUMOMALO COAST!`** ([`coastal-house`](./coastal-house)) — *Sumomalo Coffee & Wandering Ronin*
3. **`03 • ISOLATED ATOLL!`** ([`island-world`](./island-world)) — *ISOLATED: A Quiet Place Between Sea & Sky*
4. **`04 • PALM LABYRINTH!`** ([`palm-village-maze`](./palm-village-maze)) — *Hana & the Palm Village Maze*
5. **`05 • SANTORINI SEA!`** ([`santorini-sea-maze`](./santorini-sea-maze)) — *Midori & the Santorini Sea Maze*
6. **`06 • SUNLIT ADOBE!`** ([`sunlit-adobe-maze`](./sunlit-adobe-maze)) — *Mina & the Sunlit Mashrabiya Labyrinth*
7. **`07 • MAPLE BRUSH VALLEY!`** ([`maple-valley-city`](./maple-valley-city)) — *Kaede & the Maple Brush Valley*
8. **`08 • SKY BIPLANE VILLAGE!`** ([`sky-biplane-village`](./sky-biplane-village)) — *Sora & the Meadow Sky Biplane*

---

## Development Mode (`dev`)

Run the one-command local dev workflow (installs root & missing world dependencies, builds any unbuilt worlds so every `/worlds/<slug>/` route works locally, prints direct URLs for each world, and starts Vite):

```bash
# Start the showcase platform + all interactive worlds
make dev

# Force-rebuild all worlds from source before starting Vite
make dev REBUILD=1

# Run a single world directly with instant Vite HMR
make dev WORLD=starlit-dither-tree

# Use a custom port (default: 5173)
make dev DEV_PORT=5174
```

- Opens on `http://localhost:5173` (bound to `0.0.0.0` for LAN/WSL preview), with each world available at `http://localhost:5173/worlds/<slug>/`.

---

## Production Mode & VPS Deployment (`prod`)

### 1. Build the Complete Production Bundle
```bash
npm run build
```
This compiles the showcase platform into `./dist` and bundles all 6 interactive Three.js worlds into `./dist/worlds/<slug>/` with normalized relative asset paths.
*(If you modify source code inside any of the 6 sub-projects and want to recompile them all from scratch, run `npm run build:all`.)*

### 2. Run the Production Server on Your VPS
```bash
# Default port 3000 on 0.0.0.0
npm run prod

# Custom port
PORT=8080 npm run prod
```
- Includes built-in **Brotli & Gzip compression**, immutable asset caching headers, SPA fallback, and a `/healthz` endpoint (`http://localhost:3000/healthz`).

### 3. PM2 / Docker / Nginx Options
- **PM2**: `pm2 start ecosystem.config.cjs`
- **Docker Compose**: `docker compose up -d --build`
- **Nginx**: See [`nginx.conf.example`](./nginx.conf.example)
