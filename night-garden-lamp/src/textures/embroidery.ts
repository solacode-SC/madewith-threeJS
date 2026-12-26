import * as THREE from 'three'
import { createCanvasTexture, createRng, heightCanvasToNormalTexture } from './random'
import { generateSilkBaseCanvases } from './silk'

export interface ShadeTextureBundle {
  colorMap: THREE.CanvasTexture
  normalMap: THREE.DataTexture
  roughnessMap: THREE.CanvasTexture
  thicknessMap: THREE.CanvasTexture
  emissiveMap: THREE.CanvasTexture
  dispose: () => void
}

interface DrawTargets {
  color: CanvasRenderingContext2D
  height: CanvasRenderingContext2D
  rough: CanvasRenderingContext2D
  thick: CanvasRenderingContext2D
  size: number
  rng: () => number
}

/**
 * Helper that draws with horizontal periodic wrapping so motifs crossing u=0/1 never clip.
 */
function withWrapX(size: number, drawFn: (offsetX: number) => void): void {
  drawFn(0)
  drawFn(-size)
  drawFn(size)
}

/**
 * Draws a single directional satin embroidery stitch across colour, height, roughness & thickness maps.
 */
function drawStitch(
  t: DrawTargets,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  heightByte: number,
  roughByte: number,
  thickByte: number
): void {
  t.color.strokeStyle = color
  t.color.lineWidth = width
  t.color.lineCap = 'round'
  t.color.beginPath()
  t.color.moveTo(x1, y1)
  t.color.lineTo(x2, y2)
  t.color.stroke()

  const hStr = `rgb(${heightByte},${heightByte},${heightByte})`
  t.height.strokeStyle = hStr
  t.height.lineWidth = width * 1.05
  t.height.lineCap = 'round'
  t.height.beginPath()
  t.height.moveTo(x1, y1)
  t.height.lineTo(x2, y2)
  t.height.stroke()

  const rStr = `rgb(${roughByte},${roughByte},${roughByte})`
  t.rough.strokeStyle = rStr
  t.rough.lineWidth = width * 1.15
  t.rough.lineCap = 'round'
  t.rough.beginPath()
  t.rough.moveTo(x1, y1)
  t.rough.lineTo(x2, y2)
  t.rough.stroke()

  const kStr = `rgb(${thickByte},${thickByte},${thickByte})`
  t.thick.strokeStyle = kStr
  t.thick.lineWidth = width * 1.25
  t.thick.lineCap = 'round'
  t.thick.beginPath()
  t.thick.moveTo(x1, y1)
  t.thick.lineTo(x2, y2)
  t.thick.stroke()
}

/**
 * Fills an organic petal or feather with dozens of layered directional silk satin stitches
 * and outlines its edge in fine antique silver couching thread.
 */
function drawStitchedPetal(
  t: DrawTargets,
  cx: number,
  cy: number,
  angle: number,
  length: number,
  width: number,
  shades: [string, string, string],
  silverOutline: boolean,
  stitchDensity = 42
): void {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const px = -sin
  const py = cos
  const strokeW = Math.max(1.2, t.size * 0.0014)

  // Underlay padding stitches for dense backlit silhouette
  for (let i = 0; i < stitchDensity; i++) {
    const f = i / Math.max(1, stitchDensity - 1)
    const across = (f - 0.5) * 2 // -1..1
    const env = Math.sqrt(Math.max(0.02, 1 - across * across * 0.92))
    const lat = across * width * 0.5

    // Two overlapping directional stitch passes (base -> mid -> tip) for real long-and-short stitch texture
    const jitterA = (t.rng() - 0.5) * 0.14
    const len1 = length * (0.52 + jitterA) * (0.45 + 0.55 * env)
    const len2 = length * (0.94 + (t.rng() - 0.5) * 0.1) * (0.38 + 0.62 * env)

    const bx = cx + px * lat * 0.45
    const by = cy + py * lat * 0.45
    const mx = cx + cos * len1 + px * lat * 0.98
    const my = cy + sin * len1 + py * lat * 0.98
    const tx = cx + cos * len2 + px * lat * 0.42
    const ty = cy + sin * len2 + py * lat * 0.42

    // Base rich shadow shade
    drawStitch(t, bx, by, mx, my, strokeW * 1.15, shades[0], 195, 106, 52)
    // Mid-to-tip luminous silk thread shade
    const topShade = Math.abs(across) < 0.35 ? shades[2] : shades[1]
    drawStitch(t, mx * 0.72 + bx * 0.28, my * 0.72 + by * 0.28, tx, ty, strokeW, topShade, 224, 96, 46)
  }

  // Subtle central vein
  drawStitch(
    t,
    cx,
    cy,
    cx + cos * length * 0.78,
    cy + sin * length * 0.78,
    strokeW * 0.85,
    shades[2],
    236,
    88,
    40
  )

  // Gleaming antique silver metallic couching thread outline
  if (silverOutline) {
    const steps = 18
    for (const side of [-1, 1]) {
      let prevX = cx
      let prevY = cy
      for (let s = 1; s <= steps; s++) {
        const u = s / steps
        const arch = Math.sin(u * Math.PI) * width * 0.52 * side
        const nx = cx + cos * (u * length) + px * arch
        const ny = cy + sin * (u * length) + py * arch
        drawStitch(
          t,
          prevX,
          prevY,
          nx,
          ny,
          strokeW * 0.92,
          s % 2 === 0 ? '#d8d5cc' : '#a8a59e',
          244,
          72,
          36
        )
        prevX = nx
        prevY = ny
      }
    }
  }
}

