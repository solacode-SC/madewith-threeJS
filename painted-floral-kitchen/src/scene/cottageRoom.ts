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

  // Soft sunlit Provençal morning sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#a6cde2')
  sky.addColorStop(0.45, '#d8e9ef')
  sky.addColorStop(0.75, '#f6eedc')
  sky.addColorStop(1, '#c8d6b2')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Soft sun halo upper-center
  const sun = ctx.createRadialGradient(w * 0.42, h * 0.28, 8, w * 0.42, h * 0.28, w * 0.42)
  sun.addColorStop(0, 'rgba(255, 252, 236, 0.95)')
  sun.addColorStop(0.35, 'rgba(255, 244, 212, 0.45)')
  sun.addColorStop(1, 'rgba(255, 240, 200, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)

  // Soft drifting watercolor clouds
  for (let i = 0; i < 8; i++) {
    const cx = rng() * w
    const cy = h * (0.12 + rng() * 0.32)
    const rx = w * (0.14 + rng() * 0.16)
    const ry = h * (0.04 + rng() * 0.04)
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx)
    cg.addColorStop(0, 'rgba(255, 253, 248, 0.55)')
    cg.addColorStop(1, 'rgba(255, 253, 248, 0)')
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Rolling misty Provençal hills
  const drawHill = (baseY: number, amp: number, seed: number, col: string) => {
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x += 8) {
      const u = x / w
      const hh = Math.sin(u * Math.PI * 2.1 + seed) * amp * 0.5 + (periodicFbm2D(u, 0.2, 4, 2, 3, seed) - 0.5) * amp
      ctx.lineTo(x, h * baseY - hh)
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fillStyle = col
    ctx.fill()
  }
  drawHill(0.70, 52, 17, '#99b3a4')
  drawHill(0.80, 38, 41, '#7a9878')
  drawHill(0.89, 24, 67, '#5c7c56')

  // Silhouetted Mediterranean cypress & olive trees
  for (const [tx, ty, th] of [
    [0.20, 0.78, 0.22],
    [0.27, 0.80, 0.16],
    [0.78, 0.77, 0.20],
  ]) {
    ctx.fillStyle = '#4c694a'
    ctx.beginPath()
    ctx.ellipse(w * tx, h * (ty - th * 0.45), w * 0.022, h * th * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
  }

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
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#efeae0',
    normalMap: surf.wallNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughness: 0.92,
  })
  const creamWoodMat = new THREE.MeshPhysicalMaterial({
    color: '#ebe5d9',
    roughness: 0.52,
    metalness: 0.0,
    clearcoat: 0.1,
  })
  const beadboardMat = new THREE.MeshStandardMaterial({
    map: surf.beadboardColor,
    normalMap: surf.beadboardNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.62,
  })
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: surf.floorColor,
    normalMap: surf.floorNormal,
    roughnessMap: surf.floorRough,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 1.0,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.42,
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
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: '#b8683e',
    metalness: 0.88,
    roughness: 0.26,
    clearcoat: 0.4,
    envMapIntensity: 1.4,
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
  const cottageConsoleMat = new THREE.MeshPhysicalMaterial({
    map: surf.paintUpperWhite.colorMap,
    normalMap: surf.paintUpperWhite.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: surf.paintUpperWhite.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.48,
  })
  const oakShelfMat = new THREE.MeshStandardMaterial({
    map: surf.woodColor,
    normalMap: surf.woodNormal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    color: '#c9996b',
    roughness: 0.60,
  })

  const tileMat = new THREE.MeshPhysicalMaterial({
    map: tileColorClone,
    normalMap: tileNormalClone,
    roughnessMap: tileRoughClone,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.05,
  })
  const ceramicCreamMat = new THREE.MeshPhysicalMaterial({
    color: '#f1ece1',
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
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

  // Rear wall behind camera (+Z) so reflections/IBL stay closed
  const frontWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H)
  frontWallGeo.rotateY(Math.PI)
  frontWallGeo.translate(0, ROOM_H * 0.5, ROOM_D)
  geos.push(frontWallGeo)
  group.add(new THREE.Mesh(frontWallGeo, wallMat))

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

  // Ceiling + 3 exposed distressed oak timber beams
  const ceilGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D)
  ceilGeo.rotateX(Math.PI / 2)
  ceilGeo.translate(0, ROOM_H, ROOM_D * 0.5)
  geos.push(ceilGeo)
  const ceilMesh = new THREE.Mesh(ceilGeo, ceilingMat)
  ceilMesh.receiveShadow = true
  group.add(ceilMesh)

  const beamParts: THREE.BufferGeometry[] = []
  for (const bz of [0.35, 1.55, 2.85]) {
    const b = createBevelledBox(ROOM_W, 0.11, 0.12, 0.005)
    b.translate(0, ROOM_H - 0.055, bz)
    beamParts.push(b)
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

  // Hanging copper ladle & skimmer on hooks 2 & 3
  const ladleStem = new THREE.CylinderGeometry(0.0028, 0.0032, 0.145, 8)
  ladleStem.translate(-0.28, 1.095, 0.037)
  const ladleBowl = new THREE.SphereGeometry(0.024, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55)
  ladleBowl.rotateX(Math.PI * 0.15)
  ladleBowl.translate(-0.28, 1.022, 0.044)
  const skimStem = new THREE.CylinderGeometry(0.0026, 0.0030, 0.135, 8)
  skimStem.translate(-0.17, 1.100, 0.037)
  const skimHead = new THREE.CylinderGeometry(0.026, 0.026, 0.004, 16)
  skimHead.rotateX(Math.PI / 2)
  skimHead.translate(-0.17, 1.025, 0.039)
  const cuParts = [ladleStem, ladleBowl, skimStem, skimHead].map((g) => g.toNonIndexed())
  const mergedCopperUtensils = mergeGeometries(cuParts, false)!
  ladleStem.dispose(); ladleBowl.dispose(); skimStem.dispose(); skimHead.dispose()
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
    lavParts.push(sp.toNonIndexed())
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
  // 3. LEFT-WALL SUNLIT PROVENÇAL 6-PANE CASEMENT WINDOW + GARDEN VISTA
  // =========================================================================
  const winGroup = new THREE.Group()
  const winW = winZMax - winZMin // 1.30 m
  const winH = winYMax - winYMin // 1.24 m
  const winCZ = (winZMin + winZMax) * 0.5
  const winCY = (winYMin + winYMax) * 0.5
  winGroup.position.set(-ROOM_HALF_X + 0.01, winCY, winCZ)
  winGroup.rotation.y = Math.PI / 2

  const wfParts: THREE.BufferGeometry[] = []
  // Outer casing + projecting sill
  const fTop = createBevelledBox(winW + 0.14, 0.075, 0.085, 0.004)
  fTop.translate(0, winH * 0.5 + 0.03, 0.01)
  const fBot = createBevelledBox(winW + 0.18, 0.055, 0.14, 0.004)
  fBot.translate(0, -winH * 0.5 - 0.02, 0.04)
  const fL = createBevelledBox(0.075, winH + 0.08, 0.085, 0.004)
  fL.translate(-winW * 0.5 - 0.03, 0, 0.01)
  const fR = createBevelledBox(0.075, winH + 0.08, 0.085, 0.004)
  fR.translate(winW * 0.5 + 0.03, 0, 0.01)
  // Mullions (central vertical stile + 2 horizontal bars = 6 cottage panes, casting real shadows!)
  const vMid = createBevelledBox(0.042, winH, 0.046, 0.002)
  const h1 = createBevelledBox(winW, 0.028, 0.036, 0.002)
  h1.translate(0, winH * 0.17, 0)
  const h2 = createBevelledBox(winW, 0.028, 0.036, 0.002)
  h2.translate(0, -winH * 0.17, 0)
  wfParts.push(fTop, fBot, fL, fR, vMid, h1, h2)

  const wfNonIdx = wfParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedWinFrame = mergeGeometries(wfNonIdx, false)!
  for (const g of wfParts) g.dispose()
  for (const g of wfNonIdx) g.dispose()
  geos.push(mergedWinFrame)
  const winFrameMesh = new THREE.Mesh(mergedWinFrame, creamWoodMat)
  winFrameMesh.castShadow = true
  winFrameMesh.receiveShadow = true
  winGroup.add(winFrameMesh)

  // Luminous Provençal countryside vista outside the window
  const vistaTex = createWindowVistaTexture()
  texs.push(vistaTex)
  const vistaMat = new THREE.MeshStandardMaterial({
    map: vistaTex,
    emissiveMap: vistaTex,
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#fff4dc'),
    emissiveIntensity: 1.05,
    roughness: 0.9,
  })
  mats.push(vistaMat)
  const vistaGeo = new THREE.PlaneGeometry(winW + 0.04, winH + 0.04)
  const vistaMesh = new THREE.Mesh(vistaGeo, vistaMat)
  vistaMesh.position.z = -0.055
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
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
  mats.push(rayMat)
  const rayGeo = new THREE.PlaneGeometry(winW * 0.9, 2.1)
  rayGeo.translate(0, -1.0, 0)
  rayGeo.rotateX(-0.74)
  geos.push(rayGeo)
  const rayMesh = new THREE.Mesh(rayGeo, rayMat)
  rayMesh.position.set(0, 0.18, 0.03)
  rayMesh.renderOrder = 4
  winGroup.add(rayMesh)
  group.add(winGroup)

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
    const pFaceMat = new THREE.MeshPhysicalMaterial({
      map: pTex,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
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

  // Right wall cream beadboard wainscoting + 2 rustic oak wall shelves
  const wainGeo = new THREE.PlaneGeometry(ROOM_D - 0.1, 1.02)
  wainGeo.rotateY(-Math.PI / 2)
  wainGeo.translate(ROOM_HALF_X - 0.006, 0.51, ROOM_D * 0.5)
  geos.push(wainGeo)
  const wainMesh = new THREE.Mesh(wainGeo, beadboardMat)
  wainMesh.receiveShadow = true
  group.add(wainMesh)

  for (const sy of [1.38, 1.78]) {
    const sh = createBevelledBox(0.22, 0.028, 1.25, 0.003)
    sh.translate(ROOM_HALF_X - 0.11, sy, 1.25)
    geos.push(sh)
    const shm = new THREE.Mesh(sh, beamOakMat)
    shm.castShadow = true
    shm.receiveShadow = true
    group.add(shm)
  }

  // =========================================================================
  // 5. CLICKABLE ANTIQUE-BRASS & FLUTED CERAMIC COTTAGE PENDANT LAMP
  // =========================================================================
  const pendGroup = new THREE.Group()
  pendGroup.position.set(0.0, 2.26, 0.88)

  const canopy = new THREE.CylinderGeometry(0.055, 0.062, 0.026, 20)
  canopy.translate(0, ROOM_H - 2.26 - 0.013, 0)
  const dropRod = new THREE.CylinderGeometry(0.0045, 0.0045, ROOM_H - 2.26 - 0.05, 10)
  dropRod.translate(0, (ROOM_H - 2.26) * 0.5, 0)
  const cap = new THREE.CylinderGeometry(0.022, 0.036, 0.048, 20)
  cap.translate(0, 0.055, 0)
  geos.push(canopy, dropRod, cap)
  pendGroup.add(new THREE.Mesh(canopy, brassMat), new THREE.Mesh(dropRod, brassMat), new THREE.Mesh(cap, brassMat))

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

  const pendantShadeMat = new THREE.MeshPhysicalMaterial({
    color: '#f4eee2',
    emissive: new THREE.Color('#ffcb82'),
    emissiveIntensity: 0.0,
    roughness: 0.22,
    clearcoat: 0.78,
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

  const setPendantLight = (on: boolean) => {
    pendantLight.intensity = on ? 3.2 : 0
    pendantBulbMat.emissiveIntensity = on ? 3.8 : 0
    pendantShadeMat.emissiveIntensity = on ? 0.45 : 0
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
