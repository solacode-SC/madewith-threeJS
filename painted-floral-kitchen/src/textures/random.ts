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
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function periodicValueNoise2D(
  u: number,
  v: number,
  px: number,
  py: number,
  seed: number
): number {
  const x = (((u % 1) + 1) % 1) * px
  const y = (((v % 1) + 1) % 1) * py
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const x1 = (x0 + 1) % px
  const y1 = (y0 + 1) % py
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
    fx *= 2
    fy *= 2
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

export function heightCanvasToNormalTexture(
  canvas: HTMLCanvasElement,
  strength = 1.6,
  wrapX = false,
  wrapY = false
): THREE.DataTexture {
  const w = canvas.width
  const h = canvas.height
  const ctx = canvas.getContext('2d')!
  const src = ctx.getImageData(0, 0, w, h).data
  const out = new Uint8Array(w * h * 4)

  const sample = (x: number, y: number): number => {
    const sx = wrapX ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x))
    const sy = wrapY ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y))
    return src[(sy * w + sx) * 4] / 255
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1)
      const t = sample(x, y - 1)
      const tr = sample(x + 1, y - 1)
      const l = sample(x - 1, y)
      const r = sample(x + 1, y)
      const bl = sample(x - 1, y + 1)
      const b = sample(x, y + 1)
      const br = sample(x + 1, y + 1)

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength
      const dz = 1.0
      const invLen = 1 / Math.hypot(dx, dy, dz)

      const idx = (y * w + x) * 4
      out[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255)
      out[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255)
      out[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255)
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
