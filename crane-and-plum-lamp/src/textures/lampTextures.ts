import * as THREE from 'three'
import { createCanvasTexture, createRng, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface LampTextureSuite {
  shadeColorMap: THREE.CanvasTexture
  shadeNormalMap: THREE.DataTexture
  shadeRoughnessMap: THREE.CanvasTexture
  shadeEmissiveMap: THREE.CanvasTexture
  porcelainColorMap: THREE.CanvasTexture
  porcelainNormalMap: THREE.DataTexture
  porcelainRoughnessMap: THREE.CanvasTexture
  rosewoodColorMap: THREE.CanvasTexture
  rosewoodNormalMap: THREE.DataTexture
  rosewoodRoughnessMap: THREE.CanvasTexture
  jadeColorMap: THREE.CanvasTexture
  celadonBraidColorMap: THREE.CanvasTexture
  celadonBraidNormalMap: THREE.DataTexture
  keyFretColorMap: THREE.CanvasTexture
  keyFretNormalMap: THREE.DataTexture
  brassColorMap: THREE.CanvasTexture
  brassRoughnessMap: THREE.CanvasTexture
  cordColorMap: THREE.CanvasTexture
  cordNormalMap: THREE.DataTexture
  dispose: () => void
}

interface StitchTargets {
  color: CanvasRenderingContext2D
  height: CanvasRenderingContext2D
  rough: CanvasRenderingContext2D
  thick: CanvasRenderingContext2D
  size: number
  rng: () => number
}

function wrapX(size: number, fn: (ox: number) => void): void {
  fn(0)
  fn(-size)
  fn(size)
}

function stitch(
  t: StitchTargets,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  col: string,
  hByte: number,
  rByte: number,
  kByte: number
): void {
  for (const [ctx, style, lw] of [
    [t.color, col, w],
    [t.height, `rgb(${hByte},${hByte},${hByte})`, w * 1.05],
    [t.rough, `rgb(${rByte},${rByte},${rByte})`, w * 1.15],
    [t.thick, `rgb(${kByte},${kByte},${kByte})`, w * 1.25],
  ] as const) {
    ctx.strokeStyle = style
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
}

function drawPlumBlossom(
  t: StitchTargets,
  cx: number,
  cy: number,
  r: number,
  variant: number
): void {
  const palettes: Array<[string, string]> = [
    ['#a82838', '#e68090'],
    ['#c95264', '#f7cbd2'],
    ['#d9b4a8', '#fff5ef'],
  ]
  const [dark, light] = palettes[variant % palettes.length]
  const sw = Math.max(1.2, t.size * 0.0014)

  // 5 rounded embroidered plum petals (meihua)
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 + (variant * 0.4)
    const pcx = cx + Math.cos(a) * r * 0.62
    const pcy = cy + Math.sin(a) * r * 0.62
    for (let s = 0; s < 14; s++) {
      const ang = a + ((s / 13) - 0.5) * 1.35
      const len = r * (0.48 + 0.42 * Math.cos(((s / 13) - 0.5) * Math.PI))
      stitch(
        t,
        cx + Math.cos(ang) * r * 0.14,
        cy + Math.sin(ang) * r * 0.14,
        cx + Math.cos(ang) * len,
        cy + Math.sin(ang) * len,
        sw,
        s % 3 === 0 ? dark : light,
        226,
        96,
        46
      )
    }
    // Delicate gold-silk petal rim accent
    stitch(
      t,
      pcx - Math.sin(a) * r * 0.22,
      pcy + Math.cos(a) * r * 0.22,
      pcx + Math.sin(a) * r * 0.22,
      pcy - Math.cos(a) * r * 0.22,
      sw * 0.6,
      '#e2c278',
      238,
      78,
      40
    )
  }

  // Golden-amber plum stamens & dark calyx heart
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2
    const d = r * (0.34 + t.rng() * 0.16)
    stitch(t, cx, cy, cx + Math.cos(a) * d, cy + Math.sin(a) * d, sw * 0.75, '#f2ca58', 244, 80, 36)
  }
  stitch(t, cx - 1, cy - 1, cx + 1, cy + 1, sw * 2.2, '#782028', 248, 86, 32)
}

