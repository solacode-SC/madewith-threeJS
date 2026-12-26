import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

/**
 * Generates a wide traditional Chinese Shan Shui ink landscape on xuan paper:
 * layered receding mountains, soft valley mist, tranquil mirrored lake water,
 * cliffside pines, and a small curved-eave lakeside pavilion.
 * Strictly zero characters, calligraphy, or red seals.
 */
function paintShanShuiCanvas(width: number, height: number): HTMLCanvasElement {
  const rng = createRng(99317)
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!

  // Warm aged xuan paper sky-to-water gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height)
  bg.addColorStop(0, '#d8ceb9')
  bg.addColorStop(0.45, '#e4dcc8')
  bg.addColorStop(0.75, '#ddd4be')
  bg.addColorStop(1, '#cfc5ad')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Helper: draw an organic mountain silhouette with layered ink wash & dry-brush cunfa ridges
  const drawMountainLayer = (
    baseY: number,
    peaks: Array<[number, number]>,
    inkTop: string,
    inkBot: string,
    ridgeStroke: string,
    cunfaCount: number
  ) => {
    const samples = 140
    const ys = new Float32Array(samples + 1)
    for (let i = 0; i <= samples; i++) {
      const u = i / samples
      let hVal = 0
      for (const [px, ph] of peaks) {
        const d = (u - px) / 0.14
        hVal += ph * Math.exp(-d * d)
      }
      const crag = (periodicFbm2D(u, baseY, 7, 3, 3, Math.round(baseY * 900)) - 0.5) * 0.085
      ys[i] = height * (baseY - Math.max(0, hVal + crag))
    }

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let i = 0; i <= samples; i++) {
      ctx.lineTo((i / samples) * width, ys[i])
    }
    ctx.lineTo(width, height)
    ctx.closePath()
    const g = ctx.createLinearGradient(0, height * (baseY - 0.42), 0, height * (baseY + 0.14))
    g.addColorStop(0, inkTop)
    g.addColorStop(0.65, inkBot)
    g.addColorStop(1, 'rgba(226, 218, 198, 0.05)')
    ctx.fillStyle = g
    ctx.fill()

    // Dry-brush contour & texture strokes (pima cun — hemp-fiber mountain shading)
    ctx.clip()
    for (let k = 0; k < cunfaCount; k++) {
      const idx = Math.floor(rng() * (samples - 4)) + 2
      const sx = (idx / samples) * width
      const sy = ys[idx] + rng() * height * 0.14
      const len = height * (0.04 + rng() * 0.09)
      const tilt = (rng() - 0.42) * 0.55
      ctx.strokeStyle = ridgeStroke
      ctx.lineWidth = Math.max(1, width * (0.0012 + rng() * 0.0022))
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.quadraticCurveTo(sx + len * 0.3 * tilt, sy + len * 0.5, sx + len * tilt, sy + len)
      ctx.stroke()
    }
    ctx.restore()

    // Soft feathered ink crest outline
    ctx.strokeStyle = ridgeStroke
    ctx.lineWidth = Math.max(1.2, width * 0.0018)
    ctx.beginPath()
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * width
      if (i === 0) ctx.moveTo(x, ys[i])
      else ctx.lineTo(x, ys[i])
    }
    ctx.stroke()
  }

  // Layer 1: Distant pale celadon-ink peaks fading into morning sky
  drawMountainLayer(
    0.58,
    [
      [0.18, 0.34],
      [0.36, 0.42],
      [0.54, 0.28],
      [0.76, 0.40],
      [0.91, 0.32],
    ],
    'rgba(96, 108, 112, 0.36)',
    'rgba(148, 152, 146, 0.14)',
    'rgba(74, 86, 90, 0.22)',
    45
  )

  // Drifting horizontal valley mist veil #1
  const mist1 = ctx.createLinearGradient(0, height * 0.42, 0, height * 0.65)
  mist1.addColorStop(0, 'rgba(232, 224, 206, 0)')
  mist1.addColorStop(0.5, 'rgba(232, 224, 206, 0.68)')
  mist1.addColorStop(1, 'rgba(232, 224, 206, 0)')
  ctx.fillStyle = mist1
  ctx.fillRect(0, height * 0.42, width, height * 0.23)

  // Layer 2: Mid-ground indigo-charcoal mountain range with waterfalls
  drawMountainLayer(
    0.66,
    [
      [0.08, 0.30],
      [0.26, 0.36],
      [0.64, 0.34],
      [0.84, 0.44],
    ],
    'rgba(48, 56, 58, 0.64)',
    'rgba(104, 106, 98, 0.22)',
    'rgba(34, 40, 42, 0.46)',
    95
  )

  // Delicate white-paper waterfall ribbon cascading down right-mid peak
  ctx.strokeStyle = 'rgba(236, 230, 214, 0.72)'
  ctx.lineWidth = width * 0.0055
  ctx.beginPath()
  ctx.moveTo(width * 0.77, height * 0.39)
  ctx.quadraticCurveTo(width * 0.765, height * 0.50, width * 0.774, height * 0.62)
  ctx.stroke()

  // Valley mist veil #2 over tranquil lake surface
  const mist2 = ctx.createLinearGradient(0, height * 0.55, 0, height * 0.78)
  mist2.addColorStop(0, 'rgba(230, 222, 204, 0)')
  mist2.addColorStop(0.45, 'rgba(230, 222, 204, 0.78)')
  mist2.addColorStop(1, 'rgba(220, 212, 194, 0.12)')
  ctx.fillStyle = mist2
  ctx.fillRect(0, height * 0.55, width, height * 0.23)

  // Tranquil river / lake water plane (y = 0.68..1.0) with faint horizontal wash ripples
  ctx.fillStyle = 'rgba(218, 212, 196, 0.58)'
  ctx.fillRect(0, height * 0.68, width, height * 0.32)
  for (let w = 0; w < 42; w++) {
    const wy = height * (0.70 + rng() * 0.27)
    const wx = rng() * width * 0.85
    const wl = width * (0.04 + rng() * 0.14)
    ctx.strokeStyle = `rgba(68, 74, 72, ${0.08 + rng() * 0.14})`
    ctx.lineWidth = Math.max(1, height * 0.0022)
    ctx.beginPath()
    ctx.moveTo(wx, wy)
    ctx.lineTo(wx + wl, wy)
    ctx.stroke()
  }

  // Layer 3: Foreground dark-ink rocky promontory on the left + smaller outcrop on lower right
  drawMountainLayer(
    0.88,
    [
      [0.12, 0.28],
      [0.24, 0.18],
      [0.92, 0.19],
    ],
    'rgba(32, 34, 32, 0.84)',
    'rgba(58, 56, 50, 0.45)',
    'rgba(22, 24, 22, 0.72)',
    80
  )

  // Helper: ink pine tree with gnarled trunk and layered needle fans
  const drawInkPine = (tx: number, ty: number, hPx: number, lean: number) => {
    ctx.strokeStyle = 'rgba(26, 26, 24, 0.90)'
    ctx.lineWidth = Math.max(2, hPx * 0.06)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.quadraticCurveTo(tx + lean * hPx * 0.3, ty - hPx * 0.55, tx + lean * hPx * 0.45, ty - hPx)
    ctx.stroke()

    const tiers = 4
    for (let t = 0; t < tiers; t++) {
      const f = 0.42 + (t / (tiers - 1)) * 0.58
      const bx = tx + lean * hPx * 0.45 * f
      const by = ty - hPx * f
      const span = hPx * (0.48 - t * 0.06)
      const dir = t % 2 === 0 ? 1 : -1
      ctx.strokeStyle = 'rgba(30, 32, 28, 0.86)'
      ctx.lineWidth = Math.max(1.2, hPx * 0.025)
      ctx.beginPath()
      ctx.moveTo(bx, by)
      ctx.quadraticCurveTo(bx + dir * span * 0.5, by + hPx * 0.05, bx + dir * span, by - hPx * 0.03)
      ctx.stroke()

      // Pine needle clusters (dotting strokes)
      for (let n = 0; n < 3; n++) {
        const nx = bx + dir * span * (0.45 + n * 0.26)
        const ny = by - hPx * 0.02 + (n % 2) * 3
        ctx.fillStyle = 'rgba(32, 42, 36, 0.76)'
        ctx.beginPath()
        ctx.ellipse(nx, ny, hPx * 0.14, hPx * 0.045, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  drawInkPine(width * 0.14, height * 0.65, height * 0.24, 0.18)
  drawInkPine(width * 0.19, height * 0.70, height * 0.17, -0.14)
  drawInkPine(width * 0.90, height * 0.72, height * 0.19, -0.22)

  // Small traditional curved-eave lakeside pavilion (tingzi) on left promontory overlooking water
  const pavX = width * 0.275
  const pavY = height * 0.715
  const pavW = width * 0.058
  const pavH = height * 0.088

  // Stone terrace foundation
  ctx.fillStyle = 'rgba(42, 40, 36, 0.82)'
  ctx.fillRect(pavX - pavW * 0.55, pavY, pavW * 1.1, pavH * 0.16)
  // Wooden veranda pillars
  ctx.strokeStyle = 'rgba(56, 36, 28, 0.88)'
  ctx.lineWidth = Math.max(1.5, width * 0.0022)
  for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
    ctx.beginPath()
    ctx.moveTo(pavX + pavW * fx, pavY)
    ctx.lineTo(pavX + pavW * fx, pavY - pavH * 0.52)
    ctx.stroke()
  }
  // Curved upturned flying-eave pavilion roof (double-tier hipped roof)
  const drawRoofTier = (ry: number, rw: number, rh: number) => {
    ctx.fillStyle = 'rgba(36, 40, 42, 0.88)'
    ctx.beginPath()
    ctx.moveTo(pavX - rw * 0.62, ry)
    ctx.quadraticCurveTo(pavX - rw * 0.24, ry - rh * 0.18, pavX, ry - rh)
    ctx.quadraticCurveTo(pavX + rw * 0.24, ry - rh * 0.18, pavX + rw * 0.62, ry)
    ctx.quadraticCurveTo(pavX, ry + rh * 0.12, pavX - rw * 0.62, ry)
    ctx.closePath()
    ctx.fill()
  }
  drawRoofTier(pavY - pavH * 0.50, pavW * 1.18, pavH * 0.36)
  drawRoofTier(pavY - pavH * 0.78, pavW * 0.76, pavH * 0.30)

  // Tiny distant wooden fishing skiff drifting across misty middle water
  const boatX = width * 0.58
  const boatY = height * 0.81
  ctx.fillStyle = 'rgba(34, 34, 32, 0.75)'
  ctx.beginPath()
  ctx.moveTo(boatX - width * 0.025, boatY)
  ctx.quadraticCurveTo(boatX, boatY + height * 0.014, boatX + width * 0.025, boatY - height * 0.004)
  ctx.lineTo(boatX + width * 0.018, boatY + height * 0.003)
  ctx.lineTo(boatX - width * 0.018, boatY + height * 0.004)
  ctx.closePath()
  ctx.fill()
  // Tiny awning canopy on boat
  ctx.beginPath()
  ctx.arc(boatX - width * 0.003, boatY, width * 0.007, Math.PI, 0)
  ctx.fill()

  // Paper fiber grain + subtle aged toning across painting
  const img = ctx.getImageData(0, 0, width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const f = (periodicFbm2D(x / width, y / height, 22, 12, 2, 512) - 0.5) * 10
      const i = (y * width + x) * 4
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + f))
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + f))
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + f))
    }
  }
  ctx.putImageData(img, 0, 0)

  return c
}