/**
 * Draws a sweeping embroidered iris blade leaf with directional herringbone/satin stitches.
 */
function drawEmbroideredLeaf(
  t: DrawTargets,
  baseX: number,
  baseY: number,
  ctrlX: number,
  ctrlY: number,
  tipX: number,
  tipY: number,
  maxWidth: number
): void {
  const segs = 38
  const strokeW = Math.max(1.2, t.size * 0.00145)
  const leafShades = ['#1c3c31', '#2d5743', '#447254', '#5c845b']

  for (let i = 0; i < segs; i++) {
    const u0 = i / segs
    const u1 = Math.min(1, (i + 2.4) / segs)
    const pt = (u: number) => {
      const inv = 1 - u
      return {
        x: inv * inv * baseX + 2 * inv * u * ctrlX + u * u * tipX,
        y: inv * inv * baseY + 2 * inv * u * ctrlY + u * u * tipY,
      }
    }
    const p0 = pt(u0)
    const p1 = pt(u1)
    const dx = p1.x - p0.x
    const dy = p1.y - p0.y
    const len = Math.max(1e-4, Math.hypot(dx, dy))
    const nx = -dy / len
    const ny = dx / len
    const halfW = Math.sin(u0 * Math.PI * 0.92) * maxWidth * 0.5

    for (const side of [-1, 1]) {
      const shade = leafShades[Math.floor(t.rng() * leafShades.length)]
      const sx = p0.x + nx * halfW * side * (0.2 + t.rng() * 0.8)
      const sy = p0.y + ny * halfW * side * (0.2 + t.rng() * 0.8)
      const ex = p1.x + nx * halfW * side * 0.25
      const ey = p1.y + ny * halfW * side * 0.25
      drawStitch(t, sx, sy, ex, ey, strokeW, shade, 196, 108, 44)
    }
  }

  // Delicate silver-sage spine vein
  const spineSteps = 16
  let px = baseX
  let py = baseY
  for (let i = 1; i <= spineSteps; i++) {
    const u = i / spineSteps
    const inv = 1 - u
    const nx = inv * inv * baseX + 2 * inv * u * ctrlX + u * u * tipX
    const ny = inv * inv * baseY + 2 * inv * u * ctrlY + u * u * tipY
    drawStitch(t, px, py, nx, ny, strokeW * 0.72, '#8fa68d', 220, 84, 38)
    px = nx
    py = ny
  }
}

/**
 * Draws an ornate embroidered Iris cluster (2–3 blossoms + buds + sweeping sword leaves).
 */
