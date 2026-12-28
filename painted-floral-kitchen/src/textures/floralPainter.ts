import * as THREE from 'three'
import { PALETTE } from '../state'
import {
  createCanvasTexture,
  createRng,
  heightCanvasToNormalTexture,
  hexToRgb,
  periodicFbm2D,
} from './random'

export type FloralPanelId =
  | 'drawerA'
  | 'doorA'
  | 'drawerC'
  | 'doorCL'
  | 'doorCR'
  | 'upper2'
  | 'upper3'

export interface FloralPanelMaps {
  colorMap: THREE.CanvasTexture
  normalMap: THREE.DataTexture
  roughnessMap: THREE.CanvasTexture
  dispose: () => void
}

interface PaintCtx {
  c: CanvasRenderingContext2D
  h: CanvasRenderingContext2D
  w: number
  hh: number
  rng: () => number
}

/**
 * Fast distressed wooden base ground: synthesizes organic wood grain, chalk dry-brush,
 * and sanded edge wear at 1/4 resolution (~16x faster!) and smoothly upsamples onto the
 * high-res botanical painting canvas via hardware-accelerated drawImage().
 */
function paintDistressedGround(
  p: PaintCtx,
  baseHex: string,
  seed: number,
  edgeWear = 0.55,
  vertical = true
): void {
  const { c, h, w, hh } = p
  const [pr, pg, pb] = hexToRgb(baseHex)
  const [wr, wg, wb] = hexToRgb('#7d573a')

  const lw = Math.max(48, w >> 2)
  const lh = Math.max(32, hh >> 2)
  const lc = document.createElement('canvas')
  const lhC = document.createElement('canvas')
  lc.width = lw
  lc.height = lh
  lhC.width = lw
  lhC.height = lh
  const lcc = lc.getContext('2d', { willReadFrequently: true })!
  const lhc = lhC.getContext('2d', { willReadFrequently: true })!

  const ci = lcc.createImageData(lw, lh)
  const hi = lhc.createImageData(lw, lh)

  for (let y = 0; y < lh; y++) {
    const v = y / lh
    for (let x = 0; x < lw; x++) {
      const u = x / lw
      const gu = vertical ? u : v
      const gv = vertical ? v : u
      const grain = periodicFbm2D(gu, gv, 22, 4, 2, seed + 13)
      const brush = periodicFbm2D(gu, gv, 32, 3, 1, seed + 41)
      const wearN = periodicFbm2D(u, v, 8, 12, 2, seed + 97)

      const edgeD = Math.min(u, 1 - u, v, 1 - v)
      const edgeBand = Math.max(0, 1 - edgeD / 0.13)
      const botWear = Math.max(0, (v - 0.84) / 0.16) * 0.65
      const wear = THREE.MathUtils.clamp((edgeBand + botWear) * edgeWear * (0.45 + wearN * 0.9), 0, 0.92)
      const whiteDry = THREE.MathUtils.clamp((brush - 0.58) * 1.4, 0, 0.25)

      const tone = 0.93 + brush * 0.11
      let r = pr * tone * (1 - whiteDry) + 244 * whiteDry
      let g = pg * tone * (1 - whiteDry) + 239 * whiteDry
      let b = pb * tone * (1 - whiteDry) + 228 * whiteDry

      const ws = 0.72 + grain * 0.44
      r = r * (1 - wear) + wr * ws * wear
      g = g * (1 - wear) + wg * ws * wear
      b = b * (1 - wear) + wb * ws * wear

      const idx = (y * lw + x) * 4
      ci.data[idx] = Math.min(255, Math.max(0, Math.round(r)))
      ci.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      ci.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      ci.data[idx + 3] = 255

      const hv = Math.round(122 + (brush - 0.5) * 20 - wear * 34 + (grain - 0.5) * 18)
      hi.data[idx] = hv
      hi.data[idx + 1] = hv
      hi.data[idx + 2] = hv
      hi.data[idx + 3] = 255
    }
  }
  lcc.putImageData(ci, 0, 0)
  lhc.putImageData(hi, 0, 0)

  c.drawImage(lc, 0, 0, w, hh)
  h.drawImage(lhC, 0, 0, w, hh)
}

