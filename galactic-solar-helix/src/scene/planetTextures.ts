import * as THREE from 'three'

export interface PlanetTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap?: THREE.CanvasTexture
  cloudsMap?: THREE.CanvasTexture
  nightMap?: THREE.CanvasTexture
  ringMap?: THREE.CanvasTexture
}

export interface MoonTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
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

// Fast 2D periodic value noise (wraps seamlessly on longitude u ∈ [0,1])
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

    const row0 = y0 * gridW
    const row1 = y1 * gridW
    const v00 = table[row0 + x0]
    const v10 = table[row0 + x1]
    const v01 = table[row1 + x0]
    const v11 = table[row1 + x1]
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
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

function buildEarthTextures(): PlanetTextureSet {
  const W = 2048
  const H = 1024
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

  const nightCanvas = document.createElement('canvas')
  nightCanvas.width = 1024
  nightCanvas.height = 512
  const nCtx = nightCanvas.getContext('2d')!
  const nImg = nCtx.createImageData(1024, 512)

  const warpNoise = createPeriodicNoise(71, 8, 4)
  const contNoise = createPeriodicNoise(101, 10, 5)
  const ridgeNoise = createPeriodicNoise(151, 22, 11)
  const detailNoise = createPeriodicNoise(202, 32, 16)
  const moistNoise = createPeriodicNoise(303, 14, 7)
  const cityNoise = createPeriodicNoise(419, 44, 22)
  const cityFine = createPeriodicNoise(521, 96, 48)

  const seaLevel = 0.508

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0 // 0 equator -> 1 poles
    const polarBlend = Math.max(0, (lat - 0.78) / 0.22)

    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      // Domain-warped tectonic continental shelves
      const wu = (warpNoise(u, v, 3) - 0.5) * 0.085
      const wv = (warpNoise(u + 0.37, v, 3) - 0.5) * 0.055
      const baseCont = contNoise(u + wu, v + wv, 5)
      const fineDet = detailNoise(u, v, 4)
      const ridge = 1.0 - Math.abs(ridgeNoise(u + wu * 0.5, v + wv * 0.5, 4) * 2.0 - 1.0)
      const n = baseCont * 0.74 + fineDet * 0.26
      const moisture = moistNoise(u + wu * 0.4, v, 4)

      const iceCap = lat > 0.855 + (fineDet - 0.5) * 0.075

      let r = 0
      let g = 0
      let b = 0
      let bump = 112
      let rough = 215
      let cityLit = 0

      if (iceCap) {
        // Polar ice sheets (Antarctica / Greenland / Arctic pack ice)
        const shade = 0.92 + fineDet * 0.08
        r = Math.round(232 * shade)
        g = Math.round(240 * shade)
        b = Math.round(250 * shade)
        bump = Math.round(148 + fineDet * 28)
        rough = 165
      } else if (n < seaLevel) {
        // Bathymetric ocean: glowing turquoise coastal shelf -> deep cobalt -> abyssal trench
        const depth = Math.max(0, Math.min(1, (seaLevel - n) / 0.24))
        const shelf = Math.exp(-depth * 7.5)
        const deepR = 6 + (1 - depth) * 16 + shelf * 22
        const deepG = 24 + (1 - depth) * 62 + shelf * 88
        const deepB = 68 + (1 - depth) * 96 + shelf * 66
        r = Math.round(deepR)
        g = Math.round(deepG)
        b = Math.round(deepB)
        bump = 108
        rough = 52 // Specular sunlit ocean reflection
      } else {
        // Continents with realistic biome gradation by elevation, latitude & moisture
        const elevRaw = Math.min(1, (n - seaLevel) / 0.34)
        const mountain = Math.pow(ridge, 2.8) * Math.max(0, elevRaw - 0.14) * 1.45
        const elev = Math.min(1, elevRaw + mountain * 0.55)

        if (elevRaw < 0.025) {
          // Coastal plains & golden beaches
          r = 166
          g = 158
          b = 116
          bump = 128
          rough = 210
        } else if (elev > 0.68) {
          // Alpine peaks & snow-capped Himalayan/Andean ridges
          const snow = Math.min(1, (elev - 0.68) / 0.22)
          r = Math.round(108 * (1 - snow) + 236 * snow)
          g = Math.round(100 * (1 - snow) + 240 * snow)
          b = Math.round(92 * (1 - snow) + 246 * snow)
          bump = Math.round(176 + elev * 78)
          rough = 225
        } else if (lat > 0.66) {
          // Sub-arctic boreal taiga & tundra
          const tundra = Math.min(1, (lat - 0.66) / 0.2)
          r = Math.round(52 * (1 - tundra) + 128 * tundra)
          g = Math.round(84 * (1 - tundra) + 132 * tundra)
          b = Math.round(50 * (1 - tundra) + 122 * tundra)
          bump = Math.round(142 + elev * 68)
          rough = 225
        } else if (moisture < 0.43 && lat > 0.12 && lat < 0.52) {
          // Arid desert belts (Sahara, Arabia, Outback ochre-terracotta)
          const arid = Math.min(1, (0.43 - moisture) / 0.22)
          r = Math.round(144 + arid * 56 + elev * 22)
          g = Math.round(126 + arid * 34 + elev * 16)
          b = Math.round(82 + arid * 16 + elev * 10)
          bump = Math.round(138 + elev * 58)
          rough = 240
        } else {
          // Lush temperate & tropical forests + grasslands
          const lush = Math.min(1, (moisture - 0.35) / 0.4)
          r = Math.round(28 + (1 - lush) * 58 + elev * 44)
          g = Math.round(82 + lush * 32 + elev * 28 - polarBlend * 18)
          b = Math.round(32 + (1 - lush) * 24 + elev * 18)
          bump = Math.round(140 + elev * 75)
          rough = 228
        }

        // Compute realistic night-side city lights on coastal & lowland temperate continents
        if (lat < 0.64 && elevRaw < 0.38 && moisture > 0.34) {
          const coastBias = elevRaw < 0.14 ? 1.35 : 0.72
          const cMacro = cityNoise(u, v, 3)
          const cMicro = cityFine(u, v, 2)
          const cluster = cMacro * 0.62 + cMicro * 0.38
          if (cluster * coastBias > 0.68) {
            cityLit = Math.min(1, (cluster * coastBias - 0.68) / 0.26)
          }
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

      // Write downsampled 1024x512 golden city lights map
      if ((x & 1) === 0 && (y & 1) === 0) {
        const nIdx = ((y >> 1) * 1024 + (x >> 1)) * 4
        if (cityLit > 0.02) {
          const glow = Math.pow(cityLit, 1.35)
          nImg.data[nIdx] = Math.round(255 * glow)
          nImg.data[nIdx + 1] = Math.round(202 * glow)
          nImg.data[nIdx + 2] = Math.round(115 * glow)
          nImg.data[nIdx + 3] = 255
        } else {
          nImg.data[nIdx] = 0
          nImg.data[nIdx + 1] = 0
          nImg.data[nIdx + 2] = 0
          nImg.data[nIdx + 3] = 255
        }
      }
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)
  nCtx.putImageData(nImg, 0, 0)

  // Separate crisp 2048x1024 swirling synoptic cyclone cloud layer
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = W
  cloudCanvas.height = H
  const clCtx = cloudCanvas.getContext('2d')!
  const clImg = clCtx.createImageData(W, H)
  const cloudNoise = createPeriodicNoise(404, 18, 9)
  const cloudDetail = createPeriodicNoise(454, 42, 21)
  const swirlNoise = createPeriodicNoise(505, 10, 5)

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0
    // Equatorial ITCZ + mid-latitude storm tracks have denser cloud cover
    const beltBoost = 0.04 * Math.exp(-lat * lat * 28.0) + 0.03 * Math.exp(-Math.pow((lat - 0.52) / 0.18, 2.0))
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4
      const sw = swirlNoise(u, v, 3) - 0.5
      const warpU = u + sw * 0.16 + Math.sin(v * Math.PI * 6.0) * 0.025
      const warpV = v + sw * 0.055
      const cMacro = cloudNoise(warpU, warpV, 5)
      const cFine = cloudDetail(warpU * 1.15, warpV, 3)
      const cVal = cMacro * 0.72 + cFine * 0.28 + beltBoost
      const alpha = Math.max(0, Math.min(1, (cVal - 0.51) / 0.24))
      const bright = Math.round(240 + alpha * 15)
      clImg.data[idx] = bright
      clImg.data[idx + 1] = bright
      clImg.data[idx + 2] = Math.min(255, bright + 4)
      clImg.data[idx + 3] = Math.round(Math.pow(alpha, 1.15) * 235)
    }
  }
  clCtx.putImageData(clImg, 0, 0)

  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false),
    roughnessMap: finalizeTexture(roughCanvas, false),
    cloudsMap: finalizeTexture(cloudCanvas, true),
    nightMap: finalizeTexture(nightCanvas, true),
  }
}

