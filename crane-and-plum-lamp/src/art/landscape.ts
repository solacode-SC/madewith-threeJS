import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

/**
 * Generates a museum-grade traditional Chinese Qinglü (Blue-and-Green Mineral) & Sumi Ink
 * Shan Shui landscape painting on aged silk/xuan paper:
 * - Warm sunlit antique-parchment sky with subtle drifting silk clouds
 * - Five layered receding mountain ranges shaded in azurite blue, malachite green & sumi charcoal
 *   with geological axe-cut (fupi cun) and hemp-fiber (pima cun) cliff brushwork
 * - Multi-tier misty waterfalls feeding a calm mirrored winding river with reflections
 * - Gnarled ancient cliffside pines, autumn cinnabar-red maple canopies, a two-tier curved-eave
 *   lakeside pavilion with warm lantern glow, an arched footbridge, fishing sampans & distant cranes
 * Strictly zero characters, calligraphy, or red seals.
 */
function paintShanShuiCanvas(width: number, height: number): HTMLCanvasElement {
  const rng = createRng(99317)
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!

  // 1. Warm antique tea-washed xuan silk sky-to-water foundation
  const bg = ctx.createLinearGradient(0, 0, 0, height)
  bg.addColorStop(0, '#cfc2a6')
  bg.addColorStop(0.28, '#e1d6bc')
  bg.addColorStop(0.56, '#ebe3ce')
  bg.addColorStop(0.80, '#ddd3ba')
  bg.addColorStop(1, '#c9bea2')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Soft golden-hour atmospheric sun glow diffused high behind distant peaks
  const sunGlow = ctx.createRadialGradient(
    width * 0.44,
    height * 0.24,
    width * 0.02,
    width * 0.44,
    height * 0.28,
    width * 0.45
  )
  sunGlow.addColorStop(0, 'rgba(252, 241, 212, 0.55)')
  sunGlow.addColorStop(0.5, 'rgba(238, 220, 182, 0.22)')
  sunGlow.addColorStop(1, 'rgba(220, 206, 178, 0)')
  ctx.fillStyle = sunGlow
  ctx.fillRect(0, 0, width, height)

  // Helper: multi-layered mineral blue-green & sumi-ink mountain escarpment with cunfa shading
  const drawMineralMountainRange = (opts: {
    baseY: number
    peaks: Array<[number, number, number]> // [uPos, height, widthSigma]
    crestColor: string
    mineralMid: string
    shadowInk: string
    ridgeStroke: string
    cunfaCount: number
    seed: number
    mistBottomAlpha: number
    drawTinyTrees?: boolean
  }) => {
    const samples = 240
    const ys = new Float32Array(samples + 1)
    for (let i = 0; i <= samples; i++) {
      const u = i / samples
      let hVal = 0
      for (const [px, ph, sig] of opts.peaks) {
        const d = (u - px) / sig
        hVal += ph * Math.exp(-d * d)
      }
      // Ridged geological crags (abs noise gives authentic Chinese limestone/granite peaks!)
      const n1 = Math.abs(periodicFbm2D(u, opts.baseY, 9, 2, 4, opts.seed) - 0.5) * 2
      const n2 = (periodicFbm2D(u, opts.baseY + 0.3, 24, 3, 2, opts.seed + 53) - 0.5)
      const crag = (0.55 - n1) * 0.11 + n2 * 0.035
      ys[i] = height * (opts.baseY - Math.max(0, hVal + crag * Math.min(1, hVal * 3.8 + 0.15)))
    }

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let i = 0; i <= samples; i++) {
      ctx.lineTo((i / samples) * width, ys[i])
    }
    ctx.lineTo(width, height)
    ctx.closePath()

    const g = ctx.createLinearGradient(0, height * (opts.baseY - 0.44), 0, height * (opts.baseY + 0.12))
    g.addColorStop(0, opts.crestColor)
    g.addColorStop(0.42, opts.mineralMid)
    g.addColorStop(0.78, opts.shadowInk)
    g.addColorStop(1, `rgba(232, 224, 204, ${opts.mistBottomAlpha})`)
    ctx.fillStyle = g
    ctx.fill()

    // Clip to mountain body for layered mineral washes, shadow facets & cunfa brushwork
    ctx.clip()

    // Sunlit ochre-malachite ridge highlights on left-facing slopes & deep ink facets on right-facing slopes
    for (let i = 2; i < samples - 2; i += 2) {
      const slope = ys[i + 2] - ys[i - 2]
      const x = (i / samples) * width
      const y = ys[i]
      if (slope > 1.2) {
        // Shaded right cliff face
        const sh = height * (0.08 + rng() * 0.16)
        const sg = ctx.createLinearGradient(x, y, x + width * 0.025, y + sh)
        sg.addColorStop(0, opts.shadowInk)
        sg.addColorStop(1, 'rgba(30, 42, 44, 0)')
        ctx.fillStyle = sg
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + width * 0.032, y + sh * 0.35)
        ctx.lineTo(x + width * 0.015, y + sh)
        ctx.lineTo(x - width * 0.008, y + sh * 0.65)
        ctx.closePath()
        ctx.fill()
      } else if (slope < -1.0) {
        // Mineral malachite/ochre sunlit slope wash
        const hl = height * (0.06 + rng() * 0.10)
        ctx.fillStyle = 'rgba(132, 168, 134, 0.14)'
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - width * 0.024, y + hl * 0.55)
        ctx.lineTo(x + width * 0.006, y + hl)
        ctx.closePath()
        ctx.fill()
      }
    }

    // Directional hemp-fiber & axe-cut cunfa strokes
    for (let k = 0; k < opts.cunfaCount; k++) {
      const idx = Math.floor(rng() * (samples - 6)) + 3
      const sx = (idx / samples) * width
      const depthFrac = rng()
      const sy = ys[idx] + depthFrac * height * 0.22
      const len = height * (0.03 + rng() * 0.095)
      const tilt = (ys[idx + 2] > ys[idx - 2] ? 0.32 : -0.26) + (rng() - 0.5) * 0.25
      ctx.strokeStyle = opts.ridgeStroke
      ctx.lineWidth = Math.max(0.8, width * (0.0007 + rng() * 0.0018))
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.quadraticCurveTo(sx + len * 0.35 * tilt, sy + len * 0.45, sx + len * tilt, sy + len)
      ctx.stroke()
    }

    // Distant silhouetted ridge moss/pine dots (taidian)
    if (opts.drawTinyTrees) {
      for (let i = 4; i < samples - 4; i += 3) {
        if (rng() > 0.42) continue
        const x = (i / samples) * width
        const y = ys[i] + rng() * 6
        ctx.fillStyle = opts.ridgeStroke
        ctx.beginPath()
        ctx.ellipse(x, y, width * (0.003 + rng() * 0.004), height * (0.004 + rng() * 0.005), 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    ctx.restore()

    // Expressive ink contour ridge crest with varying brush weight
    ctx.strokeStyle = opts.ridgeStroke
    ctx.lineWidth = Math.max(1.2, width * 0.0014)
    ctx.beginPath()
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * width
      if (i === 0) ctx.moveTo(x, ys[i])
      else ctx.lineTo(x, ys[i])
    }
    ctx.stroke()
  }

  // Helper: billowing soft silk mist ribbon
  const drawMistVeil = (yTop: number, yBot: number, alpha: number, puffs: number) => {
    const g = ctx.createLinearGradient(0, height * yTop, 0, height * yBot)
    g.addColorStop(0, 'rgba(235, 228, 210, 0)')
    g.addColorStop(0.48, `rgba(235, 228, 210, ${alpha})`)
    g.addColorStop(1, 'rgba(235, 228, 210, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, height * yTop, width, height * (yBot - yTop))

    for (let i = 0; i < puffs; i++) {
      const cx = rng() * width
      const cy = height * (yTop + (yBot - yTop) * (0.25 + rng() * 0.5))
      const rx = width * (0.08 + rng() * 0.16)
      const ry = height * (0.025 + rng() * 0.045)
      const pg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx)
      pg.addColorStop(0, `rgba(244, 238, 222, ${alpha * 0.72})`)
      pg.addColorStop(1, 'rgba(244, 238, 222, 0)')
      ctx.fillStyle = pg
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // --- LAYER 1: FAR AZURITE-MIST PEAKS ---
  drawMineralMountainRange({
    baseY: 0.56,
    peaks: [
      [0.14, 0.34, 0.11],
      [0.32, 0.42, 0.12],
      [0.52, 0.30, 0.13],
      [0.72, 0.44, 0.11],
      [0.88, 0.36, 0.11],
    ],
    crestColor: 'rgba(68, 102, 118, 0.44)',
    mineralMid: 'rgba(98, 126, 130, 0.30)',
    shadowInk: 'rgba(128, 142, 138, 0.16)',
    ridgeStroke: 'rgba(54, 78, 90, 0.28)',
    cunfaCount: 90,
    seed: 101,
    mistBottomAlpha: 0.08,
  })

  drawMistVeil(0.36, 0.62, 0.62, 12)

  // --- LAYER 2: MID-FAR MALACHITE & AZURITE CLIFF RANGE ---
  drawMineralMountainRange({
    baseY: 0.64,
    peaks: [
      [0.06, 0.34, 0.09],
      [0.24, 0.40, 0.10],
      [0.44, 0.25, 0.08],
      [0.65, 0.38, 0.09],
      [0.82, 0.48, 0.11],
    ],
    crestColor: 'rgba(42, 86, 92, 0.78)',
    mineralMid: 'rgba(72, 114, 98, 0.62)',
    shadowInk: 'rgba(46, 58, 56, 0.48)',
    ridgeStroke: 'rgba(30, 44, 46, 0.56)',
    cunfaCount: 190,
    seed: 229,
    mistBottomAlpha: 0.12,
    drawTinyTrees: true,
  })

  // Cascading two-tier misty waterfall plunging down the tall right peak!
  const drawWaterfall = (wx: number, y0: number, y1: number, wPx: number) => {
    const wg = ctx.createLinearGradient(wx, y0, wx, y1)
    wg.addColorStop(0, 'rgba(246, 242, 228, 0.92)')
    wg.addColorStop(0.75, 'rgba(232, 234, 224, 0.78)')
    wg.addColorStop(1, 'rgba(242, 238, 226, 0.25)')
    ctx.strokeStyle = wg
    ctx.lineWidth = wPx
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(wx, y0)
    ctx.bezierCurveTo(wx - wPx * 0.7, (y0 + y1) * 0.45, wx + wPx * 0.8, (y0 + y1) * 0.72, wx + wPx * 0.2, y1)
    ctx.stroke()

    // Fine shimmering water threads inside fall
    ctx.strokeStyle = 'rgba(255, 253, 246, 0.75)'
    ctx.lineWidth = Math.max(1, wPx * 0.25)
    ctx.beginPath()
    ctx.moveTo(wx - wPx * 0.2, y0 + 6)
    ctx.lineTo(wx - wPx * 0.1, y1 - 8)
    ctx.stroke()

    // Billowing spray mist cloud at bottom of waterfall
    const sp = ctx.createRadialGradient(wx, y1, 2, wx, y1, wPx * 5.2)
    sp.addColorStop(0, 'rgba(246, 240, 226, 0.82)')
    sp.addColorStop(1, 'rgba(246, 240, 226, 0)')
    ctx.fillStyle = sp
    ctx.beginPath()
    ctx.ellipse(wx, y1, wPx * 5.2, wPx * 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  drawWaterfall(width * 0.785, height * 0.34, height * 0.60, width * 0.0085)
  drawWaterfall(width * 0.265, height * 0.42, height * 0.61, width * 0.0055)

  drawMistVeil(0.52, 0.74, 0.74, 16)

  // --- LAYER 3: TRANQUIL MIRRORED RIVER & SHIMMERING WATER REFLECTIONS (y = 0.66 .. 1.0) ---
  const waterGrad = ctx.createLinearGradient(0, height * 0.66, 0, height)
  waterGrad.addColorStop(0, 'rgba(222, 218, 200, 0.66)')
  waterGrad.addColorStop(0.5, 'rgba(188, 198, 186, 0.52)')
  waterGrad.addColorStop(1, 'rgba(164, 174, 162, 0.62)')
  ctx.fillStyle = waterGrad
  ctx.fillRect(0, height * 0.66, width, height * 0.34)

  // Soft inverted azurite-green mountain reflections in the lake water
  for (let r = 0; r < 68; r++) {
    const ry = height * (0.68 + rng() * 0.29)
    const rx = width * (0.04 + rng() * 0.90)
    const rw = width * (0.03 + rng() * 0.14)
    ctx.strokeStyle =
      r % 3 === 0
        ? `rgba(62, 92, 88, ${0.08 + rng() * 0.12})`
        : r % 3 === 1
          ? `rgba(244, 238, 220, ${0.14 + rng() * 0.18})`
          : `rgba(54, 60, 56, ${0.07 + rng() * 0.10})`
    ctx.lineWidth = Math.max(1, height * (0.0018 + rng() * 0.0025))
    ctx.beginPath()
    ctx.moveTo(rx, ry)
    ctx.lineTo(rx + rw, ry)
    ctx.stroke()
  }

  // Mid-ground misty sandy spit & arched wooden scholar's footbridge connecting shore to island!
  drawMineralMountainRange({
    baseY: 0.79,
    peaks: [
      [0.42, 0.11, 0.08],
      [0.54, 0.08, 0.06],
    ],
    crestColor: 'rgba(66, 98, 82, 0.72)',
    mineralMid: 'rgba(128, 118, 92, 0.54)',
    shadowInk: 'rgba(46, 52, 46, 0.56)',
    ridgeStroke: 'rgba(34, 40, 36, 0.60)',
    cunfaCount: 55,
    seed: 389,
    mistBottomAlpha: 0.15,
  })

  // Delicate arched timber footbridge spanning the river inlet at u = 0.48
  const brX = width * 0.48
  const brY = height * 0.765
  const brW = width * 0.068
  ctx.strokeStyle = 'rgba(58, 38, 28, 0.88)'
  ctx.lineWidth = Math.max(2, height * 0.0055)
  ctx.beginPath()
  ctx.moveTo(brX - brW * 0.5, brY + height * 0.014)
  ctx.quadraticCurveTo(brX, brY - height * 0.022, brX + brW * 0.5, brY + height * 0.014)
  ctx.stroke()
  ctx.lineWidth = Math.max(1.2, height * 0.0025)
  ctx.beginPath()
  ctx.moveTo(brX - brW * 0.46, brY + height * 0.002)
  ctx.quadraticCurveTo(brX, brY - height * 0.034, brX + brW * 0.46, brY + height * 0.002)
  ctx.stroke()
  for (let p = -3; p <= 3; p++) {
    const px = brX + (p / 3.2) * brW * 0.44
    ctx.beginPath()
    ctx.moveTo(px, brY + height * 0.016)
    ctx.lineTo(px, brY - height * 0.014 + Math.abs(p) * height * 0.003)
    ctx.stroke()
  }

  // --- LAYER 4: FOREGROUND DRAMATIC ROCKY PROMONTORIES (Left & Right) ---
  drawMineralMountainRange({
    baseY: 0.94,
    peaks: [
      [0.08, 0.34, 0.10],
      [0.21, 0.25, 0.09],
      [0.31, 0.14, 0.06],
      [0.88, 0.26, 0.09],
      [0.98, 0.34, 0.08],
    ],
    crestColor: 'rgba(42, 72, 64, 0.92)',
    mineralMid: 'rgba(98, 86, 62, 0.80)',
    shadowInk: 'rgba(26, 30, 28, 0.88)',
    ridgeStroke: 'rgba(18, 20, 18, 0.82)',
    cunfaCount: 160,
    seed: 577,
    mistBottomAlpha: 0.35,
  })

  // Helper: painterly gnarled Chinese mountain pine with layered shaded needle fans
  const drawPainterlyPine = (tx: number, ty: number, hPx: number, lean: number) => {
    // Twisted textured pine trunk
    ctx.strokeStyle = '#2c221b'
    ctx.lineWidth = Math.max(3, hPx * 0.055)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.bezierCurveTo(
      tx - lean * hPx * 0.15,
      ty - hPx * 0.35,
      tx + lean * hPx * 0.35,
      ty - hPx * 0.65,
      tx + lean * hPx * 0.42,
      ty - hPx
    )
    ctx.stroke()

    // Warm ochre bark highlight edge
    ctx.strokeStyle = 'rgba(148, 114, 78, 0.55)'
    ctx.lineWidth = Math.max(1, hPx * 0.016)
    ctx.beginPath()
    ctx.moveTo(tx - hPx * 0.015, ty)
    ctx.bezierCurveTo(
      tx - lean * hPx * 0.15,
      ty - hPx * 0.35,
      tx + lean * hPx * 0.33,
      ty - hPx * 0.65,
      tx + lean * hPx * 0.40,
      ty - hPx
    )
    ctx.stroke()

    // Tiered spreading limbs & lush layered needle fan canopies
    const tiers = 5
    for (let t = 0; t < tiers; t++) {
      const f = 0.36 + (t / (tiers - 1)) * 0.64
      const bx = tx + lean * hPx * 0.42 * f
      const by = ty - hPx * f
      const span = hPx * (0.54 - t * 0.065)
      const dir = t % 2 === 0 ? 1 : -1

      ctx.strokeStyle = '#26201a'
      ctx.lineWidth = Math.max(1.4, hPx * 0.022)
      ctx.beginPath()
      ctx.moveTo(bx, by)
      ctx.quadraticCurveTo(bx + dir * span * 0.5, by + hPx * 0.06, bx + dir * span, by - hPx * 0.02)
      ctx.stroke()

      for (let n = 0; n < 4; n++) {
        const nx = bx + dir * span * (0.28 + n * 0.24)
        const ny = by - hPx * 0.015 + (n % 2) * hPx * 0.025
        const rx = hPx * (0.14 + rng() * 0.05)
        const ry = hPx * (0.048 + rng() * 0.018)

        // Deep shadowed pine base
        ctx.fillStyle = 'rgba(22, 40, 34, 0.88)'
        ctx.beginPath()
        ctx.ellipse(nx, ny, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()

        // Malachite-jade upper needle highlight & crisp pine-needle fan spokes
        ctx.fillStyle = 'rgba(64, 108, 86, 0.62)'
        ctx.beginPath()
        ctx.ellipse(nx, ny - ry * 0.32, rx * 0.82, ry * 0.62, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.strokeStyle = 'rgba(18, 32, 26, 0.75)'
        ctx.lineWidth = 0.9
        for (let sp = -4; sp <= 4; sp++) {
          const a = -Math.PI * 0.5 + sp * 0.24
          ctx.beginPath()
          ctx.moveTo(nx, ny + ry * 0.25)
          ctx.lineTo(nx + Math.cos(a) * rx * 0.92, ny + Math.sin(a) * ry * 1.15)
          ctx.stroke()
        }
      }
    }
  }

  // Helper: glowing autumn cinnabar-red Chinese maple accent tree
  const drawAutumnMaple = (mx: number, my: number, hPx: number) => {
    ctx.strokeStyle = '#36241d'
    ctx.lineWidth = Math.max(2, hPx * 0.045)
    ctx.beginPath()
    ctx.moveTo(mx, my)
    ctx.quadraticCurveTo(mx + hPx * 0.08, my - hPx * 0.5, mx - hPx * 0.05, my - hPx * 0.88)
    ctx.stroke()

    const clusters: Array<[number, number, number]> = [
      [-0.14, -0.78, 0.22],
      [0.12, -0.84, 0.24],
      [-0.02, -0.96, 0.20],
      [0.24, -0.66, 0.18],
      [-0.22, -0.62, 0.17],
    ]
    for (const [cxn, cyn, cr] of clusters) {
      const cx = mx + cxn * hPx
      const cy = my + cyn * hPx
      const r = cr * hPx
      for (let d = 0; d < 18; d++) {
        const a = rng() * Math.PI * 2
        const rad = rng() * r
        ctx.fillStyle =
          d % 3 === 0
            ? 'rgba(164, 48, 36, 0.82)'
            : d % 3 === 1
              ? 'rgba(198, 76, 46, 0.78)'
              : 'rgba(218, 134, 58, 0.72)'
        ctx.beginPath()
        ctx.ellipse(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.65, hPx * 0.045, hPx * 0.028, rng() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  drawPainterlyPine(width * 0.11, height * 0.66, height * 0.29, 0.22)
  drawAutumnMaple(width * 0.18, height * 0.73, height * 0.19)
  drawPainterlyPine(width * 0.89, height * 0.73, height * 0.26, -0.25)
  drawAutumnMaple(width * 0.84, height * 0.77, height * 0.16)

  // --- DETAILED TWO-TIER CURVED-EAVE LAKESIDE SCHOLAR'S PAVILION (Tingzi) ---
  const pavX = width * 0.275
  const pavY = height * 0.765
  const pavW = width * 0.072
  const pavH = height * 0.118

  // Stone masonry terrace & steps leading to water
  ctx.fillStyle = '#4a4338'
  ctx.fillRect(pavX - pavW * 0.56, pavY, pavW * 1.12, pavH * 0.18)
  ctx.fillStyle = '#7c7260'
  ctx.fillRect(pavX - pavW * 0.58, pavY - pavH * 0.04, pavW * 1.16, pavH * 0.05)

  // Warm paper lantern glow inside the pavilion veranda!
  const lGlow = ctx.createRadialGradient(pavX, pavY - pavH * 0.28, 1, pavX, pavY - pavH * 0.28, pavW * 0.45)
  lGlow.addColorStop(0, 'rgba(255, 224, 148, 0.88)')
  lGlow.addColorStop(0.5, 'rgba(232, 162, 78, 0.34)')
  lGlow.addColorStop(1, 'rgba(232, 162, 78, 0)')
  ctx.fillStyle = lGlow
  ctx.fillRect(pavX - pavW * 0.5, pavY - pavH * 0.58, pavW, pavH * 0.58)

  // Vermilion-lacquer pillars & carved wooden balustrade
  ctx.strokeStyle = '#7e2a24'
  ctx.lineWidth = Math.max(2, width * 0.0024)
  for (const fx of [-0.38, -0.13, 0.13, 0.38]) {
    ctx.beginPath()
    ctx.moveTo(pavX + pavW * fx, pavY)
    ctx.lineTo(pavX + pavW * fx, pavY - pavH * 0.52)
    ctx.stroke()
  }
  ctx.strokeStyle = '#92352c'
  ctx.lineWidth = Math.max(1.2, width * 0.0014)
  ctx.strokeRect(pavX - pavW * 0.38, pavY - pavH * 0.16, pavW * 0.76, pavH * 0.12)

  // Double-tier upturned dark-celadon tiled roofs with golden ridge finials
  const drawPavilionRoof = (ry: number, rw: number, rh: number) => {
    const rg = ctx.createLinearGradient(pavX, ry - rh, pavX, ry + rh * 0.15)
    rg.addColorStop(0, '#1f2b30')
    rg.addColorStop(0.65, '#33484f')
    rg.addColorStop(1, '#243034')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.moveTo(pavX - rw * 0.66, ry)
    ctx.quadraticCurveTo(pavX - rw * 0.25, ry - rh * 0.16, pavX, ry - rh)
    ctx.quadraticCurveTo(pavX + rw * 0.25, ry - rh * 0.16, pavX + rw * 0.66, ry)
    ctx.quadraticCurveTo(pavX, ry + rh * 0.14, pavX - rw * 0.66, ry)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = '#c8a65a'
    ctx.lineWidth = Math.max(1.2, width * 0.0012)
    ctx.beginPath()
    ctx.moveTo(pavX - rw * 0.66, ry)
    ctx.quadraticCurveTo(pavX, ry + rh * 0.14, pavX + rw * 0.66, ry)
    ctx.stroke()
  }
  drawPavilionRoof(pavY - pavH * 0.50, pavW * 1.18, pavH * 0.36)
  drawPavilionRoof(pavY - pavH * 0.80, pavW * 0.78, pavH * 0.34)
  // Golden finial jewel atop roof
  ctx.fillStyle = '#d4b062'
  ctx.beginPath()
  ctx.arc(pavX, pavY - pavH * 1.15, width * 0.004, 0, Math.PI * 2)
  ctx.fill()

  // Two serene wooden fishing sampans drifting on the mirrored river
  const drawSampan = (bx: number, by: number, sc: number) => {
    ctx.fillStyle = '#2d241e'
    ctx.beginPath()
    ctx.moveTo(bx - width * 0.028 * sc, by)
    ctx.quadraticCurveTo(bx, by + height * 0.015 * sc, bx + width * 0.030 * sc, by - height * 0.006 * sc)
    ctx.lineTo(bx + width * 0.020 * sc, by + height * 0.005 * sc)
    ctx.lineTo(bx - width * 0.020 * sc, by + height * 0.006 * sc)
    ctx.closePath()
    ctx.fill()

    // Woven bamboo boat canopy
    ctx.fillStyle = '#927852'
    ctx.beginPath()
    ctx.arc(bx - width * 0.004 * sc, by + 1, width * 0.0085 * sc, Math.PI, 0)
    ctx.fill()
    // Tiny boatman with conical straw hat & punting pole
    ctx.fillStyle = '#262422'
    ctx.fillRect(bx + width * 0.012 * sc, by - height * 0.018 * sc, width * 0.003 * sc, height * 0.018 * sc)
    ctx.fillStyle = '#c4a66a'
    ctx.beginPath()
    ctx.moveTo(bx + width * 0.007 * sc, by - height * 0.017 * sc)
    ctx.lineTo(bx + width * 0.0135 * sc, by - height * 0.024 * sc)
    ctx.lineTo(bx + width * 0.020 * sc, by - height * 0.017 * sc)
    ctx.closePath()
    ctx.fill()
  }
  drawSampan(width * 0.59, height * 0.84, 1.0)
  drawSampan(width * 0.69, height * 0.77, 0.72)

  // Tiny distant flock of soaring white cranes crossing the upper misty valley
  for (let b = 0; b < 5; b++) {
    const cx = width * (0.44 + b * 0.022)
    const cy = height * (0.28 + Math.sin(b * 1.1) * 0.024)
    const span = width * 0.0085
    ctx.strokeStyle = 'rgba(42, 48, 52, 0.68)'
    ctx.lineWidth = Math.max(1.2, width * 0.0012)
    ctx.beginPath()
    ctx.moveTo(cx - span, cy + span * 0.25)
    ctx.quadraticCurveTo(cx - span * 0.4, cy - span * 0.35, cx, cy)
    ctx.quadraticCurveTo(cx + span * 0.4, cy - span * 0.35, cx + span, cy + span * 0.25)
    ctx.stroke()
  }

  // Fine aged silk / xuan paper weave grain across entire painting
  const img = ctx.getImageData(0, 0, width, height)
  for (let y = 0; y < height; y++) {
    const weft = Math.sin(y * 1.8) * 2.2
    for (let x = 0; x < width; x++) {
      const f = (periodicFbm2D(x / width, y / height, 26, 14, 2, 512) - 0.5) * 9 + weft
      const i = (y * width + x) * 4
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + f))
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + f))
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + f))
    }
  }
  ctx.putImageData(img, 0, 0)

  return c
}

/**
 * Builds the wide Shan Shui ink & blue-green mineral landscape panel mounted on the right wall
 * (x = +1.798, facing -X) inside a real 3D carved rosewood frame with silk brocade mat border.
 */
export function createShanShuiLandscape(
  texRes: number,
  rosewoodMat: THREE.MeshPhysicalMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'shan-shui-right-wall-landscape'

  const artW = 2.18
  const artH = 1.08
  const canvas = paintShanShuiCanvas(Math.min(2048, texRes * 2), Math.min(1024, texRes))
  const tex = createCanvasTexture(canvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  const artMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.84,
    metalness: 0.0,
  })

  // Recessed woven silk brocade mat border with thin antique-gold inner fillet
  const matMat = new THREE.MeshStandardMaterial({
    color: '#c4b897',
    roughness: 0.84,
    metalness: 0.02,
  })
  const matGeo = new THREE.PlaneGeometry(artW + 0.14, artH + 0.14)
  const matMesh = new THREE.Mesh(matGeo, matMat)
  matMesh.position.z = 0.008
  matMesh.receiveShadow = true
  group.add(matMesh)

  const artGeo = new THREE.PlaneGeometry(artW, artH)
  const artMesh = new THREE.Mesh(artGeo, artMat)
  artMesh.position.z = 0.011
  artMesh.receiveShadow = true
  group.add(artMesh)

  // 3D Carved rosewood outer frame (merged into 1 geometry)
  const frameW = artW + 0.24
  const frameH = artH + 0.24
  const bar = 0.054
  const depth = 0.038
  const fParts: THREE.BufferGeometry[] = []

  const topBar = new THREE.BoxGeometry(frameW, bar, depth)
  topBar.translate(0, frameH * 0.5 - bar * 0.5, depth * 0.5)
  fParts.push(topBar)

  const botBar = new THREE.BoxGeometry(frameW, bar, depth)
  botBar.translate(0, -frameH * 0.5 + bar * 0.5, depth * 0.5)
  fParts.push(botBar)

  const leftBar = new THREE.BoxGeometry(bar, frameH - bar * 2, depth)
  leftBar.translate(-frameW * 0.5 + bar * 0.5, 0, depth * 0.5)
  fParts.push(leftBar)

  const rightBar = new THREE.BoxGeometry(bar, frameH - bar * 2, depth)
  rightBar.translate(frameW * 0.5 - bar * 0.5, 0, depth * 0.5)
  fParts.push(rightBar)

  // Stepped inner moulding bead hugging artwork
  const innerT = new THREE.BoxGeometry(artW + 0.024, 0.015, 0.019)
  innerT.translate(0, artH * 0.5 + 0.0075, 0.015)
  const innerB = new THREE.BoxGeometry(artW + 0.024, 0.015, 0.019)
  innerB.translate(0, -artH * 0.5 - 0.0075, 0.015)
  const innerL = new THREE.BoxGeometry(0.015, artH, 0.019)
  innerL.translate(-artW * 0.5 - 0.0075, 0, 0.015)
  const innerR = new THREE.BoxGeometry(0.015, artH, 0.019)
  innerR.translate(artW * 0.5 + 0.0075, 0, 0.015)
  fParts.push(innerT, innerB, innerL, innerR)

  const fNonIdx = fParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const frameGeo = mergeGeometries(fNonIdx, false)!
  for (const g of fParts) g.dispose()
  for (const g of fNonIdx) g.dispose()

  const frameMesh = new THREE.Mesh(frameGeo, rosewoodMat)
  frameMesh.castShadow = true
  frameMesh.receiveShadow = true
  group.add(frameMesh)

  // Mount cleanly on right wall (x = +1.798), facing -X into the room
  group.position.set(1.798, 1.62, -0.04)
  group.rotation.y = -Math.PI / 2

  return {
    group,
    dispose: () => {
      artGeo.dispose()
      matGeo.dispose()
      frameGeo.dispose()
      tex.dispose()
      artMat.dispose()
      matMat.dispose()
    },
  }
}
