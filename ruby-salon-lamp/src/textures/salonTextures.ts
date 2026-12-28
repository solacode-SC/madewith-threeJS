import * as THREE from 'three'

function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) * 2.3283064365386963e-10
}

function periodicNoise(u: number, v: number, px: number, py: number, seed: number): number {
  const fu = u - Math.floor(u)
  const fv = v - Math.floor(v)
  const x = fu * px
  const y = fv * py
  const x0 = x | 0
  const y0 = y | 0
  const x1 = x0 + 1 === px ? 0 : x0 + 1
  const y1 = y0 + 1 === py ? 0 : y0 + 1
  const fx = x - x0
  const fy = y - y0
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = hash2(x0, y0, seed)
  const b = hash2(x1, y0, seed)
  const c = hash2(x0, y1, seed)
  const d = hash2(x1, y1, seed)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

function fbm(u: number, v: number, px: number, py: number, octaves: number, seed: number): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let fx = px
  let fy = py
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicNoise(u, v, fx, fy, seed + o * 97)
    norm += amp
    amp *= 0.5
    fx <<= 1
    fy <<= 1
  }
  return sum / norm
}

function makeTex(
  c: HTMLCanvasElement,
  isSRGB: boolean,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = wrapS
  t.wrapT = wrapT
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

function heightToNormal(canvas: HTMLCanvasElement, strength = 1.4, wrap = true, maxDim = 256): THREE.DataTexture {
  let srcC = canvas
  let w = canvas.width
  let h = canvas.height
  if (w > maxDim || h > maxDim) {
    const s = maxDim / Math.max(w, h)
    w = Math.max(16, Math.round(w * s))
    h = Math.max(16, Math.round(h * s))
    const tmp = document.createElement('canvas')
    tmp.width = w
    tmp.height = h
    tmp.getContext('2d', { willReadFrequently: true })!.drawImage(canvas, 0, 0, w, h)
    srcC = tmp
  }
  const src = srcC.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data
  const out = new Uint8Array(w * h * 4)
  const k = strength / 255
  const wm1 = w - 1
  const hm1 = h - 1
  for (let y = 0; y < h; y++) {
    const ym = y === 0 ? (wrap ? hm1 : 0) : y - 1
    const yp = y === hm1 ? (wrap ? 0 : hm1) : y + 1
    const rM = ym * w
    const r0 = y * w
    const rP = yp * w
    for (let x = 0; x < w; x++) {
      const xm = x === 0 ? (wrap ? wm1 : 0) : x - 1
      const xp = x === wm1 ? (wrap ? 0 : wm1) : x + 1
      const tl = src[(rM + xm) << 2]
      const t = src[(rM + x) << 2]
      const tr = src[(rM + xp) << 2]
      const l = src[(r0 + xm) << 2]
      const r = src[(r0 + xp) << 2]
      const bl = src[(rP + xm) << 2]
      const b = src[(rP + x) << 2]
      const br = src[(rP + xp) << 2]
      const dx = (tr + (r << 1) + br - (tl + (l << 1) + bl)) * k
      const dy = (bl + (b << 1) + br - (tl + (t << 1) + tr)) * k
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1)
      const o = (r0 + x) << 2
      out[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255)
      out[o + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255)
      out[o + 2] = Math.round((inv * 0.5 + 0.5) * 255)
      out[o + 3] = 255
    }
  }
  const dt = new THREE.DataTexture(out, w, h, THREE.RGBAFormat)
  dt.wrapS = dt.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  dt.colorSpace = THREE.NoColorSpace
  dt.magFilter = THREE.LinearFilter
  dt.minFilter = THREE.LinearMipmapLinearFilter
  dt.generateMipmaps = true
  dt.needsUpdate = true
  return dt
}

export interface SalonTextures {
  parquetColor: THREE.CanvasTexture
  parquetNormal: THREE.DataTexture
  parquetRough: THREE.CanvasTexture
  plasterColor: THREE.CanvasTexture
  plasterNormal: THREE.DataTexture
  carraraColor: THREE.CanvasTexture
  verdeMarbleColor: THREE.CanvasTexture
  walnutColor: THREE.CanvasTexture
  walnutNormal: THREE.DataTexture
  rugColor: THREE.CanvasTexture
  rugNormal: THREE.DataTexture
  oilPaintingColor: THREE.CanvasTexture
  parisVistaColor: THREE.CanvasTexture
  ceilingFrescoColor: THREE.CanvasTexture
  tuftedVelvetNormal: THREE.DataTexture
  mirrorBevelOverlay: THREE.CanvasTexture
  charredLogEmissive: THREE.CanvasTexture
  dispose: () => void
}

/**
 * Generates every European Haussmann salon texture procedurally (< 160 ms total!):
 * - Point de Hongrie (French Chevron) Oak Parquet Floor + Normal + Roughness
 * - Warm Parisian Venetian Plaster + Normal
 * - Carrara White-Gold Veined Marble (Fireplace) & Verde Antico Green Marble (Console Top)
 * - Rich French Walnut Timber + Normal
 * - European Aubusson Woven Wool Salon Rug (Sage/Cream/Ruby/Gold harmonizing with the Ruby Lamp!)
 * - 18th-Century European Botanical Oil Painting in chiaroscuro brushwork
 * - Sunlit Parisian Haussmann Avenue Window Vista
 */
