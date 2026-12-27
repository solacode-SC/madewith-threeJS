import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

type ScrollTheme = 'plum-orchid' | 'chrysanthemum-bamboo'

/**
 * Generates museum-grade Chinese Gongbi & Xieyi silk hanging scrolls with:
 * - Woven silk damask brocade borders (cloud-fret & rosette motifs) + indigo/gold inner trim
 * - Layered mineral pigments, translucent ink washes, soft bleeding edges, dry-brush bark & silk grain
 * - Left scroll: Winter Plum (Meihua) & Wild Orchid (Lan) beside a shaded Taihu scholar's rock
 * - Right scroll: Imperial Multi-Petal Chrysanthemums (Ju) & Misty 3-Depth Bamboo Grove (Zhu)
 * Strictly zero characters, calligraphy, or red seals.
 */
function paintSilkScrollCanvas(theme: ScrollTheme, width: number, height: number): HTMLCanvasElement {
  const rng = createRng(theme === 'plum-orchid' ? 40119 : 71983)
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!

  // 1. Rich woven celadon-ochre silk damask brocade mounting
  const brocGrad = ctx.createLinearGradient(0, 0, width, height)
  brocGrad.addColorStop(0, '#857d64')
  brocGrad.addColorStop(0.5, '#92896e')
  brocGrad.addColorStop(1, '#797159')
  ctx.fillStyle = brocGrad
  ctx.fillRect(0, 0, width, height)

  // Woven golden-silk damask diamond & lotus-rosette brocade pattern
  const step = Math.max(18, Math.round(width * 0.068))
  ctx.strokeStyle = 'rgba(222, 206, 162, 0.24)'
  ctx.lineWidth = Math.max(1, width * 0.0022)
  for (let y = 0; y < height + step; y += step) {
    for (let x = 0; x < width + step; x += step) {
      ctx.beginPath()
      ctx.moveTo(x + step * 0.5, y + 2)
      ctx.lineTo(x + step - 2, y + step * 0.5)
      ctx.lineTo(x + step * 0.5, y + step - 2)
      ctx.lineTo(x + 2, y + step * 0.5)
      ctx.closePath()
      ctx.stroke()

      ctx.fillStyle = 'rgba(214, 196, 146, 0.14)'
      ctx.beginPath()
      ctx.arc(x + step * 0.5, y + step * 0.5, step * 0.14, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Inner painting silk window (generous brocade heaven & earth margins)
  const padX = Math.round(width * 0.105)
  const padTop = Math.round(height * 0.135)
  const padBot = Math.round(height * 0.115)
  const px = padX
  const py = padTop
  const pw = width - padX * 2
  const ph = height - padTop - padBot

  // Dual-tone indigo & woven-gold inner silk mounting trim (jingtiao)
  ctx.fillStyle = '#2d3b46'
  ctx.fillRect(px - 10, py - 10, pw + 20, ph + 20)
  ctx.strokeStyle = '#c9ae70'
  ctx.lineWidth = Math.max(2, width * 0.004)
  ctx.strokeRect(px - 5, py - 5, pw + 10, ph + 10)

  // Aged ivory-apricot painting silk ground with warm tea-stained atmospheric wash
  const silkGrad = ctx.createLinearGradient(px, py, px, py + ph)
  silkGrad.addColorStop(0, '#dad0b5')
  silkGrad.addColorStop(0.35, '#e6dec6')
  silkGrad.addColorStop(0.75, '#e2d9bf')
  silkGrad.addColorStop(1, '#d2c5a8')
  ctx.fillStyle = silkGrad
  ctx.fillRect(px, py, pw, ph)

  // Clip strictly inside silk painting panel
  ctx.save()
  ctx.beginPath()
  ctx.rect(px, py, pw, ph)
  ctx.clip()

  // Subtle ambient mist & warm mineral atmospheric washes in background
  for (let i = 0; i < 12; i++) {
    const wx = px + rng() * pw
    const wy = py + (0.12 + rng() * 0.78) * ph
    const wr = (0.16 + rng() * 0.28) * pw
    const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, wr)
    g.addColorStop(0, i % 2 === 0 ? 'rgba(130, 124, 108, 0.09)' : 'rgba(248, 242, 224, 0.16)')
    g.addColorStop(1, 'rgba(130, 124, 108, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(wx, wy, wr, 0, Math.PI * 2)
    ctx.fill()
  }

  // Helper: textured fissured Chinese bark / calligraphic dry-brush branch
  const paintGnarledBranch = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    w0: number,
    w1: number,
    inkCore: string,
    barkWarm = true
  ) => {
    const steps = 44
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps
      const t1 = (i + 1.15) / steps
      const bx0 = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx + t0 * t0 * x1
      const by0 = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy + t0 * t0 * y1
      const bx1 = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx + t1 * t1 * x1
      const by1 = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy + t1 * t1 * y1
      const w = w0 + (w1 - w0) * t0

      // Soft ink-bleed halo
      ctx.strokeStyle = 'rgba(42, 36, 32, 0.14)'
      ctx.lineWidth = w * 1.42
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(bx0, by0)
      ctx.lineTo(bx1, by1)
      ctx.stroke()

      // Main ink body
      ctx.strokeStyle = inkCore
      ctx.lineWidth = Math.max(1.2, w)
      ctx.beginPath()
      ctx.moveTo(bx0, by0)
      ctx.lineTo(bx1, by1)
      ctx.stroke()

      // Warm mossy umber inner bark highlight + dry-brush feibai texture
      if (barkWarm && w > 5) {
        ctx.strokeStyle = 'rgba(136, 108, 78, 0.36)'
        ctx.lineWidth = w * 0.42
        ctx.beginPath()
        ctx.moveTo(bx0 - w * 0.15, by0 - w * 0.12)
        ctx.lineTo(bx1 - w * 0.15, by1 - w * 0.12)
        ctx.stroke()

        if (rng() > 0.45) {
          ctx.strokeStyle = 'rgba(224, 214, 190, 0.32)'
          ctx.lineWidth = Math.max(1, w * 0.16)
          const off = (rng() - 0.5) * w * 0.48
          ctx.beginPath()
          ctx.moveTo(bx0 + off, by0)
          ctx.lineTo(bx1 + off, by1)
          ctx.stroke()
        }
        // Occasional emerald moss-lichen dot along old trunk
        if (rng() > 0.78) {
          ctx.fillStyle = 'rgba(72, 102, 74, 0.55)'
          ctx.beginPath()
          ctx.ellipse(bx0 + (rng() - 0.5) * w * 0.5, by0, w * 0.22, w * 0.13, rng() * Math.PI, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }

  // Helper: richly sculpted mineral-wash Taihu scholar's garden stone with fissures & lichen
  const paintTaihuRock = (rx: number, ry: number, rw: number, rh: number) => {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(rx - rw * 0.52, ry + rh * 0.48)
    ctx.bezierCurveTo(rx - rw * 0.62, ry - rh * 0.08, rx - rw * 0.28, ry - rh * 0.56, rx + rw * 0.06, ry - rh * 0.48)
    ctx.bezierCurveTo(rx + rw * 0.50, ry - rh * 0.40, rx + rw * 0.60, ry + rh * 0.06, rx + rw * 0.48, ry + rh * 0.50)
    ctx.closePath()

    const rg = ctx.createRadialGradient(rx - rw * 0.16, ry - rh * 0.18, rw * 0.05, rx, ry, rw * 0.65)
    rg.addColorStop(0, 'rgba(136, 134, 122, 0.48)')
    rg.addColorStop(0.55, 'rgba(74, 78, 76, 0.62)')
    rg.addColorStop(1, 'rgba(38, 42, 40, 0.72)')
    ctx.fillStyle = rg
    ctx.fill()
    ctx.clip()

    // Layered mineral azurite & warm ochre washes inside rock facets
    for (let f = 0; f < 10; f++) {
      const fx = rx + (rng() - 0.5) * rw * 0.75
      const fy = ry + (rng() - 0.5) * rh * 0.7
      const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, rw * 0.28)
      fg.addColorStop(0, f % 2 === 0 ? 'rgba(62, 92, 96, 0.24)' : 'rgba(148, 120, 82, 0.20)')
      fg.addColorStop(1, 'rgba(62, 92, 96, 0)')
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(fx, fy, rw * 0.28, 0, Math.PI * 2)
      ctx.fill()
    }

    // Dry-brush rock fissure shading
    for (let s = 0; s < 26; s++) {
      const sx = rx + (rng() - 0.5) * rw * 0.8
      const sy = ry + (rng() - 0.5) * rh * 0.75
      ctx.strokeStyle = 'rgba(26, 28, 26, 0.52)'
      ctx.lineWidth = Math.max(1.2, pw * 0.004)
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.quadraticCurveTo(sx + rw * 0.08, sy + rh * 0.12, sx + rw * 0.04, sy + rh * 0.22)
      ctx.stroke()
    }
    ctx.restore()

    // Expressive ink contour & clustered moss dots (taidian)
    ctx.strokeStyle = 'rgba(32, 34, 32, 0.78)'
    ctx.lineWidth = Math.max(1.8, pw * 0.006)
    ctx.beginPath()
    ctx.moveTo(rx - rw * 0.48, ry + rh * 0.40)
    ctx.bezierCurveTo(rx - rw * 0.58, ry - rh * 0.08, rx - rw * 0.26, ry - rh * 0.54, rx + rw * 0.06, ry - rh * 0.46)
    ctx.bezierCurveTo(rx + rw * 0.46, ry - rh * 0.38, rx + rw * 0.56, ry + rh * 0.04, rx + rw * 0.44, ry + rh * 0.42)
    ctx.stroke()

    for (let d = 0; d < 28; d++) {
      const a = rng() * Math.PI * 1.45 - Math.PI * 1.18
      const rad = 0.26 + rng() * 0.25
      ctx.fillStyle = d % 3 === 0 ? 'rgba(54, 78, 52, 0.68)' : 'rgba(28, 34, 28, 0.72)'
      ctx.beginPath()
      ctx.ellipse(
        rx + Math.cos(a) * rw * rad,
        ry + Math.sin(a) * rh * rad,
        pw * (0.009 + rng() * 0.011),
        pw * (0.005 + rng() * 0.007),
        rng() * Math.PI,
        0,
        Math.PI * 2
      )
      ctx.fill()
    }
  }

  if (theme === 'plum-orchid') {
    // =========================================================================
    // SCROLL 1: WINTER PLUM BLOSSOM (MEIHUA) & WILD ORCHID (LAN)
    // =========================================================================
    paintTaihuRock(px + pw * 0.30, py + ph * 0.87, pw * 0.62, ph * 0.17)

    // Lush multi-tone sweeping wild orchid foliage (curving emerald-ink ribbons with pale midribs)
    const orchidBlades: Array<[number, number, number, number, number, number, string]> = [
      [0.24, 0.86, 0.06, 0.71, 0.04, 0.58, 'rgba(34, 56, 44, 0.88)'],
      [0.26, 0.87, 0.36, 0.68, 0.68, 0.61, 'rgba(28, 48, 38, 0.92)'],
      [0.29, 0.87, 0.45, 0.72, 0.82, 0.69, 'rgba(42, 68, 52, 0.86)'],
      [0.22, 0.85, 0.30, 0.65, 0.48, 0.52, 'rgba(26, 44, 36, 0.90)'],
      [0.32, 0.88, 0.52, 0.78, 0.89, 0.82, 'rgba(54, 80, 62, 0.78)'],
      [0.25, 0.88, 0.16, 0.76, 0.09, 0.71, 'rgba(46, 68, 54, 0.82)'],
      [0.28, 0.86, 0.40, 0.64, 0.60, 0.55, 'rgba(64, 92, 72, 0.72)'],
      [0.20, 0.87, 0.12, 0.68, 0.22, 0.56, 'rgba(52, 76, 60, 0.76)'],
    ]
    for (const [x0, y0, cx, cy, x1, y1, col] of orchidBlades) {
      paintGnarledBranch(
        px + pw * x0,
        py + ph * y0,
        px + pw * cx,
        py + ph * cy,
        px + pw * x1,
        py + ph * y1,
        pw * 0.017,
        pw * 0.0025,
        col,
        false
      )
    }

    // Finely shaded Gongbi wild orchid blossoms (jade-ivory petals with crimson-spotted throats)
    const orchidBlooms: Array<[number, number, number, number]> = [
      [0.44, 0.64, 1.05, -0.25],
      [0.57, 0.68, 0.95, 0.20],
      [0.35, 0.71, 0.88, -0.45],
      [0.49, 0.74, 0.82, 0.10],
    ]
    for (const [ox, oy, sc, rot] of orchidBlooms) {
      const bx = px + pw * ox
      const by = py + ph * oy
      const r = pw * 0.062 * sc

      // Slender jade blossom stem
      ctx.strokeStyle = 'rgba(58, 86, 66, 0.75)'
      ctx.lineWidth = Math.max(1.5, pw * 0.004)
      ctx.beginPath()
      ctx.moveTo(px + pw * 0.28, py + ph * 0.84)
      ctx.quadraticCurveTo(bx - pw * 0.06, by + ph * 0.06, bx, by)
      ctx.stroke()

      for (let p = 0; p < 5; p++) {
        const a = rot - Math.PI * 0.5 + (p - 2) * 0.64
        ctx.save()
        ctx.translate(bx, by)
        ctx.rotate(a)
        const pg = ctx.createLinearGradient(0, 0, 0, -r * 1.1)
        pg.addColorStop(0, 'rgba(196, 206, 174, 0.92)')
        pg.addColorStop(0.65, 'rgba(232, 232, 210, 0.86)')
        pg.addColorStop(1, 'rgba(148, 174, 146, 0.74)')
        ctx.fillStyle = pg
        ctx.strokeStyle = 'rgba(56, 76, 62, 0.62)'
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.ellipse(0, -r * 0.54, r * 0.16, r * 0.56, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      // Orchid lip (labellum) with crimson spots & golden anther
      ctx.fillStyle = '#f2e8d2'
      ctx.beginPath()
      ctx.ellipse(bx, by + r * 0.12, r * 0.16, r * 0.22, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#9e2c38'
      for (const [dx, dy] of [[-0.05, 0.08], [0.05, 0.10], [0, 0.18]]) {
        ctx.beginPath()
        ctx.arc(bx + dx * r, by + dy * r, r * 0.036, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Dramatic gnarled ancient winter plum trunk & cascading flowering twigs
    paintGnarledBranch(px + pw * 0.98, py + ph * 0.12, px + pw * 0.60, py + ph * 0.23, px + pw * 0.24, py + ph * 0.44, pw * 0.068, pw * 0.019, 'rgba(38, 30, 26, 0.94)')
    paintGnarledBranch(px + pw * 0.52, py + ph * 0.28, px + pw * 0.64, py + ph * 0.41, px + pw * 0.80, py + ph * 0.52, pw * 0.028, pw * 0.005, 'rgba(42, 33, 28, 0.90)')
    paintGnarledBranch(px + pw * 0.38, py + ph * 0.36, px + pw * 0.20, py + ph * 0.24, px + pw * 0.10, py + ph * 0.11, pw * 0.024, pw * 0.004, 'rgba(40, 31, 26, 0.88)')
    paintGnarledBranch(px + pw * 0.68, py + ph * 0.20, px + pw * 0.50, py + ph * 0.12, px + pw * 0.30, py + ph * 0.06, pw * 0.020, pw * 0.004, 'rgba(44, 34, 28, 0.86)')
    paintGnarledBranch(px + pw * 0.30, py + ph * 0.40, px + pw * 0.18, py + ph * 0.48, px + pw * 0.12, py + ph * 0.55, pw * 0.014, pw * 0.003, 'rgba(46, 36, 30, 0.84)')
    paintGnarledBranch(px + pw * 0.64, py + ph * 0.38, px + pw * 0.78, py + ph * 0.34, px + pw * 0.90, py + ph * 0.36, pw * 0.015, pw * 0.003, 'rgba(46, 36, 30, 0.84)')

    // Lush layered Gongbi five-petal plum blossoms (crimson, soft rose & ivory-blush) + ruby buds
    const blossoms: Array<[number, number, number, number]> = [
      [0.24, 0.43, 1.15, 0],
      [0.31, 0.38, 0.92, 1],
      [0.42, 0.33, 1.12, 0],
      [0.49, 0.28, 0.88, 2],
      [0.60, 0.36, 1.05, 1],
      [0.70, 0.45, 0.96, 0],
      [0.78, 0.51, 0.82, 1],
      [0.22, 0.25, 1.02, 0],
      [0.14, 0.15, 0.86, 2],
      [0.48, 0.14, 0.94, 1],
      [0.36, 0.09, 0.80, 0],
      [0.74, 0.19, 1.00, 1],
      [0.57, 0.22, 0.84, 0],
      [0.29, 0.31, 0.76, 2],
      [0.16, 0.49, 0.90, 1],
      [0.84, 0.35, 0.86, 0],
      [0.66, 0.29, 0.78, 2],
      [0.44, 0.20, 0.74, 0],
      [0.54, 0.33, 0.82, 1],
      [0.74, 0.39, 0.76, 2],
      [0.19, 0.33, 0.72, 1],
    ]

    const blossomPalettes: Array<[string, string, string]> = [
      ['#8f1e2c', '#d84e5e', '#f8b4be'],
      ['#b83a4c', '#ea8492', '#fce0e4'],
      ['#bfa096', '#efe0d6', '#fffaf5'],
    ]

    for (const [bxn, byn, sc, palIdx] of blossoms) {
      const bx = px + pw * bxn
      const by = py + ph * byn
      const br = pw * 0.036 * sc
      const [deep, mid, light] = blossomPalettes[palIdx]

      // Five overlapping shaded cupped petals
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + bxn * 7
        const ox = bx + Math.cos(a) * br * 0.52
        const oy = by + Math.sin(a) * br * 0.52
        const g = ctx.createRadialGradient(bx, by, br * 0.08, ox, oy, br * 0.65)
        g.addColorStop(0, deep)
        g.addColorStop(0.55, mid)
        g.addColorStop(1, light)
        ctx.fillStyle = g
        ctx.strokeStyle = 'rgba(112, 34, 46, 0.38)'
        ctx.lineWidth = 0.9
        ctx.beginPath()
        ctx.arc(ox, oy, br * 0.48, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      // Dark calyx cup + delicate curling golden-pollen stamens
      ctx.fillStyle = '#5c1822'
      ctx.beginPath()
      ctx.arc(bx, by, br * 0.14, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = 'rgba(235, 198, 110, 0.88)'
      ctx.lineWidth = 1.0
      for (let st = 0; st < 7; st++) {
        const a = (st / 7) * Math.PI * 2 + 0.2
        const sx = bx + Math.cos(a) * br * 0.44
        const sy = by + Math.sin(a) * br * 0.44
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.lineTo(sx, sy)
        ctx.stroke()
        ctx.fillStyle = '#f5d478'
        ctx.beginPath()
        ctx.arc(sx, sy, Math.max(1.2, br * 0.065), 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Unopened ruby buds scattered on outer twigs
    for (let b = 0; b < 14; b++) {
      const bx = px + pw * (0.12 + rng() * 0.78)
      const by = py + ph * (0.09 + rng() * 0.42)
      ctx.fillStyle = '#9c2232'
      ctx.beginPath()
      ctx.arc(bx, by, pw * (0.008 + rng() * 0.005), 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    // =========================================================================
    // SCROLL 2: IMPERIAL CHRYSANTHEMUMS (JU) & MISTY BAMBOO GROVE (ZHU)
    // =========================================================================
    // Atmospheric misty background bamboo silhouettes (depth planes 1 & 2)
    const stalks: Array<[number, number, number, string, string]> = [
      [0.14, 0.94, 0.015, 'rgba(116, 128, 114, 0.34)', 'rgba(154, 166, 150, 0.25)'],
      [0.44, 0.96, 0.016, 'rgba(98, 114, 98, 0.42)', 'rgba(142, 156, 138, 0.30)'],
      [0.35, 0.96, 0.021, 'rgba(54, 72, 58, 0.74)', 'rgba(104, 128, 102, 0.52)'],
      [0.24, 0.95, 0.026, 'rgba(32, 46, 36, 0.92)', 'rgba(84, 112, 84, 0.62)'],
    ]

    for (const [sx0, sy0, swFrac, darkCol, hlCol] of stalks) {
      let cx = px + pw * sx0
      let cy = py + ph * sy0
      const segs = 8
      for (let s = 0; s < segs; s++) {
        const nx = cx + pw * (0.014 + (s % 2 === 0 ? 0.008 : -0.005))
        const ny = cy - ph * (0.105 + (s === 0 ? 0.02 : 0))
        const lw = pw * swFrac * (1 - s * 0.065)

        // Shaded cylindrical bamboo culm internode
        ctx.strokeStyle = darkCol
        ctx.lineWidth = lw
        ctx.lineCap = 'butt'
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(nx, ny)
        ctx.stroke()

        // Cylindrical jade-highlight sheen along left edge of stalk
        ctx.strokeStyle = hlCol
        ctx.lineWidth = lw * 0.34
        ctx.beginPath()
        ctx.moveTo(cx - lw * 0.22, cy)
        ctx.lineTo(nx - lw * 0.22, ny)
        ctx.stroke()

        // Crisp double bamboo joint collar ring
        ctx.strokeStyle = darkCol
        ctx.lineWidth = Math.max(1.8, lw * 0.24)
        ctx.beginPath()
        ctx.moveTo(nx - lw * 0.72, ny)
        ctx.lineTo(nx + lw * 0.72, ny)
        ctx.stroke()

        // Cascading calligraphic bamboo twigs & multi-tone overlapping leaf clusters
        if (s >= 2) {
          const dir = s % 2 === 0 ? 1 : -1
          for (let br = 0; br < 2; br++) {
            const tx = nx + dir * pw * (0.12 + rng() * 0.20)
            const ty = ny - ph * (0.025 + rng() * 0.065)
            ctx.strokeStyle = darkCol
            ctx.lineWidth = Math.max(1.1, lw * 0.16)
            ctx.beginPath()
            ctx.moveTo(nx, ny)
            ctx.quadraticCurveTo((nx + tx) * 0.5, ny - ph * 0.012, tx, ty)
            ctx.stroke()

            for (let lf = 0; lf < 6; lf++) {
              const lx = nx + (tx - nx) * (0.28 + lf * 0.14)
              const ly = ny + (ty - ny) * (0.28 + lf * 0.14)
              const ang = (dir > 0 ? 0.36 : Math.PI - 0.36) + (lf - 2.5) * 0.28
              const llen = pw * (0.11 + rng() * 0.075)
              ctx.save()
              ctx.translate(lx, ly)
              ctx.rotate(ang)
              const lg = ctx.createLinearGradient(0, 0, llen, 0)
              lg.addColorStop(0, darkCol)
              lg.addColorStop(0.65, hlCol)
              lg.addColorStop(1, darkCol)
              ctx.fillStyle = lg
              ctx.beginPath()
              ctx.moveTo(0, 0)
              ctx.quadraticCurveTo(llen * 0.38, -llen * 0.11, llen, 0)
              ctx.quadraticCurveTo(llen * 0.38, llen * 0.11, 0, 0)
              ctx.fill()
              ctx.restore()
            }
          }
        }
        cx = nx
        cy = ny
      }
    }

    // Foreground shaded Taihu scholar's rock at bottom right
    paintTaihuRock(px + pw * 0.70, py + ph * 0.87, pw * 0.58, ph * 0.16)

    // Lush Imperial Multi-Petal Autumn Chrysanthemums (burnished gold, cinnabar-amber, ivory-pearl)
    const blooms: Array<[number, number, number, number, string, string, string, number]> = [
      [0.64, 0.84, 0.54, 0.59, '#a66e1e', '#dfb04c', '#fae6a2', 1.15],
      [0.72, 0.83, 0.76, 0.53, '#8f3622', '#cc6440', '#f0b48a', 1.08],
      [0.68, 0.85, 0.44, 0.70, '#aba084', '#dfd8c0', '#fbf7ea', 0.96],
      [0.76, 0.84, 0.81, 0.69, '#b27c24', '#e4ba58', '#f8e6a8', 0.94],
      [0.60, 0.85, 0.63, 0.72, '#9e442c', '#d87654', '#f4c09c', 0.82],
    ]

    for (const [x0, y0, x1, y1, deep, mid, tip, sc] of blooms) {
      paintGnarledBranch(
        px + pw * x0,
        py + ph * y0,
        px + pw * ((x0 + x1) * 0.5 + 0.03),
        py + ph * ((y0 + y1) * 0.5),
        px + pw * x1,
        py + ph * y1,
        pw * 0.013,
        pw * 0.006,
        'rgba(46, 62, 46, 0.85)',
        false
      )

      // Deeply lobed botanical chrysanthemum leaves with pale veins
      for (let lf = 0; lf < 3; lf++) {
        const lx = px + pw * (x0 + (x1 - x0) * (0.28 + lf * 0.26))
        const ly = py + ph * (y0 + (y1 - y0) * (0.28 + lf * 0.26))
        const dir = lf % 2 === 0 ? -1 : 1
        ctx.save()
        ctx.translate(lx, ly)
        ctx.rotate(dir * 0.55)
        for (let lb = -1; lb <= 1; lb++) {
          ctx.fillStyle = lb === 0 ? 'rgba(46, 68, 48, 0.78)' : 'rgba(64, 88, 60, 0.68)'
          ctx.beginPath()
          ctx.ellipse(dir * pw * 0.04, lb * pw * 0.022, pw * 0.044, pw * 0.019, lb * 0.42, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.strokeStyle = 'rgba(156, 174, 134, 0.55)'
        ctx.lineWidth = 1.0
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(dir * pw * 0.072, 0)
        ctx.stroke()
        ctx.restore()
      }

      // 3 depth-layered whorls of gracefully curving shaded chrysanthemum petals (~54 petals per bloom!)
      const fx = px + pw * x1
      const fy = py + ph * y1
      const fr = pw * 0.078 * sc

      for (let ring = 0; ring < 3; ring++) {
        const count = ring === 0 ? 24 : ring === 1 ? 18 : 12
        const rLen = ring === 0 ? fr : ring === 1 ? fr * 0.72 : fr * 0.44
        const pW = ring === 0 ? rLen * 0.13 : rLen * 0.15
        for (let p = 0; p < count; p++) {
          const a = (p / count) * Math.PI * 2 + ring * 0.22 + (rng() - 0.5) * 0.08
          ctx.save()
          ctx.translate(fx, fy)
          ctx.rotate(a)
          const pg = ctx.createLinearGradient(0, 0, rLen, 0)
          pg.addColorStop(0, deep)
          pg.addColorStop(0.55, mid)
          pg.addColorStop(1, tip)
          ctx.fillStyle = pg
          ctx.strokeStyle = 'rgba(72, 46, 24, 0.42)'
          ctx.lineWidth = 0.8
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.quadraticCurveTo(rLen * 0.52, -pW, rLen, -pW * 0.18)
          ctx.quadraticCurveTo(rLen * 0.52, pW, 0, 0)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
      }

      // Warm golden textured chrysanthemum heart disc
      const cg = ctx.createRadialGradient(fx, fy, 1, fx, fy, fr * 0.22)
      cg.addColorStop(0, '#f4d068')
      cg.addColorStop(0.65, '#b87624')
      cg.addColorStop(1, '#683c14')
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(fx, fy, fr * 0.20, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()

  // Subtle woven silk fiber grain & museum patina over the entire scroll
  const img = ctx.getImageData(0, 0, width, height)
  for (let y = 0; y < height; y++) {
    const weft = Math.sin(y * 1.9) * 3.0
    for (let x = 0; x < width; x++) {
      const warp = Math.sin(x * 2.1) * 2.6
      const age = (periodicFbm2D(x / width, y / height, 5, 10, 2, theme === 'plum-orchid' ? 91 : 173) - 0.5) * 8
      const d = weft + warp + age
      const i = (y * width + x) * 4
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + d))
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + d))
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + d))
    }
  }
  ctx.putImageData(img, 0, 0)

  return c
}

/**
 * Builds the two hanging silk scrolls flanking the mirror on the back wall (z = -1.786):
 * - Left scroll (x = -1.16): Winter Plum & Wild Orchid
 * - Right scroll (x = +1.18): Imperial Chrysanthemums & Misty Bamboo
 * Each has silk brocade borders, turned wooden rollers, hanging cord, and a subtle 3D forward curl.
 */
export function createHangingScrolls(
  texRes: number,
  rosewoodMat: THREE.MeshPhysicalMaterial,
  brassMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'chinese-hanging-scrolls'

  const w = 0.46
  const h = 1.14
  const texW = Math.min(1024, Math.round(texRes * 0.75))
  const texH = Math.min(2048, Math.round(texRes * 1.5))

  const buildCurledSheet = (): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(w, h, 16, 36)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const ny = (y + h * 0.5) / h
      const nx = Math.abs(x) / (w * 0.5)
      const edgeCurl = nx * nx * 0.0075 * (1 - ny * 0.45)
      const lowerLift = Math.pow(1 - ny, 2.4) * 0.011
      const midBow = Math.sin(ny * Math.PI) * 0.005
      pos.setZ(i, edgeCurl + lowerLift + midBow)
    }
    geo.computeVertexNormals()
    return geo
  }

  const sheetGeo = buildCurledSheet()

  const woodParts: THREE.BufferGeometry[] = []
  const topStave = new THREE.CylinderGeometry(0.008, 0.008, w + 0.03, 14)
  topStave.rotateZ(Math.PI / 2)
  topStave.translate(0, h * 0.5 + 0.003, 0.006)
  woodParts.push(topStave)

  const botRoller = new THREE.CylinderGeometry(0.013, 0.013, w + 0.065, 18)
  botRoller.rotateZ(Math.PI / 2)
  botRoller.translate(0, -h * 0.5 - 0.003, 0.013)
  woodParts.push(botRoller)

  const wNonIdx = woodParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const rollerGeo = mergeGeometries(wNonIdx, false)!
  for (const g of woodParts) g.dispose()
  for (const g of wNonIdx) g.dispose()

  const brassParts: THREE.BufferGeometry[] = []
  for (const side of [-1, 1]) {
    const cap = new THREE.CylinderGeometry(0.0145, 0.0145, 0.018, 16)
    cap.rotateZ(Math.PI / 2)
    cap.translate(side * (w * 0.5 + 0.036), -h * 0.5 - 0.003, 0.013)
    brassParts.push(cap)

    const cordCurve = new THREE.LineCurve3(
      new THREE.Vector3(side * (w * 0.38), h * 0.5 + 0.006, 0.005),
      new THREE.Vector3(0, h * 0.5 + 0.115, 0.002)
    )
    brassParts.push(new THREE.TubeGeometry(cordCurve, 4, 0.0014, 6, false))
  }
  const pin = new THREE.CylinderGeometry(0.005, 0.005, 0.008, 12)
  pin.rotateX(Math.PI / 2)
  pin.translate(0, h * 0.5 + 0.115, 0.002)
  brassParts.push(pin)

  const bNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const hardwareGeo = mergeGeometries(bNonIdx, false)!
  for (const g of brassParts) g.dispose()
  for (const g of bNonIdx) g.dispose()

  const textures: THREE.Texture[] = []
  const mats: THREE.Material[] = []

  const specs: Array<{ theme: ScrollTheme; x: number; y: number }> = [
    { theme: 'plum-orchid', x: -1.16, y: 1.62 },
    { theme: 'chrysanthemum-bamboo', x: 1.18, y: 1.62 },
  ]

  for (const sp of specs) {
    const canvas = paintSilkScrollCanvas(sp.theme, texW, texH)
    const tex = createCanvasTexture(canvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
    textures.push(tex)
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color('#ebe2cd'),
      side: THREE.DoubleSide,
    })
    mats.push(mat)

    const sg = new THREE.Group()
    sg.name = `scroll-${sp.theme}`
    sg.position.set(sp.x, sp.y, -1.786)

    const sheetMesh = new THREE.Mesh(sheetGeo, mat)
    sheetMesh.castShadow = true
    sheetMesh.receiveShadow = true
    sg.add(sheetMesh)

    const rollerMesh = new THREE.Mesh(rollerGeo, rosewoodMat)
    rollerMesh.castShadow = true
    rollerMesh.receiveShadow = true
    sg.add(rollerMesh)

    const hwMesh = new THREE.Mesh(hardwareGeo, brassMat)
    hwMesh.castShadow = true
    sg.add(hwMesh)

    group.add(sg)
  }

  return {
    group,
    dispose: () => {
      sheetGeo.dispose()
      rollerGeo.dispose()
      hardwareGeo.dispose()
      for (const t of textures) t.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
