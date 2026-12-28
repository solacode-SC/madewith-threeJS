import * as THREE from 'three'
import { PALETTE } from '../state'
import {
  createCanvasTexture,
  createRng,
  heightCanvasToNormalTexture,
  hexToRgb,
  periodicFbm2D,
} from './random'

export interface DistressedPaintMaps {
  colorMap: THREE.CanvasTexture
  normalMap: THREE.DataTexture
  roughnessMap: THREE.CanvasTexture
  dispose: () => void
}

export interface KitchenSurfaceTextures {
  wallColor: THREE.CanvasTexture
  wallNormal: THREE.DataTexture
  floorColor: THREE.CanvasTexture
  floorNormal: THREE.DataTexture
  floorRough: THREE.CanvasTexture
  stoneColor: THREE.CanvasTexture
  stoneNormal: THREE.DataTexture
  stoneRough: THREE.CanvasTexture
  stoneWetCanvas: HTMLCanvasElement
  updateStoneWetness: (wetAmount: number) => void
  woodColor: THREE.CanvasTexture
  woodNormal: THREE.DataTexture
  boardColor: THREE.CanvasTexture
  boardNormal: THREE.DataTexture
  terracottaColor: THREE.CanvasTexture
  terracottaNormal: THREE.DataTexture
  ropeColor: THREE.CanvasTexture
  ropeNormal: THREE.DataTexture
  brassColor: THREE.CanvasTexture
  brassRough: THREE.CanvasTexture
  waterNormal: THREE.DataTexture
  tileColor: THREE.CanvasTexture
  tileNormal: THREE.DataTexture
  tileRough: THREE.CanvasTexture
  beadboardColor: THREE.CanvasTexture
  beadboardNormal: THREE.DataTexture
  rugColor: THREE.CanvasTexture
  rugNormal: THREE.DataTexture
  paintBasePink: DistressedPaintMaps
  paintUpperWhite: DistressedPaintMaps
  paintWhiteWashB1: DistressedPaintMaps
  paintWhiteWashB2: DistressedPaintMaps
  paintSolidPinkB3: DistressedPaintMaps
  paintMustard: DistressedPaintMaps
  paintPaleYellow: DistressedPaintMaps
  paintDustyPink: DistressedPaintMaps
  paintDuckEggBlue: DistressedPaintMaps
  dispose: () => void
}

/**
 * Layers realistic shabby-chic distressed furniture paint:
 * 1. Underlying wood grain (warm brown timber)
 * 2. Matte chalky pastel paint coat with subtle vertical brush streaks
 * 3. Sanded wear masks along edges, corners & pull areas exposing raw timber
 * 4. Faint chalky white dry-brush highlights & subtle antique crevice grime
 */
/**
 * Shared procedural wood-grain / brush-stroke / wear-noise cache so all 9 distressed
 * paint finishes synthesize directly from one precomputed field instead of running
 * multi-octave 2D FBM 9x over on startup.
 */
interface DistressedNoiseField {
  size: number
  vertical: boolean
  grain: Float32Array
  brush: Float32Array
  wear: Float32Array
  edgeBand: Float32Array
  grimeEdge: Float32Array
}

const distressedFieldCache = new Map<string, DistressedNoiseField>()

function getDistressedField(size: number, vertical: boolean): DistressedNoiseField {
  const key = `${size}:${vertical ? 1 : 0}`
  const hit = distressedFieldCache.get(key)
  if (hit) return hit

  const total = size * size
  const grain = new Float32Array(total)
  const brush = new Float32Array(total)
  const wear = new Float32Array(total)
  const edgeBand = new Float32Array(total)
  const grimeEdge = new Float32Array(total)

  for (let y = 0; y < size; y++) {
    const v = y / size
    const ev = v < 1 - v ? v : 1 - v
    for (let x = 0; x < size; x++) {
      const u = x / size
      const eu = u < 1 - u ? u : 1 - u
      const edgeDist = eu < ev ? eu : ev
      const gu = vertical ? u : v
      const gv = vertical ? v : u
      const k = y * size + x

      grain[k] = periodicFbm2D(gu, gv, 24, 4, 2, 4112)
      brush[k] = periodicFbm2D(gu, gv, 36, 3, 1, 4148)
      wear[k] = periodicFbm2D(u, v, 8, 8, 2, 4202)
      edgeBand[k] = edgeDist < 0.14 ? 1 - edgeDist / 0.14 : 0
      grimeEdge[k] = edgeDist < 0.065 ? 1 - edgeDist / 0.065 : 0
    }
  }

  const field: DistressedNoiseField = { size, vertical, grain, brush, wear, edgeBand, grimeEdge }
  distressedFieldCache.set(key, field)
  return field
}

