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
  } = {}
): DistressedPaintMaps {
  const edgeWear = opts.edgeWear ?? 0.55
  const whiteDry = opts.whiteDryBrush ?? 0.25
  const grime = opts.grime ?? 0.22
  const vertical = opts.verticalGrain ?? true

  const [pr, pg, pb] = hexToRgb(baseHex)
  const [wr, wg, wb] = hexToRgb(opts.woodHex ?? '#7c5539')

  const cC = document.createElement('canvas')
  const hC = document.createElement('canvas')
  const rC = document.createElement('canvas')
  for (const c of [cC, hC, rC]) {
    c.width = size
    c.height = size
  }
  const cc = cC.getContext('2d')!
  const hc = hC.getContext('2d')!
  const rc = rC.getContext('2d')!

  const cImg = cc.createImageData(size, size)
  const hImg = hc.createImageData(size, size)
  const rImg = rc.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const gu = vertical ? u : v
      const gv = vertical ? v : u

      const grain = periodicFbm2D(gu, gv, 24, 4, 3, seed + 11)
      const brush = periodicFbm2D(gu, gv, 40, 3, 2, seed + 47)
      const wearNoise = periodicFbm2D(u, v, 8, 8, 4, seed + 101)
      const speck = periodicFbm2D(u, v, 32, 32, 2, seed + 177)

      // Distance from nearest edge drives natural sanded paint wear & groove grime
      const edgeDist = Math.min(u, 1 - u, v, 1 - v)
      const edgeBand = Math.max(0, 1 - edgeDist / 0.14)
      const wearRaw = edgeBand * edgeWear * (0.45 + wearNoise * 0.9) + (wearNoise - 0.72) * edgeWear * 1.1
      const wearMask = THREE.MathUtils.clamp(wearRaw * 1.45, 0, 1)

      // Faint white chalk dry-brush streaks
      const dryMask = THREE.MathUtils.clamp((brush - 0.54) * 2.2 * whiteDry, 0, 0.55)
      // Subtle warm umber grime near recessed grooves/edges
      const grimeMask = THREE.MathUtils.clamp(Math.max(0, 1 - edgeDist / 0.065) * grime * (0.5 + wearNoise), 0, 0.45)

      const paintTone = 0.93 + brush * 0.12
      let r = pr * paintTone
      let g = pg * paintTone
      let b = pb * paintTone

      // White dry-brush
      r = r * (1 - dryMask) + 242 * dryMask
      g = g * (1 - dryMask) + 236 * dryMask
      b = b * (1 - dryMask) + 225 * dryMask

      // Exposed timber grain where worn
      const woodShade = 0.72 + grain * 0.45
      r = r * (1 - wearMask) + wr * woodShade * wearMask
      g = g * (1 - wearMask) + wg * woodShade * wearMask
      b = b * (1 - wearMask) + wb * woodShade * wearMask

      // Subtle antique grime
      r = r * (1 - grimeMask) + 84 * grimeMask
      g = g * (1 - grimeMask) + 68 * grimeMask
      b = b * (1 - grimeMask) + 56 * grimeMask

      const idx = (y * size + x) * 4
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)))
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      cImg.data[idx + 3] = 255

      // Height: raised paint coat drops slightly where worn through to timber grain
      const hVal = Math.round(135 + (brush - 0.5) * 28 - wearMask * 48 + (grain - 0.5) * 24)
      hImg.data[idx] = hVal
      hImg.data[idx + 1] = hVal
      hImg.data[idx + 2] = hVal
      hImg.data[idx + 3] = 255

      // Roughness: matte satin paint (~0.55), slightly rougher raw wood (~0.78)
      const rv = Math.round((0.52 + (speck - 0.5) * 0.08 + wearMask * 0.26) * 255)
      rImg.data[idx] = rv
      rImg.data[idx + 1] = rv
      rImg.data[idx + 2] = rv
      rImg.data[idx + 3] = 255
    }
  }

  cc.putImageData(cImg, 0, 0)
  hc.putImageData(hImg, 0, 0)
  rc.putImageData(rImg, 0, 0)

  const colorMap = createCanvasTexture(cC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const normalMap = heightCanvasToNormalTexture(hC, 1.35, false, false)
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

export function generateKitchenSurfaceTextures(texSize: number): KitchenSurfaceTextures {
  const rng = createRng(94127)
  const paintRes = Math.min(512, texSize)

  // --- 1. DUCK-EGG PLASTER WALL (#ABC5C4) ---
  const wSize = Math.min(512, texSize)
  const wC = document.createElement('canvas')
  const wH = document.createElement('canvas')
  wC.width = wSize
  wC.height = wSize
  wH.width = wSize
  wH.height = wSize
  const wc = wC.getContext('2d')!
  const wh = wH.getContext('2d')!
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

  // --- 2. DARK BROWN PLANK FLOOR (#4C382D) ---
  const fC = document.createElement('canvas')
  const fH = document.createElement('canvas')
  const fR = document.createElement('canvas')
  for (const c of [fC, fH, fR]) {
    c.width = texSize
    c.height = texSize
  }
  const fc = fC.getContext('2d')!
  const fh = fH.getContext('2d')!
  const fr = fR.getContext('2d')!
  const fCi = fc.createImageData(texSize, texSize)
  const fHi = fh.createImageData(texSize, texSize)
  const fRi = fr.createImageData(texSize, texSize)
  const [fr0, fg0, fb0] = hexToRgb(PALETTE.floor)
  const planks = 10
  const pTone = Array.from({ length: planks * 3 }, () => 0.80 + rng() * 0.34)
  const pShift = Array.from({ length: planks }, () => rng())

  for (let y = 0; y < texSize; y++) {
    const v = y / texSize
    const row = Math.min(planks - 1, Math.floor(v * planks))
    const ly = (v * planks) % 1
    const hSeam = ly < 0.024 || ly > 0.976
    for (let x = 0; x < texSize; x++) {
      const u = x / texSize
      const su = (u + pShift[row]) % 1
      const col = Math.floor(su * 2)
      const lx = (su * 2) % 1
      const seam = hSeam || lx < 0.009 || lx > 0.991
      const pid = row * 3 + col
      const grain = periodicFbm2D(u + pid * 0.17, v, 4, 14, 3, 613 + pid * 13)
      const shade = seam ? 0.28 : pTone[pid] * (0.74 + grain * 0.44)
      const i = (y * texSize + x) * 4
      fCi.data[i] = Math.min(255, Math.round(fr0 * shade))
      fCi.data[i + 1] = Math.min(255, Math.round(fg0 * shade))
      fCi.data[i + 2] = Math.min(255, Math.round(fb0 * shade))
      fCi.data[i + 3] = 255
      const hv = seam ? 25 : Math.round(135 + (grain - 0.5) * 34)
      fHi.data[i] = hv
      fHi.data[i + 1] = hv
      fHi.data[i + 2] = hv
      fHi.data[i + 3] = 255
      const rv = seam ? 235 : Math.round((0.44 + (1 - grain) * 0.16) * 255)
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
  floorColor.repeat.set(3, 3)
  const floorNormal = heightCanvasToNormalTexture(fH, 1.3, true, true)
  floorNormal.repeat.set(3, 3)
  const floorRough = createCanvasTexture(fR, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  floorRough.repeat.set(3, 3)

  // --- 3. MOTTLED WARM GREY STONE COUNTER (#A59485) + DYNAMIC WET DARKENING AROUND SINK ---
  const stoneBaseCanvas = document.createElement('canvas')
  const stoneWetCanvas = document.createElement('canvas')
  const sH = document.createElement('canvas')
  const sR = document.createElement('canvas')
  for (const c of [stoneBaseCanvas, stoneWetCanvas, sH, sR]) {
    c.width = texSize
    c.height = texSize
  }
  const sbc = stoneBaseCanvas.getContext('2d')!
  const swc = stoneWetCanvas.getContext('2d')!
  const shc = sH.getContext('2d')!
  const src = sR.getContext('2d')!
  const sCi = sbc.createImageData(texSize, texSize)
  const sHi = shc.createImageData(texSize, texSize)
  const sRi = src.createImageData(texSize, texSize)
  const [sr0, sg0, sb0] = hexToRgb(PALETTE.stone)

  for (let y = 0; y < texSize; y++) {
    const v = y / texSize
    for (let x = 0; x < texSize; x++) {
      const u = x / texSize
      const mottle = periodicFbm2D(u, v, 6, 6, 4, 809)
      const speck = periodicFbm2D(u, v, 42, 42, 2, 911)
      const vein = Math.pow(Math.abs(Math.sin((u * 4 + mottle * 2.2) * Math.PI)), 10)
      const pore = speck < 0.24 ? -0.14 : 0
      const shade = 0.84 + mottle * 0.28 + (speck - 0.5) * 0.14 - vein * 0.16 + pore
      const i = (y * texSize + x) * 4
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
      const cx = texSize * 0.73
      const cy = texSize * 0.52
      const rad = texSize * 0.25
      const g = swc.createRadialGradient(cx, cy, rad * 0.28, cx, cy, rad)
      g.addColorStop(0, `rgba(46, 39, 34, ${0.42 * q})`)
      g.addColorStop(0.65, `rgba(54, 46, 40, ${0.26 * q})`)
      g.addColorStop(1, 'rgba(54, 46, 40, 0)')
      swc.fillStyle = g
      swc.fillRect(0, 0, texSize, texSize)
    }
    stoneColor.needsUpdate = true
  }

  // --- 4. NATURAL WOOD (#D28E4C) & CUTTING BOARD (#C98F63) ---
  const buildWood = (hex: string, seed: number) => {
    const sz = Math.min(512, texSize)
    const c = document.createElement('canvas')
    const h = document.createElement('canvas')
    c.width = sz
    c.height = sz
    h.width = sz
    h.height = sz
    const cc = c.getContext('2d')!
    const hc = h.getContext('2d')!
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
  const tSz = 256
  const tC = document.createElement('canvas')
  const tH = document.createElement('canvas')
  tC.width = tSz
  tC.height = tSz
  tH.width = tSz
  tH.height = tSz
  const tc = tC.getContext('2d')!
  const th = tH.getContext('2d')!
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
  const rpSz = 256
  const rpC = document.createElement('canvas')
  const rpH = document.createElement('canvas')
  rpC.width = rpSz
  rpC.height = rpSz
  rpH.width = rpSz
  rpH.height = rpSz
  const rpc = rpC.getContext('2d')!
  const rph = rpH.getContext('2d')!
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
  const bSz = 256
  const bC = document.createElement('canvas')
  const bR = document.createElement('canvas')
  bC.width = bSz
  bC.height = bSz
  bR.width = bSz
  bR.height = bSz
  const bc = bC.getContext('2d')!
  const br = bR.getContext('2d')!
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
  const wnSz = 256
  const wnH = document.createElement('canvas')
  wnH.width = wnSz
  wnH.height = wnSz
  const wnh = wnH.getContext('2d')!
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
  const tlSz = Math.min(512, texSize)
  const tlC = document.createElement('canvas')
  const tlH = document.createElement('canvas')
  const tlR = document.createElement('canvas')
  for (const c of [tlC, tlH, tlR]) {
    c.width = tlSz
    c.height = tlSz
  }
  const tlc = tlC.getContext('2d')!
  const tlh = tlH.getContext('2d')!
  const tlr = tlR.getContext('2d')!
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
      const ripple = periodicFbm2D(u, v, 10, 16, 3, 5233)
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
  const bbSz = Math.min(512, texSize)
  const bbC = document.createElement('canvas')
  const bbH = document.createElement('canvas')
  bbC.width = bbSz
  bbC.height = bbSz
  bbH.width = bbSz
  bbH.height = bbSz
  const bbc = bbC.getContext('2d')!
  const bbh = bbH.getContext('2d')!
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
  const rgSz = Math.min(512, texSize)
  const rgC = document.createElement('canvas')
  const rgH = document.createElement('canvas')
  rgC.width = rgSz
  rgC.height = rgSz
  rgH.width = rgSz
  rgH.height = rgSz
  const rgc = rgC.getContext('2d')!
  const rgh = rgH.getContext('2d')!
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

  // --- 9. DISTRESSED FURNITURE PAINT FINISHES (UNIQUE SEED PER SURFACE) ---
  const paintBasePink = createDistressedPaintMaps(paintRes, 4101, PALETTE.basePink, { edgeWear: 0.48, whiteDryBrush: 0.16 })
  const paintUpperWhite = createDistressedPaintMaps(paintRes, 4201, PALETTE.chalkWhite, { edgeWear: 0.52, whiteDryBrush: 0.35 })
  const paintWhiteWashB1 = createDistressedPaintMaps(paintRes, 4301, '#ded7cc', { edgeWear: 0.72, whiteDryBrush: 0.45, verticalGrain: false })
  const paintWhiteWashB2 = createDistressedPaintMaps(paintRes, 4401, '#dcd5ca', { edgeWear: 0.68, whiteDryBrush: 0.42, verticalGrain: false })
  const paintSolidPinkB3 = createDistressedPaintMaps(paintRes, 4501, PALETTE.pink, { edgeWear: 0.32, whiteDryBrush: 0.14 })
  const paintMustard = createDistressedPaintMaps(paintRes, 4601, PALETTE.mustard, { edgeWear: 0.56, whiteDryBrush: 0.18 })
  const paintPaleYellow = createDistressedPaintMaps(paintRes, 4701, PALETTE.paleYellow, { edgeWear: 0.48, whiteDryBrush: 0.22 })
  const paintDustyPink = createDistressedPaintMaps(paintRes, 4801, PALETTE.pink, { edgeWear: 0.46, whiteDryBrush: 0.2 })
  const paintDuckEggBlue = createDistressedPaintMaps(paintRes, 4901, PALETTE.blue, { edgeWear: 0.54, whiteDryBrush: 0.22 })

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
