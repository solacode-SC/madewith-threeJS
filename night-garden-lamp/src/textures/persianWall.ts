import * as THREE from 'three'
import { createCanvasTexture, createRng, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface PersianWallTextures {
  dadoColorMap: THREE.CanvasTexture
  dadoNormalMap: THREE.DataTexture
  dadoRoughnessMap: THREE.CanvasTexture
  dadoAoMap: THREE.CanvasTexture
  stuccoColorMap: THREE.CanvasTexture
  stuccoNormalMap: THREE.DataTexture
  stuccoRoughnessMap: THREE.CanvasTexture
  stuccoAoMap: THREE.CanvasTexture
  stuccoMetalnessMap: THREE.CanvasTexture
  cordColorMap: THREE.CanvasTexture
  cordNormalMap: THREE.DataTexture
  dispose: () => void
}

// Slightly muted Safavid reception-room palette (keeps Night Garden lamp the hero)
const PALETTE = {
  lapis: '#223b72',
  lapisDark: '#16274f',
  turquoise: '#227e8c',
  turquoiseLight: '#3c9aa6',
  ivory: '#dfd4ba',
  ivoryWarm: '#e6dcc3',
  stuccoRecess: '#bfb296',
  saffron: '#bd8a33',
  madder: '#863333',
  goldWorn: '#b8974e',
  grout: '#8f8472',
}

/**
 * Draws a mathematically constructed 8-point Girih star-and-cross tile using polygons-in-contact
 * construction (inscribed octagons + rotated squares + interlaced strapwork ribbons).
 */
function drawGirihEightPointTile(
  cCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  aoCtx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  tileSize: number,
  rng: () => number
): void {
  const cx = x0 + tileSize * 0.5
  const cy = y0 + tileSize * 0.5
  const R = tileSize * 0.5
  const groutW = Math.max(2, tileSize * 0.024)

  // Slight per-tile glaze tone shift (authentic hand-fired haft-rang variation)
  const toneShift = (rng() - 0.5) * 14
  const tintHex = (hex: string, delta: number) => {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + delta))
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + delta))
    const b = Math.min(255, Math.max(0, (n & 255) + delta))
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
  }

  // 1. Recessed matte grout bed around tile perimeter
  cCtx.fillStyle = PALETTE.grout
  cCtx.fillRect(x0, y0, tileSize, tileSize)
  hCtx.fillStyle = '#202020'
  hCtx.fillRect(x0, y0, tileSize, tileSize)
  rCtx.fillStyle = '#e0e0e0' // Rough matte grout (~0.88)
  rCtx.fillRect(x0, y0, tileSize, tileSize)
  aoCtx.fillStyle = '#686868'
  aoCtx.fillRect(x0, y0, tileSize, tileSize)

  // Clip strictly inside the glazed ceramic tile face
  cCtx.save()
  hCtx.save()
  rCtx.save()
  aoCtx.save()
  const inset = groutW * 0.5
  const inner = tileSize - groutW
  for (const ctx of [cCtx, hCtx, rCtx, aoCtx]) {
    ctx.beginPath()
    ctx.rect(x0 + inset, y0 + inset, inner, inner)
    ctx.clip()
  }

  // Base glazed lapis field with subtle kiln gradient
  const grad = cCtx.createRadialGradient(cx - R * 0.15, cy - R * 0.15, R * 0.1, cx, cy, R * 1.2)
  grad.addColorStop(0, tintHex(PALETTE.lapis, toneShift + 8))
  grad.addColorStop(1, tintHex(PALETTE.lapisDark, toneShift))
  cCtx.fillStyle = grad
  cCtx.fillRect(x0, y0, tileSize, tileSize)

  // Raised ceramic glaze plateau (glossy ~0.12 roughness = byte ~30)
  hCtx.fillStyle = '#d4d4d4'
  hCtx.fillRect(x0, y0, tileSize, tileSize)
  rCtx.fillStyle = `rgb(${Math.round(28 + rng() * 10)},${Math.round(28 + rng() * 10)},${Math.round(28 + rng() * 10)})`
  rCtx.fillRect(x0, y0, tileSize, tileSize)
  aoCtx.fillStyle = '#f2f2f2'
  aoCtx.fillRect(x0, y0, tileSize, tileSize)

  // 2. Polygons-in-contact 8-fold Girih geometry:
  //    Corner quarter-octagons / kite petals meet seamlessly across tile edges!
  const drawPoly = (
    ctx: CanvasRenderingContext2D,
    pts: Array<[number, number]>,
    fill?: string,
    stroke?: string,
    lineW = 1
  ) => {
    ctx.beginPath()
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1])
      else ctx.lineTo(pts[i][0], pts[i][1])
    }
    ctx.closePath()
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = lineW
      ctx.stroke()
    }
  }

  // Exact octagonal girih ratios (s = sqrt(2) - 1 ≈ 0.41421356)
  const s = Math.SQRT2 - 1
  const rOuter = R * 0.72
  const rInner = rOuter * (1 / Math.SQRT2) * 0.78

  // Four corner turquoise star-cross petals that join across neighbouring tiles into full 8-point crosses
  const cornerCoords: Array<[number, number]> = [
    [x0, y0],
    [x0 + tileSize, y0],
    [x0 + tileSize, y0 + tileSize],
    [x0, y0 + tileSize],
  ]
  for (const [kx, ky] of cornerCoords) {
    const pts: Array<[number, number]> = []
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const rad = i % 2 === 0 ? R * 0.56 : R * 0.34
      pts.push([kx + Math.cos(a) * rad, ky + Math.sin(a) * rad])
    }
    drawPoly(cCtx, pts, tintHex(PALETTE.turquoise, toneShift), PALETTE.ivory, tileSize * 0.016)
    drawPoly(hCtx, pts, '#dedede', '#8a8a8a', tileSize * 0.016)
  }

  // Four edge diamond-kite lozenges in warm saffron ochre & madder red
  const edgeMid: Array<[number, number, number]> = [
    [cx, y0, 0],
    [x0 + tileSize, cy, Math.PI / 2],
    [cx, y0 + tileSize, Math.PI],
    [x0, cy, -Math.PI / 2],
  ]
  for (const [ex, ey, rot] of edgeMid) {
    const d1 = R * (1 - s) * 0.62
    const d2 = R * s * 0.58
    const pts: Array<[number, number]> = [
      [ex + Math.cos(rot) * d1, ey + Math.sin(rot) * d1],
      [ex + Math.cos(rot + Math.PI / 2) * d2, ey + Math.sin(rot + Math.PI / 2) * d2],
      [ex - Math.cos(rot) * d1, ey - Math.sin(rot) * d1],
      [ex - Math.cos(rot + Math.PI / 2) * d2, ey - Math.sin(rot + Math.PI / 2) * d2],
    ]
    drawPoly(cCtx, pts, tintHex(PALETTE.madder, toneShift * 0.6), PALETTE.ivory, tileSize * 0.014)
  }

  // Central 8-point Khatam star (two interlaced rotated squares)
  const starPts: Array<[number, number]> = []
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const rad = i % 2 === 0 ? rOuter : rInner
    starPts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
  }
  drawPoly(cCtx, starPts, tintHex(PALETTE.saffron, toneShift * 0.7))
  drawPoly(hCtx, starPts, '#e8e8e8')

  // Inner rosette in turquoise & ivory with subtle central lotus dot
  const innerStar: Array<[number, number]> = []
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + Math.PI / 8
    const rad = i % 2 === 0 ? rInner * 0.78 : rInner * 0.44
    innerStar.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
  }
  drawPoly(cCtx, innerStar, tintHex(PALETTE.turquoiseLight, toneShift * 0.5), PALETTE.ivoryWarm, tileSize * 0.014)

  cCtx.beginPath()
  cCtx.arc(cx, cy, rInner * 0.24, 0, Math.PI * 2)
  cCtx.fillStyle = tintHex(PALETTE.lapis, toneShift)
  cCtx.fill()
  cCtx.strokeStyle = PALETTE.goldWorn
  cCtx.lineWidth = tileSize * 0.014
  cCtx.stroke()

  // 3. Interlaced ivory Girih strapwork lines (exact polygons-in-contact over-under chords!)
  const strapW = Math.max(1.5, tileSize * 0.026)
  const drawInterlacedStrap = (ax: number, ay: number, bx: number, by: number) => {
    // Dark outline groove for over-under relief
    cCtx.strokeStyle = '#152038'
    cCtx.lineWidth = strapW * 1.48
    cCtx.beginPath()
    cCtx.moveTo(ax, ay)
    cCtx.lineTo(bx, by)
    cCtx.stroke()

    cCtx.strokeStyle = PALETTE.ivoryWarm
    cCtx.lineWidth = strapW
    cCtx.beginPath()
    cCtx.moveTo(ax, ay)
    cCtx.lineTo(bx, by)
    cCtx.stroke()

    hCtx.strokeStyle = '#f8f8f8'
    hCtx.lineWidth = strapW * 1.1
    hCtx.beginPath()
    hCtx.moveTo(ax, ay)
    hCtx.lineTo(bx, by)
    hCtx.stroke()
  }

  // Exact contact midpoints along tile boundary connecting adjacent tiles seamlessly
  const m = R * s
  const chords: Array<[number, number, number, number]> = [
    [x0, cy - m, cx - m, y0],
    [cx + m, y0, x0 + tileSize, cy - m],
    [x0 + tileSize, cy + m, cx + m, y0 + tileSize],
    [cx - m, y0 + tileSize, x0, cy + m],
    // Inner octagonal star straps connecting mid-edges through star vertices
    [cx - m, y0, cx + m, y0 + tileSize],
    [cx + m, y0, cx - m, y0 + tileSize],
    [x0, cy - m, x0 + tileSize, cy + m],
    [x0, cy + m, x0 + tileSize, cy - m],
  ]
  for (let i = 0; i < chords.length; i++) {
    const [ax, ay, bx, by] = chords[i]
    drawInterlacedStrap(ax, ay, bx, by)
  }

  // Re-stamp inner rosette medallion cleanly on top of strap intersections
  drawPoly(cCtx, innerStar, tintHex(PALETTE.turquoise, toneShift * 0.5), PALETTE.ivoryWarm, tileSize * 0.015)
  cCtx.beginPath()
  cCtx.arc(cx, cy, rInner * 0.22, 0, Math.PI * 2)
  cCtx.fillStyle = tintHex(PALETTE.madder, toneShift * 0.4)
  cCtx.fill()

  // 4. Delicate authentic ceramic glaze craquelure (hairline cracks on ~40% of tiles)
  if (rng() < 0.48) {
    let px = x0 + tileSize * (0.18 + rng() * 0.64)
    let py = y0 + tileSize * (0.18 + rng() * 0.64)
    let ang = rng() * Math.PI * 2
    cCtx.strokeStyle = 'rgba(28, 24, 22, 0.24)'
    cCtx.lineWidth = Math.max(0.8, tileSize * 0.0045)
    hCtx.strokeStyle = '#686868'
    hCtx.lineWidth = Math.max(0.8, tileSize * 0.005)
    cCtx.beginPath()
    hCtx.beginPath()
    cCtx.moveTo(px, py)
    hCtx.moveTo(px, py)
    const steps = 6 + Math.floor(rng() * 6)
    for (let sIdx = 0; sIdx < steps; sIdx++) {
      ang += (rng() - 0.5) * 0.85
      const stepLen = tileSize * (0.04 + rng() * 0.07)
      px += Math.cos(ang) * stepLen
      py += Math.sin(ang) * stepLen
      cCtx.lineTo(px, py)
      hCtx.lineTo(px, py)
    }
    cCtx.stroke()
    hCtx.stroke()
  }

  // Subtle dark bevel rim at tile edges for crisp micro-shadow catch
  aoCtx.strokeStyle = '#929292'
  aoCtx.lineWidth = Math.max(2, tileSize * 0.025)
  aoCtx.strokeRect(x0 + inset, y0 + inset, inner, inner)

  for (const ctx of [cCtx, hCtx, rCtx, aoCtx]) ctx.restore()
}