function drawIrisCluster(
  t: DrawTargets,
  centerU: number,
  baseV: number,
  scale: number,
  paletteVariant: number
): void {
  const S = t.size
  const paletteSets: Array<{
    falls: [string, string, string]
    standards: [string, string, string]
    beard: string
  }> = [
    {
      falls: ['#3d1d4d', '#6e347a', '#b06cb8'],
      standards: ['#4e2b6b', '#8754a8', '#cfb4e6'],
      beard: '#e8b954',
    },
    {
      falls: ['#5c172c', '#992848', '#d65c78'],
      standards: ['#78203c', '#b84264', '#e896a8'],
      beard: '#f2c45e',
    },
    {
      falls: ['#1f2d5e', '#3c5296', '#839ce0'],
      standards: ['#343478', '#6862b0', '#b7b0e8'],
      beard: '#ebc060',
    },
  ]
  const pal = paletteSets[paletteVariant % paletteSets.length]

  withWrapX(S, (offsetX) => {
    const cx = centerU * S + offsetX
    const cy = (1 - baseV) * S // v=0 bottom, v=1 top

    // 1. Sweeping embroidered sword leaves fanning up from the hem border
    const leaves = [
      { dx: -0.055, dy: -0.22, cx: -0.04, cy: -0.10, w: 0.019 },
      { dx: -0.025, dy: -0.29, cx: -0.015, cy: -0.14, w: 0.022 },
      { dx: 0.022, dy: -0.27, cx: 0.032, cy: -0.13, w: 0.021 },
      { dx: 0.062, dy: -0.20, cx: 0.052, cy: -0.09, w: 0.018 },
      { dx: -0.082, dy: -0.15, cx: -0.052, cy: -0.07, w: 0.015 },
    ]
    for (const lf of leaves) {
      drawEmbroideredLeaf(
        t,
        cx + lf.cx * 0.25 * S * scale,
        cy + 0.03 * S * scale,
        cx + lf.cx * S * scale,
        cy + lf.cy * S * scale,
        cx + lf.dx * S * scale,
        cy + lf.dy * S * scale,
        lf.w * S * scale
      )
    }

    // 2. Main blooming iris head + companion blossom + unopened bud
    const blooms = [
      { ox: -0.008, oy: -0.25, bScale: 1.0, tilt: -0.08 },
      { ox: 0.048, oy: -0.18, bScale: 0.78, tilt: 0.22 },
      { ox: -0.056, oy: -0.17, bScale: 0.62, tilt: -0.35 },
    ]

    for (let bi = 0; bi < blooms.length; bi++) {
      const bm = blooms[bi]
      const bx = cx + bm.ox * S * scale
      const by = cy + bm.oy * S * scale
      const bs = bm.bScale * scale * S

      // Stem up to bloom
      drawEmbroideredLeaf(
        t,
        cx + bm.ox * 0.2 * S * scale,
        cy + 0.02 * S * scale,
        cx + bm.ox * 0.65 * S * scale,
        cy + bm.oy * 0.55 * S * scale,
        bx,
        by + bs * 0.015,
        0.0085 * S * scale
      )

      if (bi === 2) {
        // Pointed iris bud wrapped in papery bract
        drawStitchedPetal(t, bx, by, -Math.PI / 2 + bm.tilt, bs * 0.065, bs * 0.024, pal.standards, true, 24)
        drawStitchedPetal(t, bx, by + bs * 0.01, -Math.PI / 2 + bm.tilt + 0.12, bs * 0.042, bs * 0.022, ['#244736', '#3d694f', '#6b9172'], false, 16)
        continue
      }

      // Three arching upper standards
      drawStitchedPetal(t, bx, by, -Math.PI / 2 + bm.tilt, bs * 0.078, bs * 0.042, pal.standards, true, 36)
      drawStitchedPetal(t, bx, by, -Math.PI / 2 + bm.tilt - 0.56, bs * 0.068, bs * 0.036, pal.standards, true, 30)
      drawStitchedPetal(t, bx, by, -Math.PI / 2 + bm.tilt + 0.56, bs * 0.068, bs * 0.036, pal.standards, true, 30)

      // Three drooping lower falls (characteristic iris silhouette!)
      drawStitchedPetal(t, bx, by, Math.PI / 2 + bm.tilt, bs * 0.082, bs * 0.046, pal.falls, true, 40)
      drawStitchedPetal(t, bx, by, Math.PI / 2 + bm.tilt - 0.72, bs * 0.072, bs * 0.038, pal.falls, true, 34)
      drawStitchedPetal(t, bx, by, Math.PI / 2 + bm.tilt + 0.72, bs * 0.072, bs * 0.038, pal.falls, true, 34)

      // Golden-ochre iris beard & French-knot pollen highlights
      const beardCount = 14
      const bw = Math.max(1.2, S * 0.0015)
      for (let k = 0; k < beardCount; k++) {
        const a = Math.PI / 2 + bm.tilt + (t.rng() - 0.5) * 0.9
        const d = bs * (0.008 + t.rng() * 0.026)
        drawStitch(
          t,
          bx + Math.cos(a) * d * 0.35,
          by + Math.sin(a) * d * 0.35,
          bx + Math.cos(a) * d,
          by + Math.sin(a) * d,
          bw * 1.1,
          k % 3 === 0 ? '#fff0b2' : pal.beard,
          248,
          82,
          36
        )
      }
    }
  })
}

