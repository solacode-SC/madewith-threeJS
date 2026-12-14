import * as THREE from 'three'

export interface PlanetTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap?: THREE.CanvasTexture
  cloudsMap?: THREE.CanvasTexture
  ringMap?: THREE.CanvasTexture
}

// Deterministic seeded PRNG for reproducible high-detail planetary terrain
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Fast 2D periodic value noise (wraps horizontally on X for seamless sphere UVs)
function createPeriodicNoise(seed: number, gridW: number, gridH: number) {
  const rand = mulberry32(seed)
  const table = new Float32Array(gridW * gridH)
  for (let i = 0; i < table.length; i++) table[i] = rand()

  const sample = (x: number, y: number) => {
    const gx = ((x % gridW) + gridW) % gridW
    const gy = Math.max(0, Math.min(gridH - 1.001, y))
    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const x1 = (x0 + 1) % gridW
    const y1 = Math.min(gridH - 1, y0 + 1)
    const fx = gx - x0
    const fy = gy - y0
    const ux = fx * fx * (3 - 2 * fx)
    const uy = fy * fy * (3 - 2 * fy)

    const v00 = table[y0 * gridW + x0]
    const v10 = table[y0 * gridW + x1]
    const v01 = table[y1 * gridW + x0]
    const v11 = table[y1 * gridW + x1]
    const a = v00 + (v10 - v00) * ux
    const b = v01 + (v11 - v01) * ux
    return a + (b - a) * uy
  }

  return (u: number, v: number, octaves = 5) => {
    let sum = 0
    let amp = 0.5
    let freq = 1
    let norm = 0
    for (let o = 0; o < octaves; o++) {
      sum += amp * sample(u * gridW * freq, v * gridH * freq)
      norm += amp
      amp *= 0.5
      freq *= 2
    }
    return sum / norm
  }
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

function buildEarthTextures(): PlanetTextureSet {
  const W = 1024
  const H = 512
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = W
  colorCanvas.height = H
  const cCtx = colorCanvas.getContext('2d')!
  const cImg = cCtx.createImageData(W, H)

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bCtx = bumpCanvas.getContext('2d')!
  const bImg = bCtx.createImageData(W, H)

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = W
  roughCanvas.height = H
  const rCtx = roughCanvas.getContext('2d')!
  const rImg = rCtx.createImageData(W, H)

  const contNoise = createPeriodicNoise(101, 10, 5)
  const detailNoise = createPeriodicNoise(202, 24, 12)
  const moistNoise = createPeriodicNoise(303, 14, 7)

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0 // 0 equator -> 1 poles
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      const n = contNoise(u, v, 5) * 0.72 + detailNoise(u, v, 4) * 0.28
      const moisture = moistNoise(u, v, 4)
      const iceCap = lat > 0.84 + (detailNoise(u, v, 3) - 0.5) * 0.08

      let r = 0
      let g = 0
      let b = 0
      let bump = 128
      let rough = 200

      if (iceCap) {
        r = 236
        g = 244
        b = 252
        bump = 165
        rough = 175
      } else if (n < 0.505) {
        // Ocean with coastal turquoise shelf and deep abyssal sapphire
        const depth = Math.max(0, Math.min(1, (0.505 - n) / 0.28))
        r = Math.round(28 * (1 - depth) + 7 * depth)
        g = Math.round(126 * (1 - depth) + 34 * depth)
        b = Math.round(196 * (1 - depth) + 108 * depth)
        bump = 112
        rough = 62 // Specular sunlit ocean glint
      } else {
        // Continents: beaches -> lush emerald forests -> golden deserts -> alpine peaks
        const elev = Math.min(1, (n - 0.505) / 0.36)
        if (elev < 0.06) {
          r = 198
          g = 186
          b = 142
          bump = 136
          rough = 215
        } else if (elev > 0.66) {
          // Snow-dusted mountain ranges
          const snow = Math.min(1, (elev - 0.66) / 0.25)
          r = Math.round(122 * (1 - snow) + 235 * snow)
          g = Math.round(112 * (1 - snow) + 238 * snow)
          b = Math.round(102 * (1 - snow) + 244 * snow)
          bump = Math.round(180 + elev * 75)
          rough = 230
        } else if (moisture < 0.42 && lat < 0.55) {
          // Sahara / arid ochre desert
          r = Math.round(188 + elev * 32)
          g = Math.round(154 + elev * 24)
          b = Math.round(102 + elev * 16)
          bump = Math.round(140 + elev * 50)
          rough = 235
        } else {
          // Lush temperate & tropical forests
          r = Math.round(34 + elev * 52)
          g = Math.round(108 + elev * 36 - lat * 26)
          b = Math.round(44 + elev * 22)
          bump = Math.round(145 + elev * 65)
          rough = 225
        }
      }

      cImg.data[idx] = r
      cImg.data[idx + 1] = g
      cImg.data[idx + 2] = b
      cImg.data[idx + 3] = 255

      bImg.data[idx] = bump
      bImg.data[idx + 1] = bump
      bImg.data[idx + 2] = bump
      bImg.data[idx + 3] = 255

      rImg.data[idx] = rough
      rImg.data[idx + 1] = rough
      rImg.data[idx + 2] = rough
      rImg.data[idx + 3] = 255
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)

  // Separate crisp swirling cloud layer
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = W
  cloudCanvas.height = H
  const clCtx = cloudCanvas.getContext('2d')!
  const clImg = clCtx.createImageData(W, H)
  const cloudNoise = createPeriodicNoise(404, 16, 8)
  const swirlNoise = createPeriodicNoise(505, 8, 4)

  for (let y = 0; y < H; y++) {
    const v = y / H
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4
      const warp = (swirlNoise(u, v, 3) - 0.5) * 0.14
      const cVal = cloudNoise(u + warp, v + warp * 0.4, 5)
      const alpha = Math.max(0, Math.min(1, (cVal - 0.49) / 0.24))
      clImg.data[idx] = 255
      clImg.data[idx + 1] = 255
      clImg.data[idx + 2] = 255
      clImg.data[idx + 3] = Math.round(alpha * 225)
    }
  }
  clCtx.putImageData(clImg, 0, 0)

  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false),
    roughnessMap: finalizeTexture(roughCanvas, false),
    cloudsMap: finalizeTexture(cloudCanvas, true),
  }
}