/**
 * Draws a Shah Abbasi palmette lotus blossom with carved stucco relief & optional worn gold accents.
 */
function drawShahAbbasiFlower(
  cCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  aoCtx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  primaryColor: string,
  accentColor: string,
  useGold: boolean
): void {
  const petals = [
    { a: 0, len: 1.0, w: 0.44 },
    { a: -0.52, len: 0.86, w: 0.36 },
    { a: 0.52, len: 0.86, w: 0.36 },
    { a: -1.08, len: 0.68, w: 0.30 },
    { a: 1.08, len: 0.68, w: 0.30 },
    { a: -1.62, len: 0.46, w: 0.24 },
    { a: 1.62, len: 0.46, w: 0.24 },
  ]

  for (const pt of petals) {
    const a = angle + pt.a
    const len = radius * pt.len
    const w = radius * pt.w
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const px = -sin
    const py = cos

    const trace = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.quadraticCurveTo(cx + cos * len * 0.55 + px * w, cy + sin * len * 0.55 + py * w, cx + cos * len, cy + sin * len)
      ctx.quadraticCurveTo(cx + cos * len * 0.55 - px * w, cy + sin * len * 0.55 - py * w, cx, cy)
      ctx.closePath()
    }

    // Carved shadow outline in AO
    trace(aoCtx)
    aoCtx.strokeStyle = '#707070'
    aoCtx.lineWidth = Math.max(1.5, radius * 0.14)
    aoCtx.stroke()

    // Raised stucco carving height
    trace(hCtx)
    hCtx.fillStyle = '#e8e8e8'
    hCtx.fill()
    hCtx.strokeStyle = '#6a6a6a'
    hCtx.lineWidth = Math.max(1.2, radius * 0.08)
    hCtx.stroke()

    // Muted Safavid pigment fill + ivory outline
    trace(cCtx)
    cCtx.fillStyle = primaryColor
    cCtx.fill()
    cCtx.strokeStyle = PALETTE.ivoryWarm
    cCtx.lineWidth = Math.max(1.1, radius * 0.07)
    cCtx.stroke()
  }

  // Inner scalloped core & sparing worn gold heart
  cCtx.beginPath()
  cCtx.arc(cx, cy, radius * 0.28, 0, Math.PI * 2)
  cCtx.fillStyle = accentColor
  cCtx.fill()

  hCtx.beginPath()
  hCtx.arc(cx, cy, radius * 0.28, 0, Math.PI * 2)
  hCtx.fillStyle = '#f8f8f8'
  hCtx.fill()

  if (useGold) {
    cCtx.beginPath()
    cCtx.arc(cx, cy, radius * 0.14, 0, Math.PI * 2)
    cCtx.fillStyle = PALETTE.goldWorn
    cCtx.fill()

    mCtx.beginPath()
    mCtx.arc(cx, cy, radius * 0.15, 0, Math.PI * 2)
    mCtx.fillStyle = '#b4b4b4' // Worn gold metalness (~0.70, never mirror bright)
    mCtx.fill()
  }
}