/**
 * Draws a graceful embroidered Swallow in flight with directional feather stitches & silver edges.
 */
function drawEmbroideredSwallow(
  t: DrawTargets,
  centerU: number,
  centerV: number,
  scale: number,
  flipX: boolean,
  pitchRad: number
): void {
  const S = t.size
  const dir = flipX ? -1 : 1
  const strokeW = Math.max(1.2, S * 0.00135)

  withWrapX(S, (offsetX) => {
    const cx = centerU * S + offsetX
    const cy = (1 - centerV) * S
    const sz = scale * S

    const rot = (lx: number, ly: number) => {
      const sx = lx * dir * sz
      const sy = ly * sz
      const c = Math.cos(pitchRad)
      const s = Math.sin(pitchRad)
      return { x: cx + sx * c - sy * s, y: cy + sx * s + sy * c }
    }

    // Swept upper and lower crescent wings drawn as layered directional primary feathers
    const wingFeatherCount = 26
    for (let i = 0; i < wingFeatherCount; i++) {
      const f = i / (wingFeatherCount - 1)
      // Upper sweeping wing
      const rootA = rot(0.01 - f * 0.032, -0.006 - f * 0.01)
      const tipA = rot(-0.02 - f * 0.095, -0.055 - Math.sin(f * Math.PI * 0.72) * 0.052)
      const colA = f < 0.35 ? '#16254a' : f < 0.72 ? '#233c70' : '#4a689c'
      drawStitch(t, rootA.x, rootA.y, tipA.x, tipA.y, strokeW * 1.3, colA, 224, 92, 34)
      if (i % 3 === 0) {
        drawStitch(t, rootA.x, rootA.y, tipA.x, tipA.y, strokeW * 0.55, '#cfd4dd', 240, 72, 32)
      }

      // Far wing arching gracefully upward/forward
      const rootB = rot(0.015 - f * 0.022, -0.004)
      const tipB = rot(0.038 + f * 0.062, -0.042 - Math.sin(f * Math.PI * 0.75) * 0.048)
      const colB = f < 0.4 ? '#1b2c57' : '#35518a'
      drawStitch(t, rootB.x, rootB.y, tipB.x, tipB.y, strokeW * 1.15, colB, 212, 96, 36)
    }

    // Streamlined indigo-teal dorsal body & warm apricot-ivory breast
    drawStitchedPetal(
      t,
      rot(-0.025, 0.004).x,
      rot(-0.025, 0.004).y,
      (flipX ? Math.PI : 0) + pitchRad - 0.14 * dir,
      sz * 0.072,
      sz * 0.024,
      ['#142142', '#264375', '#6e8fc4'],
      true,
      28
    )
    drawStitchedPetal(
      t,
      rot(0.005, 0.012).x,
      rot(0.005, 0.012).y,
      (flipX ? Math.PI : 0) + pitchRad + 0.08 * dir,
      sz * 0.042,
      sz * 0.016,
      ['#c98962', '#e8be98', '#f7e6d2'],
      false,
      18
    )

    // Iconic deeply forked swallow tail streamers
    const tailBase = rot(-0.026, 0.008)
    const fork1 = rot(-0.095, 0.026)
    const fork2 = rot(-0.088, 0.044)
    for (let k = -2; k <= 2; k++) {
      const off = k * sz * 0.0018
      drawStitch(t, tailBase.x, tailBase.y + off, fork1.x, fork1.y + off * 0.4, strokeW * 1.05, '#192a54', 218, 92, 34)
      drawStitch(t, tailBase.x, tailBase.y + off, fork2.x, fork2.y + off * 0.4, strokeW * 1.05, '#253e73', 218, 92, 34)
    }
    // Silver couching accent along the swallow's forked tail & wingtip
    drawStitch(t, tailBase.x, tailBase.y, fork1.x, fork1.y, strokeW * 0.65, '#dcdad0', 244, 70, 32)
    drawStitch(t, tailBase.x, tailBase.y, fork2.x, fork2.y, strokeW * 0.65, '#dcdad0', 244, 70, 32)

    // Small beak & bright pearl-stitch eye
    const head = rot(0.042, -0.006)
    const beak = rot(0.056, -0.009)
    drawStitch(t, head.x, head.y, beak.x, beak.y, strokeW * 0.85, '#d4b488', 230, 82, 40)
    const eye = rot(0.036, -0.008)
    drawStitch(t, eye.x, eye.y, eye.x + 0.8, eye.y + 0.8, strokeW * 1.3, '#f2eee4', 246, 65, 35)
  })
}