function drawStem(
  p: PaintCtx,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  width: number,
  col = '#496643'
): void {
  const { c, h } = p
  for (const [ctx, stroke, lw] of [
    [c, col, width],
    [h, '#c4c4c4', width * 1.15],
  ] as const) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }
}

function drawLeaf(
  p: PaintCtx,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  darkCol = '#3b5839',
  lightCol = '#6e8c5c'
): void {
  const { c, h } = p
  const drawBody = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0)
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  const grad = c.createLinearGradient(
    x,
    y,
    x + Math.cos(angle) * len,
    y + Math.sin(angle) * len
  )
  grad.addColorStop(0, darkCol)
  grad.addColorStop(0.65, lightCol)
  grad.addColorStop(1, '#9ab27c')
  drawBody(c, grad)
  drawBody(h, '#d6d6d6')

  // Delicate pale midrib vein
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.strokeStyle = 'rgba(218, 226, 194, 0.55)'
  c.lineWidth = Math.max(1.2, wid * 0.14)
  c.beginPath()
  c.moveTo(len * 0.08, 0)
  c.lineTo(len * 0.85, 0)
  c.stroke()
  c.restore()
}

/**
 * Paints a multi-layered folk-art flower (sunflower, daisy, gerbera, dahlia, zinnia, or coneflower)
 * using individual tapered brush-stroke petals with darker base -> light tip and raised impasto height!
 */
function drawPaintedFlower(
  p: PaintCtx,
  cx: number,
  cy: number,
  radius: number,
  opts: {
    petals: number
    rings?: number
    baseCol: string
    midCol: string
    tipCol: string
    centerCol: string
    centerDotCol: string
    centerRatio?: number
    petalWidthRatio?: number
    droop?: boolean
  }
): void {
  const { c, h, rng } = p
  const rings = opts.rings ?? 2
  const centerR = radius * (opts.centerRatio ?? 0.28)
  const pwRatio = opts.petalWidthRatio ?? 0.22

  for (let ring = 0; ring < rings; ring++) {
    const count = ring === 0 ? opts.petals : Math.round(opts.petals * 0.78)
    const rLen = ring === 0 ? radius : radius * 0.74
    const pWid = rLen * pwRatio
    // Cache one linear gradient per ring in local rotated petal space (~40x fewer gradient allocations!)
    const ringGrad = c.createLinearGradient(centerR * 0.5, 0, rLen, 0)
    ringGrad.addColorStop(0, opts.baseCol)
    ringGrad.addColorStop(0.58, opts.midCol)
    ringGrad.addColorStop(1, opts.tipCol)
    c.fillStyle = ringGrad
    c.strokeStyle = 'rgba(54, 38, 30, 0.20)'
    c.lineWidth = Math.max(1, radius * 0.015)
    h.fillStyle = ring === 0 ? '#dfdfdf' : '#f2f2f2'
    for (let i = 0; i < count; i++) {
      let ang = (i / count) * Math.PI * 2 + ring * 0.22 + (rng() - 0.5) * 0.09
      if (opts.droop) {
        // Coneflower drooping lower petals
        ang = Math.PI * 0.12 + (i / Math.max(1, count - 1)) * Math.PI * 0.76
      }
      const len = rLen * (0.88 + rng() * 0.20)
      c.save()
      c.translate(cx, cy)
      c.rotate(ang)
      c.beginPath()
      c.moveTo(centerR * 0.55, 0)
      c.quadraticCurveTo(len * 0.55, -pWid, len, 0)
      c.quadraticCurveTo(len * 0.55, pWid, centerR * 0.55, 0)
      c.closePath()
      c.fill()
      if (ring === 0) c.stroke()
      c.restore()

      // Raised impasto brush height
      h.save()
      h.translate(cx, cy)
      h.rotate(ang)
      h.beginPath()
      h.moveTo(centerR * 0.55, 0)
      h.quadraticCurveTo(len * 0.55, -pWid * 0.9, len, 0)
      h.quadraticCurveTo(len * 0.55, pWid * 0.9, centerR * 0.55, 0)
      h.fill()
      h.restore()
    }
  }

  // Textured stippled botanical disc centre
  const cg = c.createRadialGradient(cx - centerR * 0.2, cy - centerR * 0.2, centerR * 0.1, cx, cy, centerR)
  cg.addColorStop(0, opts.centerDotCol)
  cg.addColorStop(0.65, opts.centerCol)
  cg.addColorStop(1, '#2f1e14')
  c.fillStyle = cg
  c.beginPath()
  c.arc(cx, cy, centerR, 0, Math.PI * 2)
  c.fill()

  h.fillStyle = '#ffffff'
  h.beginPath()
  h.arc(cx, cy, centerR, 0, Math.PI * 2)
  h.fill()

  const seeds = Math.min(28, Math.max(14, Math.round(centerR * 0.72)))
  for (let s = 0; s < seeds; s++) {
    const a = s * 2.39996 // golden angle phyllotaxis!
    const rad = Math.sqrt(s / seeds) * centerR * 0.86
    c.fillStyle = s % 2 === 0 ? opts.centerDotCol : 'rgba(34, 20, 12, 0.7)'
    c.beginPath()
    c.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, Math.max(1.4, centerR * 0.085), 0, Math.PI * 2)
    c.fill()
  }
}