function buildGasGiantTextures(id: 'jupiter' | 'saturn' | 'uranus' | 'neptune'): PlanetTextureSet {
  const W = id === 'jupiter' ? 2048 : id === 'saturn' ? 1536 : 1024
  const H = W / 2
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

  const turb = createPeriodicNoise(
    id === 'jupiter' ? 701 : id === 'saturn' ? 702 : id === 'uranus' ? 703 : 704,
    20,
    10
  )
  const fine = createPeriodicNoise(id === 'jupiter' ? 801 : 802, 44, 22)
  const festoon = createPeriodicNoise(851, 32, 16)

  // Authentic Cassini / Juno / Voyager spacecraft color palettes
  const palette: [number, number, number][] =
    id === 'jupiter'
      ? [
          [240, 230, 210], // Bright Equatorial Zone (cream-white ammonia)
          [184, 114, 68],  // North Equatorial Belt (rich rust-sienna)
          [228, 204, 168], // Tropical Zone
          [154, 84, 52],   // South Equatorial Belt (deep terracotta)
          [218, 194, 158], // South Tropical Zone
          [148, 122, 102], // Temperate Belt (slate-umber)
          [204, 184, 156], // High-lat Zone
          [116, 102, 92],  // Polar hood band
        ]
      : id === 'saturn'
        ? [
            [244, 232, 194], // Luminous cream equatorial band
            [222, 198, 148], // Butterscotch belt
            [236, 218, 174], // Pale gold zone
            [196, 170, 122], // Warm ochre belt
            [228, 210, 164], // Champagne zone
            [168, 156, 128], // Polar olive-slate
          ]
        : id === 'uranus'
          ? [
              [188, 238, 244],
              [158, 224, 234],
              [174, 232, 240],
              [136, 208, 222],
            ]
          : [
              [44, 96, 230],
              [26, 62, 188],
              [70, 132, 246],
              [20, 44, 154],
            ]

  const bandFreq = id === 'jupiter' ? 15 : id === 'saturn' ? 12 : id === 'uranus' ? 4 : 8

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0

    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      const t1 = turb(u, v, 5)
      const t2 = fine(u + t1 * 0.09, v, 4)
      const khWave =
        id === 'jupiter'
          ? Math.sin(u * Math.PI * 24.0 + v * 48.0 + t1 * 5.0) * 0.012 * (1.0 - lat * 0.7)
          : 0
      const shear =
        (t1 - 0.5) * (id === 'jupiter' ? 0.088 : id === 'saturn' ? 0.032 : 0.025) + khWave
      const bv = Math.max(0, Math.min(0.999, v + shear))

      const bandPos = bv * bandFreq + Math.sin(bv * Math.PI * bandFreq) * 0.22
      const bandIdx = Math.floor(bandPos) % palette.length
      const nextIdx = (bandIdx + 1) % palette.length
      const frac = bandPos - Math.floor(bandPos)
      const blend = frac * frac * (3 - 2 * frac)

      let r = palette[bandIdx][0] * (1 - blend) + palette[nextIdx][0] * blend
      let g = palette[bandIdx][1] * (1 - blend) + palette[nextIdx][1] * blend
      let b = palette[bandIdx][2] * (1 - blend) + palette[nextIdx][2] * blend

      const eddy = (t2 - 0.5) * (id === 'jupiter' ? 34 : id === 'saturn' ? 14 : 16)
      const polarDark = 1.0 - Math.pow(lat, 2.8) * (id === 'saturn' ? 0.36 : 0.28)
      r = (r + eddy) * polarDark
      g = (g + eddy) * polarDark
      b = (b + eddy) * polarDark

      if (id === 'jupiter') {
        // Blue-grey hot-spot festoons along the North Equatorial Belt edge
        if (Math.abs(v - 0.44) < 0.035) {
          const fest = festoon(u * 1.4, v, 3)
          if (fest > 0.64) {
            const f = Math.min(1, (fest - 0.64) / 0.22) * (1 - Math.abs(v - 0.44) / 0.035)
            r = r * (1 - f * 0.55) + 110 * f * 0.55
            g = g * (1 - f * 0.45) + 126 * f * 0.45
            b = b * (1 - f * 0.3) + 148 * f * 0.3
          }
        }

        // Jupiter's Great Red Spot (authentic southern tropical latitude ~22°S -> v ≈ 0.62)
        const dx = (u - 0.62) / 0.068
        const dy = (v - 0.62) / 0.052
        const distSq = dx * dx + dy * dy
        if (distSq < 1.38) {
          if (distSq >= 0.96) {
            // Pale creamy collar hollow around the Great Red Spot
            const collar = Math.exp(-Math.pow((Math.sqrt(distSq) - 1.1) / 0.18, 2.0)) * 0.52
            r = r * (1 - collar) + 242 * collar
            g = g * (1 - collar) + 226 * collar
            b = b * (1 - collar) + 202 * collar
          } else {
            const dist = Math.sqrt(distSq)
            const spot = Math.pow(1.0 - distSq / 0.96, 0.65)
            const ang = Math.atan2(dy, dx)
            const spiral = Math.sin(dist * 18.0 - ang * 2.0 + t2 * 3.0) * 0.5 + 0.5
            const eyeDark = Math.exp(-dist * dist * 6.0) * 0.24
            r = r * (1 - spot) + (206 + spiral * 32 - eyeDark * 30) * spot
            g = g * (1 - spot) + (74 + spiral * 34 - eyeDark * 25) * spot
            b = b * (1 - spot) + (44 + spiral * 20 - eyeDark * 15) * spot
          }
        }

        // White anticyclonic Oval BA south of the GRS
        const ox = (u - 0.44) / 0.025
        const oy = (v - 0.71) / 0.02
        const oDist = ox * ox + oy * oy
        if (oDist < 1.0) {
          const ov = Math.pow(1.0 - oDist, 0.75) * 0.75
          r = r * (1 - ov) + 244 * ov
          g = g * (1 - ov) + 232 * ov
          b = b * (1 - ov) + 214 * ov
        }
      }

      // Saturn's iconic North Polar Hexagon jet stream (v near 0.06..0.14)
      if (id === 'saturn' && v < 0.16) {
        const hexAngle = u * Math.PI * 2
        const hexRadius = 0.088 + 0.014 * Math.cos(hexAngle * 6.0)
        const hexEdge = Math.exp(-Math.pow((v - hexRadius) / 0.016, 2.0))
        const insideHex = v < hexRadius ? 1.0 : 0.0
        r = r * (1 - insideHex * 0.35) + 98 * insideHex * 0.35 - hexEdge * 32
        g = g * (1 - insideHex * 0.22) + 124 * insideHex * 0.22 - hexEdge * 22
        b = b * (1 - insideHex * 0.12) + 132 * insideHex * 0.12 - hexEdge * 10
      }

      // Uranus bright polar methane hood
      if (id === 'uranus' && lat > 0.65) {
        const hood = ((lat - 0.65) / 0.35) * 0.28
        r = r * (1 - hood) + 216 * hood
        g = g * (1 - hood) + 245 * hood
        b = b * (1 - hood) + 250 * hood
      }

      // Neptune's Great Dark Spot & supersonic bright methane cirrus streaks
      if (id === 'neptune') {
        const dx = (u - 0.38) / 0.056
        const dy = (v - 0.59) / 0.045
        const distSq = dx * dx + dy * dy
        if (distSq < 1.0) {
          const spot = Math.pow(1.0 - distSq, 0.75) * 0.78
          r *= 1 - spot * 0.58
          g *= 1 - spot * 0.58
          b *= 1 - spot * 0.36
        }
        // Bright white companion methane cloud along the southern edge of the Great Dark Spot
        const cx = (u - 0.39) / 0.065
        const cy = (v - 0.645) / 0.016
        const cDist = cx * cx + cy * cy
        if (cDist < 1.0) {
          const cw = (1.0 - cDist) * 0.78
          r = r * (1 - cw) + 225 * cw
          g = g * (1 - cw) + 240 * cw
          b = b * (1 - cw) + 255 * cw
        }
        if (t2 > 0.76 && lat < 0.68) {
          const wisp = (t2 - 0.76) / 0.24
          r = r * (1 - wisp * 0.85) + 228 * wisp * 0.85
          g = g * (1 - wisp * 0.85) + 242 * wisp * 0.85
          b = b * (1 - wisp * 0.85) + 255 * wisp * 0.85
        }
      }

      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)))
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)))
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)))
      cImg.data[idx + 3] = 255

      const bump = Math.round(118 + t2 * 34)
      bImg.data[idx] = bump
      bImg.data[idx + 1] = bump
      bImg.data[idx + 2] = bump
      bImg.data[idx + 3] = 255
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)

  // Ultra-high-resolution radial Cassini planetary ring texture (1024px)
  let ringMap: THREE.CanvasTexture | undefined
  if (id === 'saturn' || id === 'uranus') {
    const rw = 1024
    const rh = 16
    const ringCanvas = document.createElement('canvas')
    ringCanvas.width = rw
    ringCanvas.height = rh
    const rCtx = ringCanvas.getContext('2d')!
    const rand = mulberry32(id === 'saturn' ? 9991 : 9981)

    for (let x = 0; x < rw; x++) {
      const t = x / (rw - 1) // 0 inner edge -> 1 outer edge
      let alpha = 0
      let rr = 230
      let gg = 210
      let bb = 172

      if (id === 'saturn') {
        const fineRinglets =
          0.84 +
          0.1 * Math.sin(t * 280.0) +
          0.06 * Math.sin(t * 720.0 + rand() * 0.4)
        if (t < 0.04) {
          // D-ring (extremely faint inner)
          alpha = 0.06 * (t / 0.04)
          rr = 160
          gg = 148
          bb = 128
        } else if (t < 0.19) {
          // C-ring (translucent dusky crepe ring + Colombo Gap)
          const colombo = Math.abs(t - 0.11) < 0.006 ? 0.12 : 1.0
          alpha = (0.14 + 0.14 * ((t - 0.04) / 0.15)) * colombo * fineRinglets
          rr = 178
          gg = 162
          bb = 136
        } else if (t < 0.56) {
          // B-ring (brightest, densest icy ring with rich micro-ringlets)
          const bNorm = (t - 0.19) / 0.37
          alpha = (0.76 + 0.2 * Math.sin(bNorm * Math.PI)) * fineRinglets
          rr = Math.round(244 - bNorm * 14)
          gg = Math.round(228 - bNorm * 20)
          bb = Math.round(192 - bNorm * 24)
        } else if (t < 0.635) {
          // Cassini Division (iconic dark 4,800 km gap with faint inner Huygens ringlet)
          const huygens = Math.abs(t - 0.578) < 0.004 ? 0.22 : 0.03
          alpha = huygens
          rr = 95
          gg = 88
          bb = 76
        } else if (t < 0.915) {
          // A-ring with Encke Gap (t ≈ 0.842) and Keeler Gap (t ≈ 0.902)
          const encke = Math.abs(t - 0.842) < 0.01 ? 0.04 : 1.0
          const keeler = Math.abs(t - 0.902) < 0.004 ? 0.06 : 1.0
          alpha = 0.68 * encke * keeler * fineRinglets
          rr = 220
          gg = 202
          bb = 168
        } else if (t > 0.955 && t < 0.978) {
          // Narrow braided F-ring outside the Roche Division
          const fEnv = Math.sin(((t - 0.955) / 0.023) * Math.PI)
          alpha = 0.36 * fEnv
          rr = 228
          gg = 214
          bb = 186
        } else {
          alpha = 0.02
        }
      } else {
        // Uranus authentic dark-icy narrow rings (6, 5, 4, alpha, beta, eta, gamma, delta, epsilon)
        const rings = [0.16, 0.24, 0.31, 0.44, 0.52, 0.64, 0.72, 0.86]
        let hit = 0
        for (let ri = 0; ri < rings.length; ri++) {
          const w = ri === rings.length - 1 ? 0.032 : 0.014
          const d = Math.abs(t - rings[ri])
          if (d < w) {
            hit = Math.max(hit, (1 - d / w) * (ri === rings.length - 1 ? 0.62 : 0.34))
          }
        }
        alpha = hit + 0.03
        rr = 168
        gg = 224
        bb = 236
      }

      rCtx.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${Math.max(0, Math.min(1, alpha))})`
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
  const W = id === 'mars' ? 1536 : 1024
  const H = W / 2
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
  const fineNoise = createPeriodicNoise(id === 'mercury' ? 61 : id === 'venus' ? 62 : 63, 36, 18)
  const ridgeNoise = createPeriodicNoise(id === 'mars' ? 77 : 78, 22, 11)

  const rand = mulberry32(id === 'mercury' ? 12345 : 56789)
  const craters: { u: number; v: number; r: number; depth: number; rayed: boolean }[] = []
  const craterCount = id === 'mercury' ? 210 : id === 'mars' ? 85 : 0
  for (let i = 0; i < craterCount; i++) {
    const r = 0.006 + Math.pow(rand(), 2.35) * 0.044
    craters.push({
      u: rand(),
      v: 0.08 + rand() * 0.84,
      r,
      depth: 0.45 + rand() * 0.55,
      rayed: id === 'mercury' && r > 0.018 && rand() < 0.25,
    })
  }

  for (let y = 0; y < H; y++) {
    const v = y / H
    const lat = Math.abs(v - 0.5) * 2.0
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      const n = baseNoise(u, v, 5) * 0.64 + fineNoise(u, v, 4) * 0.36
      const ridge = 1.0 - Math.abs(ridgeNoise(u, v, 4) * 2.0 - 1.0)

      let r = 140
      let g = 135
      let b = 130
      let bump = 128

      if (id === 'mercury') {
        // Authentic dark charcoal-grey silicate regolith + Caloris basin bright plains
        const calorisD = Math.hypot((u - 0.34) * 1.4, v - 0.38)
        const caloris = calorisD < 0.14 ? (1 - calorisD / 0.14) * 0.22 : 0
        const shade = 0.46 + n * 0.54 + caloris
        r = 152 * shade
        g = 146 * shade
        b = 140 * shade
        bump = 104 + n * 78 + ridge * 18
      } else if (id === 'venus') {
        // Authentic Venusian Y-chevron super-rotating sulfuric acid clouds
        const swirl = baseNoise(u + n * 0.18, v, 5)
        const chevron =
          Math.sin((v - 0.5) * 16.0 + Math.abs(v - 0.5) * 10.0 + u * Math.PI * 2.0 + swirl * 4.5) *
            0.5 +
          0.5
        const polarCollar = Math.pow(lat, 3.2) * 0.22
        const t = swirl * 0.62 + chevron * 0.38
        r = 224 + t * 26 - polarCollar * 35
        g = 188 + t * 40 - polarCollar * 28
        b = 122 + t * 44 - polarCollar * 16
        bump = 124 + t * 14
      } else {
        // Mars: oxidized rust deserts, dark basaltic Syrtis Major & Acidalia, Valles Marineris rift, polar caps
        const northCap = v < 0.068 + (n - 0.5) * 0.032
        const southCap = v > 0.945 + (n - 0.5) * 0.025
        if (northCap || southCap) {
          r = 242
          g = 238
          b = 234
          bump = 178
        } else {
          const darkBasalt = n < 0.45 ? Math.min(1, (0.45 - n) / 0.26) : 0
          r = 204 - darkBasalt * 86 + (n - 0.5) * 44
          g = 104 - darkBasalt * 48 + (n - 0.5) * 28
          b = 62 - darkBasalt * 28 + (n - 0.5) * 18
          bump = 104 + n * 90 + ridge * 24

          // Iconic Valles Marineris equatorial mega-canyon scar (u ∈ 0.44..0.64, v ≈ 0.54)
          if (u > 0.43 && u < 0.65) {
            const cFrac = (u - 0.43) / 0.22
            const cCenterV = 0.54 + Math.sin(cFrac * Math.PI * 1.5) * 0.018
            const cWidth = 0.012 * Math.sin(cFrac * Math.PI)
            const dvC = Math.abs(v - cCenterV)
            if (dvC < cWidth) {
              const depth = (1 - dvC / cWidth) * 0.85
              r *= 1 - depth * 0.48
              g *= 1 - depth * 0.54
              b *= 1 - depth * 0.52
              bump -= depth * 85
            }
          }

          // Olympus Mons shield volcano dome (u ≈ 0.28, v ≈ 0.40)
          const omD = Math.hypot((u - 0.28) * 1.5, v - 0.4)
          if (omD < 0.055) {
            const dome = 1 - omD / 0.055
            r += dome * 28
            g += dome * 18
            b += dome * 12
            bump += dome * 70
          }
        }
      }

      // Stamp multi-scale impact craters & bright ejecta rays
      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c]
        let du = Math.abs(u - cr.u)
        if (du > 0.5) du = 1.0 - du
        const dv = (v - cr.v) * 0.5
        const d = Math.sqrt(du * du + dv * dv)
        const maxRange = cr.rayed ? cr.r * 3.4 : cr.r * 1.28
        if (d < maxRange) {
          const rn = d / cr.r
          if (rn < 0.84) {
            const bowl = (1 - (rn / 0.84) ** 2) * cr.depth
            r *= 1 - bowl * 0.24
            g *= 1 - bowl * 0.24
            b *= 1 - bowl * 0.24
            bump -= bowl * 62
          } else if (rn < 1.28) {
            const rim = Math.sin(((rn - 0.84) / 0.44) * Math.PI) * cr.depth
            r += rim * 30
            g += rim * 28
            b += rim * 25
            bump += rim * 42
          } else if (cr.rayed) {
            const ang = Math.atan2(v - cr.v, u - cr.u)
            const ray = Math.pow(0.5 + 0.5 * Math.sin(ang * 9.0 + c), 4.0)
            const fade = Math.max(0, 1 - (rn - 1.28) / 2.12)
            const ejecta = ray * fade * 26
            r += ejecta
            g += ejecta
            b += ejecta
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

export function buildMoonTexture(): MoonTextureSet {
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

  const mariaNoise = createPeriodicNoise(909, 8, 4)
  const regolithNoise = createPeriodicNoise(919, 28, 14)

  const rand = mulberry32(314159)
  const craters: { u: number; v: number; r: number; depth: number; rayed: boolean }[] = []
  for (let i = 0; i < 160; i++) {
    const r = 0.007 + Math.pow(rand(), 2.3) * 0.048
    craters.push({
      u: rand(),
      v: 0.1 + rand() * 0.8,
      r,
      depth: 0.5 + rand() * 0.5,
      rayed: r > 0.022 && rand() < 0.25,
    })
  }

  for (let y = 0; y < H; y++) {
    const v = y / H
    for (let x = 0; x < W; x++) {
      const u = x / W
      const idx = (y * W + x) * 4

      const m = mariaNoise(u, v, 4)
      const reg = regolithNoise(u, v, 4)
      // Dark lunar basaltic Maria vs brighter anorthositic highlands
      const isMaria = m < 0.47 ? Math.min(1, (0.47 - m) / 0.22) : 0
      let lum = 186 - isMaria * 78 + (reg - 0.5) * 44
      let bump = 132 - isMaria * 24 + (reg - 0.5) * 52

      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c]
        let du = Math.abs(u - cr.u)
        if (du > 0.5) du = 1.0 - du
        const dv = (v - cr.v) * 0.5
        const d = Math.sqrt(du * du + dv * dv)
        const maxR = cr.rayed ? cr.r * 3.6 : cr.r * 1.28
        if (d < maxR) {
          const rn = d / cr.r
          if (rn < 0.85) {
            const bowl = (1 - (rn / 0.85) ** 2) * cr.depth
            lum *= 1 - bowl * 0.22
            bump -= bowl * 56
          } else if (rn < 1.28) {
            const rim = Math.sin(((rn - 0.85) / 0.43) * Math.PI) * cr.depth
            lum += rim * 32
            bump += rim * 40
          } else if (cr.rayed) {
            const ang = Math.atan2(v - cr.v, u - cr.u)
            const ray = Math.pow(0.5 + 0.5 * Math.sin(ang * 11.0 + c), 4.0)
            const fade = Math.max(0, 1 - (rn - 1.28) / 2.32)
            lum += ray * fade * 38
          }
        }
      }

      const cVal = Math.max(35, Math.min(240, Math.round(lum)))
      cImg.data[idx] = cVal
      cImg.data[idx + 1] = Math.max(0, cVal - 2)
      cImg.data[idx + 2] = Math.max(0, cVal - 6)
      cImg.data[idx + 3] = 255

      const bVal = Math.max(0, Math.min(255, Math.round(bump)))
      bImg.data[idx] = bVal
      bImg.data[idx + 1] = bVal
      bImg.data[idx + 2] = bVal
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