function drawRedCrownedCrane(
  t: StitchTargets,
  centerU: number,
  centerV: number,
  scale: number,
  flipX: boolean,
  pitch: number
): void {
  const S = t.size
  const dir = flipX ? -1 : 1
  const sw = Math.max(1.2, S * 0.0014)

  wrapX(S, (ox) => {
    const cx = centerU * S + ox
    const cy = (1 - centerV) * S
    const sz = scale * S
    const pt = (lx: number, ly: number) => {
      const x = lx * dir * sz
      const y = ly * sz
      const c = Math.cos(pitch)
      const s = Math.sin(pitch)
      return { x: cx + x * c - y * s, y: cy + x * s + y * c }
    }

    // 1. Outstretched sweeping crane wings (snow-white secondary coverts + ink-black primary feathers!)
    const wingRows = 28
    for (let i = 0; i < wingRows; i++) {
      const f = i / (wingRows - 1)
      // Upper arched wing
      const rA = pt(0.015 - f * 0.055, -0.008 - f * 0.012)
      const tipA = pt(-0.01 - f * 0.115, -0.075 - Math.sin(f * Math.PI * 0.8) * 0.065)
      const midA = { x: (rA.x + tipA.x) * 0.52, y: (rA.y + tipA.y) * 0.52 }
      stitch(t, rA.x, rA.y, midA.x, midA.y, sw * 1.45, i % 3 === 0 ? '#ebe4d8' : '#faf6ee', 228, 94, 42)
      // Iconic black wingtip primaries on outer wing
      const tipCol = f > 0.45 ? '#1c1e24' : '#f2ece0'
      stitch(t, midA.x, midA.y, tipA.x, tipA.y, sw * 1.35, tipCol, 232, 92, 28)

      // Far raised wing
      const rB = pt(0.02 - f * 0.035, -0.012)
      const tipB = pt(0.045 + f * 0.088, -0.068 - Math.sin(f * Math.PI * 0.78) * 0.052)
      const midB = { x: (rB.x + tipB.x) * 0.55, y: (rB.y + tipB.y) * 0.55 }
      stitch(t, rB.x, rB.y, midB.x, midB.y, sw * 1.3, '#f3ede2', 220, 96, 44)
      stitch(t, midB.x, midB.y, tipB.x, tipB.y, sw * 1.2, f > 0.52 ? '#1e2028' : '#e6dfd1', 224, 92, 32)
    }

    // 2. Oval snow-white body & jet-black tail plume bustle
    for (let i = 0; i < 32; i++) {
      const f = (i / 31) * 2 - 1
      const w = Math.sqrt(Math.max(0.05, 1 - f * f))
      const a = pt(-0.042 * w, f * 0.022)
      const b = pt(0.045 * w, f * 0.016)
      stitch(t, a.x, a.y, b.x, b.y, sw * 1.3, i % 4 === 0 ? '#e5ddd0' : '#fcf9f2', 236, 92, 38)
    }
    for (let i = 0; i < 14; i++) {
      const f = i / 13
      const a = pt(-0.034, (f - 0.5) * 0.02)
      const b = pt(-0.072 - f * 0.018, 0.008 + (f - 0.3) * 0.028)
      stitch(t, a.x, a.y, b.x, b.y, sw * 1.25, '#191b22', 232, 94, 24)
    }

    // 3. Long graceful S-curved neck (white lower neck + black upper neck throat band)
    const neckPts = [
      pt(0.035, 0.004),
      pt(0.068, -0.008),
      pt(0.095, -0.028),
      pt(0.116, -0.036),
    ]
    for (let s = 0; s < neckPts.length - 1; s++) {
      const col = s === 1 ? '#1c1e24' : '#fbf7ef'
      for (let k = -2; k <= 2; k++) {
        stitch(
          t,
          neckPts[s].x,
          neckPts[s].y + k * sw * 0.65,
          neckPts[s + 1].x,
          neckPts[s + 1].y + k * sw * 0.55,
          sw * 1.15,
          col,
          236,
          92,
          34
        )
      }
    }

    // 4. Red crown cap (distinctive Dan-Ding crimson crest!) & slender ochre-olive beak
    const head = pt(0.118, -0.038)
    const crown = pt(0.114, -0.045)
    const beak = pt(0.152, -0.036)
    stitch(t, head.x, head.y, beak.x, beak.y, sw * 1.05, '#a88c52', 240, 82, 36)
    stitch(t, crown.x - sw, crown.y, crown.x + sw * 1.5, crown.y, sw * 2.5, '#c8242c', 248, 86, 30)

    // 5. Long trailing slender crane legs
    const hip = pt(-0.042, 0.014)
    const leg1 = pt(-0.135, 0.044)
    const leg2 = pt(-0.128, 0.056)
    stitch(t, hip.x, hip.y, leg1.x, leg1.y, sw * 0.9, '#2b2d34', 222, 96, 36)
    stitch(t, hip.x, hip.y + sw, leg2.x, leg2.y, sw * 0.9, '#2b2d34', 222, 96, 36)
  })
}

/**
 * Generates all procedural lamp textures (2048 px shade on High, 1024 px on Low).
 */