/**
 * Draws the Safavid Shamseh sunburst medallion (16-ray interlaced geometric & floral star)
 * centred at the arch niche focus (y = 0.78 m).
 */
function drawShamsehMedallion(
  cCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  aoCtx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number
): void {
  // Subtle recessed halo shadow behind sunburst
  const aoGrad = aoCtx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.18)
  aoGrad.addColorStop(0, '#c8c8c8')
  aoGrad.addColorStop(0.82, '#8a8a8a')
  aoGrad.addColorStop(1, '#ececec')
  aoCtx.fillStyle = aoGrad
  aoCtx.beginPath()
  aoCtx.arc(cx, cy, R * 1.18, 0, Math.PI * 2)
  aoCtx.fill()

  // 16 outer scalloped sunburst rays
  const rays = 16
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2
    const tipX = cx + Math.cos(a) * R
    const tipY = cy + Math.sin(a) * R
    const aL = a - Math.PI / rays
    const aR = a + Math.PI / rays
    const baseR = R * 0.62

    const traceRay = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(aL) * baseR, cy + Math.sin(aL) * baseR)
      ctx.quadraticCurveTo(
        cx + Math.cos(a - 0.12) * R * 0.82,
        cy + Math.sin(a - 0.12) * R * 0.82,
        tipX,
        tipY
      )
      ctx.quadraticCurveTo(
        cx + Math.cos(a + 0.12) * R * 0.82,
        cy + Math.sin(a + 0.12) * R * 0.82,
        cx + Math.cos(aR) * baseR,
        cy + Math.sin(aR) * baseR
      )
      ctx.closePath()
    }

    traceRay(cCtx)
    cCtx.fillStyle = i % 2 === 0 ? PALETTE.lapis : PALETTE.turquoise
    cCtx.fill()
    cCtx.strokeStyle = PALETTE.goldWorn
    cCtx.lineWidth = Math.max(1.2, R * 0.016)
    cCtx.stroke()

    traceRay(hCtx)
    hCtx.fillStyle = '#e4e4e4'
    hCtx.fill()
    hCtx.strokeStyle = '#606060'
    hCtx.lineWidth = Math.max(1.2, R * 0.018)
    hCtx.stroke()

    // Sparing worn gold tips
    if (i % 2 === 0) {
      mCtx.beginPath()
      mCtx.arc(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86, R * 0.032, 0, Math.PI * 2)
      mCtx.fillStyle = '#a8a8a8'
      mCtx.fill()
    }
  }

  // Concentric carved rings & 16-point inner girih star
  const rings: Array<[number, string, string]> = [
    [R * 0.66, PALETTE.ivoryWarm, '#f0f0f0'],
    [R * 0.56, PALETTE.lapisDark, '#c8c8c8'],
    [R * 0.36, PALETTE.saffron, '#ececec'],
    [R * 0.22, PALETTE.madder, '#f4f4f4'],
  ]
  for (const [rad, col, hCol] of rings) {
    cCtx.beginPath()
    cCtx.arc(cx, cy, rad, 0, Math.PI * 2)
    cCtx.fillStyle = col
    cCtx.fill()
    cCtx.strokeStyle = PALETTE.goldWorn
    cCtx.lineWidth = Math.max(1.2, R * 0.015)
    cCtx.stroke()

    hCtx.beginPath()
    hCtx.arc(cx, cy, rad, 0, Math.PI * 2)
    hCtx.fillStyle = hCol
    hCtx.fill()
  }

  // Interlaced inner 16-fold star strapwork
  cCtx.strokeStyle = PALETTE.ivoryWarm
  cCtx.lineWidth = Math.max(1.4, R * 0.018)
  hCtx.strokeStyle = '#ffffff'
  hCtx.lineWidth = Math.max(1.4, R * 0.02)
  for (let i = 0; i < 16; i++) {
    const a1 = (i / 16) * Math.PI * 2
    const a2 = ((i + 5) / 16) * Math.PI * 2
    for (const ctx of [cCtx, hCtx]) {
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a1) * R * 0.56, cy + Math.sin(a1) * R * 0.56)
      ctx.lineTo(cx + Math.cos(a2) * R * 0.56, cy + Math.sin(a2) * R * 0.56)
      ctx.stroke()
    }
  }

  // Central aged gold boss
  cCtx.beginPath()
  cCtx.arc(cx, cy, R * 0.11, 0, Math.PI * 2)
  cCtx.fillStyle = PALETTE.goldWorn
  cCtx.fill()
  mCtx.beginPath()
  mCtx.arc(cx, cy, R * 0.11, 0, Math.PI * 2)
  mCtx.fillStyle = '#baaaaa'
  mCtx.fill()
}