/**
 * Generates the complete 2048px (or 1024px low-quality) procedural shade texture suite:
 * - Hand-dyed silk gradient + warp/weft weave + age foxing
 * - Three non-repeating embroidered Iris clusters & two Swallows in flight with silver outlines
 * - Matching normal map, roughness map, thickness map, and backlit emissive glow map
 */
export function generateShadeTextures(size: number): ShadeTextureBundle {
  const base = generateSilkBaseCanvases(size)
  const rng = createRng(190422)

  const targets: DrawTargets = {
    color: base.colorCanvas.getContext('2d')!,
    height: base.heightCanvas.getContext('2d')!,
    rough: base.roughnessCanvas.getContext('2d')!,
    thick: base.thicknessCanvas.getContext('2d')!,
    size,
    rng,
  }

  // Three asymmetric Iris botanical clusters around the 6-lobed dome (no obvious repeat!)
  drawIrisCluster(targets, 0.085, 0.21, 1.02, 0)
  drawIrisCluster(targets, 0.425, 0.22, 0.96, 1)
  drawIrisCluster(targets, 0.765, 0.20, 1.05, 2)

  // Two graceful Swallows soaring across the upper-mid silk sky panels
  drawEmbroideredSwallow(targets, 0.255, 0.62, 1.08, false, -0.22)
  drawEmbroideredSwallow(targets, 0.595, 0.57, 0.96, true, 0.16)

  // Delicate hand-stitched silver vine sprigs drifting softly in the remaining upper twilight space
  const sprigPositions = [
    { u: 0.92, v: 0.54, s: 0.65 },
    { u: 0.24, v: 0.30, s: 0.52 },
    { u: 0.60, v: 0.28, s: 0.55 },
  ]
  for (const sp of sprigPositions) {
    withWrapX(size, (offsetX) => {
      const cx = sp.u * size + offsetX
      const cy = (1 - sp.v) * size
      const len = 0.055 * size * sp.s
      drawEmbroideredLeaf(targets, cx - len * 0.4, cy + len * 0.5, cx, cy, cx + len * 0.5, cy - len * 0.45, 0.009 * size * sp.s)
      drawStitchedPetal(targets, cx + len * 0.2, cy - len * 0.15, -0.7, len * 0.38, len * 0.2, ['#4e2b6b', '#8d5ea8', '#d7c2eb'], true, 16)
    })
  }

  // Build dedicated Emissive Glow Map = silkColor * weave * thickness * bulbProximityFalloff!
  // Bulb sits at y = 0.460m inside shade spanning y = 0.380..0.580m -> v_bulb ≈ 0.40
  const emissiveCanvas = document.createElement('canvas')
  emissiveCanvas.width = size
  emissiveCanvas.height = size
  const emCtx = emissiveCanvas.getContext('2d')!

  const cData = targets.color.getImageData(0, 0, size, size).data
  const tData = targets.thick.getImageData(0, 0, size, size).data
  const eImg = emCtx.createImageData(size, size)
  const eData = eImg.data

  for (let y = 0; y < size; y++) {
    const v = 1 - y / (size - 1)
    // Bulb proximity falloff: brightest around v = 0.38 (level with filament), softer toward crown & hem
    const dv = v - 0.38
    const bulbFalloff = 0.48 + 0.72 * Math.exp(-(dv * dv) / 0.16)

    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const thickness = tData[idx] / 255
      // Warm internal scattering boost shifts transmitted light slightly warmer than reflected albedo
      const trans = Math.pow(thickness, 1.35) * bulbFalloff
      const r = cData[idx] * trans * 1.18
      const g = cData[idx + 1] * trans * 1.02
      const b = cData[idx + 2] * trans * 0.88

      eData[idx] = Math.min(255, Math.max(0, Math.round(r)))
      eData[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      eData[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      eData[idx + 3] = 255
    }
  }
  emCtx.putImageData(eImg, 0, 0)

  const colorMap = createCanvasTexture(base.colorCanvas, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const normalMap = heightCanvasToNormalTexture(base.heightCanvas, 2.4, true, false)
  const roughnessMap = createCanvasTexture(base.roughnessCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const thicknessMap = createCanvasTexture(base.thicknessCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const emissiveMap = createCanvasTexture(emissiveCanvas, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)

  return {
    colorMap,
    normalMap,
    roughnessMap,
    thicknessMap,
    emissiveMap,
    dispose: () => {
      colorMap.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
      thicknessMap.dispose()
      emissiveMap.dispose()
    },
  }
}