/**
 * Builds the wide Shan Shui ink landscape panel mounted on the right wall (x = +1.786, facing -X)
 * inside a real 3D carved rosewood frame with silk brocade mat border.
 */
export function createShanShuiLandscape(
  texRes: number,
  rosewoodMat: THREE.MeshPhysicalMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'shan-shui-right-wall-landscape'

  const artW = 2.18
  const artH = 1.08
  const canvas = paintShanShuiCanvas(Math.round(texRes * 1.5), Math.round(texRes * 0.75))
  const tex = createCanvasTexture(canvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  const artMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.88,
    metalness: 0.0,
  })

  // Recessed silk mat border around artwork
  const matMat = new THREE.MeshStandardMaterial({
    color: '#c9be9e',
    roughness: 0.86,
    metalness: 0.0,
  })
  const matGeo = new THREE.PlaneGeometry(artW + 0.14, artH + 0.14)
  const matMesh = new THREE.Mesh(matGeo, matMat)
  matMesh.position.z = 0.008
  matMesh.receiveShadow = true
  group.add(matMesh)

  const artGeo = new THREE.PlaneGeometry(artW, artH)
  const artMesh = new THREE.Mesh(artGeo, artMat)
  artMesh.position.z = 0.011
  artMesh.receiveShadow = true
  group.add(artMesh)

  // 3D Carved rosewood outer frame (merged into 1 geometry)
  const frameW = artW + 0.24
  const frameH = artH + 0.24
  const bar = 0.052
  const depth = 0.036
  const fParts: THREE.BufferGeometry[] = []

  const topBar = new THREE.BoxGeometry(frameW, bar, depth)
  topBar.translate(0, frameH * 0.5 - bar * 0.5, depth * 0.5)
  fParts.push(topBar)

  const botBar = new THREE.BoxGeometry(frameW, bar, depth)
  botBar.translate(0, -frameH * 0.5 + bar * 0.5, depth * 0.5)
  fParts.push(botBar)

  const leftBar = new THREE.BoxGeometry(bar, frameH - bar * 2, depth)
  leftBar.translate(-frameW * 0.5 + bar * 0.5, 0, depth * 0.5)
  fParts.push(leftBar)

  const rightBar = new THREE.BoxGeometry(bar, frameH - bar * 2, depth)
  rightBar.translate(frameW * 0.5 - bar * 0.5, 0, depth * 0.5)
  fParts.push(rightBar)

  // Thin inner stepped fillet bead
  const innerT = new THREE.BoxGeometry(artW + 0.02, 0.014, 0.018)
  innerT.translate(0, artH * 0.5 + 0.007, 0.015)
  const innerB = new THREE.BoxGeometry(artW + 0.02, 0.014, 0.018)
  innerB.translate(0, -artH * 0.5 - 0.007, 0.015)
  const innerL = new THREE.BoxGeometry(0.014, artH, 0.018)
  innerL.translate(-artW * 0.5 - 0.007, 0, 0.015)
  const innerR = new THREE.BoxGeometry(0.014, artH, 0.018)
  innerR.translate(artW * 0.5 + 0.007, 0, 0.015)
  fParts.push(innerT, innerB, innerL, innerR)

  const fNonIdx = fParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const frameGeo = mergeGeometries(fNonIdx, false)!
  for (const g of fParts) g.dispose()
  for (const g of fNonIdx) g.dispose()

  const frameMesh = new THREE.Mesh(frameGeo, rosewoodMat)
  frameMesh.castShadow = true
  frameMesh.receiveShadow = true
  group.add(frameMesh)

  // Mount cleanly on right wall (x = +1.798), facing -X into the room
  group.position.set(1.798, 1.62, -0.04)
  group.rotation.y = -Math.PI / 2

  return {
    group,
    dispose: () => {
      artGeo.dispose()
      matGeo.dispose()
      frameGeo.dispose()
      tex.dispose()
      artMat.dispose()
      matMat.dispose()
    },
  }
}