/**
 * Draws a vertical narrow panel of mathematically interlaced star-and-polygon Girih strapwork.
 */
function drawVerticalGirihPanel(
  cCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  aoCtx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Recessed carved frame
  cCtx.fillStyle = '#c9beaa'
  cCtx.fillRect(x, y, w, h)
  hCtx.fillStyle = '#929292'
  hCtx.fillRect(x, y, w, h)
  aoCtx.fillStyle = '#a8a8a8'
  aoCtx.fillRect(x, y, w, h)

  // Raised border moulding
  const bW = Math.max(2, w * 0.065)
  cCtx.strokeStyle = PALETTE.lapis
  cCtx.lineWidth = bW
  cCtx.strokeRect(x + bW * 0.5, y + bW * 0.5, w - bW, h - bW)
  hCtx.strokeStyle = '#ececec'
  hCtx.lineWidth = bW * 1.1
  hCtx.strokeRect(x + bW * 0.5, y + bW * 0.5, w - bW, h - bW)

  // Repeating vertical octagonal-star + pentagon/kite Girih cells
  const cells = 5
  const cellH = (h - bW * 2) / cells
  const cx = x + w * 0.5
  const strapW = Math.max(1.5, w * 0.04)

  for (let i = 0; i < cells; i++) {
    const cy = y + bW + (i + 0.5) * cellH
    const r = Math.min(w * 0.38, cellH * 0.44)

    // Interlaced 8-point polygon girih star in each panel cell
    const starPts: Array<[number, number]> = []
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8
      const rad = k % 2 === 0 ? r : r * 0.58
      starPts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
    }

    const trace = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath()
      for (let k = 0; k < starPts.length; k++) {
        if (k === 0) ctx.moveTo(starPts[k][0], starPts[k][1])
        else ctx.lineTo(starPts[k][0], starPts[k][1])
      }
      ctx.closePath()
    }

    trace(cCtx)
    cCtx.fillStyle = i % 2 === 0 ? PALETTE.lapis : PALETTE.turquoise
    cCtx.fill()
    cCtx.strokeStyle = PALETTE.ivoryWarm
    cCtx.lineWidth = strapW
    cCtx.stroke()

    trace(hCtx)
    hCtx.fillStyle = '#dcdcdc'
    hCtx.fill()
    hCtx.strokeStyle = '#ffffff'
    hCtx.lineWidth = strapW * 1.1
    hCtx.stroke()

    // Diagonal connecting girih straps linking consecutive cells seamlessly
    const dx = w * 0.41
    const dy = cellH * 0.5
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        cCtx.strokeStyle = PALETTE.ivoryWarm
        cCtx.lineWidth = strapW * 0.85
        cCtx.beginPath()
        cCtx.moveTo(cx + sx * r * 0.55, cy + sy * r * 0.55)
        cCtx.lineTo(cx + sx * dx, cy + sy * dy)
        cCtx.stroke()

        hCtx.strokeStyle = '#f2f2f2'
        hCtx.lineWidth = strapW * 0.9
        hCtx.beginPath()
        hCtx.moveTo(cx + sx * r * 0.55, cy + sy * r * 0.55)
        hCtx.lineTo(cx + sx * dx, cy + sy * dy)
        hCtx.stroke()
      }
    }

    // Small ochre & worn gold inner jewel
    cCtx.beginPath()
    cCtx.arc(cx, cy, r * 0.24, 0, Math.PI * 2)
    cCtx.fillStyle = i % 2 === 0 ? PALETTE.saffron : PALETTE.madder
    cCtx.fill()
    if (i % 2 === 0) {
      mCtx.beginPath()
      mCtx.arc(cx, cy, r * 0.14, 0, Math.PI * 2)
      mCtx.fillStyle = '#9a9a9a'
      mCtx.fill()
    }
  }
}