export function generateLampTextures(shadeSize: number, propSize: number): LampTextureSuite {
  const rng = createRng(173602)

  // =========================================================================
  // 1. IVORY-APRICOT SILK SHADE + 2 RED-CROWNED CRANES + BLOSSOMING PLUM BRANCH
  // =========================================================================
  const sColor = document.createElement('canvas')
  const sHeight = document.createElement('canvas')
  const sRough = document.createElement('canvas')
  const sThick = document.createElement('canvas')
  for (const c of [sColor, sHeight, sRough, sThick]) {
    c.width = shadeSize
    c.height = shadeSize
  }
  const cCtx = sColor.getContext('2d')!
  const hCtx = sHeight.getContext('2d')!
  const rCtx = sRough.getContext('2d')!
  const tCtx = sThick.getContext('2d')!

  const cImg = cCtx.createImageData(shadeSize, shadeSize)
  const hImg = hCtx.createImageData(shadeSize, shadeSize)
  const rImg = rCtx.createImageData(shadeSize, shadeSize)
  const tImg = tCtx.createImageData(shadeSize, shadeSize)

  const slubs = new Float32Array(shadeSize)
  for (let y = 0; y < shadeSize; y++) {
    slubs[y] = rng() > 0.9 ? (rng() - 0.35) * 0.12 : (rng() - 0.5) * 0.025
  }

  for (let y = 0; y < shadeSize; y++) {
    const v = 1 - y / (shadeSize - 1) // 0 hem -> 1 crown
    const weft = Math.sin((y / shadeSize) * Math.PI * 2 * shadeSize * 0.36)
    const slub = slubs[y]
    for (let x = 0; x < shadeSize; x++) {
      const u = x / shadeSize
      const warp = Math.sin(u * Math.PI * 2 * shadeSize * 0.4)
      const mottle = periodicFbm2D(u, v, 6, 4, 4, 307)
      const weave = (warp * 0.5 + 0.5) * 0.5 + (weft * 0.5 + 0.5) * 0.5
      const weaveDelta = (weave - 0.5) * 0.1 + slub * 0.5

      // Warm ivory-apricot silk gradient (richer warm apricot near hem, soft creamy ivory toward top)
      const r = (232 + v * 14) * (0.94 + mottle * 0.1 + weaveDelta)
      const g = (194 + v * 34) * (0.94 + mottle * 0.1 + weaveDelta)
      const b = (154 + v * 46) * (0.94 + mottle * 0.1 + weaveDelta)

      const idx = (y * shadeSize + x) * 4
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)))
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      cImg.data[idx + 3] = 255

      const hv = Math.min(255, Math.max(0, Math.round(128 + weaveDelta * 145)))
      hImg.data[idx] = hv
      hImg.data[idx + 1] = hv
      hImg.data[idx + 2] = hv
      hImg.data[idx + 3] = 255

      const rv = Math.min(255, Math.max(0, Math.round(182 + (0.5 - weave) * 18))) // ~0.71 silk roughness
      rImg.data[idx] = rv
      rImg.data[idx + 1] = rv
      rImg.data[idx + 2] = rv
      rImg.data[idx + 3] = 255

      // Backlit thickness map: bright on bare silk, darker at 6 interior wire ribs & celadon/gold trim bands
      const ribDist = Math.abs(((u * 6 + 0.5) % 1) - 0.5)
      let trans = 0.95 - (1 - weave) * 0.08 - Math.abs(slub) * 0.6
      trans *= 1 - Math.exp(-Math.pow(ribDist / 0.007, 2)) * 0.78
      if (v < 0.095) trans *= 0.42 + (v / 0.095) * 0.58
      if (v > 0.93) trans *= 0.40 + ((1 - v) / 0.07) * 0.60
      const tb = Math.min(255, Math.max(0, Math.round(trans * 255)))
      tImg.data[idx] = tb
      tImg.data[idx + 1] = tb
      tImg.data[idx + 2] = tb
      tImg.data[idx + 3] = 255
    }
  }
  cCtx.putImageData(cImg, 0, 0)
  hCtx.putImageData(hImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)
  tCtx.putImageData(tImg, 0, 0)

  const st: StitchTargets = { color: cCtx, height: hCtx, rough: rCtx, thick: tCtx, size: shadeSize, rng }

  // Embroidered gnarled Plum Branch (Meihua) sweeping organically across the shade
  const drawBranch = (pts: Array<[number, number]>, thickStart: number, thickEnd: number) => {
    wrapX(shadeSize, (ox) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0] * shadeSize + ox
        const ay = (1 - pts[i][1]) * shadeSize
        const bx = pts[i + 1][0] * shadeSize + ox
        const by = (1 - pts[i + 1][1]) * shadeSize
        const steps = 18
        for (let s = 0; s < steps; s++) {
          const f0 = s / steps
          const f1 = (s + 1.2) / steps
          const tGlobal = (i + f0) / (pts.length - 1)
          const lw = (thickStart + (thickEnd - thickStart) * tGlobal) * shadeSize
          const x0 = ax + (bx - ax) * f0
          const y0 = ay + (by - ay) * f0
          const x1 = ax + (bx - ax) * f1
          const y1 = ay + (by - ay) * f1
          stitch(st, x0, y0, x1, y1, lw, s % 3 === 0 ? '#4d3528' : '#352218', 218, 118, 30)
          stitch(st, x0, y0 - lw * 0.3, x1, y1 - lw * 0.3, lw * 0.35, '#7a5c46', 234, 102, 34)
        }
      }
    })
  }

  // Main gnarled bough + graceful upward blossoming twigs
  drawBranch(
    [
      [0.34, 0.14],
      [0.41, 0.30],
      [0.49, 0.44],
      [0.62, 0.54],
      [0.76, 0.48],
      [0.88, 0.64],
      [0.95, 0.78],
    ],
    0.011,
    0.0028
  )
  drawBranch(
    [
      [0.49, 0.44],
      [0.45, 0.64],
      [0.38, 0.79],
    ],
    0.0055,
    0.002
  )
  drawBranch(
    [
      [0.62, 0.54],
      [0.67, 0.72],
      [0.75, 0.84],
    ],
    0.005,
    0.002
  )
  drawBranch(
    [
      [0.82, 0.54],
      [0.92, 0.42],
      [1.04, 0.50],
    ],
    0.0045,
    0.0018
  )

  // Embroidered plum blossoms & buds clustering along twigs
  const blossoms: Array<[number, number, number, number]> = [
    [0.42, 0.34, 0.025, 0],
    [0.46, 0.52, 0.028, 1],
    [0.41, 0.68, 0.022, 2],
    [0.37, 0.79, 0.019, 0],
    [0.54, 0.49, 0.026, 2],
    [0.65, 0.62, 0.030, 0],
    [0.71, 0.76, 0.024, 1],
    [0.76, 0.84, 0.018, 2],
    [0.78, 0.49, 0.027, 1],
    [0.86, 0.61, 0.025, 0],
    [0.93, 0.74, 0.022, 2],
    [0.94, 0.44, 0.024, 1],
    [0.03, 0.51, 0.022, 0],
  ]
  for (const [bu, bv, br, bVar] of blossoms) {
    wrapX(shadeSize, (ox) => {
      drawPlumBlossom(st, bu * shadeSize + ox, (1 - bv) * shadeSize, br * shadeSize, bVar)
    })
  }

  // Two Red-Crowned Cranes soaring gracefully across the ivory-apricot silk sky!
  drawRedCrownedCrane(st, 0.19, 0.58, 1.15, false, -0.22)
  drawRedCrownedCrane(st, 0.72, 0.34, 0.98, true, 0.14)

  // Build backlit Emissive Glow Map = silkColor * thickness * bulbProximityFalloff
  const sEmissive = document.createElement('canvas')
  sEmissive.width = shadeSize
  sEmissive.height = shadeSize
  const eCtx = sEmissive.getContext('2d')!
  const finalC = cCtx.getImageData(0, 0, shadeSize, shadeSize).data
  const finalT = tCtx.getImageData(0, 0, shadeSize, shadeSize).data
  const eImg = eCtx.createImageData(shadeSize, shadeSize)

  for (let y = 0; y < shadeSize; y++) {
    const v = 1 - y / (shadeSize - 1)
    // Bulb sits at 0.50 m inside shade 0.42..0.66 m -> v_bulb = 0.333
    const dv = v - 0.34
    const bulbFalloff = 0.50 + 0.72 * Math.exp(-(dv * dv) / 0.17)
    for (let x = 0; x < shadeSize; x++) {
      const idx = (y * shadeSize + x) * 4
      const trans = Math.pow(finalT[idx] / 255, 1.35) * bulbFalloff
      eImg.data[idx] = Math.min(255, Math.round(finalC[idx] * trans * 1.16))
      eImg.data[idx + 1] = Math.min(255, Math.round(finalC[idx + 1] * trans * 1.02))
      eImg.data[idx + 2] = Math.min(255, Math.round(finalC[idx + 2] * trans * 0.88))
      eImg.data[idx + 3] = 255
    }
  }
  eCtx.putImageData(eImg, 0, 0)

  // =========================================================================
  // 2. GLAZED BLUE-AND-WHITE PORCELAIN DOUBLE GOURD (Cobalt Pine, Clouds & Fine Crackle)
  // =========================================================================
  const pColor = document.createElement('canvas')
  const pHeight = document.createElement('canvas')
  const pRough = document.createElement('canvas')
  for (const c of [pColor, pHeight, pRough]) {
    c.width = propSize
    c.height = propSize
  }
  const pcCtx = pColor.getContext('2d')!
  const phCtx = pHeight.getContext('2d')!
  const prCtx = pRough.getContext('2d')!

  // Creamy white-celadon porcelain glaze base
  const pGrad = pcCtx.createLinearGradient(0, 0, 0, propSize)
  pGrad.addColorStop(0, '#eaeef0')
  pGrad.addColorStop(0.5, '#f2f4f2')
  pGrad.addColorStop(1, '#e4e9ea')
  pcCtx.fillStyle = pGrad
  pcCtx.fillRect(0, 0, propSize, propSize)
  phCtx.fillStyle = '#808080'
  phCtx.fillRect(0, 0, propSize, propSize)
  prCtx.fillStyle = '#141414' // Glossy porcelain ~0.08 roughness!
  prCtx.fillRect(0, 0, propSize, propSize)

  // Underglaze Cobalt Blue decorative collars (foot lotus petals, waist ruyi band, neck key-fret)
  const drawCobaltBand = (yFrac: number, hFrac: number, style: 'lotus' | 'ruyi' | 'ring') => {
    const y0 = yFrac * propSize
    const h = hFrac * propSize
    pcCtx.strokeStyle = '#1e428c'
    pcCtx.lineWidth = Math.max(1.5, propSize * 0.003)
    pcCtx.beginPath()
    pcCtx.moveTo(0, y0)
    pcCtx.lineTo(propSize, y0)
    pcCtx.moveTo(0, y0 + h)
    pcCtx.lineTo(propSize, y0 + h)
    pcCtx.stroke()

    if (style === 'lotus' || style === 'ruyi') {
      const petals = 16
      const pw = propSize / petals
      for (let i = 0; i < petals; i++) {
        const cx = (i + 0.5) * pw
        pcCtx.beginPath()
        pcCtx.moveTo(i * pw, y0 + h)
        pcCtx.quadraticCurveTo(cx, y0 - h * 0.15, (i + 1) * pw, y0 + h)
        pcCtx.fillStyle = style === 'lotus' ? 'rgba(34, 72, 152, 0.24)' : 'rgba(28, 64, 140, 0.36)'
        pcCtx.fill()
        pcCtx.strokeStyle = '#1d3e86'
        pcCtx.stroke()
      }
    }
  }
  drawCobaltBand(0.86, 0.10, 'lotus')
  drawCobaltBand(0.38, 0.055, 'ruyi')
  drawCobaltBand(0.06, 0.035, 'ring')

  // Cobalt underglaze Pine Branches (Song) & Traditional Cloud Scrolls (Xiangyun)
  const drawCobaltCloud = (ux: number, uy: number, sc: number) => {
    wrapX(propSize, (ox) => {
      const cx = ux * propSize + ox
      const cy = uy * propSize
      const r = sc * propSize
      pcCtx.save()
      pcCtx.strokeStyle = '#234a9c'
      pcCtx.fillStyle = 'rgba(42, 86, 174, 0.26)'
      pcCtx.lineWidth = Math.max(1.4, propSize * 0.0028)
      pcCtx.beginPath()
      pcCtx.arc(cx, cy, r * 0.38, Math.PI * 0.9, Math.PI * 2.15)
      pcCtx.arc(cx + r * 0.42, cy - r * 0.08, r * 0.28, Math.PI * 1.1, Math.PI * 2.3)
      pcCtx.arc(cx - r * 0.42, cy + r * 0.06, r * 0.26, Math.PI * 0.7, Math.PI * 1.9)
      pcCtx.quadraticCurveTo(cx - r * 0.85, cy + r * 0.32, cx - r * 1.25, cy + r * 0.22)
      pcCtx.fill()
      pcCtx.stroke()
      pcCtx.restore()
    })
  }

  const drawCobaltPine = (ux: number, uy: number, sc: number, flip: number) => {
    wrapX(propSize, (ox) => {
      const cx = ux * propSize + ox
      const cy = uy * propSize
      const r = sc * propSize
      // Gnarled cobalt pine limb
      pcCtx.strokeStyle = '#193778'
      pcCtx.lineWidth = Math.max(2.2, propSize * 0.0065)
      pcCtx.lineCap = 'round'
      pcCtx.beginPath()
      pcCtx.moveTo(cx - r * 0.7 * flip, cy + r * 0.5)
      pcCtx.bezierCurveTo(cx - r * 0.2 * flip, cy + r * 0.1, cx + r * 0.2 * flip, cy + r * 0.15, cx + r * 0.65 * flip, cy - r * 0.25)
      pcCtx.stroke()

      // Radiating pine needle fans (classic Kangxi brush technique!)
      const clusters = [
        [0.0, 0.05],
        [0.35 * flip, -0.05],
        [0.62 * flip, -0.26],
        [-0.32 * flip, 0.22],
        [0.18 * flip, -0.28],
      ]
      for (const [dx, dy] of clusters) {
        const fx = cx + dx * r
        const fy = cy + dy * r
        // Soft cobalt ink wash underlay
        const g = pcCtx.createRadialGradient(fx, fy, 0, fx, fy, r * 0.28)
        g.addColorStop(0, 'rgba(34, 76, 162, 0.34)')
        g.addColorStop(1, 'rgba(34, 76, 162, 0)')
        pcCtx.fillStyle = g
        pcCtx.beginPath()
        pcCtx.arc(fx, fy, r * 0.28, 0, Math.PI * 2)
        pcCtx.fill()

        pcCtx.strokeStyle = '#1b3e88'
        pcCtx.lineWidth = Math.max(1.0, propSize * 0.0018)
        for (let n = -7; n <= 7; n++) {
          const a = -Math.PI / 2 + (n / 7) * 1.15
          const len = r * (0.18 + (1 - Math.abs(n) / 8) * 0.11)
          pcCtx.beginPath()
          pcCtx.moveTo(fx, fy)
          pcCtx.lineTo(fx + Math.cos(a) * len, fy + Math.sin(a) * len)
          pcCtx.stroke()
        }
      }
    })
  }

  // Lower bulb pine & clouds + upper bulb drifting clouds
  drawCobaltPine(0.18, 0.64, 0.18, 1)
  drawCobaltPine(0.66, 0.66, 0.19, -1)
  drawCobaltCloud(0.42, 0.56, 0.068)
  drawCobaltCloud(0.88, 0.60, 0.065)
  drawCobaltCloud(0.25, 0.22, 0.055)
  drawCobaltCloud(0.74, 0.20, 0.058)

  // Very fine authentic porcelain glaze crackle (Voronoi-like crazing network)
  const crackSeeds: Array<[number, number]> = []
  for (let i = 0; i < 95; i++) {
    crackSeeds.push([rng() * propSize, rng() * propSize])
  }
  pcCtx.strokeStyle = 'rgba(128, 134, 132, 0.16)'
  pcCtx.lineWidth = Math.max(0.6, propSize * 0.0009)
  phCtx.strokeStyle = '#686868'
  phCtx.lineWidth = Math.max(0.7, propSize * 0.001)
  for (let i = 0; i < crackSeeds.length; i++) {
    const [ax, ay] = crackSeeds[i]
    for (let j = i + 1; j < crackSeeds.length; j++) {
      const [bx, by] = crackSeeds[j]
      const d = Math.hypot(bx - ax, by - ay)
      if (d < propSize * 0.13) {
        const mx = (ax + bx) * 0.5 + (rng() - 0.5) * d * 0.25
        const my = (ay + by) * 0.5 + (rng() - 0.5) * d * 0.25
        for (const ctx of [pcCtx, phCtx]) {
          ctx.beginPath()
          ctx.moveTo(ax, ay)
          ctx.quadraticCurveTo(mx, my, bx, by)
          ctx.stroke()
        }
      }
    }
  }

  // =========================================================================
  // 3. CARVED ROSEWOOD (Huali / Zitan), CLOUDY JADE, CELADON BRAID, GOLD KEY-FRET, BRASS & RED-GOLD CORD
  // =========================================================================
  const rwSize = Math.min(1024, propSize)
  const rwColor = document.createElement('canvas')
  const rwHeight = document.createElement('canvas')
  const rwRough = document.createElement('canvas')
  for (const c of [rwColor, rwHeight, rwRough]) {
    c.width = rwSize
    c.height = rwSize
  }
  const rwc = rwColor.getContext('2d')!
  const rwh = rwHeight.getContext('2d')!
  const rwr = rwRough.getContext('2d')!
  const rwCi = rwc.createImageData(rwSize, rwSize)
  const rwHi = rwh.createImageData(rwSize, rwSize)
  const rwRi = rwr.createImageData(rwSize, rwSize)

  for (let y = 0; y < rwSize; y++) {
    const v = y / rwSize
    for (let x = 0; x < rwSize; x++) {
      const u = x / rwSize
      const w = periodicFbm2D(u, v, 3, 2, 4, 409)
      const grain = Math.sin((v * 14 + w * 3.0) * Math.PI * 2) * 0.5 + 0.5
      const pore = periodicFbm2D(u, v, 44, 10, 2, 701)
      const tone = 0.52 + Math.pow(grain, 1.5) * 0.48 - (pore < 0.22 ? 0.18 : 0)
      const idx = (y * rwSize + x) * 4
      // Deep reddish-burgundy Chinese rosewood (Huanghuali / Hongmu)
      rwCi.data[idx] = Math.round(74 * tone)
      rwCi.data[idx + 1] = Math.round(28 * tone)
      rwCi.data[idx + 2] = Math.round(22 * tone)
      rwCi.data[idx + 3] = 255
      const hv = Math.round(132 + (grain - 0.5) * 28 - (pore < 0.22 ? 32 : 0))
      rwHi.data[idx] = hv
      rwHi.data[idx + 1] = hv
      rwHi.data[idx + 2] = hv
      rwHi.data[idx + 3] = 255
      const rv = Math.round(68 + (1 - grain) * 28) // Satin lacquered rosewood (~0.28..0.38)
      rwRi.data[idx] = rv
      rwRi.data[idx + 1] = rv
      rwRi.data[idx + 2] = rv
      rwRi.data[idx + 3] = 255
    }
  }
  rwc.putImageData(rwCi, 0, 0)
  rwh.putImageData(rwHi, 0, 0)
  rwr.putImageData(rwRi, 0, 0)

  // Soft green cloudy-veined Chinese nephrite jade (512 px)
  const jCanvas = document.createElement('canvas')
  jCanvas.width = 512
  jCanvas.height = 512
  const jCtx = jCanvas.getContext('2d')!
  const jImg = jCtx.createImageData(512, 512)
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = x / 512
      const v = y / 512
      const cloud = periodicFbm2D(u, v, 5, 5, 4, 823)
      const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + v * 2 + cloud * 2.1) * Math.PI * 2)), 10)
      const i = (y * 512 + x) * 4
      jImg.data[i] = Math.round(118 + cloud * 48 + vein * 65)
      jImg.data[i + 1] = Math.round(162 + cloud * 46 + vein * 55)
      jImg.data[i + 2] = Math.round(138 + cloud * 42 + vein * 58)
      jImg.data[i + 3] = 255
    }
  }
  jCtx.putImageData(jImg, 0, 0)

  // Celadon flat silk braid (512 × 128)
  const cbC = document.createElement('canvas')
  const cbH = document.createElement('canvas')
  cbC.width = 512
  cbC.height = 128
  cbH.width = 512
  cbH.height = 128
  const cbc = cbC.getContext('2d')!
  const cbh = cbH.getContext('2d')!
  const cbCi = cbc.createImageData(512, 128)
  const cbHi = cbh.createImageData(512, 128)
  for (let y = 0; y < 128; y++) {
    const v = y / 128
    for (let x = 0; x < 512; x++) {
      const u = x / 512
      const wv = Math.sin((u * 36 + (v < 0.5 ? 1 : -1) * v * 8) * Math.PI * 2) * 0.5 + 0.5
      const shade = 0.80 + wv * 0.25
      const i = (y * 512 + x) * 4
      cbCi.data[i] = Math.round(132 * shade)
      cbCi.data[i + 1] = Math.round(168 * shade)
      cbCi.data[i + 2] = Math.round(150 * shade)
      cbCi.data[i + 3] = 255
      const hv = Math.round(90 + wv * 150)
      cbHi.data[i] = hv
      cbHi.data[i + 1] = hv
      cbHi.data[i + 2] = hv
      cbHi.data[i + 3] = 255
    }
  }
  cbc.putImageData(cbCi, 0, 0)
  cbh.putImageData(cbHi, 0, 0)

  // Gold Chinese Key-Fret (Huiwen meander) band (1024 × 128)
  const kfC = document.createElement('canvas')
  const kfH = document.createElement('canvas')
  kfC.width = 1024
  kfC.height = 128
  kfH.width = 1024
  kfH.height = 128
  const kfc = kfC.getContext('2d')!
  const kfh = kfH.getContext('2d')!
  kfc.fillStyle = '#3b4a48' // Deep celadon-slate backing
  kfc.fillRect(0, 0, 1024, 128)
  kfh.fillStyle = '#303030'
  kfh.fillRect(0, 0, 1024, 128)

  const units = 16
  const uw = 1024 / units
  for (const [ctx, col, lw] of [
    [kfc, '#d6af58', 7],
    [kfh, '#f0f0f0', 8],
  ] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.lineCap = 'square'
    ctx.beginPath()
    // Top & bottom thin gold fillets
    ctx.moveTo(0, 12)
    ctx.lineTo(1024, 12)
    ctx.moveTo(0, 116)
    ctx.lineTo(1024, 116)
    // Classic continuous Greek/Chinese key-fret spiral per unit
    for (let u = 0; u < units; u++) {
      const x0 = u * uw
      ctx.moveTo(x0, 98)
      ctx.lineTo(x0 + uw * 0.82, 98)
      ctx.lineTo(x0 + uw * 0.82, 30)
      ctx.lineTo(x0 + uw * 0.20, 30)
      ctx.lineTo(x0 + uw * 0.20, 78)
      ctx.lineTo(x0 + uw * 0.60, 78)
      ctx.lineTo(x0 + uw * 0.60, 50)
      ctx.lineTo(x0 + uw * 0.40, 50)
    }
    ctx.stroke()
  }

  // Tarnished Antique Brass / Bronze (512 px)
  const brC = document.createElement('canvas')
  const brR = document.createElement('canvas')
  brC.width = 512
  brC.height = 512
  brR.width = 512
  brR.height = 512
  const brc = brC.getContext('2d')!
  const brr = brR.getContext('2d')!
  const brCi = brc.createImageData(512, 512)
  const brRi = brr.createImageData(512, 512)
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n = periodicFbm2D(x / 512, y / 512, 8, 8, 4, 643)
      const tarnish = Math.max(0, 0.56 - n) * 1.9
      const i = (y * 512 + x) * 4
      brCi.data[i] = Math.round(196 * (1 - tarnish * 0.55))
      brCi.data[i + 1] = Math.round(158 * (1 - tarnish * 0.58))
      brCi.data[i + 2] = Math.round(86 * (1 - tarnish * 0.6))
      brCi.data[i + 3] = 255
      const rv = Math.round((0.24 + tarnish * 0.42) * 255)
      brRi.data[i] = rv
      brRi.data[i + 1] = rv
      brRi.data[i + 2] = rv
      brRi.data[i + 3] = 255
    }
  }
  brc.putImageData(brCi, 0, 0)
  brr.putImageData(brRi, 0, 0)

  // Cloth-Covered Red & Gold Braided Cord (512 px)
  const cdC = document.createElement('canvas')
  const cdH = document.createElement('canvas')
  cdC.width = 512
  cdC.height = 512
  cdH.width = 512
  cdH.height = 512
  const cdc = cdC.getContext('2d')!
  const cdh = cdH.getContext('2d')!
  const cdCi = cdc.createImageData(512, 512)
  const cdHi = cdh.createImageData(512, 512)
  for (let y = 0; y < 512; y++) {
    const v = y / 512
    for (let x = 0; x < 512; x++) {
      const u = x / 512
      const weave =
        (Math.sin((u * 8 + v * 4) * Math.PI * 2) * 0.5 + 0.5) * 0.55 +
        (Math.sin((u * 8 - v * 4) * Math.PI * 2) * 0.5 + 0.5) * 0.45
      const isGold = ((u * 4 + v * 2) % 1 + 1) % 1 < 0.30
      const shade = 0.72 + weave * 0.34
      const i = (y * 512 + x) * 4
      // Deep Chinese cinnabar crimson (#8f2424) & antique silk gold (#cca048)
      cdCi.data[i] = Math.min(255, Math.round((isGold ? 204 : 148) * shade))
      cdCi.data[i + 1] = Math.min(255, Math.round((isGold ? 160 : 34) * shade))
      cdCi.data[i + 2] = Math.min(255, Math.round((isGold ? 72 : 34) * shade))
      cdCi.data[i + 3] = 255
      const hv = Math.round(90 + weave * 155)
      cdHi.data[i] = hv
      cdHi.data[i + 1] = hv
      cdHi.data[i + 2] = hv
      cdHi.data[i + 3] = 255
    }
  }
  cdc.putImageData(cdCi, 0, 0)
  cdh.putImageData(cdHi, 0, 0)

  const shadeColorMap = createCanvasTexture(sColor, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const shadeNormalMap = heightCanvasToNormalTexture(sHeight, 2.3, true, false)
  const shadeRoughnessMap = createCanvasTexture(sRough, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const shadeEmissiveMap = createCanvasTexture(sEmissive, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)

  const porcelainColorMap = createCanvasTexture(pColor, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const porcelainNormalMap = heightCanvasToNormalTexture(pHeight, 0.45, true, false)
  const porcelainRoughnessMap = createCanvasTexture(pRough, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)

  const rosewoodColorMap = createCanvasTexture(rwColor, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const rosewoodNormalMap = heightCanvasToNormalTexture(rwHeight, 0.9, true, true)
  const rosewoodRoughnessMap = createCanvasTexture(rwRough, false, THREE.RepeatWrapping, THREE.RepeatWrapping)

  const jadeColorMap = createCanvasTexture(jCanvas, true, THREE.RepeatWrapping, THREE.RepeatWrapping)

  const celadonBraidColorMap = createCanvasTexture(cbC, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  celadonBraidColorMap.repeat.set(8, 1)
  const celadonBraidNormalMap = heightCanvasToNormalTexture(cbH, 1.8, true, false)
  celadonBraidNormalMap.repeat.set(8, 1)

  const keyFretColorMap = createCanvasTexture(kfC, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  keyFretColorMap.repeat.set(4, 1)
  const keyFretNormalMap = heightCanvasToNormalTexture(kfH, 1.8, true, false)
  keyFretNormalMap.repeat.set(4, 1)

  const brassColorMap = createCanvasTexture(brC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const brassRoughnessMap = createCanvasTexture(brR, false, THREE.RepeatWrapping, THREE.RepeatWrapping)

  const cordColorMap = createCanvasTexture(cdC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  cordColorMap.repeat.set(24, 1)
  const cordNormalMap = heightCanvasToNormalTexture(cdH, 1.9, true, true)
  cordNormalMap.repeat.set(24, 1)

  const all = [
    shadeColorMap,
    shadeNormalMap,
    shadeRoughnessMap,
    shadeEmissiveMap,
    porcelainColorMap,
    porcelainNormalMap,
    porcelainRoughnessMap,
    rosewoodColorMap,
    rosewoodNormalMap,
    rosewoodRoughnessMap,
    jadeColorMap,
    celadonBraidColorMap,
    celadonBraidNormalMap,
    keyFretColorMap,
    keyFretNormalMap,
    brassColorMap,
    brassRoughnessMap,
    cordColorMap,
    cordNormalMap,
  ]

  return {
    shadeColorMap,
    shadeNormalMap,
    shadeRoughnessMap,
    shadeEmissiveMap,
    porcelainColorMap,
    porcelainNormalMap,
    porcelainRoughnessMap,
    rosewoodColorMap,
    rosewoodNormalMap,
    rosewoodRoughnessMap,
    jadeColorMap,
    celadonBraidColorMap,
    celadonBraidNormalMap,
    keyFretColorMap,
    keyFretNormalMap,
    brassColorMap,
    brassRoughnessMap,
    cordColorMap,
    cordNormalMap,
    dispose: () => {
      for (const t of all) t.dispose()
    },
  }
}