function drawGardenRose(
  p: PaintCtx,
  cx: number,
  cy: number,
  radius: number,
  deepCol = '#8a232b',
  midCol = '#cc4852',
  lightCol = '#f2a4a8'
): void {
  const { c, h, rng } = p
  c.strokeStyle = 'rgba(92, 24, 30, 0.32)'
  c.lineWidth = Math.max(1, radius * 0.025)
  const ringCols = [midCol, midCol, lightCol, deepCol]
  for (let ring = 0; ring < 4; ring++) {
    const count = 5 + (3 - ring) * 2
    const r = radius * (1 - ring * 0.21)
    c.fillStyle = ringCols[ring]
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.65 + (rng() - 0.5) * 0.2
      const px = cx + Math.cos(a) * r * 0.34
      const py = cy + Math.sin(a) * r * 0.34
      c.beginPath()
      c.ellipse(px, py, r * 0.56, r * 0.42, a + Math.PI * 0.5, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
  }
  h.fillStyle = '#e8e8e8'
  h.beginPath()
  h.arc(cx, cy, radius * 0.85, 0, Math.PI * 2)
  h.fill()
}

function drawFlowerSpike(
  p: PaintCtx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  budR: number,
  darkCol: string,
  lightCol: string
): void {
  const { c, h, rng } = p
  drawStem(p, x0, y0, (x0 + x1) * 0.5 - budR, (y0 + y1) * 0.5, x1, y1, Math.max(2, budR * 0.38))
  const steps = 11
  for (let i = 2; i <= steps; i++) {
    const t = i / steps
    const bx = x0 + (x1 - x0) * t
    const by = y0 + (y1 - y0) * t
    const r = budR * (1.2 - t * 0.55)
    for (const side of [-1, 1]) {
      const ox = bx + side * r * (0.7 + rng() * 0.3)
      const oy = by + (rng() - 0.5) * r * 0.4
      c.fillStyle = i % 2 === 0 ? darkCol : lightCol
      c.beginPath()
      c.ellipse(ox, oy, r * 0.72, r * 0.48, side * 0.4, 0, Math.PI * 2)
      c.fill()
      h.fillStyle = '#e4e4e4'
      h.beginPath()
      h.arc(ox, oy, r * 0.55, 0, Math.PI * 2)
      h.fill()
    }
  }
}

function drawWhiteSpray(p: PaintCtx, x: number, y: number, spread: number): void {
  const { c, h, rng } = p
  for (let i = 0; i < 8; i++) {
    const a = rng() * Math.PI * 2
    const d = rng() * spread
    const bx = x + Math.cos(a) * d
    const by = y + Math.sin(a) * d
    const r = spread * (0.14 + rng() * 0.08)
    for (let k = 0; k < 5; k++) {
      const pa = (k / 5) * Math.PI * 2
      c.fillStyle = '#faf7f0'
      c.beginPath()
      c.arc(bx + Math.cos(pa) * r * 0.55, by + Math.sin(pa) * r * 0.55, r * 0.45, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#d4a644'
    c.beginPath()
    c.arc(bx, by, r * 0.25, 0, Math.PI * 2)
    c.fill()
    h.fillStyle = '#eaeaea'
    h.beginPath()
    h.arc(bx, by, r * 0.9, 0, Math.PI * 2)
    h.fill()
  }
}

/**
 * Paints each individual door & drawer floral composition to match the reference photo,
 * exporting colour (sRGB), impasto brushwork normal map, and matte-satin roughness map.
 */
export function generateFloralPanelMaps(
  id: FloralPanelId,
  highQuality: boolean
): FloralPanelMaps {
  const isWideDrawer = id === 'drawerA' || id === 'drawerC'
  const w = isWideDrawer ? (highQuality ? 448 : 320) : highQuality ? 384 : 256
  const hh = isWideDrawer ? (highQuality ? 112 : 80) : highQuality ? 768 : 512

  const cC = document.createElement('canvas')
  const hC = document.createElement('canvas')
  const rC = document.createElement('canvas')
  cC.width = w
  cC.height = hh
  // Impasto height canvas rasterizes at 1/4 scale (16x faster!) and feeds Sobel directly!
  const hScale = 0.25
  hC.width = Math.max(32, Math.round(w * hScale))
  hC.height = Math.max(32, Math.round(hh * hScale))
  // Flat satin-matte roughness map needs only 8×8 instead of 2M wasted pixels!
  rC.width = 8
  rC.height = 8
  const c = cC.getContext('2d', { willReadFrequently: true })!
  const h = hC.getContext('2d', { willReadFrequently: true })!
  h.scale(hScale, hScale)
  const r = rC.getContext('2d')!

  const seedMap: Record<FloralPanelId, number> = {
    drawerA: 5101,
    doorA: 5201,
    drawerC: 5301,
    doorCL: 5401,
    doorCR: 5501,
    upper2: 5601,
    upper3: 5701,
  }
  const p: PaintCtx = { c, h, w, hh, rng: createRng(seedMap[id]) }

  // Base roughness: matte chalky paint (~0.56)
  r.fillStyle = '#909090'
  r.fillRect(0, 0, 8, 8)

  if (id === 'drawerA') {
    // Small drawer A: distressed pink with delicate green leaf sprigs flanking brass pull
    paintDistressedGround(p, PALETTE.basePink, 5101, 0.45, false)
    drawStem(p, w * 0.14, hh * 0.62, w * 0.30, hh * 0.46, w * 0.42, hh * 0.56, hh * 0.03)
    drawStem(p, w * 0.86, hh * 0.58, w * 0.70, hh * 0.44, w * 0.58, hh * 0.54, hh * 0.03)
    for (const [lx, ly, a] of [
      [0.20, 0.56, -0.5],
      [0.28, 0.48, -0.8],
      [0.34, 0.54, 0.4],
      [0.78, 0.54, Math.PI + 0.5],
      [0.70, 0.46, Math.PI + 0.8],
      [0.64, 0.54, Math.PI - 0.4],
    ]) {
      drawLeaf(p, w * lx, hh * ly, w * 0.085, hh * 0.11, a)
    }
  } else if (id === 'drawerC') {
    // Wide drawer C: butter yellow, sweeping leaf garland + one prominent pink daisy right of centre!
    paintDistressedGround(p, PALETTE.butterYellow, 5301, 0.52, false)
    drawStem(p, w * 0.18, hh * 0.54, w * 0.48, hh * 0.38, w * 0.84, hh * 0.56, hh * 0.035)
    drawStem(p, w * 0.22, hh * 0.62, w * 0.52, hh * 0.72, w * 0.80, hh * 0.48, hh * 0.025)
    const garlandLeaves: Array<[number, number, number, number]> = [
      [0.22, 0.54, -0.45, 0.09],
      [0.28, 0.48, -0.82, 0.085],
      [0.31, 0.60, 0.52, 0.09],
      [0.39, 0.45, -0.62, 0.095],
      [0.44, 0.62, 0.45, 0.085],
      [0.50, 0.46, -0.40, 0.09],
      [0.55, 0.64, 0.65, 0.085],
      [0.74, 0.48, -0.42, 0.085],
      [0.77, 0.60, 0.48, 0.09],
      [0.82, 0.52, -0.25, 0.08],
    ]
    for (const [lx, ly, a, len] of garlandLeaves) {
      drawLeaf(p, w * lx, hh * ly, w * len, hh * 0.14, a)
    }
    // Signature pink multi-petal daisy slightly right of centre (x ≈ 0.66)
    drawPaintedFlower(p, w * 0.66, hh * 0.50, hh * 0.42, {
      petals: 20,
      rings: 2,
      baseCol: '#b04c68',
      midCol: '#df8aa2',
      tipCol: '#f7cad6',
      centerCol: '#8a5828',
      centerDotCol: '#e4b84c',
      centerRatio: 0.24,
      petalWidthRatio: 0.18,
    })
  } else if (id === 'doorA') {
    // Base Door A: distressed pink/cream panel — large sunflower upper-mid, purple spikes, orange bloom!
    paintDistressedGround(p, '#e6ccc4', 5201, 0.58, true)
    // Stems & rich base foliage
    drawStem(p, w * 0.52, hh * 0.96, w * 0.48, hh * 0.62, w * 0.52, hh * 0.28, w * 0.022)
    drawStem(p, w * 0.44, hh * 0.94, w * 0.30, hh * 0.72, w * 0.34, hh * 0.48, w * 0.015)
    drawStem(p, w * 0.58, hh * 0.94, w * 0.72, hh * 0.76, w * 0.78, hh * 0.62, w * 0.014)

    for (const [lx, ly, len, a] of [
      [0.48, 0.76, 0.28, -2.2],
      [0.52, 0.72, 0.28, -0.75],
      [0.46, 0.60, 0.24, -2.35],
      [0.54, 0.56, 0.24, -0.65],
      [0.38, 0.84, 0.26, -1.9],
      [0.60, 0.84, 0.25, -1.0],
      [0.44, 0.44, 0.20, -2.5],
    ]) {
      drawLeaf(p, w * lx, hh * ly, w * len, w * 0.085, a)
    }

    // Purple salvia / larkspur flower spikes flanking stem
    drawFlowerSpike(p, w * 0.44, hh * 0.74, w * 0.24, hh * 0.46, w * 0.032, '#6d3f7c', '#b482c4')
    drawFlowerSpike(p, w * 0.56, hh * 0.70, w * 0.76, hh * 0.48, w * 0.028, '#7d448a', '#c694d4')

    // Large signature golden sunflower upper-centre
    drawPaintedFlower(p, w * 0.52, hh * 0.27, w * 0.34, {
      petals: 24,
      rings: 2,
      baseCol: '#b86814',
      midCol: '#e8a22c',
      tipCol: '#f8d264',
      centerCol: '#4a2b14',
      centerDotCol: '#b87a2c',
      centerRatio: 0.32,
      petalWidthRatio: 0.20,
    })

    // Warm burnt-orange bloom lower right
    drawPaintedFlower(p, w * 0.76, hh * 0.72, w * 0.16, {
      petals: 14,
      rings: 2,
      baseCol: '#b2481a',
      midCol: '#df782e',
      tipCol: '#f4b054',
      centerCol: '#5a2e16',
      centerDotCol: '#e0a23c',
      centerRatio: 0.26,
    })
  } else if (id === 'doorCL') {
    // Base Door C Left: weathered pink/cream — sunflower, crimson rose, white daisy, lilac!
    paintDistressedGround(p, '#e4c9c0', 5401, 0.62, true)
    drawStem(p, w * 0.48, hh * 0.96, w * 0.46, hh * 0.68, w * 0.52, hh * 0.46, w * 0.020)
    drawStem(p, w * 0.40, hh * 0.94, w * 0.24, hh * 0.76, w * 0.28, hh * 0.64, w * 0.014)
    drawStem(p, w * 0.58, hh * 0.94, w * 0.74, hh * 0.78, w * 0.76, hh * 0.66, w * 0.014)

    for (const [lx, ly, len, a] of [
      [0.44, 0.80, 0.26, -2.3],
      [0.54, 0.80, 0.26, -0.7],
      [0.36, 0.60, 0.22, -2.4],
      [0.64, 0.56, 0.22, -0.6],
      [0.26, 0.42, 0.20, -2.1],
    ]) {
      drawLeaf(p, w * lx, hh * ly, w * len, w * 0.085, a)
    }

    // Lavender lilac spike upper right
    drawFlowerSpike(p, w * 0.58, hh * 0.48, w * 0.76, hh * 0.18, w * 0.032, '#7c568e', '#c6a4d8')
    drawWhiteSpray(p, w * 0.26, hh * 0.30, w * 0.15)

    // Central warm golden sunflower
    drawPaintedFlower(p, w * 0.54, hh * 0.46, w * 0.27, {
      petals: 22,
      rings: 2,
      baseCol: '#b66816',
      midCol: '#e8a432',
      tipCol: '#f8d66e',
      centerCol: '#4a2b14',
      centerDotCol: '#b87c2e',
      centerRatio: 0.30,
    })

    // Layered red garden rose lower left
    drawGardenRose(p, w * 0.28, hh * 0.68, w * 0.18, '#8a222a', '#cc4852', '#f0a0a6')

    // Crisp white daisy lower right
    drawPaintedFlower(p, w * 0.76, hh * 0.72, w * 0.20, {
      petals: 18,
      rings: 2,
      baseCol: '#cfc8bc',
      midCol: '#f2eee6',
      tipCol: '#ffffff',
      centerCol: '#9a6820',
      centerDotCol: '#eab844',
      centerRatio: 0.24,
    })

    // Small coral rosebud bottom center
    drawGardenRose(p, w * 0.48, hh * 0.82, w * 0.12, '#9a2c32', '#dc5a5c', '#f4b0a8')
  } else if (id === 'doorCR') {
    // Base Door C Right: white daisy, red roses, pink coneflower, small yellow blooms!
    paintDistressedGround(p, '#e4c9c0', 5501, 0.62, true)
    drawStem(p, w * 0.48, hh * 0.96, w * 0.42, hh * 0.64, w * 0.40, hh * 0.42, w * 0.018)
    drawStem(p, w * 0.56, hh * 0.94, w * 0.70, hh * 0.68, w * 0.72, hh * 0.28, w * 0.015)

    for (const [lx, ly, len, a] of [
      [0.42, 0.78, 0.25, -2.3],
      [0.54, 0.76, 0.25, -0.75],
      [0.34, 0.56, 0.22, -2.4],
      [0.64, 0.52, 0.22, -0.6],
      [0.56, 0.36, 0.18, -0.9],
    ]) {
      drawLeaf(p, w * lx, hh * ly, w * len, w * 0.08, a)
    }

    // Large crisp white daisy centre-left
    drawPaintedFlower(p, w * 0.38, hh * 0.44, w * 0.25, {
      petals: 20,
      rings: 2,
      baseCol: '#ccc4b6',
      midCol: '#f2eee6',
      tipCol: '#ffffff',
      centerCol: '#8c6222',
      centerDotCol: '#e8bc48',
      centerRatio: 0.24,
    })

    // Layered crimson-red roses upper & mid-right
    drawGardenRose(p, w * 0.56, hh * 0.24, w * 0.14, '#8c222a', '#ce4850', '#f0a2a8')
    drawGardenRose(p, w * 0.72, hh * 0.60, w * 0.18, '#8a2028', '#cc444e', '#f2a4aa')

    // Pink drooping-petal coneflower lower left
    drawPaintedFlower(p, w * 0.32, hh * 0.74, w * 0.20, {
      petals: 11,
      rings: 1,
      baseCol: '#9e445c',
      midCol: '#d67892',
      tipCol: '#f4b8c8',
      centerCol: '#6e3a20',
      centerDotCol: '#c68238',
      centerRatio: 0.34,
      droop: true,
    })

    // Small warm golden-yellow blooms upper right
    for (const [yx, yy, yr] of [
      [0.74, 0.34, 0.10],
      [0.82, 0.42, 0.085],
      [0.64, 0.40, 0.09],
    ]) {
      drawPaintedFlower(p, w * yx, hh * yy, w * yr, {
        petals: 12,
        rings: 1,
        baseCol: '#c67818',
        midCol: '#ebb23a',
        tipCol: '#fae084',
        centerCol: '#643818',
        centerDotCol: '#d69830',
      })
    }
  } else if (id === 'upper2') {
    // Upper Door 2: duck-egg blue (#99BFBF) — cream dahlia, sunflowers, pink gerberas, rosebuds!
    paintDistressedGround(p, PALETTE.blue, 5601, 0.54, true)
    // Sweeping vertical stems
    drawStem(p, w * 0.50, hh * 0.96, w * 0.44, hh * 0.58, w * 0.48, hh * 0.22, w * 0.020, '#365440')
    drawStem(p, w * 0.48, hh * 0.96, w * 0.66, hh * 0.64, w * 0.72, hh * 0.14, w * 0.015, '#3b5a44')
    drawStem(p, w * 0.44, hh * 0.96, w * 0.26, hh * 0.74, w * 0.28, hh * 0.52, w * 0.016, '#365440')

    for (const [lx, ly, len, a] of [
      [0.46, 0.88, 0.28, -2.3],
      [0.54, 0.86, 0.28, -0.7],
      [0.42, 0.66, 0.26, -2.4],
      [0.56, 0.62, 0.26, -0.6],
      [0.44, 0.44, 0.26, -2.3],
      [0.54, 0.40, 0.26, -0.75],
      [0.56, 0.24, 0.22, -0.55],
      [0.36, 0.28, 0.20, -2.5],
    ]) {
      drawLeaf(p, w * lx, hh * ly, w * len, w * 0.08, a, '#2e4e3a', '#648a6c')
    }

    // Trailing pink rosebuds upper right & mid-right
    drawGardenRose(p, w * 0.72, hh * 0.16, w * 0.11, '#9c3e52', '#db788c', '#f6c2cc')
    drawGardenRose(p, w * 0.78, hh * 0.46, w * 0.11, '#a43a4c', '#e07282', '#f8bec8')
    drawGardenRose(p, w * 0.64, hh * 0.56, w * 0.095, '#9e3646', '#d86c7c', '#f4b8c2')

    // Large cream-blush dahlia upper centre
    drawPaintedFlower(p, w * 0.46, hh * 0.30, w * 0.26, {
      petals: 20,
      rings: 2,
      baseCol: '#c6a29c',
      midCol: '#f2e4dc',
      tipCol: '#fffaf5',
      centerCol: '#9a6840',
      centerDotCol: '#e4b868',
      centerRatio: 0.20,
      petalWidthRatio: 0.22,
    })

    // Bright golden sunflower mid-left
    drawPaintedFlower(p, w * 0.32, hh * 0.58, w * 0.26, {
      petals: 22,
      rings: 2,
      baseCol: '#b66212',
      midCol: '#e89c28',
      tipCol: '#f8d262',
      centerCol: '#462612',
      centerDotCol: '#b6782a',
      centerRatio: 0.32,
    })

    // Small vibrant amber-orange sunflower/marigold mid-centre
    drawPaintedFlower(p, w * 0.48, hh * 0.71, w * 0.14, {
      petals: 16,
      rings: 2,
      baseCol: '#b85016',
      midCol: '#e6882c',
      tipCol: '#f6c258',
      centerCol: '#4a2814',
      centerDotCol: '#cc8c30',
      centerRatio: 0.30,
    })

    // Large signature dusty-pink gerbera daisy lower right!
    drawPaintedFlower(p, w * 0.70, hh * 0.78, w * 0.29, {
      petals: 24,
      rings: 2,
      baseCol: '#a84a62',
      midCol: '#e28ea2',
      tipCol: '#f8ccd6',
      centerCol: '#4e2824',
      centerDotCol: '#d69848',
      centerRatio: 0.25,
      petalWidthRatio: 0.17,
    })

    // Soft pale cream-pink daisy lower left
    drawPaintedFlower(p, w * 0.36, hh * 0.85, w * 0.22, {
      petals: 20,
      rings: 2,
      baseCol: '#c49e9a',
      midCol: '#efe0da',
      tipCol: '#fff8f4',
      centerCol: '#744830',
      centerDotCol: '#deb058',
      centerRatio: 0.24,
    })
  } else if (id === 'upper3') {
    // Upper Door 3: cream ground — orange daisy centre, red zinnias, white sprays, poppies!
    paintDistressedGround(p, PALETTE.creamGround, 5701, 0.44, true)
    drawStem(p, w * 0.50, hh * 0.96, w * 0.46, hh * 0.56, w * 0.52, hh * 0.14, w * 0.018, '#465e3a')
    drawStem(p, w * 0.46, hh * 0.96, w * 0.28, hh * 0.72, w * 0.32, hh * 0.22, w * 0.014, '#4e6640')
    drawStem(p, w * 0.54, hh * 0.96, w * 0.72, hh * 0.64, w * 0.70, hh * 0.26, w * 0.014, '#4e6640')

    for (const [lx, ly, len, a] of [
      [0.44, 0.86, 0.26, -2.3],
      [0.54, 0.84, 0.26, -0.75],
      [0.42, 0.68, 0.24, -2.35],
      [0.58, 0.64, 0.24, -0.65],
      [0.44, 0.48, 0.22, -2.4],
      [0.58, 0.44, 0.22, -0.6],
      [0.42, 0.28, 0.20, -2.2],
      [0.56, 0.24, 0.20, -0.8],
    ]) {
      drawLeaf(p, w * lx, hh * ly, w * len, w * 0.075, a, '#3b5432', '#6e8c56')
    }

    // Airy white blossom sprays upper & mid-lower
    drawWhiteSpray(p, w * 0.34, hh * 0.32, w * 0.18)
    drawWhiteSpray(p, w * 0.50, hh * 0.62, w * 0.20)
    drawWhiteSpray(p, w * 0.72, hh * 0.78, w * 0.16)

    // Crimson-red poppies & zinnias top, right & lower left
    drawPaintedFlower(p, w * 0.40, hh * 0.15, w * 0.15, {
      petals: 14,
      rings: 2,
      baseCol: '#7e1a1e',
      midCol: '#c63638',
      tipCol: '#ea7268',
      centerCol: '#321a14',
      centerDotCol: '#d6a038',
    })
    drawPaintedFlower(p, w * 0.72, hh * 0.24, w * 0.12, {
      petals: 12,
      rings: 2,
      baseCol: '#8a1e22',
      midCol: '#d0423c',
      tipCol: '#ef8674',
      centerCol: '#381e16',
      centerDotCol: '#e2ae42',
    })
    drawPaintedFlower(p, w * 0.34, hh * 0.82, w * 0.17, {
      petals: 16,
      rings: 2,
      baseCol: '#841e22',
      midCol: '#ca3c3c',
      tipCol: '#ec7c70',
      centerCol: '#341a14',
      centerDotCol: '#daa63e',
    })

    // Large warm golden-orange daisy hero bloom right in the centre!
    drawPaintedFlower(p, w * 0.56, hh * 0.44, w * 0.28, {
      petals: 24,
      rings: 2,
      baseCol: '#b85c12',
      midCol: '#e89626',
      tipCol: '#f8ce60',
      centerCol: '#4a2812',
      centerDotCol: '#c8862e',
      centerRatio: 0.28,
      petalWidthRatio: 0.19,
    })
  }

  const colorMap = createCanvasTexture(cC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const normalMap = heightCanvasToNormalTexture(hC, 1.85, false, false)
  const roughnessMap = createCanvasTexture(rC, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  return {
    colorMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      colorMap.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
    },
  }
}