/**
 * Generates all procedural Persian wall ornament textures (2048 px on High, 1024 px on Low)
 * plus the deep-indigo and antique-gold twisted cloth power cord texture.
 */
export function generatePersianWallTextures(size: number): PersianWallTextures {
  const rng = createRng(162901) // Safavid Isfahan era deterministic seed

  // =========================================================================
  // 1. HAFT-RANG GLAZED TILE DADO TEXTURE (repeating 4×4 tiles, seamless!)
  // =========================================================================
  const tileTexSize = Math.min(2048, size)
  const dadoColor = document.createElement('canvas')
  const dadoHeight = document.createElement('canvas')
  const dadoRough = document.createElement('canvas')
  const dadoAo = document.createElement('canvas')
  for (const c of [dadoColor, dadoHeight, dadoRough, dadoAo]) {
    c.width = tileTexSize
    c.height = tileTexSize
  }
  const dcCtx = dadoColor.getContext('2d')!
  const dhCtx = dadoHeight.getContext('2d')!
  const drCtx = dadoRough.getContext('2d')!
  const daCtx = dadoAo.getContext('2d')!

  const grid = 4
  const cell = tileTexSize / grid
  for (let ty = 0; ty < grid; ty++) {
    for (let tx = 0; tx < grid; tx++) {
      drawGirihEightPointTile(dcCtx, dhCtx, drCtx, daCtx, tx * cell, ty * cell, cell, rng)
    }
  }

  // =========================================================================
  // 2. MAIN STUCCO WALL (GACH-BORI) + ARCH SPANDRELS + SHAMSEH + SIDE GIRIH
  //    Mapped cleanly to wall X ∈ [-1.45, +1.45] (width 2.90 m), Y ∈ [0.28, 1.38] (height 1.10 m)
  // =========================================================================
  const stuccoW = size
  const stuccoH = Math.round(size * 0.5)
  const stuccoColor = document.createElement('canvas')
  const stuccoHeight = document.createElement('canvas')
  const stuccoRough = document.createElement('canvas')
  const stuccoAo = document.createElement('canvas')
  const stuccoMetal = document.createElement('canvas')
  for (const c of [stuccoColor, stuccoHeight, stuccoRough, stuccoAo, stuccoMetal]) {
    c.width = stuccoW
    c.height = stuccoH
  }
  const scCtx = stuccoColor.getContext('2d')!
  const shCtx = stuccoHeight.getContext('2d')!
  const srCtx = stuccoRough.getContext('2d')!
  const saCtx = stuccoAo.getContext('2d')!
  const smCtx = stuccoMetal.getContext('2d')!

  // Helper converting world (wx, wy) on the back wall into stucco canvas pixel coords
  // Matches expanded Safavid room width [-1.85, +1.85] (3.70 m) & upper wall height [0.28, 2.02] (1.74 m)
  const wallMinX = -1.85
  const wallMaxX = 1.85
  const wallMinY = 0.28
  const wallMaxY = 2.02
  const toPxX = (wx: number) => ((wx - wallMinX) / (wallMaxX - wallMinX)) * stuccoW
  const toPxY = (wy: number) => (1 - (wy - wallMinY) / (wallMaxY - wallMinY)) * stuccoH
  const pxPerM = stuccoW / (wallMaxX - wallMinX)

  // Base warm ivory gach-bori plaster with delicate lime-plaster patina & matte roughness (~0.84)
  const scImg = scCtx.createImageData(stuccoW, stuccoH)
  const shImg = shCtx.createImageData(stuccoW, stuccoH)
  const srImg = srCtx.createImageData(stuccoW, stuccoH)
  const saImg = saCtx.createImageData(stuccoW, stuccoH)
  for (let y = 0; y < stuccoH; y++) {
    const v = y / stuccoH
    for (let x = 0; x < stuccoW; x++) {
      const u = x / stuccoW
      const plaster = periodicFbm2D(u, v, 8, 4, 4, 313)
      const dust = periodicFbm2D(u, v, 24, 12, 2, 719)
      const s = 0.89 + plaster * 0.14 + (dust - 0.5) * 0.05
      const idx = (y * stuccoW + x) * 4
      // Slightly muted ivory stucco (#E6DCC3 toned softly so lamp dominates)
      scImg.data[idx] = Math.min(255, Math.round(212 * s))
      scImg.data[idx + 1] = Math.min(255, Math.round(202 * s))
      scImg.data[idx + 2] = Math.min(255, Math.round(180 * s))
      scImg.data[idx + 3] = 255

      const hv = Math.round(118 + (plaster - 0.5) * 24 + (dust - 0.5) * 16)
      shImg.data[idx] = hv
      shImg.data[idx + 1] = hv
      shImg.data[idx + 2] = hv
      shImg.data[idx + 3] = 255

      const rv = Math.round(212 + (0.5 - plaster) * 28) // Matte plaster ~0.83
      srImg.data[idx] = rv
      srImg.data[idx + 1] = rv
      srImg.data[idx + 2] = rv
      srImg.data[idx + 3] = 255

      const aov = Math.round(234 - (1 - plaster) * 22)
      saImg.data[idx] = aov
      saImg.data[idx + 1] = aov
      saImg.data[idx + 2] = aov
      saImg.data[idx + 3] = 255
    }
  }
  scCtx.putImageData(scImg, 0, 0)
  shCtx.putImageData(shImg, 0, 0)
  srCtx.putImageData(srImg, 0, 0)
  saCtx.putImageData(saImg, 0, 0)
  smCtx.fillStyle = '#000000'
  smCtx.fillRect(0, 0, stuccoW, stuccoH)

  // A. Fine Carved Eslimi Arabesques across the Main Ivory Stucco Field (gach-bori)
  const drawEslimiVine = (xA: number, yA: number, xB: number, yB: number, amp: number, cycles: number) => {
    const steps = 42
    const dx = xB - xA
    const dy = yB - yA
    const len = Math.max(1, Math.hypot(dx, dy))
    const nx = -dy / len
    const ny = dx / len

    for (const [ctx, col, lw] of [
      [saCtx, '#989898', Math.max(2, pxPerM * 0.008)],
      [shCtx, '#ececec', Math.max(1.8, pxPerM * 0.006)],
      [scCtx, '#cfc2a6', Math.max(1.6, pxPerM * 0.005)],
    ] as const) {
      ctx.strokeStyle = col
      ctx.lineWidth = lw
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const wave = Math.sin(t * Math.PI * 2 * cycles) * amp
        const px = xA + dx * t + nx * wave
        const py = yA + dy * t + ny * wave
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
    }

    // Bifurcated eslimi palmette leaves sprouting along the vine
    for (let i = 1; i < cycles * 2; i++) {
      const t = i / (cycles * 2)
      const sign = i % 2 === 0 ? 1 : -1
      const px = xA + dx * t + nx * sign * amp * 0.65
      const py = yA + dy * t + ny * sign * amp * 0.65
      const leafR = pxPerM * 0.019
      drawShahAbbasiFlower(scCtx, shCtx, saCtx, smCtx, px, py, leafR, Math.atan2(dy, dx) + sign * 1.1, '#d3c6ab', '#bfb092', false)
    }
  }

  // Subtle carved gach-bori eslimi frieze across left & right main fields & upper gallery band
  for (const side of [-1, 1]) {
    const fx0 = toPxX(side * 0.78)
    const fx1 = toPxX(side * 1.76)
    drawEslimiVine(fx0, toPxY(0.46), fx1, toPxY(0.46), pxPerM * 0.024, 4)
    drawEslimiVine(fx0, toPxY(0.76), fx1, toPxY(0.76), pxPerM * 0.026, 4)
    drawEslimiVine(fx0, toPxY(1.06), fx1, toPxY(1.06), pxPerM * 0.024, 4)
    drawEslimiVine(fx0, toPxY(1.42), fx1, toPxY(1.42), pxPerM * 0.026, 4)
  }
  // Upper carved stucco horizontal frieze above the arch spandrels (y = 1.38 m)
  drawEslimiVine(toPxX(-0.72), toPxY(1.40), toPxX(0.72), toPxY(1.40), pxPerM * 0.028, 5)

  // B. Arch Border & Spandrels: Khataei Scrolls with Shah Abbasi Flowers & Leaves
  //    Arch spans x ∈ [-0.35, +0.35], apex at y = 0.95 -> spandrel box x ∈ [-0.42, +0.42], y ∈ [0.64, 1.05]
  const spandrelLeft = toPxX(-0.42)
  const spandrelRight = toPxX(0.42)
  const spandrelTop = toPxY(1.06)
  const spandrelBot = toPxY(0.64)

  // Deep lapis spandrel background frame outside the pointed arch silhouette
  scCtx.save()
  shCtx.save()
  saCtx.save()
  for (const ctx of [scCtx, shCtx, saCtx]) {
    ctx.beginPath()
    ctx.rect(spandrelLeft, spandrelTop, spandrelRight - spandrelLeft, spandrelBot - spandrelTop)
    // Cut out inner arch opening so spandrel pigment stays cleanly outside the arch!
    ctx.moveTo(toPxX(-0.35), toPxY(0.28))
    ctx.lineTo(toPxX(-0.35), toPxY(0.66))
    ctx.bezierCurveTo(toPxX(-0.35), toPxY(0.84), toPxX(-0.14), toPxY(0.91), toPxX(0.0), toPxY(0.95))
    ctx.bezierCurveTo(toPxX(0.14), toPxY(0.91), toPxX(0.35), toPxY(0.84), toPxX(0.35), toPxY(0.66))
    ctx.lineTo(toPxX(0.35), toPxY(0.28))
    ctx.closePath()
    ctx.clip('evenodd')
  }
  scCtx.fillStyle = PALETTE.lapisDark
  scCtx.fillRect(spandrelLeft, spandrelTop, spandrelRight - spandrelLeft, spandrelBot - spandrelTop)
  shCtx.fillStyle = '#888888'
  shCtx.fillRect(spandrelLeft, spandrelTop, spandrelRight - spandrelLeft, spandrelBot - spandrelTop)
  saCtx.fillStyle = '#b4b4b4'
  saCtx.fillRect(spandrelLeft, spandrelTop, spandrelRight - spandrelLeft, spandrelBot - spandrelTop)

  // Symmetric Khataei scrolling stems & Shah Abbasi flowers in left & right spandrels
  for (const side of [-1, 1]) {
    const sx = (wx: number) => toPxX(side * wx)
    // Flowing Khataei scroll vine
    for (const [ctx, col, lw] of [
      [scCtx, PALETTE.saffron, pxPerM * 0.0055],
      [shCtx, '#e4e4e4', pxPerM * 0.0065],
    ] as const) {
      ctx.strokeStyle = col
      ctx.lineWidth = lw
      ctx.beginPath()
      ctx.moveTo(sx(0.05), toPxY(0.99))
      ctx.bezierCurveTo(sx(0.18), toPxY(1.03), sx(0.24), toPxY(0.90), sx(0.34), toPxY(0.94))
      ctx.bezierCurveTo(sx(0.41), toPxY(0.97), sx(0.38), toPxY(0.80), sx(0.38), toPxY(0.70))
      ctx.stroke()
    }

    // Shah Abbasi blossoms nestled cleanly inside each spandrel
    drawShahAbbasiFlower(scCtx, shCtx, saCtx, smCtx, sx(0.29), toPxY(0.95), pxPerM * 0.044, side * 0.4 - Math.PI / 2, PALETTE.turquoise, PALETTE.madder, true)
    drawShahAbbasiFlower(scCtx, shCtx, saCtx, smCtx, sx(0.14), toPxY(0.99), pxPerM * 0.032, side * 0.8 - Math.PI / 2, PALETTE.madder, PALETTE.saffron, true)
    drawShahAbbasiFlower(scCtx, shCtx, saCtx, smCtx, sx(0.36), toPxY(0.83), pxPerM * 0.030, side * 1.1, PALETTE.saffron, PALETTE.turquoise, false)
  }
  scCtx.restore()
  shCtx.restore()
  saCtx.restore()

  // Ornate arch surround border frame
  scCtx.strokeStyle = PALETTE.turquoise
  scCtx.lineWidth = pxPerM * 0.012
  scCtx.strokeRect(spandrelLeft, spandrelTop, spandrelRight - spandrelLeft, toPxY(0.28) - spandrelTop)
  scCtx.strokeStyle = PALETTE.goldWorn
  scCtx.lineWidth = pxPerM * 0.004
  scCtx.strokeRect(
    spandrelLeft - pxPerM * 0.01,
    spandrelTop - pxPerM * 0.01,
    spandrelRight - spandrelLeft + pxPerM * 0.02,
    toPxY(0.28) - spandrelTop + pxPerM * 0.01
  )

  // C. Inside the Niche: Shamseh Sunburst Medallion centred at (0, 0.78) above the finial!
  drawShamsehMedallion(scCtx, shCtx, saCtx, smCtx, toPxX(0), toPxY(0.78), pxPerM * 0.145)
  // Delicate carved eslimi filigree flanking lower niche interior
  drawEslimiVine(toPxX(-0.24), toPxY(0.38), toPxX(-0.24), toPxY(0.68), pxPerM * 0.016, 2)
  drawEslimiVine(toPxX(0.24), toPxY(0.38), toPxX(0.24), toPxY(0.68), pxPerM * 0.016, 2)

  // D. Narrow Vertical Side Panels of Interlaced Star & Polygon Girih
  for (const side of [-1, 1]) {
    const pxLeft = side < 0 ? toPxX(-0.70) : toPxX(0.49)
    const panelW = pxPerM * 0.21
    const panelTop = toPxY(1.06)
    const panelH = toPxY(0.32) - panelTop
    drawVerticalGirihPanel(scCtx, shCtx, saCtx, smCtx, pxLeft, panelTop, panelW, panelH)
  }

  // =========================================================================
  // 3. CLOTH-COVERED TWISTED POWER CORD (Deep Indigo + Antique Gold)
  // =========================================================================
  const cordSize = 512
  const cordColor = document.createElement('canvas')
  const cordHeight = document.createElement('canvas')
  cordColor.width = cordSize
  cordColor.height = cordSize
  cordHeight.width = cordSize
  cordHeight.height = cordSize
  const ccCtx = cordColor.getContext('2d')!
  const chCtx = cordHeight.getContext('2d')!
  const ccImg = ccCtx.createImageData(cordSize, cordSize)
  const chImg = chCtx.createImageData(cordSize, cordSize)

  for (let y = 0; y < cordSize; y++) {
    const v = y / cordSize
    for (let x = 0; x < cordSize; x++) {
      const u = x / cordSize
      // Diagonal braided textile threads alternating deep indigo (#1A2554) and antique gold (#C49844)
      const diagA = Math.sin((u * 8 + v * 4) * Math.PI * 2)
      const diagB = Math.sin((u * 8 - v * 4) * Math.PI * 2)
      const weave = (diagA * 0.5 + 0.5) * 0.55 + (diagB * 0.5 + 0.5) * 0.45
      const goldBand = ((u * 4 + v * 2) % 1 + 1) % 1 < 0.34
      const fineYarn = Math.sin((u * 64 + v * 32) * Math.PI * 2) * 0.08

      const shade = 0.72 + weave * 0.34 + fineYarn
      const r = (goldBand ? 196 : 26) * shade
      const g = (goldBand ? 152 : 37) * shade
      const b = (goldBand ? 68 : 84) * shade

      const idx = (y * cordSize + x) * 4
      ccImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)))
      ccImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      ccImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      ccImg.data[idx + 3] = 255

      const hv = Math.min(255, Math.max(0, Math.round(128 + (weave - 0.5) * 165 + fineYarn * 110)))
      chImg.data[idx] = hv
      chImg.data[idx + 1] = hv
      chImg.data[idx + 2] = hv
      chImg.data[idx + 3] = 255
    }
  }
  ccCtx.putImageData(ccImg, 0, 0)
  chCtx.putImageData(chImg, 0, 0)

  const dadoColorMap = createCanvasTexture(dadoColor, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const dadoNormalMap = heightCanvasToNormalTexture(dadoHeight, 1.9, true, true)
  const dadoRoughnessMap = createCanvasTexture(dadoRough, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const dadoAoMap = createCanvasTexture(dadoAo, false, THREE.RepeatWrapping, THREE.RepeatWrapping)

  const stuccoColorMap = createCanvasTexture(stuccoColor, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const stuccoNormalMap = heightCanvasToNormalTexture(stuccoHeight, 2.2, false, false)
  const stuccoRoughnessMap = createCanvasTexture(stuccoRough, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const stuccoAoMap = createCanvasTexture(stuccoAo, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const stuccoMetalnessMap = createCanvasTexture(stuccoMetal, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  const cordColorMap = createCanvasTexture(cordColor, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  cordColorMap.repeat.set(22, 1)
  const cordNormalMap = heightCanvasToNormalTexture(cordHeight, 2.0, true, true)
  cordNormalMap.repeat.set(22, 1)

  return {
    dadoColorMap,
    dadoNormalMap,
    dadoRoughnessMap,
    dadoAoMap,
    stuccoColorMap,
    stuccoNormalMap,
    stuccoRoughnessMap,
    stuccoAoMap,
    stuccoMetalnessMap,
    cordColorMap,
    cordNormalMap,
    dispose: () => {
      dadoColorMap.dispose()
      dadoNormalMap.dispose()
      dadoRoughnessMap.dispose()
      dadoAoMap.dispose()
      stuccoColorMap.dispose()
      stuccoNormalMap.dispose()
      stuccoRoughnessMap.dispose()
      stuccoAoMap.dispose()
      stuccoMetalnessMap.dispose()
      cordColorMap.dispose()
      cordNormalMap.dispose()
    },
  }
}
