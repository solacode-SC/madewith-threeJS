import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBevelledBox } from '../kitchen/geometry'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'
import { KitchenSurfaceTextures } from '../textures/surfaces'

export interface CottageRoomHandle {
  group: THREE.Group
  pendantHit: THREE.Mesh
  wallSwitchHit: THREE.Mesh
  pendantLight: THREE.PointLight
  setPendantLight: (on: boolean) => void
  setWallSwitchVisual: (on: boolean) => void
  setRoomMood: (dayW: number, eveW: number, nightW: number) => void
  dispose: () => void
}

function createWindowVistaTexture(): THREE.CanvasTexture {
  const w = 512
  const h = 512
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const rng = createRng(7331)

  // Luminous Provençal morning sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#89b8d8')
  sky.addColorStop(0.36, '#cde3ec')
  sky.addColorStop(0.64, '#f8efda')
  sky.addColorStop(1, '#b8c89a')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Warm golden morning sun halo
  const sun = ctx.createRadialGradient(w * 0.36, h * 0.24, 6, w * 0.36, h * 0.24, w * 0.44)
  sun.addColorStop(0, 'rgba(255, 253, 240, 0.98)')
  sun.addColorStop(0.28, 'rgba(255, 245, 214, 0.55)')
  sun.addColorStop(1, 'rgba(255, 240, 200, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)

  // Soft sunlit watercolor clouds
  for (let i = 0; i < 9; i++) {
    const cx = rng() * w
    const cy = h * (0.10 + rng() * 0.30)
    const rx = w * (0.13 + rng() * 0.16)
    const ry = h * (0.036 + rng() * 0.038)
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx)
    cg.addColorStop(0, 'rgba(255, 253, 248, 0.62)')
    cg.addColorStop(1, 'rgba(255, 253, 248, 0)')
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Rolling distant Luberon / Provençal hills
  const drawHill = (baseY: number, amp: number, seed: number, col: string) => {
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x += 8) {
      const u = x / w
      const hh = Math.sin(u * Math.PI * 2.1 + seed) * amp * 0.5 + (periodicFbm2D(u, 0.2, 4, 2, 2, seed) - 0.5) * amp
      ctx.lineTo(x, h * baseY - hh)
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fillStyle = col
    ctx.fill()
  }
  drawHill(0.58, 44, 17, '#99b3b4')
  drawHill(0.68, 36, 41, '#7c9c7e')

  // Sunlit distant Provençal limestone village & terracotta roofs perched on the hill!
  const cottages: Array<[number, number, number, number]> = [
    [0.64, 0.60, 0.055, 0.042],
    [0.70, 0.59, 0.048, 0.052],
    [0.75, 0.61, 0.052, 0.038],
  ]
  for (const [vx, vy, vw, vh] of cottages) {
    ctx.fillStyle = '#e9dec8'
    ctx.fillRect(w * vx, h * vy, w * vw, h * vh)
    ctx.fillStyle = '#b96949'
    ctx.beginPath()
    ctx.moveTo(w * (vx - 0.006), h * vy)
    ctx.lineTo(w * (vx + vw * 0.5), h * (vy - 0.022))
    ctx.lineTo(w * (vx + vw + 0.006), h * vy)
    ctx.closePath()
    ctx.fill()
  }

  drawHill(0.77, 26, 67, '#648358')

  // Blooming purple Provençal lavender rows sweeping into the foreground meadow!
  ctx.fillStyle = '#748e59'
  ctx.fillRect(0, h * 0.77, w, h * 0.23)
  for (let r = 0; r < 9; r++) {
    const startX = -0.15 + r * 0.145
    const endX = 0.28 + r * 0.065
    ctx.strokeStyle = r % 2 === 0 ? '#765e9c' : '#8e74b6'
    ctx.lineWidth = 10 + r * 0.4
    ctx.beginPath()
    ctx.moveTo(w * endX, h * 0.77)
    ctx.quadraticCurveTo(w * ((startX + endX) * 0.52), h * 0.88, w * startX, h * 1.02)
    ctx.stroke()
  }

  // Sunlit warm limestone garden wall along bottom edge
  ctx.fillStyle = '#d5c7ae'
  ctx.fillRect(0, h * 0.91, w, h * 0.09)
  ctx.fillStyle = '#bfb096'
  ctx.fillRect(0, h * 0.91, w, h * 0.015)

  // Silhouetted Mediterranean cypress & olive trees
  for (const [tx, ty, th] of [
    [0.16, 0.76, 0.24],
    [0.23, 0.78, 0.18],
    [0.84, 0.75, 0.22],
    [0.90, 0.77, 0.16],
  ]) {
    ctx.fillStyle = '#3d5a3b'
    ctx.beginPath()
    ctx.ellipse(w * tx, h * (ty - th * 0.46), w * 0.020, h * th * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Soft rounded olive tree canopy on left
  ctx.fillStyle = '#5c7852'
  ctx.beginPath()
  ctx.arc(w * 0.34, h * 0.72, w * 0.068, 0, Math.PI * 2)
  ctx.arc(w * 0.39, h * 0.74, w * 0.052, 0, Math.PI * 2)
  ctx.fill()

  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

function createClockFaceTexture(): THREE.CanvasTexture {
  const sz = 256
  const c = document.createElement('canvas')
  c.width = sz
  c.height = sz
  const ctx = c.getContext('2d')!
  const cx = sz * 0.5
  const cy = sz * 0.5
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, sz * 0.48)
  grad.addColorStop(0, '#faf6ec')
  grad.addColorStop(0.85, '#eee5d3')
  grad.addColorStop(1, '#d6cbb6')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, sz * 0.49, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#6c5a44'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, sz * 0.44, 0, Math.PI * 2)
  ctx.stroke()
  // 12 crisp hour markers & 60 minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2
    const isHour = i % 5 === 0
    const r0 = isHour ? sz * 0.35 : sz * 0.40
    const r1 = sz * 0.43
    ctx.strokeStyle = isHour ? '#3a3228' : '#7a6c58'
    ctx.lineWidth = isHour ? 4.5 : 1.5
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    ctx.stroke()
  }
  // Vintage Provençal hands set to 10:10
  ctx.strokeStyle = '#2d261e'
  ctx.lineCap = 'round'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx - 48, cy - 32)
  ctx.stroke()
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx + 64, cy - 42)
  ctx.stroke()
  ctx.fillStyle = '#9a7440'
  ctx.beginPath()
  ctx.arc(cx, cy, 8, 0, Math.PI * 2)
  ctx.fill()
  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

function createBotanicalPrintTexture(): THREE.CanvasTexture {
  const w = 512
  const h = 640
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!

  // Museum cream rag mat + subtle bevel inner border + warm watercolor parchment
  ctx.fillStyle = '#f3ede1'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(136, 118, 92, 0.55)'
  ctx.lineWidth = 4
  ctx.strokeRect(32, 32, w - 64, h - 64)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, w * 0.6)
  bg.addColorStop(0, '#f7f1e4')
  bg.addColorStop(1, '#e6dcc8')
  ctx.fillStyle = bg
  ctx.fillRect(46, 46, w - 92, h - 92)

  // Soft sage watercolor wash halo behind bouquet
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.46, 10, w * 0.5, h * 0.46, w * 0.32)
  wash.addColorStop(0, 'rgba(176, 198, 178, 0.28)')
  wash.addColorStop(1, 'rgba(176, 198, 178, 0)')
  ctx.fillStyle = wash
  ctx.fillRect(46, 46, w - 92, h - 92)

  // Layered curved botanical stems tied with raffia bow
  const stems: Array<[number, number, number, number, number, number, string]> = [
    [0.50, 0.84, 0.44, 0.56, 0.49, 0.24, '#4e6944'],
    [0.50, 0.84, 0.56, 0.60, 0.66, 0.34, '#5a764d'],
    [0.50, 0.84, 0.38, 0.62, 0.32, 0.38, '#536e48'],
    [0.50, 0.84, 0.60, 0.64, 0.72, 0.48, '#66805a'],
    [0.50, 0.84, 0.42, 0.58, 0.38, 0.28, '#5f7a52'],
  ]
  for (const [x0, y0, cx, cy, x1, y1, col] of stems) {
    ctx.strokeStyle = col
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(w * x0, h * y0)
    ctx.quadraticCurveTo(w * cx, h * cy, w * x1, h * y1)
    ctx.stroke()
  }

  // Lush veined sage & olive leaves
  const leaves: Array<[number, number, number, number, string]> = [
    [0.45, 0.68, -0.8, 46, '#627d55'],
    [0.55, 0.66, 0.75, 48, '#58744c'],
    [0.42, 0.56, -0.7, 44, '#708c62'],
    [0.59, 0.54, 0.68, 46, '#658057'],
    [0.37, 0.48, -0.6, 38, '#759268'],
    [0.64, 0.44, 0.6, 38, '#69845c'],
    [0.47, 0.42, -0.5, 34, '#7a966c'],
    [0.53, 0.38, 0.55, 32, '#6d8860'],
  ]
  for (const [lx, ly, ang, len, col] of leaves) {
    ctx.save()
    ctx.translate(w * lx, h * ly)
    ctx.rotate(ang)
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.ellipse(len * 0.52, 0, len * 0.52, len * 0.20, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(235, 240, 224, 0.45)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(4, 0)
    ctx.lineTo(len * 0.9, 0)
    ctx.stroke()
    ctx.restore()
  }

  // Detailed multi-petal sunflower, blush cosmos & white chamomile blooms
  const drawFlower = (fx: number, fy: number, r: number, petals: number, pCol: string, pCol2: string, centerCol: string) => {
    const cx = w * fx
    const cy = h * fy
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2
      ctx.save()
      ctx.translate(cx + Math.cos(a) * r * 0.64, cy + Math.sin(a) * r * 0.64)
      ctx.rotate(a)
      ctx.fillStyle = p % 2 === 0 ? pCol : pCol2
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 0.50, r * 0.16, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ctx.fillStyle = centerCol
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e5b864'
    ctx.beginPath()
    ctx.arc(cx - r * 0.06, cy - r * 0.06, r * 0.14, 0, Math.PI * 2)
    ctx.fill()
  }
  drawFlower(0.49, 0.27, 46, 18, '#e8b648', '#f4d278', '#785028')
  drawFlower(0.32, 0.40, 34, 14, '#df9a94', '#f2c2bc', '#b67834')
  drawFlower(0.66, 0.37, 32, 14, '#f8f5ec', '#eae3d4', '#c99338')
  drawFlower(0.71, 0.50, 24, 12, '#e49e8a', '#f2bfb0', '#9c6832')

  // Delicate French lavender buds on upper-left sprig
  for (let b = 0; b < 7; b++) {
    ctx.fillStyle = b % 2 === 0 ? '#7e669c' : '#9b84b8'
    ctx.beginPath()
    ctx.ellipse(w * (0.37 + b * 0.004), h * (0.31 - b * 0.016), 6, 9, -0.3, 0, Math.PI * 2)
    ctx.fill()
  }

  // Twine tie bow at lower stem bundle
  ctx.strokeStyle = '#a88456'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(w * 0.45, h * 0.74)
  ctx.lineTo(w * 0.55, h * 0.74)
  ctx.stroke()

  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

function createPaintedPlateTexture(accentHex: string, seed: number): THREE.CanvasTexture {
  const sz = 256
  const c = document.createElement('canvas')
  c.width = sz
  c.height = sz
  const ctx = c.getContext('2d')!
  const cx = sz * 0.5
  const cy = sz * 0.5
  ctx.fillStyle = '#f2ece0'
  ctx.fillRect(0, 0, sz, sz)
  // Painted scalloped cottage rim rings
  ctx.strokeStyle = accentHex
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, sz * 0.44, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, sz * 0.39, 0, Math.PI * 2)
  ctx.stroke()
  // Hand-painted central folk rosette & vine dots
  const petals = seed % 2 === 0 ? 10 : 8
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2
    ctx.save()
    ctx.translate(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34)
    ctx.rotate(a)
    ctx.fillStyle = i % 2 === 0 ? accentHex : '#d9a452'
    ctx.beginPath()
    ctx.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#68825c'
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a + 0.3) * 84, cy + Math.sin(a + 0.3) * 84, 5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#c48636'
  ctx.beginPath()
  ctx.arc(cx, cy, 14, 0, Math.PI * 2)
  ctx.fill()
  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

