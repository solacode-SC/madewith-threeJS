import * as THREE from 'three'

/**
 * Mulberry32 deterministic seeded PRNG so every load is pixel-identical.
 */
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
  n = (n ^ (n >>> 13)) | 0
  n = Math.imul(n, 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

/**
 * Tileable 2D value noise with integer periods (periodX, periodY) so textures wrap with zero seam.
 */
export function periodicNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number
): number {
  const px = Math.max(1, Math.round(periodX))
  const py = Math.max(1, Math.round(periodY))
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = smooth(x - x0)
  const fy = smooth(y - y0)

  const ix0 = ((x0 % px) + px) % px
  const ix1 = (ix0 + 1) % px
  const iy0 = ((y0 % py) + py) % py
  const iy1 = (iy0 + 1) % py

  const a = hash2(ix0, iy0, seed)
  const b = hash2(ix1, iy0, seed)
  const c = hash2(ix0, iy1, seed)
  const d = hash2(ix1, iy1, seed)

  const ab = a + (b - a) * fx
  const cd = c + (d - c) * fx
  return ab + (cd - ab) * fy
}

export function periodicFbm2D(
  u: number,
  v: number,
  baseFreqX: number,
  baseFreqY: number,
  octaves: number,
  seed: number
): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let fx = baseFreqX
  let fy = baseFreqY
  for (let i = 0; i < octaves; i++) {
    sum += amp * periodicNoise2D(u * fx, v * fy, fx, fy, seed + i * 97)
    norm += amp
    amp *= 0.5
    fx *= 2
    fy *= 2
  }
  return norm > 0 ? sum / norm : 0.5
}

/**
 * Converts a greyscale height canvas into a tangent-space normal DataTexture (linear space).
 */
export function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  wrapX = true,
  wrapY = false
): THREE.DataTexture {
  const w = heightCanvas.width
  const h = heightCanvas.height
  const ctx = heightCanvas.getContext('2d')!
  const src = ctx.getImageData(0, 0, w, h).data
  const out = new Uint8Array(w * h * 4)

  const sample = (x: number, y: number): number => {
    const sx = wrapX ? ((x % w) + w) % w : Math.min(w - 1, Math.max(0, x))
    const sy = wrapY ? ((y % h) + h) % h : Math.min(h - 1, Math.max(0, y))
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
      const nx = -dx
      const ny = dy // OpenGL/Three.js +Y up tangent space
      const nz = 1.0
      const invLen = 1 / Math.hypot(nx, ny, nz)

      const idx = (y * w + x) * 4
      out[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255)
      out[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255)
      out[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255)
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
  tex.needsUpdate = true
  return tex
}

export function createCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  anisotropy = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.wrapS = wrapS
  tex.wrapT = wrapT
  tex.anisotropy = anisotropy
  tex.needsUpdate = true
  return tex
}