function buildGasGiantTextures(id: 'jupiter' | 'saturn' | 'uranus' | 'neptune'): PlanetTextureSet {
  const W = 1024
  const H = 512
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = W
  colorCanvas.height = H
  const cCtx = colorCanvas.getContext('2d')!
  const cImg = cCtx.createImageData(W, H)

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bCtx = bumpCanvas.getContext('2d')!
  const bImg = bCtx.createImageData(W, H)

  const turb = createPeriodicNoise(id === 'jupiter' ? 701 : id === 'saturn' ? 702 : id === 'uranus' ? 703 : 704, 18, 10)
  const fine = createPeriodicNoise(id === 'jupiter' ? 801 : 802, 36, 18)

  const palette: [number, number, number][] =
    id === 'jupiter'
      ? [
          [238, 224, 198],
          [194, 128, 76],
          [228, 200, 156],
          [158, 76, 46],
          [214, 184, 146],
          [132, 108, 96],
        ]
      : id === 'saturn'
        ? [
            [242, 226, 184],
            [216, 190, 134],
            [232, 212, 166],
            [188, 160, 108],
            [224, 204, 154],
            [172, 154, 118],
          ]
        : id === 'uranus'
          ? [
              [174, 238, 245],
              [138, 222, 234],
              [158, 232, 240],
              [116, 206, 224],
            ]
          : [
              [48, 98, 232],
              [30, 62, 188],
              [78, 136, 250],
              [22, 46, 156],
            ]

  const bandFreq = id === 'jupiter' ? 13 : id === 'saturn' ? 11 : id === 'uranus' ? 4 : 7

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      const t1 = turb(u, v, 5)
      const t2 = fine(u + t1 * 0.08, v, 4)
      const shear = (t1 - 0.5) * (id === 'jupiter' ? 0.095 : id === 'saturn' ? 0.045 : 0.03)
      const bv = Math.max(0, Math.min(0.999, v + shear))

      const bandPos = bv * bandFreq + Math.sin(bv * Math.PI * bandFreq) * 0.25
      const bandIdx = Math.floor(bandPos) % palette.length
      const nextIdx = (bandIdx + 1) % palette.length
      const frac = bandPos - Math.floor(bandPos)
      const blend = frac * frac * (3 - 2 * frac)

      let r = palette[bandIdx][0] * (1 - blend) + palette[nextIdx][0] * blend
      let g = palette[bandIdx][1] * (1 - blend) + palette[nextIdx][1] * blend
      let b = palette[bandIdx][2] * (1 - blend) + palette[nextIdx][2] * blend

      // Subtle atmospheric eddies & polar darkening
      const eddy = (t2 - 0.5) * (id === 'jupiter' ? 32 : 18)
      const polarDark = 1.0 - Math.pow(lat, 3.0) * 0.28
      r = Math.max(0, Math.min(255, (r + eddy) * polarDark))
      g = Math.max(0, Math.min(255, (g + eddy) * polarDark))
      b = Math.max(0, Math.min(255, (b + eddy) * polarDark))

      // Jupiter's Great Red Spot
      if (id === 'jupiter') {
        const dx = (u - 0.62) / 0.068
        const dy = (v - 0.64) / 0.056
        const distSq = dx * dx + dy * dy
        if (distSq < 1.0) {
          const spot = Math.pow(1.0 - distSq, 0.7)
          const swirl = Math.sin(Math.sqrt(distSq) * 16.0 + Math.atan2(dy, dx) * 2.0) * 0.5 + 0.5
          r = r * (1 - spot) + (212 + swirl * 26) * spot
          g = g * (1 - spot) + (78 + swirl * 28) * spot
          b = b * (1 - spot) + (46 + swirl * 18) * spot
        }
      }

      // Neptune's Great Dark Spot & bright white methane cirrus streaks
      if (id === 'neptune') {
        const dx = (u - 0.38) / 0.055
        const dy = (v - 0.58) / 0.048
        const distSq = dx * dx + dy * dy
        if (distSq < 1.0) {
          const spot = Math.pow(1.0 - distSq, 0.8) * 0.72
          r *= 1 - spot * 0.55
          g *= 1 - spot * 0.55
          b *= 1 - spot * 0.35
        }
        if (t2 > 0.78 && lat < 0.65) {
          const wisp = (t2 - 0.78) / 0.22
          r = r * (1 - wisp) + 225 * wisp
          g = g * (1 - wisp) + 240 * wisp
          b = b * (1 - wisp) + 255 * wisp
        }
      }

      cImg.data[idx] = Math.round(r)
      cImg.data[idx + 1] = Math.round(g)
      cImg.data[idx + 2] = Math.round(b)
      cImg.data[idx + 3] = 255

      const bump = Math.round(118 + t2 * 36)
      bImg.data[idx] = bump
      bImg.data[idx + 1] = bump
      bImg.data[idx + 2] = bump
      bImg.data[idx + 3] = 255
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)

  let ringMap: THREE.CanvasTexture | undefined
  if (id === 'saturn' || id === 'uranus') {
    const rw = 512
    const rh = 16
    const ringCanvas = document.createElement('canvas')
    ringCanvas.width = rw
    ringCanvas.height = rh
    const rCtx = ringCanvas.getContext('2d')!
    const rand = mulberry32(id === 'saturn' ? 999 : 998)

    for (let x = 0; x < rw; x++) {
      const t = x / (rw - 1) // 0 inner edge -> 1 outer edge
      let alpha = 0
      let col = '#e8d4a6'

      if (id === 'saturn') {
        // C-ring (faint inner), B-ring (dense bright), Cassini Division (dark gap), A-ring, Encke gap
        if (t < 0.16) {
          alpha = 0.22 * (t / 0.16)
          col = '#bfa882'
        } else if (t < 0.56) {
          const ripple = 0.72 + 0.28 * Math.sin(t * 140) * rand()
          alpha = 0.88 * ripple
          col = t < 0.36 ? '#f2e0ba' : '#e2c58e'
        } else if (t < 0.64) {
          // Cassini Division
          alpha = 0.05
          col = '#665a44'
        } else if (t < 0.92) {
          const encke = Math.abs(t - 0.83) < 0.012 ? 0.08 : 1.0
          alpha = 0.66 * encke * (0.8 + 0.2 * Math.sin(t * 210))
          col = '#d9c094'
        } else {
          alpha = 0.32 * (1 - (t - 0.92) / 0.08)
          col = '#cbb58e'
        }
      } else {
        // Uranus delicate narrow icy rings
        alpha =
          (Math.abs(t - 0.28) < 0.04 || Math.abs(t - 0.55) < 0.03 || Math.abs(t - 0.82) < 0.05)
            ? 0.55
            : 0.08
        col = '#a8eef8'
      }

      rCtx.fillStyle = col
      rCtx.globalAlpha = Math.max(0, Math.min(1, alpha))
      rCtx.fillRect(x, 0, 1, rh)
    }
    ringMap = finalizeTexture(ringCanvas, true)
    ringMap.wrapS = THREE.ClampToEdgeWrapping
  }

  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false),
    ringMap,
  }
}

