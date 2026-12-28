import * as THREE from 'three'

export function createRng(seed: number): () => number {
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

export function periodicValueNoise2D(
  u: number,
  v: number,
  px: number,
  py: number,
  seed: number
): number {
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

export function periodicFbm2D(
  u: number,
  v: number,
  px: number,
  py: number,
  octaves: number,
  seed: number
): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let fx = px
  let fy = py
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicValueNoise2D(u, v, fx, fy, seed + o * 97)
    norm += amp
    amp *= 0.5
    fx <<= 1
    fy <<= 1
  }
  return sum / norm
}

export function createCanvasTexture(
  canvas: HTMLCanvasElement,
  isSRGB: boolean,
  wrapS: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.wrapS = wrapS
  tex.wrapT = wrapT
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Fast, zero-closure Sobel height-to-normal converter with automatic max-dimension
 * downsampling so normal generation stays under ~2 ms per surface without losing surface shading.
 */
export function heightCanvasToNormalTexture(
  canvas: HTMLCanvasElement,
  strength = 1.6,
  wrapX = false,
  wrapY = false,
  maxDim = 256
): THREE.DataTexture {
  let srcCanvas = canvas
  let w = canvas.width
  let h = canvas.height
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h)
    w = Math.max(16, Math.round(w * scale))
    h = Math.max(16, Math.round(h * scale))
    const tmp = document.createElement('canvas')
    tmp.width = w
    tmp.height = h
    const tctx = tmp.getContext('2d', { willReadFrequently: true })!
    tctx.drawImage(canvas, 0, 0, w, h)
    srcCanvas = tmp
  }

  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true })!
  const src = ctx.getImageData(0, 0, w, h).data
  const out = new Uint8Array(w * h * 4)
  const k = strength / 255
  const wm1 = w - 1
  const hm1 = h - 1

  for (let y = 0; y < h; y++) {
    const ym = y === 0 ? (wrapY ? hm1 : 0) : y - 1
    const yp = y === hm1 ? (wrapY ? 0 : hm1) : y + 1
    const rowM = ym * w
    const row0 = y * w
    const rowP = yp * w

    for (let x = 0; x < w; x++) {
      const xm = x === 0 ? (wrapX ? wm1 : 0) : x - 1
      const xp = x === wm1 ? (wrapX ? 0 : wm1) : x + 1

      const tl = src[(rowM + xm) << 2]
      const t = src[(rowM + x) << 2]
      const tr = src[(rowM + xp) << 2]
      const l = src[(row0 + xm) << 2]
      const r = src[(row0 + xp) << 2]
      const bl = src[(rowP + xm) << 2]
      const b = src[(rowP + x) << 2]
      const br = src[(rowP + xp) << 2]

      const dx = (tr + (r << 1) + br - (tl + (l << 1) + bl)) * k
      const dy = (bl + (b << 1) + br - (tl + (t << 1) + tr)) * k
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1)

      const idx = (row0 + x) << 2
      out[idx] = ((-dx * invLen * 0.5 + 0.5) * 255 + 0.5) | 0
      out[idx + 1] = ((dy * invLen * 0.5 + 0.5) * 255 + 0.5) | 0
      out[idx + 2] = ((invLen * 0.5 + 0.5) * 255 + 0.5) | 0
      out[idx + 3] = 255
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat)
  tex.colorSpace = THREE.NoColorSpace
  tex.wrapS = wrapX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  tex.wrapT = wrapY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  tex.flipY = true
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