export function generateSalonTextures(): SalonTextures {
  const all: THREE.Texture[] = []

  // --- 1. POINT DE HONGRIE (FRENCH CHEVRON) HONEY-WALNUT OAK PARQUET ---
  const flSz = 384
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
  const oakTones = [
    [136, 98, 66],
    [120, 84, 55],
    [148, 108, 72],
    [110, 76, 49],
    [128, 92, 62],
    [140, 102, 68],
  ] as const

  const cols = 4 // 4 chevron columns across tile
  const stavesPerCol = 6
  for (let y = 0; y < flSz; y++) {
    const v = y / flSz
    for (let x = 0; x < flSz; x++) {
      const u = x / flSz
      const cx = u * cols
      const colIdx = Math.floor(cx)
      const lx = cx - colIdx // 0..1 inside column
      const dir = colIdx % 2 === 0 ? 1 : -1
      // Classic 45-degree mitred Point de Hongrie slope!
      const slopedV = v * stavesPerCol + (dir > 0 ? lx : 1 - lx) * 1.15
      const staveIdx = Math.floor(slopedV)
      const ly = slopedV - staveIdx

      const seamX = lx < 0.016 || lx > 0.984
      const seamY = ly < 0.036 || ly > 0.964
      const seam = seamX || seamY
      const bevel = Math.min(1, Math.min(Math.min(lx, 1 - lx) / 0.04, Math.min(ly, 1 - ly) / 0.09))

      const bid = ((colIdx * 37 + staveIdx * 53) & 255)
      const pal = oakTones[bid % oakTones.length]
      const grain = fbm(lx * 0.65 + (bid % 7) * 0.14, ly * 1.5 + (bid % 5) * 0.19, 4, 16, 2, 701 + (bid % 13) * 17)
      const ring = Math.sin((ly * 12 + grain * 3.4) * Math.PI) * 0.5 + 0.5
      const shade = seam ? 0.30 : (0.78 + grain * 0.28 + ring * 0.12) * (0.86 + bevel * 0.14)

      const i = (y * flSz + x) << 2
      fCi.data[i] = Math.min(255, Math.round(pal[0] * shade))
      fCi.data[i + 1] = Math.min(255, Math.round(pal[1] * shade))
      fCi.data[i + 2] = Math.min(255, Math.round(pal[2] * shade))
      fCi.data[i + 3] = 255

      const hv = seam ? 24 : Math.round(115 + bevel * 36 + (grain - 0.5) * 24)
      fHi.data[i] = fHi.data[i + 1] = fHi.data[i + 2] = hv
      fHi.data[i + 3] = 255

      const rv = seam ? 236 : Math.round((0.30 + (1 - grain) * 0.16) * 255)
      fRi.data[i] = fRi.data[i + 1] = fRi.data[i + 2] = rv
      fRi.data[i + 3] = 255
    }
  }
  fc.putImageData(fCi, 0, 0)
  fh.putImageData(fHi, 0, 0)
  fr.putImageData(fRi, 0, 0)
  const parquetColor = makeTex(fC, true)
  parquetColor.repeat.set(3.2, 3.4)
  const parquetNormal = heightToNormal(fH, 1.35, true, 256)
  parquetNormal.repeat.set(3.2, 3.4)
  const parquetRough = makeTex(fR, false)
  parquetRough.repeat.set(3.2, 3.4)

  // --- 2. WARM PARISIAN VENETIAN PLASTER ---
  const pSz = 192
  const pC = document.createElement('canvas')
  const pH = document.createElement('canvas')
  pC.width = pH.width = pSz
  pC.height = pH.height = pSz
  const pc = pC.getContext('2d', { willReadFrequently: true })!
  const ph = pH.getContext('2d', { willReadFrequently: true })!
  const pCi = pc.createImageData(pSz, pSz)
  const pHi = ph.createImageData(pSz, pSz)
  for (let y = 0; y < pSz; y++) {
    const v = y / pSz
    for (let x = 0; x < pSz; x++) {
      const u = x / pSz
      const n1 = fbm(u, v, 4, 4, 3, 211)
      const n2 = fbm(u, v, 20, 20, 2, 419)
      const s = 0.93 + n1 * 0.11 + (n2 - 0.5) * 0.03
      const i = (y * pSz + x) << 2
      pCi.data[i] = Math.min(255, Math.round(232 * s))
      pCi.data[i + 1] = Math.min(255, Math.round(221 * s))
      pCi.data[i + 2] = Math.min(255, Math.round(202 * s))
      pCi.data[i + 3] = 255
      const hv = Math.round(128 + (n1 - 0.5) * 28 + (n2 - 0.5) * 20)
      pHi.data[i] = pHi.data[i + 1] = pHi.data[i + 2] = hv
      pHi.data[i + 3] = 255
    }
  }
  pc.putImageData(pCi, 0, 0)
  ph.putImageData(pHi, 0, 0)
  const plasterColor = makeTex(pC, true)
  plasterColor.repeat.set(3, 2)
  const plasterNormal = heightToNormal(pH, 0.45, true, 192)
  plasterNormal.repeat.set(3, 2)

  // --- 3. CARRARA WHITE-GOLD MARBLE (FIREPLACE) & VERDE ANTICO MARBLE (CONSOLE TOP) ---
  const buildMarble = (
    base: [number, number, number],
    vein: [number, number, number],
    goldVein: [number, number, number],
    seed: number
  ) => {
    const sz = 256
    const c = document.createElement('canvas')
    c.width = c.height = sz
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    const im = ctx.createImageData(sz, sz)
    for (let y = 0; y < sz; y++) {
      const v = y / sz
      for (let x = 0; x < sz; x++) {
        const u = x / sz
        const turb = fbm(u, v, 5, 5, 3, seed)
        const fine = fbm(u, v, 18, 18, 2, seed + 59)
        const v1 = Math.pow(1 - Math.abs(Math.sin((u * 2.5 + v * 1.4 + turb * 2.8) * Math.PI)), 10)
        const v2 = Math.pow(1 - Math.abs(Math.sin((u * 4.2 - v * 2.6 + turb * 3.4) * Math.PI)), 18)
        const cloud = 0.90 + turb * 0.16 + (fine - 0.5) * 0.06
        let r = base[0] * cloud
        let g = base[1] * cloud
        let b = base[2] * cloud
        r = r * (1 - v1 * 0.65) + vein[0] * (v1 * 0.65)
        g = g * (1 - v1 * 0.65) + vein[1] * (v1 * 0.65)
        b = b * (1 - v1 * 0.65) + vein[2] * (v1 * 0.65)
        r = r * (1 - v2 * 0.55) + goldVein[0] * (v2 * 0.55)
        g = g * (1 - v2 * 0.55) + goldVein[1] * (v2 * 0.55)
        b = b * (1 - v2 * 0.55) + goldVein[2] * (v2 * 0.55)
        const i = (y * sz + x) << 2
        im.data[i] = Math.min(255, Math.max(0, Math.round(r)))
        im.data[i + 1] = Math.min(255, Math.max(0, Math.round(g)))
        im.data[i + 2] = Math.min(255, Math.max(0, Math.round(b)))
        im.data[i + 3] = 255
      }
    }
    ctx.putImageData(im, 0, 0)
    return makeTex(c, true)
  }
  const carraraColor = buildMarble([236, 230, 220], [134, 126, 120], [184, 152, 108], 1031)
  const verdeMarbleColor = buildMarble([46, 72, 62], [198, 206, 194], [192, 162, 108], 1409)

  // --- 4. RICH ANTIQUE FRENCH WALNUT ---
  const wSz = 256
  const wC = document.createElement('canvas')
  const wH = document.createElement('canvas')
  wC.width = wH.width = wSz
  wC.height = wH.height = wSz
  const wc = wC.getContext('2d', { willReadFrequently: true })!
  const wh = wH.getContext('2d', { willReadFrequently: true })!
  const wCi = wc.createImageData(wSz, wSz)
  const wHi = wh.createImageData(wSz, wSz)
  for (let y = 0; y < wSz; y++) {
    const v = y / wSz
    for (let x = 0; x < wSz; x++) {
      const u = x / wSz
      const n = fbm(u, v, 10, 3, 3, 1811)
      const ring = Math.sin((u * 12 + n * 2.8) * Math.PI * 2) * 0.5 + 0.5
      const s = 0.65 + ring * 0.42 + (n - 0.5) * 0.14
      const i = (y * wSz + x) << 2
      wCi.data[i] = Math.min(255, Math.round(98 * s))
      wCi.data[i + 1] = Math.min(255, Math.round(62 * s))
      wCi.data[i + 2] = Math.min(255, Math.round(40 * s))
      wCi.data[i + 3] = 255
      const hv = Math.round(128 + (ring - 0.5) * 42)
      wHi.data[i] = wHi.data[i + 1] = wHi.data[i + 2] = hv
      wHi.data[i + 3] = 255
    }
  }
  wc.putImageData(wCi, 0, 0)
  wh.putImageData(wHi, 0, 0)
  const walnutColor = makeTex(wC, true)
  const walnutNormal = heightToNormal(wH, 1.0, true, 192)

  // --- 5. EUROPEAN AUBUSSON / SAVONNERIE WOVEN WOOL SALON RUG (SAGE, CREAM, RUBY & GOLD) ---
  const rW = 512
  const rH = 384
  const rC = document.createElement('canvas')
  const rBump = document.createElement('canvas')
  rC.width = rBump.width = rW
  rC.height = rBump.height = rH
  const rc = rC.getContext('2d', { willReadFrequently: true })!
  const rb = rBump.getContext('2d', { willReadFrequently: true })!

  // Rich Aubusson cream-oatmeal field
  rc.fillStyle = '#e5dbc7'
  rc.fillRect(0, 0, rW, rH)

  // Outer deep ruby-burgundy guard border + gilded acanthus frame + sage inner frame
  rc.strokeStyle = '#6c1e2a'
  rc.lineWidth = 34
  rc.strokeRect(17, 17, rW - 34, rH - 34)
  rc.strokeStyle = '#c59d56'
  rc.lineWidth = 5
  rc.strokeRect(36, 36, rW - 72, rH - 72)
  rc.strokeStyle = '#5f7b6d'
  rc.lineWidth = 18
  rc.strokeRect(52, 52, rW - 104, rH - 104)
  rc.strokeStyle = '#c8a45e'
  rc.lineWidth = 3
  rc.strokeRect(66, 66, rW - 132, rH - 132)

  // Delicate gold scrolling rosette motifs around the sage border
  for (let i = 0; i < 12; i++) {
    const tx = 64 + (i / 11) * (rW - 128)
    for (const ty of [52, rH - 52]) {
      rc.fillStyle = i % 2 === 0 ? '#dfc080' : '#a84452'
      rc.beginPath()
      rc.arc(tx, ty, 5.5, 0, Math.PI * 2)
      rc.fill()
    }
  }
  for (let i = 0; i < 9; i++) {
    const ty = 64 + (i / 8) * (rH - 128)
    for (const tx of [52, rW - 52]) {
      rc.fillStyle = i % 2 === 0 ? '#dfc080' : '#a84452'
      rc.beginPath()
      rc.arc(tx, ty, 5.5, 0, Math.PI * 2)
      rc.fill()
    }
  }

  // Ornate central Aubusson oval floral medallion
  const rcx = rW * 0.5
  const rcy = rH * 0.5
  rc.save()
  rc.translate(rcx, rcy)
  rc.fillStyle = '#718d7e'
  rc.beginPath()
  rc.ellipse(0, 0, 108, 76, 0, 0, Math.PI * 2)
  rc.fill()
  rc.strokeStyle = '#c9a256'
  rc.lineWidth = 4
  rc.stroke()
  rc.fillStyle = '#f0e7d4'
  rc.beginPath()
  rc.ellipse(0, 0, 86, 58, 0, 0, Math.PI * 2)
  rc.fill()
  // Radiating crimson & gold Savonnerie petals inside medallion
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2
    rc.save()
    rc.rotate(a)
    rc.fillStyle = k % 2 === 0 ? '#8c2332' : '#c99d4e'
    rc.beginPath()
    rc.ellipse(38, 0, 18, 6.5, 0, 0, Math.PI * 2)
    rc.fill()
    rc.restore()
  }
  rc.fillStyle = '#6c1e2a'
  rc.beginPath()
  rc.arc(0, 0, 18, 0, Math.PI * 2)
  rc.fill()
  rc.fillStyle = '#dfc080'
  rc.beginPath()
  rc.arc(0, 0, 8, 0, Math.PI * 2)
  rc.fill()
  rc.restore()

  // Corner cartouche flourishes
  for (const [cx, cy] of [
    [96, 94],
    [rW - 96, 94],
    [96, rH - 94],
    [rW - 96, rH - 94],
  ]) {
    rc.fillStyle = '#8b2635'
    rc.beginPath()
    rc.arc(cx, cy, 13, 0, Math.PI * 2)
    rc.fill()
    rc.strokeStyle = '#c8a258'
    rc.lineWidth = 2.5
    rc.stroke()
  }

  // Fine wool weave grain overlay + matching bump canvas
  rb.fillStyle = '#808080'
  rb.fillRect(0, 0, rW, rH)
  for (let y = 0; y < rH; y += 3) {
    rc.fillStyle = y % 6 === 0 ? 'rgba(255,250,240,0.06)' : 'rgba(42,28,18,0.05)'
    rc.fillRect(0, y, rW, 1.5)
    rb.fillStyle = y % 6 === 0 ? '#a8a8a8' : '#5c5c5c'
    rb.fillRect(0, y, rW, 1.5)
  }
  for (let x = 0; x < rW; x += 3) {
    rc.fillStyle = x % 6 === 0 ? 'rgba(255,250,240,0.04)' : 'rgba(42,28,18,0.04)'
    rc.fillRect(x, 0, 1.5, rH)
    rb.fillStyle = x % 6 === 0 ? '#9e9e9e' : '#646464'
    rb.fillRect(x, 0, 1.5, rH)
  }
  const rugColor = makeTex(rC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const rugNormal = heightToNormal(rBump, 0.9, false, 256)

  // --- 6. 18TH-CENTURY EUROPEAN CLASSICAL FLORAL OIL PAINTING (CHIAROSCURO STILL LIFE) ---
  const oW = 512
  const oH = 640
  const oC = document.createElement('canvas')
  oC.width = oW
  oC.height = oH
  const oc = oC.getContext('2d')!
  const oRng = createRng(4409)

  // Deep velvety Rembrandt chiaroscuro forest-umber background
  const obg = oc.createRadialGradient(oW * 0.48, oH * 0.42, 24, oW * 0.5, oH * 0.48, oW * 0.78)
  obg.addColorStop(0, '#362d22')
  obg.addColorStop(0.52, '#1e1913')
  obg.addColorStop(1, '#0e0b08')
  oc.fillStyle = obg
  oc.fillRect(0, 0, oW, oH)

  // Subtle classical arched stone niche backdrop
  oc.strokeStyle = 'rgba(130, 108, 78, 0.18)'
  oc.lineWidth = 10
  oc.beginPath()
  oc.arc(oW * 0.5, oH * 0.38, oW * 0.38, Math.PI, 0)
  oc.lineTo(oW * 0.88, oH * 0.84)
  oc.moveTo(oW * 0.12, oH * 0.38)
  oc.lineTo(oW * 0.12, oH * 0.84)
  oc.stroke()

  // Dark aged stone & veined marble plinth ledge (lower 16%)
  const ledge = oc.createLinearGradient(0, oH * 0.83, 0, oH)
  ledge.addColorStop(0, '#5a4e42')
  ledge.addColorStop(0.18, '#3c3228')
  ledge.addColorStop(0.55, '#251e17')
  ledge.addColorStop(1, '#140f0b')
  oc.fillStyle = ledge
  oc.fillRect(0, oH * 0.83, oW, oH * 0.17)
  oc.fillStyle = 'rgba(198, 174, 134, 0.25)'
  oc.fillRect(0, oH * 0.83, oW, 3)

  // Ornate sculpted antique-bronze Medici urn with specular patina
  const urnG = oc.createLinearGradient(oW * 0.36, oH * 0.62, oW * 0.64, oH * 0.86)
  urnG.addColorStop(0, '#1e150d')
  urnG.addColorStop(0.28, '#6e522e')
  urnG.addColorStop(0.52, '#9c7846')
  urnG.addColorStop(0.75, '#46311a')
  urnG.addColorStop(1, '#1a1109')
  oc.fillStyle = urnG
  oc.beginPath()
  oc.moveTo(oW * 0.39, oH * 0.63)
  oc.quadraticCurveTo(oW * 0.35, oH * 0.74, oW * 0.45, oH * 0.80)
  oc.lineTo(oW * 0.41, oH * 0.87)
  oc.lineTo(oW * 0.59, oH * 0.87)
  oc.lineTo(oW * 0.55, oH * 0.80)
  oc.quadraticCurveTo(oW * 0.65, oH * 0.74, oW * 0.61, oH * 0.63)
  oc.closePath()
  oc.fill()
  // Fluted ribs on the bronze urn
  oc.strokeStyle = 'rgba(22, 14, 8, 0.45)'
  oc.lineWidth = 2
  for (let f = -3; f <= 3; f++) {
    oc.beginPath()
    oc.moveTo(oW * 0.5 + f * 15, oH * 0.65)
    oc.quadraticCurveTo(oW * 0.5 + f * 18, oH * 0.73, oW * 0.5 + f * 9, oH * 0.79)
    oc.stroke()
  }

  // Lush oil-painted Dutch botanical foliage & cascading trailing ivy across full canvas
  for (let i = 0; i < 48; i++) {
    const a = -Math.PI * 1.05 + (i / 47) * Math.PI * 1.1
    const len = 95 + oRng() * 195
    const x1 = oW * 0.5 + Math.cos(a) * len
    const y1 = oH * 0.64 + Math.sin(a) * len * 1.12
    oc.strokeStyle = i % 2 === 0 ? '#2e3c22' : '#4a5c36'
    oc.lineWidth = 3.2
    oc.beginPath()
    oc.moveTo(oW * 0.5, oH * 0.64)
    oc.quadraticCurveTo(oW * 0.5 + Math.cos(a) * len * 0.5, oH * 0.64 + Math.sin(a) * len * 0.45, x1, y1)
    oc.stroke()
    oc.save()
    oc.translate(x1, y1)
    oc.rotate(a)
    const lg = oc.createLinearGradient(-28, 0, 28, 0)
    lg.addColorStop(0, '#26341c')
    lg.addColorStop(0.6, i % 3 === 0 ? '#4e6338' : '#657a48')
    lg.addColorStop(1, '#849862')
    oc.fillStyle = lg
    oc.beginPath()
    oc.ellipse(0, 0, 25 + oRng() * 16, 10 + oRng() * 6, 0, 0, Math.PI * 2)
    oc.fill()
    oc.restore()
  }

  // Painterly Baroque roses, blush peonies, ivory gardenias & fallen blooms on the lower plinth!
  const paintOilRose = (cx: number, cy: number, r: number, cDeep: string, cMid: string, cLight: string) => {
    for (let ring = 0; ring < 4; ring++) {
      const cnt = 6 + (3 - ring) * 2
      const rr = r * (1 - ring * 0.21)
      for (let k = 0; k < cnt; k++) {
        const a = (k / cnt) * Math.PI * 2 + ring * 0.7 + (oRng() - 0.5) * 0.25
        const px = cx + Math.cos(a) * rr * 0.35
        const py = cy + Math.sin(a) * rr * 0.35
        const g = oc.createRadialGradient(cx, cy, 2, px, py, rr * 0.75)
        g.addColorStop(0, cDeep)
        g.addColorStop(0.58, cMid)
        g.addColorStop(1, cLight)
        oc.fillStyle = g
        oc.beginPath()
        oc.ellipse(px, py, rr * 0.56, rr * 0.42, a + Math.PI * 0.5, 0, Math.PI * 2)
        oc.fill()
      }
    }
  }
  paintOilRose(oW * 0.42, oH * 0.42, 62, '#480812', '#98182a', '#da727c')
  paintOilRose(oW * 0.62, oH * 0.48, 56, '#ae825e', '#e6d2b6', '#fcf4e6')
  paintOilRose(oW * 0.32, oH * 0.56, 48, '#8a4414', '#d28430', '#f4c86e')
  paintOilRose(oW * 0.52, oH * 0.28, 50, '#722634', '#c26472', '#f0bec6')
  paintOilRose(oW * 0.70, oH * 0.36, 42, '#540c18', '#a22234', '#e27e88')
  paintOilRose(oW * 0.50, oH * 0.57, 46, '#a67c56', '#e2ccb0', '#faf0e0')
  paintOilRose(oW * 0.28, oH * 0.36, 38, '#824216', '#c87e2c', '#f0c268')
  paintOilRose(oW * 0.68, oH * 0.62, 42, '#5e1422', '#b03446', '#e6949e')
  // Cascading blooms & golden peaches resting right on the marble ledge (visible right behind the lamp!)
  paintOilRose(oW * 0.24, oH * 0.80, 38, '#540a16', '#9e1e30', '#de7a84')
  paintOilRose(oW * 0.76, oH * 0.81, 36, '#a47852', '#e0cab0', '#faf0e2')
  paintOilRose(oW * 0.34, oH * 0.86, 26, '#884214', '#ce822e', '#f2c46c')
  // Dark purple Concord grape cluster draping over the right marble plinth edge
  for (let g = 0; g < 16; g++) {
    const gx = oW * 0.66 + (oRng() - 0.5) * 68
    const gy = oH * 0.83 + (oRng() - 0.3) * 44
    const gg = oc.createRadialGradient(gx - 3, gy - 3, 1, gx, gy, 11)
    gg.addColorStop(0, '#8e6292')
    gg.addColorStop(0.5, '#3c1e44')
    gg.addColorStop(1, '#180a1c')
    oc.fillStyle = gg
    oc.beginPath()
    oc.arc(gx, gy, 9 + oRng() * 3, 0, Math.PI * 2)
    oc.fill()
  }

  // Painterly fine canvas linen texture & antique oil varnish glaze
  oc.fillStyle = 'rgba(210, 168, 96, 0.06)'
  oc.fillRect(0, 0, oW, oH)
  for (let y = 0; y < oH; y += 4) {
    oc.fillStyle = y % 8 === 0 ? 'rgba(255,245,220,0.025)' : 'rgba(12,8,4,0.03)'
    oc.fillRect(0, y, oW, 1.5)
  }
  const oilPaintingColor = makeTex(oC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  // --- 7. SUNLIT PARISIAN HAUSSMANN AVENUE WINDOW VISTA (1024x768) ---
  const vW = 1024
  const vH = 768
  const vC = document.createElement('canvas')
  vC.width = vW
  vC.height = vH
  const vc = vC.getContext('2d')!
  const vRng = createRng(9907)

  // Golden Parisian morning sky
  const sky = vc.createLinearGradient(0, 0, 0, vH * 0.68)
  sky.addColorStop(0, '#6e9ec8')
  sky.addColorStop(0.42, '#b4d2e4')
  sky.addColorStop(0.76, '#f2e4ca')
  sky.addColorStop(1, '#f8e6c2')
  vc.fillStyle = sky
  vc.fillRect(0, 0, vW, vH)

  // Warm sun glow right-of-center
  const sun = vc.createRadialGradient(vW * 0.68, vH * 0.24, 12, vW * 0.68, vH * 0.24, vW * 0.42)
  sun.addColorStop(0, 'rgba(255, 252, 236, 0.96)')
  sun.addColorStop(0.35, 'rgba(255, 236, 196, 0.45)')
  sun.addColorStop(1, 'rgba(255, 230, 185, 0)')
  vc.fillStyle = sun
  vc.fillRect(0, 0, vW, vH)

  // Soft painterly European morning clouds
  for (let i = 0; i < 11; i++) {
    const cx = vRng() * vW
    const cy = vH * (0.08 + vRng() * 0.24)
    const rx = vW * (0.10 + vRng() * 0.14)
    const ry = vH * (0.028 + vRng() * 0.03)
    const cg = vc.createRadialGradient(cx, cy, 4, cx, cy, rx)
    cg.addColorStop(0, 'rgba(255, 252, 246, 0.64)')
    cg.addColorStop(1, 'rgba(255, 252, 246, 0)')
    vc.fillStyle = cg
    vc.beginPath()
    vc.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    vc.fill()
  }

  // Distant Parisian classical dome (Panthéon / Invalides silhouette in soft morning mist)
  vc.fillStyle = '#c4bfba'
  vc.beginPath()
  vc.arc(vW * 0.56, vH * 0.42, 46, Math.PI, 0)
  vc.fill()
  vc.fillRect(vW * 0.555, vH * 0.30, 10, 46)

  // Classic Cream-Limestone Haussmann Apartment Facades across the avenue!
  const drawHaussmannBlock = (x0: number, w: number, topY: number, tone: string, roofTone: string) => {
    // Zinc-slate mansard roof
    vc.fillStyle = roofTone
    vc.beginPath()
    vc.moveTo(x0 + 18, topY - 82)
    vc.lineTo(x0 + w - 18, topY - 82)
    vc.lineTo(x0 + w, topY)
    vc.lineTo(x0, topY)
    vc.closePath()
    vc.fill()

    // Chimneys & mansard dormer windows
    for (let d = 0; d < 4; d++) {
      const dx = x0 + 32 + (d / 3) * (w - 86)
      vc.fillStyle = '#dad0bc'
      vc.fillRect(dx, topY - 62, 28, 44)
      vc.fillStyle = '#4f5e6e'
      vc.fillRect(dx + 5, topY - 54, 18, 30)
    }

    // Main Parisian cream limestone facade
    vc.fillStyle = tone
    vc.fillRect(x0, topY, w, vH - topY)

    // Horizontal stone string-course cornices & continuous wrought-iron 5th-floor balcony
    for (const fy of [topY + 12, topY + 112, topY + 220, topY + 328]) {
      vc.fillStyle = 'rgba(130, 114, 92, 0.42)'
      vc.fillRect(x0, fy, w, 7)
      vc.fillStyle = 'rgba(255, 250, 238, 0.55)'
      vc.fillRect(x0, fy - 4, w, 4)
    }

    // Tall French shuttered windows with wrought-iron Juliette balconies
    const colsW = Math.max(3, Math.floor(w / 72))
    for (let r = 0; r < 3; r++) {
      const wy = topY + 28 + r * 108
      for (let c = 0; c < colsW; c++) {
        const wx = x0 + 24 + c * ((w - 48) / colsW)
        // Window recess & warm morning glass reflection
        vc.fillStyle = '#3c4856'
        vc.fillRect(wx, wy, 36, 72)
        vc.fillStyle = 'rgba(235, 224, 198, 0.28)'
        vc.fillRect(wx + 3, wy + 3, 14, 30)
        // Cream French window mullions
        vc.fillStyle = '#ece3d2'
        vc.fillRect(wx + 17, wy, 2.5, 72)
        vc.fillRect(wx, wy + 24, 36, 2)
        vc.fillRect(wx, wy + 48, 36, 2)
        // Dark wrought-iron Juliette balcony rail
        vc.fillStyle = '#25282c'
        vc.fillRect(wx - 4, wy + 52, 44, 2.5)
        vc.fillRect(wx - 4, wy + 70, 44, 3)
        for (let b = 0; b <= 6; b++) {
          vc.fillRect(wx - 2 + b * 6.5, wy + 52, 1.8, 19)
        }
      }
    }
  }

  drawHaussmannBlock(0, 390, 275, '#e8dcc6', '#5a6672')
  drawHaussmannBlock(395, 260, 310, '#dfd2ba', '#505c68')
  drawHaussmannBlock(660, 364, 262, '#ece0ca', '#5f6b77')

  // Sunlit green Parisian boulevard chestnut tree canopies across lower foreground!
  for (let t = 0; t < 24; t++) {
    const tx = (t / 23) * vW + (vRng() - 0.5) * 40
    const ty = vH * (0.76 + (t % 3) * 0.06)
    const tr = 62 + vRng() * 58
    const tg = vc.createRadialGradient(tx - tr * 0.25, ty - tr * 0.25, 8, tx, ty, tr)
    tg.addColorStop(0, t % 2 === 0 ? '#789854' : '#8aa660')
    tg.addColorStop(0.6, '#4d6c38')
    tg.addColorStop(1, '#2d4422')
    vc.fillStyle = tg
    vc.beginPath()
    vc.arc(tx, ty, tr, 0, Math.PI * 2)
    vc.fill()
  }

  // Warm atmospheric morning haze uniting the avenue softly
  const haze = vc.createLinearGradient(0, vH * 0.22, 0, vH)
  haze.addColorStop(0, 'rgba(255, 244, 220, 0.14)')
  haze.addColorStop(0.55, 'rgba(255, 238, 206, 0.12)')
  haze.addColorStop(1, 'rgba(220, 204, 178, 0.06)')
  vc.fillStyle = haze
  vc.fillRect(0, 0, vW, vH)

  const parisVistaColor = makeTex(vC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  // --- 8. PARISIAN PALACE COFFERED CEILING FRESCO & STUCCO RELIEF (512x512) ---
  const cfW = 512
  const cfC = document.createElement('canvas')
  cfC.width = cfW
  cfC.height = cfW
  const cfc = cfC.getContext('2d')!
  const cfG = cfc.createRadialGradient(256, 256, 24, 256, 256, 330)
  cfG.addColorStop(0, '#f4ede0')
  cfG.addColorStop(0.45, '#efe7d8')
  cfG.addColorStop(0.82, '#e6dcc9')
  cfG.addColorStop(1, '#dad0bc')
  cfc.fillStyle = cfG
  cfc.fillRect(0, 0, cfW, cfW)
  // Soft classical ceiling fresco pearl-blue sky wash inside central medallion bay
  const skyWash = cfc.createRadialGradient(256, 256, 18, 256, 256, 152)
  skyWash.addColorStop(0, 'rgba(218, 226, 232, 0.55)')
  skyWash.addColorStop(0.65, 'rgba(232, 224, 212, 0.35)')
  skyWash.addColorStop(1, 'rgba(232, 224, 212, 0)')
  cfc.fillStyle = skyWash
  cfc.beginPath()
  cfc.arc(256, 256, 152, 0, Math.PI * 2)
  cfc.fill()
  // Delicate antique-gold double border lines & classical frieze rings
  cfc.strokeStyle = 'rgba(184, 146, 74, 0.55)'
  cfc.lineWidth = 4
  cfc.strokeRect(24, 24, cfW - 48, cfW - 48)
  cfc.lineWidth = 1.6
  cfc.strokeRect(36, 36, cfW - 72, cfW - 72)
  cfc.beginPath()
  cfc.arc(256, 256, 162, 0, Math.PI * 2)
  cfc.stroke()
  cfc.strokeStyle = 'rgba(176, 138, 68, 0.38)'
  cfc.lineWidth = 3
  cfc.beginPath()
  cfc.arc(256, 256, 146, 0, Math.PI * 2)
  cfc.stroke()
  // Corner Baroque gilt arabesque fan flourishes
  for (const [cx, cy, ang] of [
    [54, 54, Math.PI * 0.25],
    [cfW - 54, 54, Math.PI * 0.75],
    [cfW - 54, cfW - 54, -Math.PI * 0.75],
    [54, cfW - 54, -Math.PI * 0.25],
  ]) {
    cfc.save()
    cfc.translate(cx, cy)
    cfc.rotate(ang)
    cfc.strokeStyle = 'rgba(176, 138, 68, 0.52)'
    cfc.lineWidth = 2.2
    for (let s = -2; s <= 2; s++) {
      cfc.beginPath()
      cfc.moveTo(0, 0)
      cfc.quadraticCurveTo(22, s * 10, 44, s * 18)
      cfc.stroke()
    }
    cfc.restore()
  }
  const ceilingFrescoColor = makeTex(cfC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  // --- 9. DIAMOND-TUFTED VELVET CUSHION NORMAL MAP (256x256) ---
  const tvN = 256
  const tvC = document.createElement('canvas')
  tvC.width = tvN
  tvC.height = tvN
  const tvc = tvC.getContext('2d', { willReadFrequently: true })!
  const tvImg = tvc.createImageData(tvN, tvN)
  const cells = 4
  for (let y = 0; y < tvN; y++) {
    for (let x = 0; x < tvN; x++) {
      const u = (x / tvN) * cells
      const v = (y / tvN) * cells
      // Rotate 45 deg for classic French diamond capitonné tufting
      const du = (u + v) * 0.5
      const dv = (u - v + cells) * 0.5
      const fu = du - Math.floor(du) - 0.5
      const fv = dv - Math.floor(dv) - 0.5
      const d = Math.hypot(fu, fv)
      // Puffed diamond pillow with pinched crease channels and deep dimple at tuft button
      const puff = Math.max(0, 1 - Math.pow(d * 1.65, 2.2))
      const crease = Math.min(Math.abs(fu), Math.abs(fv))
      const pinch = Math.min(1, crease * 6.5)
      const hVal = Math.round(Math.max(0, Math.min(255, (0.28 + 0.72 * puff * (0.65 + 0.35 * pinch)) * 255)))
      const idx = (y * tvN + x) * 4
      tvImg.data[idx] = hVal
      tvImg.data[idx + 1] = hVal
      tvImg.data[idx + 2] = hVal
      tvImg.data[idx + 3] = 255
    }
  }
  tvc.putImageData(tvImg, 0, 0)
  const tuftedVelvetNormal = heightToNormal(tvC, 2.4, true, 256)
  tuftedVelvetNormal.repeat.set(1.6, 1.8)

  // --- 10. ANTIQUE BEVELED MERCURY-SILVERED MIRROR OVERLAY (512x512 RGBA) ---
  const mpN = 512
  const mpC = document.createElement('canvas')
  mpC.width = mpN
  mpC.height = mpN
  const mpc = mpC.getContext('2d')!
  mpc.clearRect(0, 0, mpN, mpN)
  // Soft warm antique mercury-silver edge foxing vignette
  const edgeGrad = mpc.createRadialGradient(256, 256, 175, 256, 256, 265)
  edgeGrad.addColorStop(0, 'rgba(180, 165, 138, 0.0)')
  edgeGrad.addColorStop(0.75, 'rgba(128, 110, 82, 0.06)')
  edgeGrad.addColorStop(1, 'rgba(62, 50, 34, 0.32)')
  mpc.fillStyle = edgeGrad
  mpc.fillRect(0, 0, mpN, mpN)
  // Subtle diagonal glass specular reflection streak
  const diag = mpc.createLinearGradient(40, 20, 440, 480)
  diag.addColorStop(0, 'rgba(255,250,240,0.0)')
  diag.addColorStop(0.42, 'rgba(255,250,240,0.06)')
  diag.addColorStop(0.5, 'rgba(255,252,244,0.11)')
  diag.addColorStop(0.58, 'rgba(255,250,240,0.0)')
  mpc.fillStyle = diag
  mpc.fillRect(0, 0, mpN, mpN)
  // Crisp bright beveled edge line inset 18px from perimeter
  mpc.strokeStyle = 'rgba(255, 248, 232, 0.34)'
  mpc.lineWidth = 3.5
  mpc.strokeRect(18, 18, mpN - 36, mpN - 36)
  const mirrorBevelOverlay = makeTex(mpC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  // --- 11. GLOWING CHARRED OAK LOG EMBER FISSURES (256x256) ---
  const clN = 256
  const clC = document.createElement('canvas')
  clC.width = clN
  clC.height = clN
  const clc = clC.getContext('2d')!
  clc.fillStyle = '#070403'
  clc.fillRect(0, 0, clN, clN)
  const clRng = createRng(7711)
  // Hot glowing glowing bark cracks on lower half of split oak logs
  for (let i = 0; i < 65; i++) {
    const x = clRng() * clN
    const y = clN * (0.25 + clRng() * 0.75)
    const len = 18 + clRng() * 52
    const g = clc.createLinearGradient(x, y, x + len, y + 6)
    g.addColorStop(0, 'rgba(255, 70, 8, 0)')
    g.addColorStop(0.5, i % 3 === 0 ? 'rgba(255, 195, 55, 0.95)' : 'rgba(255, 92, 16, 0.85)')
    g.addColorStop(1, 'rgba(255, 60, 6, 0)')
    clc.strokeStyle = g
    clc.lineWidth = 1.5 + clRng() * 3.2
    clc.beginPath()
    clc.moveTo(x, y)
    clc.quadraticCurveTo(x + len * 0.5, y + (clRng() - 0.5) * 14, x + len, y + (clRng() - 0.5) * 8)
    clc.stroke()
  }
  const charredLogEmissive = makeTex(clC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)

  all.push(
    parquetColor,
    parquetNormal,
    parquetRough,
    plasterColor,
    plasterNormal,
    carraraColor,
    verdeMarbleColor,
    walnutColor,
    walnutNormal,
    rugColor,
    rugNormal,
    oilPaintingColor,
    parisVistaColor,
    ceilingFrescoColor,
    tuftedVelvetNormal,
    mirrorBevelOverlay,
    charredLogEmissive
  )

  return {
    parquetColor,
    parquetNormal,
    parquetRough,
    plasterColor,
    plasterNormal,
    carraraColor,
    verdeMarbleColor,
    walnutColor,
    walnutNormal,
    rugColor,
    rugNormal,
    oilPaintingColor,
    parisVistaColor,
    ceilingFrescoColor,
    tuftedVelvetNormal,
    mirrorBevelOverlay,
    charredLogEmissive,
    dispose: () => {
      for (const t of all) t.dispose()
    },
  }
}