function buildRockyPlanetTextures(id: 'mercury' | 'venus' | 'mars'): PlanetTextureSet {
  const W = 1024
  const H = 512
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = W
  colorCanvas.height = H
  const cCtx = colorCanvas.getContext('2d')!
  const cImg = cCtx.createImageData(W, H)

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bCtx = bumpCanvas.getContext('2d')!
  const bImg = bCtx.createImageData(W, H)

  const baseNoise = createPeriodicNoise(id === 'mercury' ? 51 : id === 'venus' ? 52 : 53, 14, 7)
  const fineNoise = createPeriodicNoise(id === 'mercury' ? 61 : id === 'venus' ? 62 : 63, 32, 16)

  // Generate deterministic impact craters for Mercury & Mars
  const rand = mulberry32(id === 'mercury' ? 1234 : 5678)
  const craters: { u: number; v: number; r: number; depth: number }[] = []
  const craterCount = id === 'mercury' ? 140 : id === 'mars' ? 65 : 0
  for (let i = 0; i < craterCount; i++) {
    craters.push({
      u: rand(),
      v: 0.1 + rand() * 0.8,
      r: 0.008 + Math.pow(rand(), 2.2) * 0.042,
      depth: 0.5 + rand() * 0.5,
    })
  }

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      const n = baseNoise(u, v, 5) * 0.65 + fineNoise(u, v, 4) * 0.35

      let r = 150
      let g = 140
      let b = 130
      let bump = 128

      if (id === 'mercury') {
        const shade = 0.52 + n * 0.58
        r = 162 * shade
        g = 154 * shade
        b = 146 * shade
        bump = 110 + n * 70
      } else if (id === 'venus') {
        // Thick swirling sulfuric amber-cream atmosphere
        const swirl = baseNoise(u + n * 0.16, v, 5)
        const chevron = Math.sin((v - 0.5) * 14.0 + swirl * 5.0) * 0.5 + 0.5
        const t = swirl * 0.68 + chevron * 0.32
        r = 212 + t * 38
        g = 166 + t * 52
        b = 92 + t * 44
        bump = 122 + t * 18
      } else {
        // Mars: rust iron-oxide deserts, dark basalt plains, white polar frost caps
        if (lat > 0.88 + (n - 0.5) * 0.06) {
          r = 240
          g = 236
          b = 232
          bump = 175
        } else {
          const darkBasalt = n < 0.44 ? (0.44 - n) / 0.3 : 0
          r = 208 - darkBasalt * 78 + (n - 0.5) * 42
          g = 96 - darkBasalt * 42 + (n - 0.5) * 28
          b = 54 - darkBasalt * 22 + (n - 0.5) * 16
          bump = 105 + n * 95
        }
      }

      // Stamp crater depressions & raised bright rims
      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c]
        let du = Math.abs(u - cr.u)
        if (du > 0.5) du = 1.0 - du
        const dv = (v - cr.v) * 0.5
        const d = Math.sqrt(du * du + dv * dv)
        if (d < cr.r * 1.25) {
          const rn = d / cr.r
          if (rn < 0.85) {
            const bowl = (1 - (rn / 0.85) ** 2) * cr.depth
            r *= 1 - bowl * 0.22
            g *= 1 - bowl * 0.22
            b *= 1 - bowl * 0.22
            bump -= bowl * 55
          } else {
            const rim = Math.sin(((rn - 0.85) / 0.4) * Math.PI) * cr.depth
            r += rim * 26
            g += rim * 24
            b += rim * 20
            bump += rim * 38
          }
        }
      }

      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)))
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)))
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)))
      cImg.data[idx + 3] = 255

      const bc = Math.max(0, Math.min(255, Math.round(bump)))
      bImg.data[idx] = bc
      bImg.data[idx + 1] = bc
      bImg.data[idx + 2] = bc
      bImg.data[idx + 3] = 255
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)

  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false),
  }
}

export function buildAllPlanetTextures(): Record<string, PlanetTextureSet> {
  return {
    mercury: buildRockyPlanetTextures('mercury'),
    venus: buildRockyPlanetTextures('venus'),
    earth: buildEarthTextures(),
    mars: buildRockyPlanetTextures('mars'),
    jupiter: buildGasGiantTextures('jupiter'),
    saturn: buildGasGiantTextures('saturn'),
    uranus: buildGasGiantTextures('uranus'),
    neptune: buildGasGiantTextures('neptune'),
  }
}

export function buildMoonTexture(): THREE.CanvasTexture {
  const W = 256
  const H = 128
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(W, H)
  const noise = createPeriodicNoise(909, 12, 6)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4
      const n = noise(x / W, y / H, 4)
      const v = Math.round(135 + n * 85)
      img.data[idx] = v
      img.data[idx + 1] = v - 2
      img.data[idx + 2] = v - 6
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return finalizeTexture(canvas, true)
}