export function createDistressedPaintMaps(
  size: number,
  seed: number,
  baseHex: string,
  opts: {
    edgeWear?: number
    whiteDryBrush?: number
    woodHex?: string
    grime?: number
    verticalGrain?: boolean
    sharedNormal?: THREE.DataTexture
    sharedRoughness?: THREE.CanvasTexture
  } = {}
): DistressedPaintMaps {
  const edgeWear = opts.edgeWear ?? 0.55
  const whiteDry = opts.whiteDryBrush ?? 0.25
  const grime = opts.grime ?? 0.22
  const vertical = opts.verticalGrain ?? true

  const [pr, pg, pb] = hexToRgb(baseHex)
  const [wr, wg, wb] = hexToRgb(opts.woodHex ?? '#7c5539')
  const field = getDistressedField(size, vertical)

  const cC = document.createElement('canvas')
  cC.width = size
  cC.height = size
  const cc = cC.getContext('2d', { willReadFrequently: true })!
  const cImg = cc.createImageData(size, size)

  const needNormal = !opts.sharedNormal
  const needRough = !opts.sharedRoughness
  let hC: HTMLCanvasElement | null = null
  let hc: CanvasRenderingContext2D | null = null
  let hImg: ImageData | null = null
  let rC: HTMLCanvasElement | null = null
  let rc: CanvasRenderingContext2D | null = null
  let rImg: ImageData | null = null

  if (needNormal) {
    hC = document.createElement('canvas')
    hC.width = size
    hC.height = size
    hc = hC.getContext('2d', { willReadFrequently: true })!
    hImg = hc.createImageData(size, size)
  }
  if (needRough) {
    rC = document.createElement('canvas')
    rC.width = size
    rC.height = size
    rc = rC.getContext('2d', { willReadFrequently: true })!
    rImg = rc.createImageData(size, size)
  }

  // Deterministic per-surface offset into the shared noise field so no two surfaces look identical
  const ox = (seed * 37) % size
  const oy = (seed * 53) % size
  const mask = size - 1
  const isPow2 = (size & mask) === 0

  for (let y = 0; y < size; y++) {
    const sy = isPow2 ? (y + oy) & mask : (y + oy) % size
    const rowOut = y * size
    const rowSrc = sy * size
    for (let x = 0; x < size; x++) {
      const sx = isPow2 ? (x + ox) & mask : (x + ox) % size
      const kOut = rowOut + x
      const kSrc = rowSrc + sx

      const grain = field.grain[kSrc]
      const brush = field.brush[kSrc]
      const wearNoise = field.wear[kSrc]

      const wearRaw = field.edgeBand[kOut] * edgeWear * (0.45 + wearNoise * 0.9) + (wearNoise - 0.72) * edgeWear * 1.1
      const wearMask = wearRaw <= 0 ? 0 : wearRaw * 1.45 >= 1 ? 1 : wearRaw * 1.45

      const dryRaw = (brush - 0.54) * 2.2 * whiteDry
      const dryMask = dryRaw <= 0 ? 0 : dryRaw >= 0.55 ? 0.55 : dryRaw

      const grimeRaw = field.grimeEdge[kOut] * grime * (0.5 + wearNoise)
      const grimeMask = grimeRaw <= 0 ? 0 : grimeRaw >= 0.45 ? 0.45 : grimeRaw

      const paintTone = 0.93 + brush * 0.12
      let r = pr * paintTone
      let g = pg * paintTone
      let b = pb * paintTone

      if (dryMask > 0) {
        const inv = 1 - dryMask
        r = r * inv + 242 * dryMask
        g = g * inv + 236 * dryMask
        b = b * inv + 225 * dryMask
      }
      if (wearMask > 0) {
        const inv = 1 - wearMask
        const woodShade = 0.72 + grain * 0.45
        r = r * inv + wr * woodShade * wearMask
        g = g * inv + wg * woodShade * wearMask
        b = b * inv + wb * woodShade * wearMask
      }
      if (grimeMask > 0) {
        const inv = 1 - grimeMask
        r = r * inv + 84 * grimeMask
        g = g * inv + 68 * grimeMask
        b = b * inv + 56 * grimeMask
      }

      const idx = kOut << 2
      cImg.data[idx] = r < 0 ? 0 : r > 255 ? 255 : r | 0
      cImg.data[idx + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0
      cImg.data[idx + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0
      cImg.data[idx + 3] = 255

      if (hImg) {
        const hVal = Math.max(0, Math.min(255, Math.round(135 + (brush - 0.5) * 28 - wearMask * 48 + (grain - 0.5) * 24)))
        hImg.data[idx] = hVal
        hImg.data[idx + 1] = hVal
        hImg.data[idx + 2] = hVal
        hImg.data[idx + 3] = 255
      }
      if (rImg) {
        const rv = Math.max(0, Math.min(255, Math.round((0.52 + (brush - 0.5) * 0.08 + wearMask * 0.26) * 255)))
        rImg.data[idx] = rv
        rImg.data[idx + 1] = rv
        rImg.data[idx + 2] = rv
        rImg.data[idx + 3] = 255
      }
    }
  }

  cc.putImageData(cImg, 0, 0)
  const colorMap = createCanvasTexture(cC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  let normalMap: THREE.DataTexture
  if (opts.sharedNormal) {
    normalMap = opts.sharedNormal
  } else {
    hc!.putImageData(hImg!, 0, 0)
    normalMap = heightCanvasToNormalTexture(hC!, 1.35, false, false, 192)
  }

  let roughnessMap: THREE.CanvasTexture
  if (opts.sharedRoughness) {
    roughnessMap = opts.sharedRoughness
  } else {
    rc!.putImageData(rImg!, 0, 0)
    roughnessMap = createCanvasTexture(rC!, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  }

  const ownsNormal = !opts.sharedNormal
  const ownsRough = !opts.sharedRoughness

  return {
    colorMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      colorMap.dispose()
      if (ownsNormal) normalMap.dispose()
      if (ownsRough) roughnessMap.dispose()
    },
  }
}

export function generateKitchenSurfaceTextures(texSize: number): KitchenSurfaceTextures {
  const rng = createRng(94127)
  const paintRes = 192

  // --- 1. DUCK-EGG PLASTER WALL (#ABC5C4) ---
  const wSize = 192
  const wC = document.createElement('canvas')
  const wH = document.createElement('canvas')
  wC.width = wSize
  wC.height = wSize
  wH.width = wSize
  wH.height = wSize
  const wc = wC.getContext('2d', { willReadFrequently: true })!
  const wh = wH.getContext('2d', { willReadFrequently: true })!
  const wCi = wc.createImageData(wSize, wSize)
  const wHi = wh.createImageData(wSize, wSize)
  const [wr0, wg0, wb0] = hexToRgb(PALETTE.wall)
  for (let y = 0; y < wSize; y++) {
    const v = y / wSize
    for (let x = 0; x < wSize; x++) {
      const u = x / wSize
      const lime = periodicFbm2D(u, v, 5, 5, 4, 211)
      const fine = periodicFbm2D(u, v, 24, 24, 2, 509)
      const s = 0.92 + lime * 0.14 + (fine - 0.5) * 0.04
      const i = (y * wSize + x) * 4
      wCi.data[i] = Math.min(255, Math.round(wr0 * s))
      wCi.data[i + 1] = Math.min(255, Math.round(wg0 * s))
      wCi.data[i + 2] = Math.min(255, Math.round(wb0 * s))
      wCi.data[i + 3] = 255
      const hv = Math.round(128 + (lime - 0.5) * 30 + (fine - 0.5) * 26)
      wHi.data[i] = hv
      wHi.data[i + 1] = hv
      wHi.data[i + 2] = hv
      wHi.data[i + 3] = 255
    }
  }
  wc.putImageData(wCi, 0, 0)
  wh.putImageData(wHi, 0, 0)
  const wallColor = createCanvasTexture(wC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  wallColor.repeat.set(3, 2)
  const wallNormal = heightCanvasToNormalTexture(wH, 0.55, true, true)
  wallNormal.repeat.set(3, 2)

  // --- 2. PROVENÇAL HERRINGBONE FRENCH OAK PARQUET FLOOR (Warm honey-walnut blocks, bevelled grooves, wood grain & knots!) ---
  const flSz = Math.min(384, texSize)
  const fC = document.createElement('canvas')
  const fH = document.createElement('canvas')
  const fR = document.createElement('canvas')
  for (const c of [fC, fH, fR]) {
    c.width = flSz
    c.height = flSz
  }
  const fc = fC.getContext('2d', { willReadFrequently: true })!
  const fh = fH.getContext('2d', { willReadFrequently: true })!
  const fr = fR.getContext('2d', { willReadFrequently: true })!
  const fCi = fc.createImageData(flSz, flSz)
  const fHi = fh.createImageData(flSz, flSz)
  const fRi = fr.createImageData(flSz, flSz)
  // Rich antique Provençal honey-walnut oak palette
  const oakBase = [
    [118, 86, 62],
    [104, 74, 52],
    [128, 95, 68],
    [94, 68, 48],
    [112, 82, 58],
    [122, 88, 63],
  ] as const
  // 4x4 herringbone tile unit (ratio 3:1 blocks interlocked at 90 degrees!)
  const gridN = 6
  const ratio = 3
  for (let y = 0; y < flSz; y++) {
    const v = y / flSz
    const gy = v * gridN
    const iy = Math.floor(gy)
    const fy = gy - iy
    for (let x = 0; x < flSz; x++) {
      const u = x / flSz
      const gx = u * gridN
      const ix = Math.floor(gx)
      const fx = gx - ix

      // Classic interlocking herringbone parity across repeating grid
      const diag = ((ix + iy) % (ratio * 2) + ratio * 2) % (ratio * 2)
      const isHoriz = diag < ratio
      const localU = isHoriz ? (diag + fx) / ratio : (diag - ratio + fy) / ratio
      const localV = isHoriz ? fy : fx
      const blockId = isHoriz
        ? ((iy * 17 + Math.floor((ix - diag) / 1) * 31) & 1023)
        : ((ix * 23 + Math.floor((iy - (diag - ratio)) / 1) * 19) & 1023)

      // Crisp chamfered bevel groove between herringbone oak staves
      const edgeU = Math.min(localU, 1 - localU)
      const edgeV = Math.min(localV, 1 - localV)
      const seam = edgeU < 0.015 || edgeV < 0.042
      const bevel = Math.min(1, Math.min(edgeU / 0.032, edgeV / 0.095))

      const pal = oakBase[blockId % oakBase.length]
      const grain = periodicFbm2D(localU * 0.5 + (blockId % 7) * 0.13, localV * 1.4 + (blockId % 5) * 0.17, 4, 16, 2, 613 + (blockId % 19) * 11)
      const ring = Math.sin((localV * 14 + grain * 3.8) * Math.PI) * 0.5 + 0.5
      // Subtle organic wood knot on occasional staves
      const knotD = Math.hypot((localU - 0.62) * 2.4, localV - 0.45)
      const knot = (blockId % 5 === 0) && knotD < 0.22 ? (1 - knotD / 0.22) * 0.28 : 0

      const woodTone = 0.80 + grain * 0.26 + ring * 0.12 - knot
      const shade = seam ? 0.34 : woodTone * (0.86 + bevel * 0.14)

      const i = (y * flSz + x) * 4
      fCi.data[i] = Math.min(255, Math.max(0, Math.round(pal[0] * shade)))
      fCi.data[i + 1] = Math.min(255, Math.max(0, Math.round(pal[1] * shade)))
      fCi.data[i + 2] = Math.min(255, Math.max(0, Math.round(pal[2] * shade)))
      fCi.data[i + 3] = 255

      const hv = seam ? 24 : Math.round(115 + bevel * 38 + (grain - 0.5) * 26 + (ring - 0.5) * 14)
      fHi.data[i] = hv
      fHi.data[i + 1] = hv
      fHi.data[i + 2] = hv
      fHi.data[i + 3] = 255

      const rv = seam ? 238 : Math.round((0.36 + (1 - grain) * 0.16 + knot * 0.35) * 255)
      fRi.data[i] = rv
      fRi.data[i + 1] = rv
      fRi.data[i + 2] = rv
      fRi.data[i + 3] = 255
    }
  }
  fc.putImageData(fCi, 0, 0)
  fh.putImageData(fHi, 0, 0)
  fr.putImageData(fRi, 0, 0)
  const floorColor = createCanvasTexture(fC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  floorColor.repeat.set(3.5, 3.8)
  const floorNormal = heightCanvasToNormalTexture(fH, 1.45, true, true)
  floorNormal.repeat.set(3.5, 3.8)
  const floorRough = createCanvasTexture(fR, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  floorRough.repeat.set(3.5, 3.8)

  // --- 3. MOTTLED WARM GREY STONE COUNTER (#A59485) + DYNAMIC WET DARKENING AROUND SINK ---
  const stSz = Math.min(384, texSize)
  const stoneBaseCanvas = document.createElement('canvas')
  const stoneWetCanvas = document.createElement('canvas')
  const sH = document.createElement('canvas')
  const sR = document.createElement('canvas')
  for (const c of [stoneBaseCanvas, stoneWetCanvas, sH, sR]) {
    c.width = stSz
    c.height = stSz
  }
  const sbc = stoneBaseCanvas.getContext('2d', { willReadFrequently: true })!
  const swc = stoneWetCanvas.getContext('2d', { willReadFrequently: true })!
  const shc = sH.getContext('2d', { willReadFrequently: true })!
  const src = sR.getContext('2d', { willReadFrequently: true })!
  const sCi = sbc.createImageData(stSz, stSz)
  const sHi = shc.createImageData(stSz, stSz)
  const sRi = src.createImageData(stSz, stSz)
  const [sr0, sg0, sb0] = hexToRgb(PALETTE.stone)

  for (let y = 0; y < stSz; y++) {
    const v = y / stSz
    for (let x = 0; x < stSz; x++) {
      const u = x / stSz
      const mottle = periodicFbm2D(u, v, 6, 6, 2, 809)
      const speck = periodicFbm2D(u, v, 36, 36, 1, 911)
      const vein = Math.pow(Math.abs(Math.sin((u * 4 + mottle * 2.2) * Math.PI)), 10)
      const pore = speck < 0.24 ? -0.14 : 0
      const shade = 0.84 + mottle * 0.28 + (speck - 0.5) * 0.14 - vein * 0.16 + pore
      const i = (y * stSz + x) * 4
      sCi.data[i] = Math.min(255, Math.max(0, Math.round(sr0 * shade)))
      sCi.data[i + 1] = Math.min(255, Math.max(0, Math.round(sg0 * shade)))
      sCi.data[i + 2] = Math.min(255, Math.max(0, Math.round(sb0 * shade)))
      sCi.data[i + 3] = 255

      const hv = Math.round(135 + (mottle - 0.5) * 24 + pore * 220)
      sHi.data[i] = hv
      sHi.data[i + 1] = hv
      sHi.data[i + 2] = hv
      sHi.data[i + 3] = 255

      const rv = Math.round((0.56 + (1 - mottle) * 0.12 - pore * 0.4) * 255)
      sRi.data[i] = rv
      sRi.data[i + 1] = rv
      sRi.data[i + 2] = rv
      sRi.data[i + 3] = 255
    }
  }
  sbc.putImageData(sCi, 0, 0)
  swc.drawImage(stoneBaseCanvas, 0, 0)
  shc.putImageData(sHi, 0, 0)
  src.putImageData(sRi, 0, 0)

  const stoneColor = createCanvasTexture(stoneWetCanvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const stoneNormal = heightCanvasToNormalTexture(sH, 1.15, false, false)
  const stoneRough = createCanvasTexture(sR, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  let lastWet = -1
  const updateStoneWetness = (wetAmount: number) => {
    const q = Math.round(THREE.MathUtils.clamp(wetAmount, 0, 1) * 20) / 20
    if (q === lastWet) return
    lastWet = q
    swc.drawImage(stoneBaseCanvas, 0, 0)
    if (q > 0.01) {
      // Darken warm grey stone organically around the sink basin (u ≈ 0.72, v ≈ 0.52) when splashed!
      const cx = stSz * 0.73
      const cy = stSz * 0.52
      const rad = stSz * 0.25
      const g = swc.createRadialGradient(cx, cy, rad * 0.28, cx, cy, rad)
      g.addColorStop(0, `rgba(46, 39, 34, ${0.42 * q})`)
      g.addColorStop(0.65, `rgba(54, 46, 40, ${0.26 * q})`)
      g.addColorStop(1, 'rgba(54, 46, 40, 0)')
      swc.fillStyle = g
      swc.fillRect(0, 0, stSz, stSz)
    }
    stoneColor.needsUpdate = true
  }

  // --- 4. NATURAL WOOD (#D28E4C) & CUTTING BOARD (#C98F63) ---
  const buildWood = (hex: string, seed: number) => {
    const sz = 192
    const c = document.createElement('canvas')
    const h = document.createElement('canvas')
    c.width = sz
    c.height = sz
    h.width = sz
    h.height = sz
    const cc = c.getContext('2d', { willReadFrequently: true })!
    const hc = h.getContext('2d', { willReadFrequently: true })!
    const ci = cc.createImageData(sz, sz)
    const hi = hc.createImageData(sz, sz)
    const [r0, g0, b0] = hexToRgb(hex)
    for (let y = 0; y < sz; y++) {
      const v = y / sz
      for (let x = 0; x < sz; x++) {
        const u = x / sz
        const n = periodicFbm2D(u, v, 14, 3, 3, seed)
        const rings = Math.sin((u * 10 + n * 2.4) * Math.PI * 2) * 0.5 + 0.5
        const s = 0.78 + rings * 0.34 + (n - 0.5) * 0.12
        const i = (y * sz + x) * 4
        ci.data[i] = Math.min(255, Math.round(r0 * s))
        ci.data[i + 1] = Math.min(255, Math.round(g0 * s))
        ci.data[i + 2] = Math.min(255, Math.round(b0 * s))
        ci.data[i + 3] = 255
        const hv = Math.round(128 + (rings - 0.5) * 44)
        hi.data[i] = hv
        hi.data[i + 1] = hv
        hi.data[i + 2] = hv
        hi.data[i + 3] = 255
      }
    }
    cc.putImageData(ci, 0, 0)
    hc.putImageData(hi, 0, 0)
    return {
      color: createCanvasTexture(c, true, THREE.RepeatWrapping, THREE.RepeatWrapping),
      normal: heightCanvasToNormalTexture(h, 1.2, true, true),
    }
  }
  const wood = buildWood(PALETTE.wood, 1201)
  const board = buildWood(PALETTE.board, 1307)

  // --- 5. TERRACOTTA WITH MINERAL EFFLORESCENCE BLOOM (#A3664A) ---
  const tSz = 160
  const tC = document.createElement('canvas')
  const tH = document.createElement('canvas')
  tC.width = tSz
  tC.height = tSz
  tH.width = tSz
  tH.height = tSz
  const tc = tC.getContext('2d', { willReadFrequently: true })!
  const th = tH.getContext('2d', { willReadFrequently: true })!
  const tCi = tc.createImageData(tSz, tSz)
  const tHi = th.createImageData(tSz, tSz)
  const [tr0, tg0, tb0] = hexToRgb(PALETTE.terracotta)
  for (let y = 0; y < tSz; y++) {
    const v = y / tSz
    for (let x = 0; x < tSz; x++) {
      const u = x / tSz
      const bloom = Math.max(0, periodicFbm2D(u, v, 5, 5, 3, 1511) - 0.56) * 1.4
      const grit = periodicFbm2D(u, v, 28, 28, 2, 1601)
      const s = 0.88 + grit * 0.22
      const i = (y * tSz + x) * 4
      tCi.data[i] = Math.min(255, Math.round(tr0 * s * (1 - bloom) + 216 * bloom))
      tCi.data[i + 1] = Math.min(255, Math.round(tg0 * s * (1 - bloom) + 206 * bloom))
      tCi.data[i + 2] = Math.min(255, Math.round(tb0 * s * (1 - bloom) + 194 * bloom))
      tCi.data[i + 3] = 255
      const hv = Math.round(128 + (grit - 0.5) * 52)
      tHi.data[i] = hv
      tHi.data[i + 1] = hv
      tHi.data[i + 2] = hv
      tHi.data[i + 3] = 255
    }
  }
  tc.putImageData(tCi, 0, 0)
  th.putImageData(tHi, 0, 0)
  const terracottaColor = createCanvasTexture(tC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const terracottaNormal = heightCanvasToNormalTexture(tH, 1.35, true, true)

  // --- 6. WOVEN ROPE / WICKER BASKET TEXTURE ---
  const rpSz = 160
  const rpC = document.createElement('canvas')
  const rpH = document.createElement('canvas')
  rpC.width = rpSz
  rpC.height = rpSz
  rpH.width = rpSz
  rpH.height = rpSz
  const rpc = rpC.getContext('2d', { willReadFrequently: true })!
  const rph = rpH.getContext('2d', { willReadFrequently: true })!
  const rpCi = rpc.createImageData(rpSz, rpSz)
  const rpHi = rph.createImageData(rpSz, rpSz)
  for (let y = 0; y < rpSz; y++) {
    const v = y / rpSz
    const coil = Math.sin(v * Math.PI * 24) * 0.5 + 0.5
    for (let x = 0; x < rpSz; x++) {
      const u = x / rpSz
      const twist = Math.sin((u * 18 + v * 12) * Math.PI * 2) * 0.5 + 0.5
      const weave = coil * 0.65 + twist * 0.35
      const i = (y * rpSz + x) * 4
      rpCi.data[i] = Math.round(138 + weave * 66)
      rpCi.data[i + 1] = Math.round(108 + weave * 56)
      rpCi.data[i + 2] = Math.round(70 + weave * 38)
      rpCi.data[i + 3] = 255
      const hv = Math.round(60 + weave * 175)
      rpHi.data[i] = hv
      rpHi.data[i + 1] = hv
      rpHi.data[i + 2] = hv
      rpHi.data[i + 3] = 255
    }
  }
  rpc.putImageData(rpCi, 0, 0)
  rph.putImageData(rpHi, 0, 0)
  const ropeColor = createCanvasTexture(rpC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  ropeColor.repeat.set(2, 2)
  const ropeNormal = heightCanvasToNormalTexture(rpH, 1.8, true, true)
  ropeNormal.repeat.set(2, 2)

  // --- 7. ANTIQUE TARNISHED BRASS (#9A7440) ---
  const bSz = 160
  const bC = document.createElement('canvas')
  const bR = document.createElement('canvas')
  bC.width = bSz
  bC.height = bSz
  bR.width = bSz
  bR.height = bSz
  const bc = bC.getContext('2d', { willReadFrequently: true })!
  const br = bR.getContext('2d', { willReadFrequently: true })!
  const bCi = bc.createImageData(bSz, bSz)
  const bRi = br.createImageData(bSz, bSz)
  const [br0, bg0, bb0] = hexToRgb(PALETTE.brass)
  for (let y = 0; y < bSz; y++) {
    const v = y / bSz
    for (let x = 0; x < bSz; x++) {
      const u = x / bSz
      const tarnish = periodicFbm2D(u, v, 8, 8, 3, 2111)
      const s = 0.78 + tarnish * 0.42
      const i = (y * bSz + x) * 4
      bCi.data[i] = Math.min(255, Math.round(br0 * s))
      bCi.data[i + 1] = Math.min(255, Math.round(bg0 * s))
      bCi.data[i + 2] = Math.min(255, Math.round(bb0 * s))
      bCi.data[i + 3] = 255
      const rv = Math.round((0.28 + (1 - tarnish) * 0.22) * 255)
      bRi.data[i] = rv
      bRi.data[i + 1] = rv
      bRi.data[i + 2] = rv
      bRi.data[i + 3] = 255
    }
  }
  bc.putImageData(bCi, 0, 0)
  br.putImageData(bRi, 0, 0)
  const brassColor = createCanvasTexture(bC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const brassRough = createCanvasTexture(bR, false, THREE.RepeatWrapping, THREE.RepeatWrapping)

  // --- 8. SCROLLING WATER RIPPLE NORMAL MAP ---
  const wnSz = 160
  const wnH = document.createElement('canvas')
  wnH.width = wnSz
  wnH.height = wnSz
  const wnh = wnH.getContext('2d', { willReadFrequently: true })!
  const wnHi = wnh.createImageData(wnSz, wnSz)
  for (let y = 0; y < wnSz; y++) {
    const v = y / wnSz
    for (let x = 0; x < wnSz; x++) {
      const u = x / wnSz
      const n = periodicFbm2D(u, v, 6, 12, 3, 3001)
      const hv = Math.round(n * 255)
      const i = (y * wnSz + x) * 4
      wnHi.data[i] = hv
      wnHi.data[i + 1] = hv
      wnHi.data[i + 2] = hv
      wnHi.data[i + 3] = 255
    }
  }
  wnh.putImageData(wnHi, 0, 0)
  const waterNormal = heightCanvasToNormalTexture(wnH, 2.2, true, true)

  // --- 8b. HAND-GLAZED CREAM ZELLIGE / SUBWAY BACKSPLASH TILE ---
  const tlSz = 256
  const tlC = document.createElement('canvas')
  const tlH = document.createElement('canvas')
  const tlR = document.createElement('canvas')
  for (const c of [tlC, tlH, tlR]) {
    c.width = tlSz
    c.height = tlSz
  }
  const tlc = tlC.getContext('2d', { willReadFrequently: true })!
  const tlh = tlH.getContext('2d', { willReadFrequently: true })!
  const tlr = tlR.getContext('2d', { willReadFrequently: true })!
  const tlCi = tlc.createImageData(tlSz, tlSz)
  const tlHi = tlh.createImageData(tlSz, tlSz)
  const tlRi = tlr.createImageData(tlSz, tlSz)
  const tileCols = 6
  const tileRows = 10
  const tileRng = createRng(5201)
  const tileShades = Array.from({ length: tileCols * tileRows * 2 }, () => 0.93 + tileRng() * 0.11)
  const tileWarmth = Array.from({ length: tileCols * tileRows * 2 }, () => (tileRng() - 0.5) * 10)
  for (let y = 0; y < tlSz; y++) {
    const v = y / tlSz
    const row = Math.min(tileRows - 1, Math.floor(v * tileRows))
    const ly = (v * tileRows) % 1
    const shift = row % 2 === 0 ? 0 : 0.5 / tileCols
    for (let x = 0; x < tlSz; x++) {
      const u = (x / tlSz + shift) % 1
      const col = Math.min(tileCols - 1, Math.floor(u * tileCols))
      const lx = (u * tileCols) % 1
      const grout = lx < 0.032 || lx > 0.968 || ly < 0.052 || ly > 0.948
      const edgeBevel = Math.min(lx, 1 - lx, ly * 0.7, (1 - ly) * 0.7)
      const ripple = periodicFbm2D(u, v, 10, 16, 2, 5233)
      const tid = row * tileCols + col
      const sh = tileShades[tid] * (0.96 + ripple * 0.07)
      const warm = tileWarmth[tid]
      const i = (y * tlSz + x) * 4
      if (grout) {
        tlCi.data[i] = 176
        tlCi.data[i + 1] = 170
        tlCi.data[i + 2] = 158
        tlHi.data[i] = 35
        tlHi.data[i + 1] = 35
        tlHi.data[i + 2] = 35
        tlRi.data[i] = 235
        tlRi.data[i + 1] = 235
        tlRi.data[i + 2] = 235
      } else {
        tlCi.data[i] = Math.min(255, Math.round((238 + warm) * sh))
        tlCi.data[i + 1] = Math.min(255, Math.round((233 + warm * 0.6) * sh))
        tlCi.data[i + 2] = Math.min(255, Math.round((222 - warm * 0.4) * sh))
        const bevelH = Math.min(1, edgeBevel / 0.10)
        const hv = Math.round(135 + bevelH * 75 + (ripple - 0.5) * 28)
        tlHi.data[i] = hv
        tlHi.data[i + 1] = hv
        tlHi.data[i + 2] = hv
        const rv = Math.round((0.14 + (1 - ripple) * 0.09) * 255)
        tlRi.data[i] = rv
        tlRi.data[i + 1] = rv
        tlRi.data[i + 2] = rv
      }
      tlCi.data[i + 3] = 255
      tlHi.data[i + 3] = 255
      tlRi.data[i + 3] = 255
    }
  }
  tlc.putImageData(tlCi, 0, 0)
  tlh.putImageData(tlHi, 0, 0)
  tlr.putImageData(tlRi, 0, 0)
  const tileColor = createCanvasTexture(tlC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const tileNormal = heightCanvasToNormalTexture(tlH, 1.35, true, true)
  const tileRough = createCanvasTexture(tlR, false, THREE.RepeatWrapping, THREE.RepeatWrapping)

  // --- 8c. PAINTED CREAM TONGUE-AND-GROOVE BEADBOARD (Cabinet interiors & cottage wainscoting) ---
  const bbSz = 192
  const bbC = document.createElement('canvas')
  const bbH = document.createElement('canvas')
  bbC.width = bbSz
  bbC.height = bbSz
  bbH.width = bbSz
  bbH.height = bbSz
  const bbc = bbC.getContext('2d', { willReadFrequently: true })!
  const bbh = bbH.getContext('2d', { willReadFrequently: true })!
  const bbCi = bbc.createImageData(bbSz, bbSz)
  const bbHi = bbh.createImageData(bbSz, bbSz)
  const slats = 12
  for (let y = 0; y < bbSz; y++) {
    const v = y / bbSz
    for (let x = 0; x < bbSz; x++) {
      const u = x / bbSz
      const slatIdx = Math.floor(u * slats)
      const lx = (u * slats) % 1
      const groove = lx < 0.055 || lx > 0.945
      const bead = lx > 0.055 && lx < 0.14
      const grain = periodicFbm2D(u + slatIdx * 0.19, v, 18, 4, 2, 6113 + slatIdx * 7)
      const slatTone = 0.95 + ((slatIdx * 37) % 11) * 0.006
      const shade = groove ? 0.76 : bead ? 1.03 : slatTone * (0.95 + grain * 0.08)
      const i = (y * bbSz + x) * 4
      bbCi.data[i] = Math.min(255, Math.round(230 * shade))
      bbCi.data[i + 1] = Math.min(255, Math.round(218 * shade))
      bbCi.data[i + 2] = Math.min(255, Math.round(199 * shade))
      bbCi.data[i + 3] = 255
      const hv = groove ? 42 : bead ? 215 : Math.round(150 + (grain - 0.5) * 20)
      bbHi.data[i] = hv
      bbHi.data[i + 1] = hv
      bbHi.data[i + 2] = hv
      bbHi.data[i + 3] = 255
    }
  }
  bbc.putImageData(bbCi, 0, 0)
  bbh.putImageData(bbHi, 0, 0)
  const beadboardColor = createCanvasTexture(bbC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const beadboardNormal = heightCanvasToNormalTexture(bbH, 1.4, true, true)

  // --- 8d. WOVEN BRAIDED JUTE & SAGE-FLORAL COTTAGE RUNNER RUG ---
  const rgSz = 256
  const rgC = document.createElement('canvas')
  const rgH = document.createElement('canvas')
  rgC.width = rgSz
  rgC.height = rgSz
  rgH.width = rgSz
  rgH.height = rgSz
  const rgc = rgC.getContext('2d', { willReadFrequently: true })!
  const rgh = rgH.getContext('2d', { willReadFrequently: true })!
  const rgCi = rgc.createImageData(rgSz, rgSz)
  const rgHi = rgh.createImageData(rgSz, rgSz)
  for (let y = 0; y < rgSz; y++) {
    const v = y / rgSz
    for (let x = 0; x < rgSz; x++) {
      const u = x / rgSz
      const borderD = Math.min(u, 1 - u, v * 1.45, (1 - v) * 1.45)
      const weave =
        (Math.sin(u * Math.PI * 110 + (y % 4)) * 0.5 + 0.5) * 0.55 +
        (Math.sin(v * Math.PI * 52) * 0.5 + 0.5) * 0.45
      const n = periodicFbm2D(u, v, 16, 16, 2, 7019)
      let r = 208
      let g = 191
      let b = 160
      if (borderD < 0.045) {
        r = 148
        g = 168
        b = 162
      } else if (borderD > 0.075 && borderD < 0.115) {
        r = 188
        g = 140
        b = 132
      } else if (borderD > 0.125 && borderD < 0.145) {
        r = 216
        g = 178
        b = 112
      }
      const s = 0.84 + weave * 0.22 + (n - 0.5) * 0.08
      const i = (y * rgSz + x) * 4
      rgCi.data[i] = Math.min(255, Math.round(r * s))
      rgCi.data[i + 1] = Math.min(255, Math.round(g * s))
      rgCi.data[i + 2] = Math.min(255, Math.round(b * s))
      rgCi.data[i + 3] = 255
      const hv = Math.round(90 + weave * 140)
      rgHi.data[i] = hv
      rgHi.data[i + 1] = hv
      rgHi.data[i + 2] = hv
      rgHi.data[i + 3] = 255
    }
  }
  rgc.putImageData(rgCi, 0, 0)
  rgh.putImageData(rgHi, 0, 0)
  const rugColor = createCanvasTexture(rgC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const rugNormal = heightCanvasToNormalTexture(rgH, 1.5, false, false)

  // --- 9. DISTRESSED FURNITURE PAINT FINISHES (SHARED NORMAL/ROUGHNESS FOR FAST BOOT) ---
  const paintBasePink = createDistressedPaintMaps(paintRes, 4101, PALETTE.basePink, { edgeWear: 0.48, whiteDryBrush: 0.16 })
  const sharedVertNormal = paintBasePink.normalMap
  const sharedVertRough = paintBasePink.roughnessMap
  const paintUpperWhite = createDistressedPaintMaps(paintRes, 4201, PALETTE.chalkWhite, { edgeWear: 0.52, whiteDryBrush: 0.35, sharedNormal: sharedVertNormal, sharedRoughness: sharedVertRough })
  const paintWhiteWashB1 = createDistressedPaintMaps(paintRes, 4301, '#ded7cc', { edgeWear: 0.72, whiteDryBrush: 0.45, verticalGrain: false })
  const paintWhiteWashB2 = createDistressedPaintMaps(paintRes, 4401, '#dcd5ca', { edgeWear: 0.68, whiteDryBrush: 0.42, verticalGrain: false, sharedNormal: paintWhiteWashB1.normalMap, sharedRoughness: paintWhiteWashB1.roughnessMap })
  const paintSolidPinkB3 = createDistressedPaintMaps(paintRes, 4501, PALETTE.pink, { edgeWear: 0.32, whiteDryBrush: 0.14, sharedNormal: sharedVertNormal, sharedRoughness: sharedVertRough })
  const paintMustard = createDistressedPaintMaps(paintRes, 4601, PALETTE.mustard, { edgeWear: 0.56, whiteDryBrush: 0.18, sharedNormal: sharedVertNormal, sharedRoughness: sharedVertRough })
  const paintPaleYellow = createDistressedPaintMaps(paintRes, 4701, PALETTE.paleYellow, { edgeWear: 0.48, whiteDryBrush: 0.22, sharedNormal: sharedVertNormal, sharedRoughness: sharedVertRough })
  const paintDustyPink = createDistressedPaintMaps(paintRes, 4801, PALETTE.pink, { edgeWear: 0.46, whiteDryBrush: 0.2, sharedNormal: sharedVertNormal, sharedRoughness: sharedVertRough })
  const paintDuckEggBlue = createDistressedPaintMaps(paintRes, 4901, PALETTE.blue, { edgeWear: 0.54, whiteDryBrush: 0.22, sharedNormal: sharedVertNormal, sharedRoughness: sharedVertRough })

  const allTex = [
    wallColor,
    wallNormal,
    floorColor,
    floorNormal,
    floorRough,
    stoneColor,
    stoneNormal,
    stoneRough,
    wood.color,
    wood.normal,
    board.color,
    board.normal,
    terracottaColor,
    terracottaNormal,
    ropeColor,
    ropeNormal,
    brassColor,
    brassRough,
    waterNormal,
    tileColor,
    tileNormal,
    tileRough,
    beadboardColor,
    beadboardNormal,
    rugColor,
    rugNormal,
  ]
  const allPaint = [
    paintBasePink,
    paintUpperWhite,
    paintWhiteWashB1,
    paintWhiteWashB2,
    paintSolidPinkB3,
    paintMustard,
    paintPaleYellow,
    paintDustyPink,
    paintDuckEggBlue,
  ]

  return {
    wallColor,
    wallNormal,
    floorColor,
    floorNormal,
    floorRough,
    stoneColor,
    stoneNormal,
    stoneRough,
    stoneWetCanvas,
    updateStoneWetness,
    woodColor: wood.color,
    woodNormal: wood.normal,
    boardColor: board.color,
    boardNormal: board.normal,
    terracottaColor,
    terracottaNormal,
    ropeColor,
    ropeNormal,
    brassColor,
    brassRough,
    waterNormal,
    tileColor,
    tileNormal,
    tileRough,
    beadboardColor,
    beadboardNormal,
    rugColor,
    rugNormal,
    paintBasePink,
    paintUpperWhite,
    paintWhiteWashB1,
    paintWhiteWashB2,
    paintSolidPinkB3,
    paintMustard,
    paintPaleYellow,
    paintDustyPink,
    paintDuckEggBlue,
    dispose: () => {
      for (const t of allTex) t.dispose()
      for (const p of allPaint) p.dispose()
    },
  }
}