/**
 * Builds the cozy Provençal cottage kitchen architectural envelope & details around the hero cabinetry:
 * - Hand-glazed cream ceramic subway/zellige backsplash tile band + antique-brass utensil rail
 * - Clickable antique-brass wall toggle switch for the under-cabinet task light
 * - Left-wall sunlit 6-pane Provençal casement window with garden vista & volumetric sunbeam
 * - Right-wall painted beadboard wainscoting + open oak wall shelves with stoneware
 * - Subtle vintage botanical print & decorative stoneware plates flanking the upper cabinet
 * - Exposed distressed oak ceiling beams + clickable ceramic & brass cottage pendant lamp
 * - Woven braided jute & sage-floral cottage runner rug in front of the base cabinet
 */
export function createCottageRoom(surf: KitchenSurfaceTextures): CottageRoomHandle {
  const group = new THREE.Group()
  group.name = 'provencal-cottage-room'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const texs: THREE.Texture[] = []

  // --- SHARED MATERIALS ---
  const wallMat = new THREE.MeshStandardMaterial({
    map: surf.wallColor,
    normalMap: surf.wallNormal,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.90,
    metalness: 0.0,
  })
  const ceilPlankColor = surf.beadboardColor.clone()
  ceilPlankColor.needsUpdate = true
  ceilPlankColor.repeat.set(5, 5)
  const ceilPlankNormal = surf.beadboardNormal.clone()
  ceilPlankNormal.needsUpdate = true
  ceilPlankNormal.repeat.set(5, 5)
  texs.push(ceilPlankColor, ceilPlankNormal)

  const ceilingMat = new THREE.MeshStandardMaterial({
    map: ceilPlankColor,
    normalMap: ceilPlankNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    color: '#f5f1e8',
    roughness: 0.86,
  })
  const creamWoodMat = new THREE.MeshStandardMaterial({
    color: '#ebe5d9',
    roughness: 0.52,
    metalness: 0.0,
  })
  const beadboardMat = new THREE.MeshStandardMaterial({
    map: surf.beadboardColor,
    normalMap: surf.beadboardNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.62,
  })
  const floorMat = new THREE.MeshStandardMaterial({
    map: surf.floorColor,
    normalMap: surf.floorNormal,
    roughnessMap: surf.floorRough,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 0.88,
    metalness: 0.04,
  })
  const beamOakMat = new THREE.MeshStandardMaterial({
    map: surf.woodColor,
    normalMap: surf.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: '#8f6948',
    roughness: 0.72,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    map: surf.brassColor,
    roughnessMap: surf.brassRough,
    metalness: 1.0,
    roughness: 0.82,
    envMapIntensity: 1.35,
  })
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#b8683e',
    metalness: 0.90,
    roughness: 0.22,
    envMapIntensity: 1.45,
  })
  const tileColorClone = surf.tileColor.clone()
  tileColorClone.needsUpdate = true
  tileColorClone.repeat.set(8.0, 0.52)
  const tileNormalClone = surf.tileNormal.clone()
  tileNormalClone.needsUpdate = true
  tileNormalClone.repeat.set(8.0, 0.52)
  const tileRoughClone = surf.tileRough.clone()
  tileRoughClone.needsUpdate = true
  tileRoughClone.repeat.set(8.0, 0.52)
  texs.push(tileColorClone, tileNormalClone, tileRoughClone)

  const wingStoneMat = new THREE.MeshStandardMaterial({
    map: surf.stoneColor,
    normalMap: surf.stoneNormal,
    roughnessMap: surf.stoneRough,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 1.0,
    metalness: 0.02,
  })
  const cottageConsoleMat = new THREE.MeshStandardMaterial({
    map: surf.paintUpperWhite.colorMap,
    normalMap: surf.paintUpperWhite.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: surf.paintUpperWhite.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
  })
  const oakShelfMat = new THREE.MeshStandardMaterial({
    map: surf.woodColor,
    normalMap: surf.woodNormal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    color: '#c9996b',
    roughness: 0.60,
  })

  const tileMat = new THREE.MeshStandardMaterial({
    map: tileColorClone,
    normalMap: tileNormalClone,
    roughnessMap: tileRoughClone,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 1.2,
  })
  const ceramicCreamMat = new THREE.MeshStandardMaterial({
    color: '#f1ece1',
    roughness: 0.14,
    metalness: 0.04,
    envMapIntensity: 1.3,
  })
  const linenTowelMat = new THREE.MeshStandardMaterial({
    color: '#ede5d6',
    roughness: 0.94,
  })
  const sageStripeMat = new THREE.MeshStandardMaterial({
    color: '#8fa99c',
    roughness: 0.92,
  })
  const lavenderMat = new THREE.MeshStandardMaterial({
    color: '#826b9a',
    roughness: 0.85,
  })
  const rugMat = new THREE.MeshStandardMaterial({
    map: surf.rugColor,
    normalMap: surf.rugNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
  })
  const hitInvisibleMat = new THREE.MeshBasicMaterial({ visible: false })

  mats.push(
    wallMat,
    ceilingMat,
    creamWoodMat,
    beadboardMat,
    floorMat,
    beamOakMat,
    brassMat,
    copperMat,
    tileMat,
    ceramicCreamMat,
    linenTowelMat,
    sageStripeMat,
    lavenderMat,
    rugMat,
    hitInvisibleMat,
    wingStoneMat,
    cottageConsoleMat,
    oakShelfMat
  )

  const ROOM_W = 4.9 // x in [-2.45, +2.45]
  const ROOM_HALF_X = ROOM_W * 0.5
  const ROOM_D = 5.4 // z in [0, 5.4]
  const ROOM_H = 2.74

  // =========================================================================
  // 1. ENCLOSING COTTAGE WALLS, FLOOR, CEILING, SKIRTING & CROWN MOULDING
  // =========================================================================
  const backWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H)
  backWallGeo.translate(0, ROOM_H * 0.5, 0)
  geos.push(backWallGeo)
  const backWall = new THREE.Mesh(backWallGeo, wallMat)
  backWall.receiveShadow = true
  group.add(backWall)

  // Right wall (+X)
  const rightWallGeo = new THREE.PlaneGeometry(ROOM_D, ROOM_H)
  rightWallGeo.rotateY(-Math.PI / 2)
  rightWallGeo.translate(ROOM_HALF_X, ROOM_H * 0.5, ROOM_D * 0.5)
  geos.push(rightWallGeo)
  const rightWall = new THREE.Mesh(rightWallGeo, wallMat)
  rightWall.receiveShadow = true
  group.add(rightWall)

  // Rear wall behind camera (+Z) fully finished for 360° free walking & looking around!
  const frontWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H)
  frontWallGeo.rotateY(Math.PI)
  frontWallGeo.translate(0, ROOM_H * 0.5, ROOM_D)
  const rearWain = new THREE.PlaneGeometry(ROOM_W, 1.00)
  rearWain.rotateY(Math.PI)
  rearWain.translate(0, 0.50, ROOM_D - 0.006)
  const rearChair = createBevelledBox(ROOM_W - 0.04, 0.036, 0.024, 0.004)
  rearChair.translate(0, 1.005, ROOM_D - 0.012)
  // Paneled Provençal cottage exit door on rear wall (right-of-center) with brass doorknob!
  const doorCasing = createBevelledBox(0.96, 2.08, 0.040, 0.005)
  doorCasing.translate(1.15, 1.04, ROOM_D - 0.020)
  const doorLeaf = createBevelledBox(0.84, 2.00, 0.036, 0.004)
  doorLeaf.translate(1.15, 1.00, ROOM_D - 0.032)
  const doorKnob = new THREE.SphereGeometry(0.024, 12, 10)
  doorKnob.translate(0.82, 0.96, ROOM_D - 0.068)
  geos.push(frontWallGeo, rearWain, rearChair, doorCasing, doorLeaf, doorKnob)
  group.add(
    new THREE.Mesh(frontWallGeo, wallMat),
    new THREE.Mesh(rearWain, beadboardMat),
    new THREE.Mesh(rearChair, creamWoodMat),
    new THREE.Mesh(doorCasing, creamWoodMat),
    new THREE.Mesh(doorLeaf, cottageConsoleMat),
    new THREE.Mesh(doorKnob, brassMat)
  )

  // Left wall (-X) with TRUE geometric cutout for the sunlit Provençal casement window!
  // Plane rotated +PI/2 around Y maps local +x -> world -z; translate to (-ROOM_HALF_X, 0, ROOM_D/2)
  const winZMin = 0.55
  const winZMax = 1.85
  const winYMin = 0.98
  const winYMax = 2.22
  const leftShape = new THREE.Shape()
  leftShape.moveTo(-ROOM_D, 0)
  leftShape.lineTo(0, 0)
  leftShape.lineTo(0, ROOM_H)
  leftShape.lineTo(-ROOM_D, ROOM_H)
  leftShape.closePath()
  const winHole = new THREE.Path()
  winHole.moveTo(-winZMax, winYMin)
  winHole.lineTo(-winZMin, winYMin)
  winHole.lineTo(-winZMin, winYMax)
  winHole.lineTo(-winZMax, winYMax)
  winHole.closePath()
  leftShape.holes.push(winHole)
  const leftWallGeo = new THREE.ShapeGeometry(leftShape, 1)
  const lwPos = leftWallGeo.attributes.position as THREE.BufferAttribute
  const lwUv = leftWallGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < lwPos.count; i++) {
    lwUv.setXY(i, (lwPos.getX(i) + ROOM_D) / ROOM_D, lwPos.getY(i) / ROOM_H)
  }
  lwUv.needsUpdate = true
  leftWallGeo.rotateY(Math.PI / 2)
  leftWallGeo.translate(-ROOM_HALF_X, 0, 0)
  geos.push(leftWallGeo)
  const leftWall = new THREE.Mesh(leftWallGeo, wallMat)
  leftWall.castShadow = true
  leftWall.receiveShadow = true
  group.add(leftWall)

  // Plank floor + woven cottage runner rug
  const floorGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D)
  floorGeo.rotateX(-Math.PI / 2)
  floorGeo.translate(0, 0, ROOM_D * 0.5)
  geos.push(floorGeo)
  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  floorMesh.receiveShadow = true
  group.add(floorMesh)

  const rugGeo = createBevelledBox(1.88, 0.008, 0.82, 0.003)
  rugGeo.translate(0, 0.004, 1.08)
  geos.push(rugGeo)
  const rugMesh = new THREE.Mesh(rugGeo, rugMat)
  rugMesh.receiveShadow = true
  group.add(rugMesh)

  // Braided cream fringe tassels along both ends of the runner rug + cozy stove hearth mat!
  const fringeParts: THREE.BufferGeometry[] = []
  for (const sx of [-0.96, 0.96]) {
    for (let f = 0; f < 16; f++) {
      const fz = 1.08 - 0.36 + (f / 15) * 0.72
      const t = createBevelledBox(0.044, 0.004, 0.012, 0.001)
      t.translate(sx, 0.0025, fz)
      fringeParts.push(t)
    }
  }
  const fni = fringeParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedFringe = mergeGeometries(fni, false)!
  for (const g of fringeParts) g.dispose()
  for (const g of fni) g.dispose()
  geos.push(mergedFringe)
  group.add(new THREE.Mesh(mergedFringe, linenTowelMat))

  // Second smaller woven hearth mat in front of the Provençal cooking stove!
  const stoveMatGeo = createBevelledBox(0.84, 0.008, 0.54, 0.003)
  stoveMatGeo.translate(-1.86, 0.004, 0.94)
  geos.push(stoveMatGeo)
  const stoveMatMesh = new THREE.Mesh(stoveMatGeo, rugMat)
  stoveMatMesh.receiveShadow = true
  group.add(stoveMatMesh)

  // Ceiling + whitewashed timber planking + 3 heavy hand-hewn oak crossbeams + 2 longitudinal purlins + wall corbels!
  const ceilGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D)
  ceilGeo.rotateX(Math.PI / 2)
  ceilGeo.translate(0, ROOM_H, ROOM_D * 0.5)
  geos.push(ceilGeo)
  const ceilMesh = new THREE.Mesh(ceilGeo, ceilingMat)
  ceilMesh.receiveShadow = true
  group.add(ceilMesh)

  const beamParts: THREE.BufferGeometry[] = []
  for (const bz of [0.35, 1.55, 2.85, 4.15]) {
    const b = createBevelledBox(ROOM_W, 0.115, 0.125, 0.006)
    b.translate(0, ROOM_H - 0.058, bz)
    beamParts.push(b)
    // Carved oak wall corbel brackets anchoring each main beam to left & right walls!
    for (const sx of [-1, 1]) {
      const corbel = createBevelledBox(0.14, 0.13, 0.095, 0.006)
      corbel.translate(sx * (ROOM_HALF_X - 0.07), ROOM_H - 0.16, bz)
      const brace = createBevelledBox(0.07, 0.10, 0.085, 0.005)
      brace.translate(sx * (ROOM_HALF_X - 0.035), ROOM_H - 0.24, bz)
      beamParts.push(corbel, brace)
    }
  }
  // Longitudinal ceiling timber purlins connecting beams into a true coffered cottage roof!
  for (const px of [-1.25, 1.25]) {
    const purlin = createBevelledBox(0.082, 0.072, ROOM_D, 0.005)
    purlin.translate(px, ROOM_H - 0.036, ROOM_D * 0.5)
    beamParts.push(purlin)
  }
  const bmNonIdx = beamParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedBeams = mergeGeometries(bmNonIdx, false)!
  for (const g of beamParts) g.dispose()
  for (const g of bmNonIdx) g.dispose()
  geos.push(mergedBeams)
  const beamsMesh = new THREE.Mesh(mergedBeams, beamOakMat)
  beamsMesh.castShadow = true
  beamsMesh.receiveShadow = true
  group.add(beamsMesh)

  // Cream skirting baseboards & ceiling cornice trim along all visible walls
  const trimParts: THREE.BufferGeometry[] = []
  const backSkirt = createBevelledBox(ROOM_W, 0.115, 0.018, 0.0025)
  backSkirt.translate(0, 0.0575, 0.009)
  const backCrown = createBevelledBox(ROOM_W, 0.055, 0.032, 0.003)
  backCrown.translate(0, ROOM_H - 0.0275, 0.016)
  trimParts.push(backSkirt, backCrown)

  for (const sx of [-1, 1]) {
    const sSkirt = createBevelledBox(0.018, 0.115, ROOM_D, 0.0025)
    sSkirt.translate(sx * (ROOM_HALF_X - 0.009), 0.0575, ROOM_D * 0.5)
    const sCrown = createBevelledBox(0.032, 0.055, ROOM_D, 0.003)
    sCrown.translate(sx * (ROOM_HALF_X - 0.016), ROOM_H - 0.0275, ROOM_D * 0.5)
    trimParts.push(sSkirt, sCrown)
  }
  const trNonIdx = trimParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedTrim = mergeGeometries(trNonIdx, false)!
  for (const g of trimParts) g.dispose()
  for (const g of trNonIdx) g.dispose()
  geos.push(mergedTrim)
  const trimMesh = new THREE.Mesh(mergedTrim, creamWoodMat)
  trimMesh.receiveShadow = true
  group.add(trimMesh)

  // =========================================================================
  // 2. HAND-GLAZED WALL-TO-WALL BACKSPLASH TILE + ANTIQUE BRASS UTENSIL RAIL + WALL SWITCH
  // =========================================================================
  const bsW = ROOM_W - 0.02
  const bsH = 0.34
  const bsGeo = createBevelledBox(bsW, bsH, 0.012, 0.0018)
  bsGeo.translate(0.0, 1.11, 0.006)
  geos.push(bsGeo)
  const bsMesh = new THREE.Mesh(bsGeo, tileMat)
  bsMesh.receiveShadow = true
  group.add(bsMesh)

  // Subtle cream stone pencil-liner molding capping the full wall-to-wall backsplash
  const capTrimGeo = createBevelledBox(bsW, 0.018, 0.018, 0.003)
  capTrimGeo.translate(0.0, 1.284, 0.009)
  geos.push(capTrimGeo)
  const capTrimMesh = new THREE.Mesh(capTrimGeo, creamWoodMat)
  capTrimMesh.castShadow = true
  capTrimMesh.receiveShadow = true
  group.add(capTrimMesh)

  // =========================================================================
  // 2B. WALL-TO-WALL PROVENÇAL COUNTER WINGS (Left x: -2.44..-0.70, Right x: +0.72..+2.44)
  //     Flush stone worktops at y=0.81 + matching backsplash + cottage timber consoles & lower pot racks!
  // =========================================================================
  const wingStoneParts: THREE.BufferGeometry[] = []
  const wingApronParts: THREE.BufferGeometry[] = []
  const wingOakParts: THREE.BufferGeometry[] = []
  const wingBrassParts: THREE.BufferGeometry[] = []

  const buildCounterWing = (x0: number, x1: number) => {
    const w = x1 - x0
    const cx = (x0 + x1) * 0.5
    const topY = 0.81
    const thick = 0.033
    const depth = 0.58

    // Flush bevelled stone countertop slab + 0.14 m stone backsplash (0..1 clamped UVs matching center slab!)
    const slab = createBevelledBox(w, thick, depth, 0.0035)
    slab.translate(cx, topY - thick * 0.5, depth * 0.5)
    {
      const pos = slab.attributes.position as THREE.BufferAttribute
      const norm = slab.attributes.normal as THREE.BufferAttribute
      const uv = slab.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i)
        const py = pos.getY(i)
        const pz = pos.getZ(i)
        const u = THREE.MathUtils.clamp((px - x0) / Math.max(0.01, w), 0, 1)
        const ny = Math.abs(norm.getY(i))
        if (ny > 0.5) {
          uv.setXY(i, u, THREE.MathUtils.clamp(pz / depth, 0, 1))
        } else {
          uv.setXY(i, u, THREE.MathUtils.clamp((py - (topY - thick)) / 0.14, 0, 1))
        }
      }
      uv.needsUpdate = true
    }
    wingStoneParts.push(slab)

    const splash = createBevelledBox(w, 0.14, 0.020, 0.0025)
    splash.translate(cx, topY + 0.068, 0.010)
    {
      const pos = splash.attributes.position as THREE.BufferAttribute
      const uv = splash.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(
          i,
          THREE.MathUtils.clamp((pos.getX(i) - x0) / Math.max(0.01, w), 0, 1),
          THREE.MathUtils.clamp((pos.getY(i) - topY) / 0.58, 0, 1)
        )
      }
      uv.needsUpdate = true
    }
    wingStoneParts.push(splash)

    // Painted distressed-cream apron skirt + decorative recessed cottage molding strip
    const apronH = 0.088
    const apronFront = createBevelledBox(w - 0.03, apronH, 0.022, 0.0025)
    apronFront.translate(cx, topY - thick - apronH * 0.5, 0.53)
    const apronSideL = createBevelledBox(0.022, apronH, 0.48, 0.002)
    apronSideL.translate(x0 + 0.032, topY - thick - apronH * 0.5, 0.29)
    const apronSideR = createBevelledBox(0.022, apronH, 0.48, 0.002)
    apronSideR.translate(x1 - 0.032, topY - thick - apronH * 0.5, 0.29)
    const apronBack = createBevelledBox(w - 0.04, apronH, 0.018, 0.002)
    apronBack.translate(cx, topY - thick - apronH * 0.5, 0.05)
    wingApronParts.push(apronFront, apronSideL, apronSideR, apronBack)

    // Beadboard wainscoting back panel underneath each open wing for warm cottage depth
    const underBack = createBevelledBox(w - 0.05, 0.74, 0.014, 0.001)
    underBack.translate(cx, 0.39, 0.022)
    wingApronParts.push(underBack)

    // 6 turned & tapered French oak console legs (outer, center, inner × front & back)
    const legXs = [x0 + 0.048, cx, x1 - 0.048]
    const legZs = [0.068, 0.515]
    for (const lx of legXs) {
      for (const lz of legZs) {
        const legPost = createBevelledBox(0.048, 0.774, 0.048, 0.005)
        legPost.translate(lx, 0.387, lz)
        wingOakParts.push(legPost)
        // Subtle turned collar ring at shelf & top apron height
        const collar = new THREE.CylinderGeometry(0.030, 0.030, 0.016, 14)
        collar.translate(lx, 0.252, lz)
        wingOakParts.push(collar)
      }
    }

    // Generous lower oak pot-rack shelf (surfaceY = 0.254 m) with slatted planks & front stretcher rail
    const shelfY = 0.240
    const shelfMain = createBevelledBox(w - 0.05, 0.026, 0.46, 0.003)
    shelfMain.translate(cx, shelfY, 0.29)
    wingOakParts.push(shelfMain)

    // Subtle brass decorative cup-pulls on the two bay aprons for cohesive Provençal craftsmanship
    for (const bx of [x0 + w * 0.26, x0 + w * 0.74]) {
      const knob = new THREE.SphereGeometry(0.012, 12, 10)
      knob.translate(bx, topY - thick - apronH * 0.5, 0.552)
      const plate = new THREE.CylinderGeometry(0.018, 0.019, 0.005, 14)
      plate.rotateX(Math.PI / 2)
      plate.translate(bx, topY - thick - apronH * 0.5, 0.542)
      wingBrassParts.push(knob, plate)
    }
  }

  buildCounterWing(-ROOM_HALF_X + 0.01, -0.70)
  buildCounterWing(0.72, ROOM_HALF_X - 0.01)

  // Floating oak wall display shelves on far-left & far-right back wall (with antique-brass brackets!)
  const addWallShelf = (x0: number, x1: number, y: number) => {
    const w = x1 - x0
    const cx = (x0 + x1) * 0.5
    const plank = createBevelledBox(w, 0.028, 0.235, 0.003)
    plank.translate(cx, y, 0.122)
    wingOakParts.push(plank)
    for (const bx of [x0 + 0.10, x1 - 0.10]) {
      const vArm = createBevelledBox(0.014, 0.13, 0.016, 0.002)
      vArm.translate(bx, y - 0.078, 0.016)
      const hArm = createBevelledBox(0.014, 0.014, 0.19, 0.002)
      hArm.translate(bx, y - 0.020, 0.105)
      const diag = new THREE.CylinderGeometry(0.0045, 0.0045, 0.165, 8)
      diag.rotateX(Math.PI * 0.29)
      diag.translate(bx, y - 0.072, 0.088)
      wingBrassParts.push(vArm, hArm, diag)
    }
  }
  addWallShelf(-2.35, -1.62, 1.48)
  addWallShelf(1.68, 2.36, 1.48)

  const mergeParts = (arr: THREE.BufferGeometry[]) => {
    const ni = arr.map((g) => (g.index ? g.toNonIndexed() : g))
    const merged = mergeGeometries(ni, false)!
    for (const g of arr) g.dispose()
    for (const g of ni) g.dispose()
    geos.push(merged)
    return merged
  }

  const wingStoneMesh = new THREE.Mesh(mergeParts(wingStoneParts), wingStoneMat)
  wingStoneMesh.name = 'wing-stone-countertops'
  wingStoneMesh.castShadow = true
  wingStoneMesh.receiveShadow = true
  group.add(wingStoneMesh)

  const wingApronMesh = new THREE.Mesh(mergeParts(wingApronParts), cottageConsoleMat)
  wingApronMesh.castShadow = true
  wingApronMesh.receiveShadow = true
  group.add(wingApronMesh)

  const wingOakMesh = new THREE.Mesh(mergeParts(wingOakParts), oakShelfMat)
  wingOakMesh.castShadow = true
  wingOakMesh.receiveShadow = true
  group.add(wingOakMesh)

  const wingBrassMesh = new THREE.Mesh(mergeParts(wingBrassParts), brassMat)
  wingBrassMesh.castShadow = true
  group.add(wingBrassMesh)

  // Antique brass hanging utensil rail on left-center backsplash (clear of cutting board & tap!)
  const railBar = new THREE.CylinderGeometry(0.0055, 0.0055, 0.50, 14)
  railBar.rotateZ(Math.PI / 2)
  railBar.translate(-0.24, 1.185, 0.036)
  const railParts: THREE.BufferGeometry[] = [railBar]
  for (const bx of [-0.47, -0.01]) {
    const post = new THREE.CylinderGeometry(0.005, 0.006, 0.034, 10)
    post.rotateX(Math.PI / 2)
    post.translate(bx, 1.185, 0.020)
    const plate = new THREE.CylinderGeometry(0.014, 0.014, 0.005, 14)
    plate.rotateX(Math.PI / 2)
    plate.translate(bx, 1.185, 0.013)
    railParts.push(post, plate)
  }
  // 4 small brass S-hooks along the rail
  for (const hx of [-0.40, -0.28, -0.17, -0.08]) {
    const hk = new THREE.TorusGeometry(0.0085, 0.0018, 6, 14)
    hk.translate(hx, 1.174, 0.036)
    railParts.push(hk)
  }
  const rNonIdx = railParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedRail = mergeGeometries(rNonIdx, false)!
  for (const g of railParts) g.dispose()
  for (const g of rNonIdx) g.dispose()
  geos.push(mergedRail)
  const railMesh = new THREE.Mesh(mergedRail, brassMat)
  railMesh.castShadow = true
  group.add(railMesh)

  // Hanging forged copper ladle (hollow scoop + flat handle + hook) & perforated skimmer on hooks 2 & 3!
  const ladleHandle = createBevelledBox(0.0075, 0.145, 0.003, 0.0008)
  ladleHandle.translate(-0.28, 1.095, 0.038)
  const ladleHook = new THREE.TorusGeometry(0.0065, 0.0016, 6, 12, Math.PI * 1.4)
  ladleHook.translate(-0.28, 1.170, 0.038)
  const ladleBowl = new THREE.SphereGeometry(0.024, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52)
  ladleBowl.rotateX(Math.PI * 0.35)
  ladleBowl.translate(-0.28, 1.018, 0.046)
  const ladleRim = new THREE.TorusGeometry(0.0235, 0.0018, 6, 18)
  ladleRim.rotateX(Math.PI * 0.15)
  ladleRim.translate(-0.28, 1.018, 0.046)

  const skimHandle = createBevelledBox(0.0075, 0.138, 0.003, 0.0008)
  skimHandle.translate(-0.17, 1.098, 0.038)
  const skimHook = new THREE.TorusGeometry(0.0065, 0.0016, 6, 12, Math.PI * 1.4)
  skimHook.translate(-0.17, 1.170, 0.038)
  const skimOuter = new THREE.TorusGeometry(0.026, 0.0026, 8, 20)
  skimOuter.translate(-0.17, 1.018, 0.039)
  const skimInner = new THREE.TorusGeometry(0.015, 0.0014, 6, 16)
  skimInner.translate(-0.17, 1.018, 0.039)
  const skimWire1 = new THREE.CylinderGeometry(0.0011, 0.0011, 0.050, 6)
  skimWire1.translate(-0.17, 1.018, 0.039)
  const skimWire2 = new THREE.CylinderGeometry(0.0011, 0.0011, 0.050, 6)
  skimWire2.rotateZ(Math.PI / 2)
  skimWire2.translate(-0.17, 1.018, 0.039)

  const rawCu = [ladleHandle, ladleHook, ladleBowl, ladleRim, skimHandle, skimHook, skimOuter, skimInner, skimWire1, skimWire2]
  const cuParts = rawCu.map((g) => (g.index ? g.toNonIndexed() : g.clone()))
  const mergedCopperUtensils = mergeGeometries(cuParts, false)!
  for (const g of rawCu) g.dispose()
  for (const g of cuParts) g.dispose()
  geos.push(mergedCopperUtensils)
  const cuMesh = new THREE.Mesh(mergedCopperUtensils, copperMat)
  cuMesh.castShadow = true
  group.add(cuMesh)

  // Folded striped linen kitchen towel draped over left side of rail (hook 1)
  const towelGeo = createBevelledBox(0.072, 0.15, 0.018, 0.006)
  towelGeo.translate(-0.40, 1.105, 0.038)
  const stripeGeo = new THREE.BoxGeometry(0.074, 0.014, 0.020)
  stripeGeo.translate(-0.40, 1.055, 0.038)
  geos.push(towelGeo, stripeGeo)
  const towelMesh = new THREE.Mesh(towelGeo, linenTowelMat)
  towelMesh.castShadow = true
  group.add(towelMesh, new THREE.Mesh(stripeGeo, sageStripeMat))

  // Tiny hanging dried lavender bunch on hook 4
  const lavParts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 6; i++) {
    const ang = (i - 2.5) * 0.14
    const sp = new THREE.ConeGeometry(0.0055, 0.048, 6)
    sp.rotateZ(Math.PI + ang)
    sp.translate(-0.08 + Math.sin(ang) * 0.014, 1.115 - Math.abs(ang) * 0.01, 0.039)
    lavParts.push(sp.index ? sp.toNonIndexed() : sp.clone())
    sp.dispose()
  }
  const mergedLav = mergeGeometries(lavParts, false)!
  for (const g of lavParts) g.dispose()
  geos.push(mergedLav)
  group.add(new THREE.Mesh(mergedLav, lavenderMat))

  // Clickable Vintage Brass Wall Toggle Switch (controls Under-Cabinet Light!)
  const swGroup = new THREE.Group()
  swGroup.position.set(0.64, 1.11, 0.014)
  const swPlate = createBevelledBox(0.056, 0.082, 0.008, 0.002)
  const swToggle = new THREE.CylinderGeometry(0.004, 0.0055, 0.022, 10)
  swToggle.rotateX(Math.PI / 2)
  swToggle.translate(0, 0, 0.011)
  const swHitGeo = new THREE.SphereGeometry(0.055, 8, 8)
  geos.push(swPlate, swToggle, swHitGeo)
  swGroup.add(new THREE.Mesh(swPlate, brassMat))
  const swToggleMesh = new THREE.Mesh(swToggle, brassMat)
  swToggleMesh.position.z = 0.004
  swGroup.add(swToggleMesh)
  const wallSwitchHit = new THREE.Mesh(swHitGeo, hitInvisibleMat)
  wallSwitchHit.name = 'under-cabinet-wall-switch'
  swGroup.add(wallSwitchHit)
  group.add(swGroup)

  const setWallSwitchVisual = (on: boolean) => {
    swToggleMesh.rotation.x = on ? -0.38 : 0.38
  }
  setWallSwitchVisual(false)

  // =========================================================================
  // 3. LEFT-WALL SUNLIT PROVENÇAL FRENCH CASEMENT WINDOW + CURTAINS + 3D FLOWER BOX + VISTA
  // =========================================================================
  const winGroup = new THREE.Group()
  const winW = winZMax - winZMin // 1.30 m
  const winH = winYMax - winYMin // 1.24 m
  const winCZ = (winZMin + winZMax) * 0.5
  const winCY = (winYMin + winYMax) * 0.5
  winGroup.position.set(-ROOM_HALF_X + 0.01, winCY, winCZ)
  winGroup.rotation.y = Math.PI / 2

  const wfParts: THREE.BufferGeometry[] = []
  // Deep architectural outer casing + recessed jamb reveal + projecting moulded sill!
  const fTop = createBevelledBox(winW + 0.16, 0.082, 0.115, 0.005)
  fTop.translate(0, winH * 0.5 + 0.035, -0.005)
  const fBot = createBevelledBox(winW + 0.22, 0.052, 0.175, 0.005)
  fBot.translate(0, -winH * 0.5 - 0.022, 0.045)
  const fApron = createBevelledBox(winW + 0.14, 0.048, 0.024, 0.003)
  fApron.translate(0, -winH * 0.5 - 0.068, 0.012)
  const fL = createBevelledBox(0.082, winH + 0.08, 0.115, 0.005)
  fL.translate(-winW * 0.5 - 0.035, 0, -0.005)
  const fR = createBevelledBox(0.082, winH + 0.08, 0.115, 0.005)
  fR.translate(winW * 0.5 + 0.035, 0, -0.005)
  // Double French casement sash stiles + crisp bevelled muntins (6 cottage panes)
  const vMidL = createBevelledBox(0.024, winH - 0.02, 0.048, 0.002)
  vMidL.translate(-0.014, 0, -0.014)
  const vMidR = createBevelledBox(0.024, winH - 0.02, 0.048, 0.002)
  vMidR.translate(0.014, 0, -0.014)
  const sashL = createBevelledBox(0.026, winH - 0.02, 0.042, 0.002)
  sashL.translate(-winW * 0.5 + 0.016, 0, -0.014)
  const sashR = createBevelledBox(0.026, winH - 0.02, 0.042, 0.002)
  sashR.translate(winW * 0.5 - 0.016, 0, -0.014)
  const h1 = createBevelledBox(winW - 0.02, 0.024, 0.034, 0.002)
  h1.translate(0, winH * 0.17, -0.014)
  const h2 = createBevelledBox(winW - 0.02, 0.024, 0.034, 0.002)
  h2.translate(0, -winH * 0.17, -0.014)
  wfParts.push(fTop, fBot, fApron, fL, fR, vMidL, vMidR, sashL, sashR, h1, h2)

  const wfNonIdx = wfParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedWinFrame = mergeGeometries(wfNonIdx, false)!
  for (const g of wfParts) g.dispose()
  for (const g of wfNonIdx) g.dispose()
  geos.push(mergedWinFrame)
  const winFrameMesh = new THREE.Mesh(mergedWinFrame, creamWoodMat)
  winFrameMesh.castShadow = true
  winFrameMesh.receiveShadow = true
  winGroup.add(winFrameMesh)

  // Antique brass casement espagnolette handle, hinges & curtain rod with finials!
  const winHardware: THREE.BufferGeometry[] = []
  const latchPlate = createBevelledBox(0.020, 0.088, 0.008, 0.002)
  latchPlate.translate(0.014, -0.05, 0.012)
  const latchHandle = new THREE.CylinderGeometry(0.0055, 0.0045, 0.068, 10)
  latchHandle.rotateZ(0.28)
  latchHandle.translate(0.026, -0.075, 0.028)
  const curtainRod = new THREE.CylinderGeometry(0.007, 0.007, winW + 0.42, 12)
  curtainRod.rotateZ(Math.PI / 2)
  curtainRod.translate(0, winH * 0.5 + 0.125, 0.068)
  winHardware.push(latchPlate, latchHandle, curtainRod)
  for (const fx of [-(winW * 0.5 + 0.22), winW * 0.5 + 0.22]) {
    const fin = new THREE.SphereGeometry(0.018, 12, 10)
    fin.translate(fx, winH * 0.5 + 0.125, 0.068)
    winHardware.push(fin)
  }
  for (const bx of [-(winW * 0.5 + 0.10), winW * 0.5 + 0.10]) {
    const brk = new THREE.CylinderGeometry(0.005, 0.006, 0.068, 8)
    brk.rotateX(Math.PI / 2)
    brk.translate(bx, winH * 0.5 + 0.125, 0.034)
    winHardware.push(brk)
  }
  const winHwMesh = new THREE.Mesh(mergeParts(winHardware), brassMat)
  winHwMesh.castShadow = true
  winGroup.add(winHwMesh)

  // Sheer pleated cream-linen cottage café curtains gathered gracefully to both sides!
  const sheerCurtainMat = new THREE.MeshStandardMaterial({
    color: '#f5efe4',
    roughness: 0.92,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  })
  mats.push(sheerCurtainMat)
  for (const side of [-1, 1]) {
    const cGeo = new THREE.PlaneGeometry(0.32, winH + 0.22, 10, 12)
    const cPos = cGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < cPos.count; i++) {
      const px = cPos.getX(i)
      const py = cPos.getY(i)
      const u = (px + 0.16) / 0.32
      const v = (py + (winH + 0.22) * 0.5) / (winH + 0.22) // 0 bottom .. 1 top
      const pinch = Math.exp(-Math.pow((v - 0.35) / 0.22, 2))
      const sweepX = side * pinch * (1 - u * side * 0.5) * 0.11
      const pleatZ = Math.sin(u * Math.PI * 7) * 0.022 * (1 - pinch * 0.45) + 0.015
      cPos.setXYZ(i, px * (1 - pinch * 0.36) + sweepX, py, pleatZ)
    }
    cGeo.computeVertexNormals()
    geos.push(cGeo)
    const cMesh = new THREE.Mesh(cGeo, sheerCurtainMat)
    cMesh.position.set(side * (winW * 0.5 + 0.01), 0.01, 0.062)
    cMesh.castShadow = true
    winGroup.add(cMesh)
    // Sage linen tie-back band hugging each curtain waist
    const tie = createBevelledBox(0.18, 0.026, 0.055, 0.005)
    tie.translate(side * (winW * 0.5 + 0.065), -0.18, 0.062)
    geos.push(tie)
    winGroup.add(new THREE.Mesh(tie, sageStripeMat))
  }

  // Subtle glinting reflective window glass sheet inside the casement
  const winGlassMat = new THREE.MeshStandardMaterial({
    color: '#e8f4f6',
    roughness: 0.05,
    metalness: 0.15,
    transparent: true,
    opacity: 0.14,
    envMapIntensity: 1.6,
    depthWrite: false,
  })
  mats.push(winGlassMat)
  const winGlassGeo = new THREE.PlaneGeometry(winW - 0.04, winH - 0.04)
  geos.push(winGlassGeo)
  const winGlass = new THREE.Mesh(winGlassGeo, winGlassMat)
  winGlass.position.z = -0.024
  winGroup.add(winGlass)

  // Deep recessed sunlit Provençal countryside garden vista photo (instant procedural fallback -> photorealistic JPEG!)
  const vistaFallbackTex = createWindowVistaTexture()
  texs.push(vistaFallbackTex)
  const vistaMat = new THREE.MeshStandardMaterial({
    map: vistaFallbackTex,
    emissiveMap: vistaFallbackTex,
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#fff5e0'),
    emissiveIntensity: 1.08,
    roughness: 0.92,
  })
  mats.push(vistaMat)

  const vistaLoader = new THREE.TextureLoader()
  const baseUrl = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'
  const vistaPhotoUrl = `${baseUrl}window-vista.jpg`
  vistaLoader.load(
    vistaPhotoUrl,
    (loadedTex) => {
      loadedTex.colorSpace = THREE.SRGBColorSpace
      loadedTex.minFilter = THREE.LinearMipmapLinearFilter
      loadedTex.magFilter = THREE.LinearFilter
      loadedTex.anisotropy = 4
      loadedTex.needsUpdate = true
      texs.push(loadedTex)
      vistaMat.map = loadedTex
      vistaMat.emissiveMap = loadedTex
      vistaMat.needsUpdate = true
    },
    undefined,
    () => {
      // Keep procedural vista seamlessly if offline
    }
  )

  // Wide recessed exterior diorama plane (16:9 ratio!) gives natural 3D parallax as you walk & orbit inside the room!
  const vistaGeo = new THREE.PlaneGeometry(2.65, 1.50)
  const vistaMesh = new THREE.Mesh(vistaGeo, vistaMat)
  vistaMesh.position.set(0, 0.02, -0.34)
  geos.push(vistaGeo)
  winGroup.add(vistaMesh)

  // Soft slanting volumetric sunbeam entering from left window
  const rayCanvas = document.createElement('canvas')
  rayCanvas.width = 128
  rayCanvas.height = 256
  const rctx = rayCanvas.getContext('2d')!
  const rg = rctx.createLinearGradient(0, 0, 0, 256)
  rg.addColorStop(0, 'rgba(255, 245, 214, 0.24)')
  rg.addColorStop(0.55, 'rgba(255, 236, 194, 0.08)')
  rg.addColorStop(1, 'rgba(255, 228, 180, 0)')
  rctx.fillStyle = rg
  rctx.fillRect(0, 0, 128, 256)
  const rayTex = createCanvasTexture(rayCanvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  texs.push(rayTex)
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    color: new THREE.Color('#fff2d2'),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
  mats.push(rayMat)
  const rayGeo = new THREE.PlaneGeometry(winW * 0.92, 2.2)
  rayGeo.translate(0, -1.05, 0)
  rayGeo.rotateX(-0.74)
  geos.push(rayGeo)
  const rayMesh = new THREE.Mesh(rayGeo, rayMat)
  rayMesh.position.set(0, 0.18, 0.03)
  rayMesh.renderOrder = 4
  winGroup.add(rayMesh)
  group.add(winGroup)

  // Left wall additional decor: vintage brass wall sconce lantern + hanging dried garlic/herb braid + framed print!
  const leftDecorBrass: THREE.BufferGeometry[] = []
  const sconceBack = new THREE.CylinderGeometry(0.044, 0.048, 0.014, 18)
  sconceBack.rotateZ(-Math.PI / 2)
  sconceBack.translate(-ROOM_HALF_X + 0.008, 1.72, 2.26)
  const sconceArm = new THREE.CylinderGeometry(0.0055, 0.006, 0.11, 8)
  sconceArm.rotateZ(-Math.PI / 2)
  sconceArm.translate(-ROOM_HALF_X + 0.062, 1.72, 2.26)
  const sconceCup = new THREE.CylinderGeometry(0.022, 0.015, 0.032, 14)
  sconceCup.translate(-ROOM_HALF_X + 0.112, 1.74, 2.26)
  leftDecorBrass.push(sconceBack, sconceArm, sconceCup)
  group.add(new THREE.Mesh(mergeParts(leftDecorBrass), brassMat))

  const sconceGlobeGeo = new THREE.SphereGeometry(0.048, 14, 12)
  sconceGlobeGeo.scale(1, 1.15, 1)
  sconceGlobeGeo.translate(-ROOM_HALF_X + 0.112, 1.79, 2.26)
  geos.push(sconceGlobeGeo)
  const sconceGlobeMat = new THREE.MeshStandardMaterial({
    color: '#f8f2e4',
    emissive: new THREE.Color('#ffcb82'),
    emissiveIntensity: 0,
    roughness: 0.18,
  })
  mats.push(sconceGlobeMat)
  group.add(new THREE.Mesh(sconceGlobeGeo, sconceGlobeMat))

  // Braided dried garlic bulbs hanging beside the window on the left wall
  const garlicParts: THREE.BufferGeometry[] = []
  for (let gIdx = 0; gIdx < 5; gIdx++) {
    const bulb = new THREE.SphereGeometry(0.022 - gIdx * 0.0015, 10, 8)
    bulb.scale(0.85, 1.0, 1.05)
    bulb.translate(-ROOM_HALF_X + 0.026, 1.56 - gIdx * 0.048, 0.34 + (gIdx % 2 === 0 ? -0.012 : 0.012))
    garlicParts.push(bulb)
  }
  group.add(new THREE.Mesh(mergeParts(garlicParts), linenTowelMat))

  // =========================================================================
  // 4. BACK-WALL ACCENTS (Left Framed Botanical Print & Right Decorative Plates) + RIGHT WALL SHELVES
  // =========================================================================
  const botTex = createBotanicalPrintTexture()
  texs.push(botTex)
  const botMat = new THREE.MeshStandardMaterial({ map: botTex, roughness: 0.82 })
  mats.push(botMat)

  const frameGroup = new THREE.Group()
  frameGroup.position.set(-1.38, 1.62, 0.014)
  const pfOuter = createBevelledBox(0.36, 0.46, 0.020, 0.003)
  const pfArt = new THREE.PlaneGeometry(0.30, 0.40)
  pfArt.translate(0, 0, 0.011)
  geos.push(pfOuter, pfArt)
  const pfMesh = new THREE.Mesh(pfOuter, beamOakMat)
  pfMesh.castShadow = true
  frameGroup.add(pfMesh, new THREE.Mesh(pfArt, botMat))
  group.add(frameGroup)

  // Two hand-painted Provençal stoneware collector plates mounted on right back wall
  const plateConfigs: Array<[number, number, number, string, number]> = [
    [1.34, 1.78, 0.115, '#5d8498', 0],
    [1.46, 1.49, 0.092, '#c87e74', 1],
  ]
  for (const [px, py, pr, accent, seed] of plateConfigs) {
    const pTex = createPaintedPlateTexture(accent, seed)
    texs.push(pTex)
    const pFaceMat = new THREE.MeshStandardMaterial({
      map: pTex,
      roughness: 0.14,
      metalness: 0.04,
      envMapIntensity: 1.3,
    })
    mats.push(pFaceMat)
    const dpGeo = new THREE.CylinderGeometry(pr, pr * 0.72, 0.018, 32)
    dpGeo.rotateX(Math.PI / 2)
    dpGeo.translate(px, py, 0.012)
    const faceGeo = new THREE.CircleGeometry(pr * 0.97, 32)
    faceGeo.translate(px, py, 0.022)
    geos.push(dpGeo, faceGeo)
    const dpMesh = new THREE.Mesh(dpGeo, ceramicCreamMat)
    dpMesh.castShadow = true
    group.add(dpMesh, new THREE.Mesh(faceGeo, pFaceMat))
  }

  // Vintage French enamel & brass kitchen wall clock on back wall right of upper cabinet!
  const clockTex = createClockFaceTexture()
  texs.push(clockTex)
  const clockFaceMat = new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.22, envMapIntensity: 1.2 })
  mats.push(clockFaceMat)
  const clockBody = new THREE.CylinderGeometry(0.118, 0.122, 0.028, 32)
  clockBody.rotateX(Math.PI / 2)
  clockBody.translate(1.06, 1.98, 0.015)
  const clockFace = new THREE.CircleGeometry(0.108, 32)
  clockFace.translate(1.06, 1.98, 0.030)
  geos.push(clockBody, clockFace)
  const clockMesh = new THREE.Mesh(clockBody, brassMat)
  clockMesh.castShadow = true
  group.add(clockMesh, new THREE.Mesh(clockFace, clockFaceMat))

  // Right wall cream beadboard wainscoting + moulded chair-rail cap + 2 richly stocked rustic oak pantry shelves!
  const wainGeo = new THREE.PlaneGeometry(ROOM_D - 0.1, 1.02)
  wainGeo.rotateY(-Math.PI / 2)
  wainGeo.translate(ROOM_HALF_X - 0.006, 0.51, ROOM_D * 0.5)
  const chairRail = createBevelledBox(0.026, 0.036, ROOM_D - 0.06, 0.004)
  chairRail.translate(ROOM_HALF_X - 0.013, 1.028, ROOM_D * 0.5)
  geos.push(wainGeo, chairRail)
  const wainMesh = new THREE.Mesh(wainGeo, beadboardMat)
  wainMesh.receiveShadow = true
  group.add(wainMesh, new THREE.Mesh(chairRail, creamWoodMat))

  // Left wall beadboard wainscoting + chair rail below the window too!
  const leftWain = new THREE.PlaneGeometry(ROOM_D - 0.1, 0.96)
  leftWain.rotateY(Math.PI / 2)
  leftWain.translate(-ROOM_HALF_X + 0.006, 0.48, ROOM_D * 0.5)
  const leftChair = createBevelledBox(0.026, 0.034, ROOM_D - 0.06, 0.004)
  leftChair.translate(-ROOM_HALF_X + 0.013, 0.962, ROOM_D * 0.5)
  geos.push(leftWain, leftChair)
  group.add(new THREE.Mesh(leftWain, beadboardMat), new THREE.Mesh(leftChair, creamWoodMat))

  const rightShelfBrackets: THREE.BufferGeometry[] = []
  for (const sy of [1.38, 1.78]) {
    const sh = createBevelledBox(0.22, 0.028, 1.32, 0.003)
    sh.translate(ROOM_HALF_X - 0.11, sy, 1.28)
    geos.push(sh)
    const shm = new THREE.Mesh(sh, beamOakMat)
    shm.castShadow = true
    shm.receiveShadow = true
    group.add(shm)
    for (const bz of [0.80, 1.76]) {
      const vArm = createBevelledBox(0.016, 0.12, 0.016, 0.002)
      vArm.translate(ROOM_HALF_X - 0.016, sy - 0.072, bz)
      const hArm = createBevelledBox(0.18, 0.014, 0.016, 0.002)
      hArm.translate(ROOM_HALF_X - 0.10, sy - 0.020, bz)
      rightShelfBrackets.push(vArm, hArm)
    }
  }
  group.add(new THREE.Mesh(mergeParts(rightShelfBrackets), brassMat))

  // Stock the right-wall oak pantry shelves with realistic glazed stoneware stacks, pitchers & copper moulds!
  const rwCeramParts: THREE.BufferGeometry[] = []
  const rwCopperParts: THREE.BufferGeometry[] = []
  // Lower right shelf (y = 1.394): plate stacks, soup bowls, stoneware jug
  for (let p = 0; p < 5; p++) {
    const pl = new THREE.CylinderGeometry(0.088, 0.064, 0.014, 22)
    pl.translate(ROOM_HALF_X - 0.11, 1.402 + p * 0.014, 0.86)
    rwCeramParts.push(pl)
  }
  for (let b = 0; b < 3; b++) {
    const bw = new THREE.CylinderGeometry(0.066, 0.042, 0.040, 20)
    bw.translate(ROOM_HALF_X - 0.11, 1.414 + b * 0.028, 1.14)
    rwCeramParts.push(bw)
  }
  const rwPitcher = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.046, 0),
      new THREE.Vector2(0.062, 0.06),
      new THREE.Vector2(0.040, 0.13),
      new THREE.Vector2(0.050, 0.165),
      new THREE.Vector2(0.042, 0.165),
    ],
    22
  )
  rwPitcher.translate(ROOM_HALF_X - 0.11, 1.394, 1.44)
  rwCeramParts.push(rwPitcher)
  const rwCopperMould = new THREE.CylinderGeometry(0.068, 0.082, 0.072, 20)
  rwCopperMould.translate(ROOM_HALF_X - 0.11, 1.430, 1.72)
  rwCopperParts.push(rwCopperMould)

  // Upper right shelf (y = 1.794): ceramic canisters, copper kettle, glazed bowls
  for (const cz of [0.84, 1.06]) {
    const can = new THREE.CylinderGeometry(0.055, 0.058, 0.135, 20)
    can.translate(ROOM_HALF_X - 0.11, 1.862, cz)
    rwCeramParts.push(can)
  }
  const rwKettle = new THREE.SphereGeometry(0.078, 20, 14)
  rwKettle.scale(1, 0.78, 1)
  rwKettle.translate(ROOM_HALF_X - 0.11, 1.852, 1.38)
  const rwKettleHandle = new THREE.TorusGeometry(0.068, 0.005, 6, 18, Math.PI)
  rwKettleHandle.rotateY(Math.PI / 2)
  rwKettleHandle.translate(ROOM_HALF_X - 0.11, 1.915, 1.38)
  rwCopperParts.push(rwKettle, rwKettleHandle)
  for (let p = 0; p < 4; p++) {
    const pl2 = new THREE.CylinderGeometry(0.076, 0.055, 0.013, 20)
    pl2.translate(ROOM_HALF_X - 0.11, 1.801 + p * 0.013, 1.68)
    rwCeramParts.push(pl2)
  }
  const rwCeramMesh = new THREE.Mesh(mergeParts(rwCeramParts), ceramicCreamMat)
  rwCeramMesh.castShadow = true
  const rwCopperMesh = new THREE.Mesh(mergeParts(rwCopperParts), copperMat)
  rwCopperMesh.castShadow = true
  group.add(rwCeramMesh, rwCopperMesh)

  // Right wall framed botanical print + 2 woven seagrass wall baskets (z = 2.38..2.90)!
  const rFrameGroup = new THREE.Group()
  rFrameGroup.position.set(ROOM_HALF_X - 0.014, 1.64, 2.42)
  rFrameGroup.rotation.y = -Math.PI / 2
  const rpfOuter = createBevelledBox(0.38, 0.48, 0.020, 0.003)
  const rpfArt = new THREE.PlaneGeometry(0.32, 0.42)
  rpfArt.translate(0, 0, 0.011)
  geos.push(rpfOuter, rpfArt)
  rFrameGroup.add(new THREE.Mesh(rpfOuter, beamOakMat), new THREE.Mesh(rpfArt, botMat))
  group.add(rFrameGroup)

  const basketMat = new THREE.MeshStandardMaterial({
    map: surf.ropeColor,
    normalMap: surf.ropeNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.88,
  })
  mats.push(basketMat)
  for (const [bz, by, br] of [
    [2.92, 1.74, 0.155],
    [3.12, 1.46, 0.115],
  ]) {
    const wb = new THREE.CylinderGeometry(br, br * 0.62, 0.032, 24)
    wb.rotateZ(Math.PI / 2)
    wb.translate(ROOM_HALF_X - 0.018, by, bz)
    geos.push(wb)
    const wbm = new THREE.Mesh(wb, basketMat)
    wbm.castShadow = true
    group.add(wbm)
  }

  // =========================================================================
  // 4B. FLOOR DECOR: PROVENÇAL TURNED-WOOD COTTAGE STOOL & WOVEN BREAD BASKET
  // =========================================================================
  const stoolParts: THREE.BufferGeometry[] = []
  const stoolX = 2.04
  const stoolZ = 1.08
  const seat = new THREE.CylinderGeometry(0.165, 0.158, 0.034, 24)
  seat.translate(stoolX, 0.48, stoolZ)
  stoolParts.push(seat)
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + Math.PI * 0.25
    const leg = new THREE.CylinderGeometry(0.016, 0.012, 0.475, 10)
    leg.rotateZ(-Math.cos(a) * 0.08)
    leg.rotateX(Math.sin(a) * 0.08)
    leg.translate(stoolX + Math.cos(a) * 0.115, 0.235, stoolZ + Math.sin(a) * 0.115)
    stoolParts.push(leg)
  }
  const rung = new THREE.TorusGeometry(0.125, 0.0085, 6, 20)
  rung.rotateX(Math.PI / 2)
  rung.translate(stoolX, 0.165, stoolZ)
  stoolParts.push(rung)
  const stoolMesh = new THREE.Mesh(mergeParts(stoolParts), oakShelfMat)
  stoolMesh.castShadow = true
  stoolMesh.receiveShadow = true
  group.add(stoolMesh)

  // Cozy woven floor produce/bread basket tucked under left wing edge with crusty French baguette!
  const fBasketGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.12, 0),
      new THREE.Vector2(0.155, 0.16),
      new THREE.Vector2(0.145, 0.165),
      new THREE.Vector2(0.11, 0.012),
      new THREE.Vector2(0, 0.012),
    ],
    24
  )
  fBasketGeo.translate(-2.22, 0, 0.72)
  const breadGeo = new THREE.CapsuleGeometry(0.036, 0.18, 6, 12)
  breadGeo.rotateZ(0.24)
  breadGeo.translate(-2.20, 0.185, 0.72)
  const breadMat = new THREE.MeshStandardMaterial({ color: '#c48642', roughness: 0.78 })
  mats.push(breadMat)
  geos.push(fBasketGeo, breadGeo)
  const fBasketMesh = new THREE.Mesh(fBasketGeo, basketMat)
  fBasketMesh.castShadow = true
  fBasketMesh.receiveShadow = true
  group.add(fBasketMesh, new THREE.Mesh(breadGeo, breadMat))

  // =========================================================================
  // 5. CLICKABLE ANTIQUE-BRASS & FLUTED CERAMIC COTTAGE PENDANT LAMP + STOVE LANTERN
  // =========================================================================
  const pendGroup = new THREE.Group()
  pendGroup.position.set(0.0, 2.26, 0.88)

  // Turned plaster ceiling rose medallion crowning the pendant drop rod
  const ceilRose = new THREE.CylinderGeometry(0.145, 0.115, 0.020, 28)
  ceilRose.translate(0, ROOM_H - 2.26 - 0.010, 0)
  const canopy = new THREE.CylinderGeometry(0.055, 0.062, 0.026, 20)
  canopy.translate(0, ROOM_H - 2.26 - 0.022, 0)
  const dropRod = new THREE.CylinderGeometry(0.0045, 0.0045, ROOM_H - 2.26 - 0.05, 10)
  dropRod.translate(0, (ROOM_H - 2.26) * 0.5, 0)
  const cap = new THREE.CylinderGeometry(0.022, 0.036, 0.048, 20)
  cap.translate(0, 0.055, 0)
  geos.push(ceilRose, canopy, dropRod, cap)
  pendGroup.add(new THREE.Mesh(ceilRose, creamWoodMat), new THREE.Mesh(canopy, brassMat), new THREE.Mesh(dropRod, brassMat), new THREE.Mesh(cap, brassMat))

  // Fluted pleated cream-ceramic cottage pendant shade
  const shadeProfile = [
    new THREE.Vector2(0.034, 0.045),
    new THREE.Vector2(0.075, 0.025),
    new THREE.Vector2(0.145, -0.022),
    new THREE.Vector2(0.175, -0.058),
    new THREE.Vector2(0.168, -0.064),
    new THREE.Vector2(0.032, 0.038),
  ]
  const shadeGeo = new THREE.LatheGeometry(shadeProfile, 48)
  const spAttr = shadeGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < spAttr.count; i++) {
    const x = spAttr.getX(i)
    const y = spAttr.getY(i)
    const z = spAttr.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.045) {
      const ang = Math.atan2(z, x)
      const flute = 1 + Math.sin(ang * 24) * 0.038
      spAttr.setXYZ(i, x * flute, y, z * flute)
    }
  }
  shadeGeo.computeVertexNormals()
  geos.push(shadeGeo)

  const pendantShadeMat = new THREE.MeshStandardMaterial({
    color: '#f4eee2',
    emissive: new THREE.Color('#ffcb82'),
    emissiveIntensity: 0.0,
    roughness: 0.18,
    metalness: 0.04,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  })
  const pendantBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff6e4',
    emissive: new THREE.Color('#ffd08a'),
    emissiveIntensity: 0.0,
    roughness: 0.15,
  })
  mats.push(pendantShadeMat, pendantBulbMat)

  const shadeMesh = new THREE.Mesh(shadeGeo, pendantShadeMat)
  shadeMesh.castShadow = true
  pendGroup.add(shadeMesh)

  const bulbGeo = new THREE.SphereGeometry(0.028, 16, 12)
  bulbGeo.translate(0, -0.028, 0)
  const pendHitGeo = new THREE.SphereGeometry(0.19, 10, 8)
  geos.push(bulbGeo, pendHitGeo)
  pendGroup.add(new THREE.Mesh(bulbGeo, pendantBulbMat))
  const pendantHit = new THREE.Mesh(pendHitGeo, hitInvisibleMat)
  pendantHit.name = 'cottage-pendant-lamp-hit'
  pendGroup.add(pendantHit)

  const pendantLight = new THREE.PointLight('#ffc070', 0, 7.2, 2.0)
  pendantLight.position.set(0, -0.05, 0)
  pendGroup.add(pendantLight)

  group.add(pendGroup)

  // Secondary brass & cream cottage pendant lantern above the cooking station!
  const stovePendGroup = new THREE.Group()
  stovePendGroup.position.set(-1.86, 2.24, 0.42)
  const spRod = new THREE.CylinderGeometry(0.004, 0.004, ROOM_H - 2.24 - 0.02, 8)
  spRod.translate(0, (ROOM_H - 2.24) * 0.5, 0)
  const spShade = new THREE.ConeGeometry(0.125, 0.09, 24, 1, true)
  spShade.translate(0, 0.01, 0)
  const spBulb = new THREE.SphereGeometry(0.022, 12, 10)
  spBulb.translate(0, -0.02, 0)
  geos.push(spRod, spShade, spBulb)
  stovePendGroup.add(new THREE.Mesh(spRod, brassMat), new THREE.Mesh(spShade, pendantShadeMat), new THREE.Mesh(spBulb, pendantBulbMat))
  group.add(stovePendGroup)

  const setPendantLight = (on: boolean) => {
    pendantLight.intensity = on ? 3.2 : 0
    pendantBulbMat.emissiveIntensity = on ? 3.8 : 0
    pendantShadeMat.emissiveIntensity = on ? 0.45 : 0
    sconceGlobeMat.emissiveIntensity = on ? 2.4 : 0
  }
  setPendantLight(false)

  // Window sky mood tint colors
  const dayWinCol = new THREE.Color('#ffffff')
  const eveWinCol = new THREE.Color('#f7c694')
  const nightWinCol = new THREE.Color('#203452')
  const dayWinEm = new THREE.Color('#fff5de')
  const eveWinEm = new THREE.Color('#ffaa5c')
  const nightWinEm = new THREE.Color('#284672')
  const dayRayCol = new THREE.Color('#fff2d2')
  const eveRayCol = new THREE.Color('#ffbc76')
  const nightRayCol = new THREE.Color('#8eb4e6')

  const setRoomMood = (dayW: number, eveW: number, nightW: number) => {
    vistaMat.color.setRGB(
      dayWinCol.r * dayW + eveWinCol.r * eveW + nightWinCol.r * nightW,
      dayWinCol.g * dayW + eveWinCol.g * eveW + nightWinCol.g * nightW,
      dayWinCol.b * dayW + eveWinCol.b * eveW + nightWinCol.b * nightW
    )
    vistaMat.emissive.setRGB(
      dayWinEm.r * dayW + eveWinEm.r * eveW + nightWinEm.r * nightW,
      dayWinEm.g * dayW + eveWinEm.g * eveW + nightWinEm.g * nightW,
      dayWinEm.b * dayW + eveWinEm.b * eveW + nightWinEm.b * nightW
    )
    vistaMat.emissiveIntensity = 1.05 * dayW + 0.82 * eveW + 0.36 * nightW

    rayMat.color.setRGB(
      dayRayCol.r * dayW + eveRayCol.r * eveW + nightRayCol.r * nightW,
      dayRayCol.g * dayW + eveRayCol.g * eveW + nightRayCol.g * nightW,
      dayRayCol.b * dayW + eveRayCol.b * eveW + nightRayCol.b * nightW
    )
    rayMat.opacity = 0.22 * dayW + 0.24 * eveW + 0.12 * nightW
    rayMesh.visible = rayMat.opacity > 0.01
  }

  return {
    group,
    pendantHit,
    wallSwitchHit,
    pendantLight,
    setPendantLight,
    setWallSwitchVisual,
    setRoomMood,
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const t of texs) t.dispose()
    },
  }
}
