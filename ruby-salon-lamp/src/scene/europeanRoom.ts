import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { QualityTier } from '../state'
import { SalonTextures } from '../textures/salonTextures'

export const ROOM_W = 4.6
export const ROOM_HALF_X = ROOM_W * 0.5 // 2.30
export const ROOM_D = 4.8
export const ROOM_H = 3.15

export interface EuropeanRoomHandle {
  group: THREE.Group
  fireplaceHit: THREE.Mesh
  chandelierHit: THREE.Mesh
  plugHit: THREE.Mesh
  setDaylight: (day01: number) => void
  setChandelier: (on: boolean) => void
  setPluggedIn: (plugged: boolean) => void
  update: (dt: number, time: number, fireplaceOn: boolean, lampLit01: number) => number
  dispose: () => void
}

function bevelBox(w: number, h: number, d: number, b = 0.004): THREE.BufferGeometry {
  const bv = Math.min(b, w * 0.2, h * 0.2, d * 0.35)
  const iw = Math.max(0.001, w - bv * 2)
  const ih = Math.max(0.001, h - bv * 2)
  const id = Math.max(0.001, d - bv * 2)
  const sh = new THREE.Shape()
  sh.moveTo(-iw * 0.5, -ih * 0.5)
  sh.lineTo(iw * 0.5, -ih * 0.5)
  sh.lineTo(iw * 0.5, ih * 0.5)
  sh.lineTo(-iw * 0.5, ih * 0.5)
  sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: bv,
    bevelSize: bv,
    bevelSegments: 1,
    curveSegments: 2,
  })
  g.translate(0, 0, -id * 0.5)
  g.computeVertexNormals()
  return g
}

export function createEuropeanRoom(
  tex: SalonTextures,
  quality: QualityTier,
  lampGlowUniform: { value: number }
): EuropeanRoomHandle {
  const group = new THREE.Group()
  group.name = 'parisian-haussmann-salon'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const extraTex: THREE.Texture[] = []

  const toNI = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g.clone())
  const mergeAndPush = (parts: THREE.BufferGeometry[]) => {
    const ni = parts.map(toNI)
    const m = mergeGeometries(ni, false)!
    for (const p of parts) p.dispose()
    for (const p of ni) p.dispose()
    geos.push(m)
    return m
  }

  // --- SHARED EUROPEAN SALON MATERIALS ---
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#e6dccb',
    map: tex.plasterColor,
    normalMap: tex.plasterNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
    metalness: 0.0,
  })
  // Warm lantern radiosity bounce from the hero Ruby Lamp onto walls & ceiling!
  wallMat.onBeforeCompile = (s) => {
    s.uniforms.uGlow = lampGlowUniform
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * normal);'
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\nuniform float uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 Q = vec3(0.0, 1.22, 0.40) - vWP;
        float q2 = dot(Q, Q);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.36) * uGlow * 0.14 * max(dot(normalize(vWN), Q / sqrt(q2 + 0.001)), 0.0) / (q2 + 0.34);`
      )
  }

  const mouldingMat = new THREE.MeshStandardMaterial({
    color: '#efe7d8',
    roughness: 0.62,
    metalness: 0.0,
  })
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#f4eee2',
    normalMap: tex.plasterNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.88,
  })
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.parquetColor,
    normalMap: tex.parquetNormal,
    roughnessMap: tex.parquetRough,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
    metalness: 0.05,
    envMapIntensity: 1.15,
  })
  const rugMat = new THREE.MeshStandardMaterial({
    map: tex.rugColor,
    normalMap: tex.rugNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.92,
  })
  const carraraMat = new THREE.MeshStandardMaterial({
    map: tex.carraraColor,
    roughness: 0.14,
    metalness: 0.04,
    envMapIntensity: 1.35,
  })
  const giltMat = new THREE.MeshStandardMaterial({
    color: '#cfa34e',
    metalness: 0.94,
    roughness: 0.28,
    envMapIntensity: 1.45,
  })
  const agedBrassMat = new THREE.MeshStandardMaterial({
    color: '#ad843e',
    metalness: 0.92,
    roughness: 0.36,
    envMapIntensity: 1.35,
  })
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#222326',
    metalness: 0.78,
    roughness: 0.48,
  })
  const velvetDrapeMat = new THREE.MeshStandardMaterial({
    color: '#6b1c2a',
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  })
  const sheerLinenMat = new THREE.MeshStandardMaterial({
    color: '#f6f0e4',
    roughness: 0.92,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  })
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#eef6fc',
    roughness: 0.04,
    metalness: 0.16,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 2.0,
  })
  const sconceShadeMat = new THREE.MeshStandardMaterial({
    color: '#f5ead6',
    emissive: new THREE.Color('#ffbe6a'),
    emissiveIntensity: 0.0,
    roughness: 0.72,
    side: THREE.DoubleSide,
  })
  const bulbGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff8ea',
    emissive: new THREE.Color('#ffcb74'),
    emissiveIntensity: 0.0,
    roughness: 0.15,
  })
  const creamSilkMat = new THREE.MeshStandardMaterial({ color: '#ece2cf', roughness: 0.86 })
  const hitInvisibleMat = new THREE.MeshBasicMaterial({ visible: false })

  mats.push(
    wallMat,
    mouldingMat,
    ceilingMat,
    floorMat,
    rugMat,
    carraraMat,
    giltMat,
    agedBrassMat,
    ironMat,
    velvetDrapeMat,
    sheerLinenMat,
    crystalMat,
    sconceShadeMat,
    bulbGlowMat,
    creamSilkMat,
    hitInvisibleMat
  )

  // =========================================================================
  // 1. ARCHITECTURAL SHELL: CHEVRON FLOOR, COFFERED CEILING & 4 WALLS (LEFT WALL WITH 2 FRENCH WINDOW CUTOUTS!)
  // =========================================================================
  const floorGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D)
  floorGeo.rotateX(-Math.PI / 2)
  floorGeo.translate(0, 0, ROOM_D * 0.5)
  geos.push(floorGeo)
  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  floorMesh.receiveShadow = true
  group.add(floorMesh)

  // Aubusson European woven wool salon rug + braided fringe!
  const rugGeo = bevelBox(2.75, 0.009, 2.15, 0.003)
  rugGeo.translate(0, 0.0045, 2.02)
  const rgPos = rugGeo.attributes.position as THREE.BufferAttribute
  const rgUv = rugGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < rgPos.count; i++) {
    rgUv.setXY(
      i,
      THREE.MathUtils.clamp((rgPos.getX(i) + 1.375) / 2.75, 0, 1),
      THREE.MathUtils.clamp((rgPos.getZ(i) - (2.02 - 1.075)) / 2.15, 0, 1)
    )
  }
  rgUv.needsUpdate = true
  geos.push(rugGeo)
  const rugMesh = new THREE.Mesh(rugGeo, rugMat)
  rugMesh.receiveShadow = true
  group.add(rugMesh)

  const fringeParts: THREE.BufferGeometry[] = []
  for (const sx of [-1.40, 1.40]) {
    for (let f = 0; f < 28; f++) {
      const fz = 2.02 - 1.02 + (f / 27) * 2.04
      const t = bevelBox(0.048, 0.004, 0.012, 0.001)
      t.translate(sx, 0.0025, fz)
      fringeParts.push(t)
    }
  }
  group.add(new THREE.Mesh(mergeAndPush(fringeParts), creamSilkMat))

  // Ceiling + Haussmann recessed plaster ceiling border & gilt fillet
  const ceilGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D)
  ceilGeo.rotateX(Math.PI / 2)
  ceilGeo.translate(0, ROOM_H, ROOM_D * 0.5)
  geos.push(ceilGeo)
  const ceilMesh = new THREE.Mesh(ceilGeo, ceilingMat)
  ceilMesh.receiveShadow = true
  group.add(ceilMesh)

  // Back wall (z = 0), Right wall (x = +ROOM_HALF_X), Rear wall (z = ROOM_D)
  const backWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H)
  backWallGeo.translate(0, ROOM_H * 0.5, 0)
  const rightWallGeo = new THREE.PlaneGeometry(ROOM_D, ROOM_H)
  rightWallGeo.rotateY(-Math.PI / 2)
  rightWallGeo.translate(ROOM_HALF_X, ROOM_H * 0.5, ROOM_D * 0.5)
  const rearWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H)
  rearWallGeo.rotateY(Math.PI)
  rearWallGeo.translate(0, ROOM_H * 0.5, ROOM_D)
  geos.push(backWallGeo, rightWallGeo, rearWallGeo)
  for (const wg of [backWallGeo, rightWallGeo, rearWallGeo]) {
    const wm = new THREE.Mesh(wg, wallMat)
    wm.receiveShadow = true
    group.add(wm)
  }

  // Left wall (-X) with TWO tall Parisian French balcony window cutouts!
  const winZones: Array<[number, number]> = [
    [0.68, 1.66],
    [2.38, 3.36],
  ]
  const winYMin = 0.40
  const winYMax = 2.66
  const leftShape = new THREE.Shape()
  leftShape.moveTo(-ROOM_D, 0)
  leftShape.lineTo(0, 0)
  leftShape.lineTo(0, ROOM_H)
  leftShape.lineTo(-ROOM_D, ROOM_H)
  leftShape.closePath()
  for (const [z0, z1] of winZones) {
    const hole = new THREE.Path()
    hole.moveTo(-z1, winYMin)
    hole.lineTo(-z0, winYMin)
    hole.lineTo(-z0, winYMax)
    hole.lineTo(-z1, winYMax)
    hole.closePath()
    leftShape.holes.push(hole)
  }
  const leftWallGeo = new THREE.ShapeGeometry(leftShape, 1)
  const lwP = leftWallGeo.attributes.position as THREE.BufferAttribute
  const lwU = leftWallGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < lwP.count; i++) {
    lwU.setXY(i, (lwP.getX(i) + ROOM_D) / ROOM_D, lwP.getY(i) / ROOM_H)
  }
  lwU.needsUpdate = true
  leftWallGeo.rotateY(Math.PI / 2)
  leftWallGeo.translate(-ROOM_HALF_X, 0, 0)
  geos.push(leftWallGeo)
  const leftWallMesh = new THREE.Mesh(leftWallGeo, wallMat)
  leftWallMesh.castShadow = true
  leftWallMesh.receiveShadow = true
  group.add(leftWallMesh)

  // =========================================================================
  // 2. HAUSSMANN BOISERIE WALL MOULDINGS, SKIRTING, CHAIR RAIL & MULTI-STEPPED CROWN CORNICE
  // =========================================================================
  const mouldParts: THREE.BufferGeometry[] = []
  const giltTrimParts: THREE.BufferGeometry[] = []

  const addBoiserieFrame = (
    axis: 'zBack' | 'zRear' | 'xRight' | 'xLeft',
    c1: number,
    c2: number,
    y0: number,
    y1: number
  ) => {
    const span = c2 - c1
    const mid = (c1 + c2) * 0.5
    const h = y1 - y0
    const midY = (y0 + y1) * 0.5
    const barW = 0.024
    const depth = 0.016
    const place = (g: THREE.BufferGeometry, along: number, y: number) => {
      if (axis === 'zBack') g.translate(along, y, depth * 0.5)
      else if (axis === 'zRear') g.translate(along, y, ROOM_D - depth * 0.5)
      else if (axis === 'xRight') {
        g.rotateY(-Math.PI / 2)
        g.translate(ROOM_HALF_X - depth * 0.5, y, along)
      } else {
        g.rotateY(Math.PI / 2)
        g.translate(-ROOM_HALF_X + depth * 0.5, y, along)
      }
      mouldParts.push(g)
    }
    place(bevelBox(span, barW, depth, 0.003), mid, y0)
    place(bevelBox(span, barW, depth, 0.003), mid, y1)
    place(bevelBox(barW, h, depth, 0.003), c1, midY)
    place(bevelBox(barW, h, depth, 0.003), c2, midY)
  }

  // Skirting, chair rail & 3-stepped crown cornice around all 4 walls!
  // Cleanly skips left-wall French windows, right-wall marble fireplace, and rear double doors.
  const addSegmentedWallBar = (
    axis: 'zBack' | 'zRear' | 'xRight' | 'xLeft',
    segments: Array<[number, number]>,
    y: number,
    h: number,
    d: number
  ) => {
    for (const [a, b] of segments) {
      const len = b - a
      if (len <= 0.01) continue
      const mid = (a + b) * 0.5
      if (axis === 'zBack') {
        const g = bevelBox(len, h, d, 0.003)
        g.translate(mid, y, d * 0.5)
        mouldParts.push(g)
      } else if (axis === 'zRear') {
        const g = bevelBox(len, h, d, 0.003)
        g.translate(mid, y, ROOM_D - d * 0.5)
        mouldParts.push(g)
      } else if (axis === 'xRight') {
        const g = bevelBox(d, h, len, 0.003)
        g.translate(ROOM_HALF_X - d * 0.5, y, mid)
        mouldParts.push(g)
      } else {
        const g = bevelBox(d, h, len, 0.003)
        g.translate(-ROOM_HALF_X + d * 0.5, y, mid)
        mouldParts.push(g)
      }
    }
  }
  const addPerimeterBand = (y: number, h: number, d: number, skipOpenings = false) => {
    addSegmentedWallBar('zBack', [[-ROOM_HALF_X, ROOM_HALF_X]], y, h, d)
    addSegmentedWallBar(
      'zRear',
      skipOpenings
        ? [
            [-ROOM_HALF_X, -0.78],
            [0.78, ROOM_HALF_X],
          ]
        : [[-ROOM_HALF_X, ROOM_HALF_X]],
      y,
      h,
      d
    )
    addSegmentedWallBar(
      'xRight',
      skipOpenings
        ? [
            [0, 1.32],
            [2.78, ROOM_D],
          ]
        : [[0, ROOM_D]],
      y,
      h,
      d
    )
    addSegmentedWallBar(
      'xLeft',
      skipOpenings && y >= winYMin && y <= winYMax
        ? [
            [0, winZones[0][0]],
            [winZones[0][1], winZones[1][0]],
            [winZones[1][1], ROOM_D],
          ]
        : [[0, ROOM_D]],
      y,
      h,
      d
    )
  }
  addPerimeterBand(0.075, 0.15, 0.024, true) // Deep classical skirting baseboard
  addPerimeterBand(0.86, 0.036, 0.032, true) // Chair rail (cleanly stopped at windows, fireplace & doors)
  addPerimeterBand(ROOM_H - 0.11, 0.05, 0.045) // Lower crown cornice step
  addPerimeterBand(ROOM_H - 0.055, 0.065, 0.095) // Middle cove cornice step
  addPerimeterBand(ROOM_H - 0.015, 0.03, 0.14) // Top ceiling cornice fillet

  // Recessed plaster ceiling coffer border + gilded inner trim!
  for (const cz of [0.52, ROOM_D - 0.52]) {
    const cb = bevelBox(ROOM_W - 1.0, 0.035, 0.055, 0.004)
    cb.translate(0, ROOM_H - 0.018, cz)
    mouldParts.push(cb)
    const gf = bevelBox(ROOM_W - 1.08, 0.012, 0.012, 0.002)
    gf.translate(0, ROOM_H - 0.032, cz + (cz < 1 ? 0.025 : -0.025))
    giltTrimParts.push(gf)
  }
  for (const cx of [-ROOM_HALF_X + 0.52, ROOM_HALF_X - 0.52]) {
    const cb = bevelBox(0.055, 0.035, ROOM_D - 1.0, 0.004)
    cb.translate(cx, ROOM_H - 0.018, ROOM_D * 0.5)
    mouldParts.push(cb)
    const gf = bevelBox(0.012, 0.012, ROOM_D - 1.08, 0.002)
    gf.translate(cx + (cx < 0 ? 0.025 : -0.025), ROOM_H - 0.032, ROOM_D * 0.5)
    giltTrimParts.push(gf)
  }

  // Boiserie panel frames on Back Wall (left bay, center hero bay, right bay)
  for (const [x0, x1] of [
    [-2.08, -1.12],
    [-0.90, 0.90],
    [1.12, 2.08],
  ]) {
    addBoiserieFrame('zBack', x0, x1, 0.24, 0.74)
    addBoiserieFrame('zBack', x0, x1, 1.04, 2.76)
  }
  // Right wall flanking the marble fireplace
  for (const [z0, z1] of [
    [0.24, 1.08],
    [3.02, 4.52],
  ]) {
    addBoiserieFrame('xRight', z0, z1, 0.24, 0.74)
    addBoiserieFrame('xRight', z0, z1, 1.04, 2.76)
  }
  // Rear wall flanking the French double salon doors
  for (const [x0, x1] of [
    [-2.08, -0.96],
    [0.96, 2.08],
  ]) {
    addBoiserieFrame('zRear', x0, x1, 0.24, 0.74)
    addBoiserieFrame('zRear', x0, x1, 1.04, 2.76)
  }
  // Left wall piers between & beside the tall windows
  addBoiserieFrame('xLeft', 3.58, 4.54, 0.24, 0.74)
  addBoiserieFrame('xLeft', 3.58, 4.54, 1.04, 2.76)

  // Rear-wall Classical French Double Salon Doors (x in [-0.76, +0.76], y in [0, 2.42])!
  const doorCasingL = bevelBox(0.09, 2.48, 0.045, 0.005)
  doorCasingL.translate(-0.79, 1.24, ROOM_D - 0.022)
  const doorCasingR = bevelBox(0.09, 2.48, 0.045, 0.005)
  doorCasingR.translate(0.79, 1.24, ROOM_D - 0.022)
  const doorPediment = bevelBox(1.78, 0.12, 0.085, 0.006)
  doorPediment.translate(0, 2.52, ROOM_D - 0.042)
  mouldParts.push(doorCasingL, doorCasingR, doorPediment)
  for (const sx of [-0.37, 0.37]) {
    const leaf = bevelBox(0.72, 2.42, 0.036, 0.004)
    leaf.translate(sx, 1.21, ROOM_D - 0.024)
    mouldParts.push(leaf)
    // Recessed panel trims on each door leaf
    for (const [py0, py1] of [
      [0.24, 0.84],
      [1.04, 2.24],
    ]) {
      const pBox = bevelBox(0.48, py1 - py0, 0.014, 0.003)
      pBox.translate(sx, (py0 + py1) * 0.5, ROOM_D - 0.045)
      mouldParts.push(pBox)
    }
    const handle = new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10)
    handle.rotateZ(Math.PI / 2)
    handle.translate(sx + (sx < 0 ? 0.28 : -0.28), 1.02, ROOM_D - 0.072)
    giltTrimParts.push(handle)
  }

  // Sculpted 3D Plaster Ceiling Rose Medallion at (0, ROOM_H, 2.02)
  const roseOuter = new THREE.TorusGeometry(0.36, 0.024, 10, 36)
  roseOuter.rotateX(Math.PI / 2)
  roseOuter.translate(0, ROOM_H - 0.015, 2.02)
  const roseMid = new THREE.TorusGeometry(0.22, 0.018, 10, 28)
  roseMid.rotateX(Math.PI / 2)
  roseMid.translate(0, ROOM_H - 0.022, 2.02)
  const roseDisc = new THREE.CylinderGeometry(0.35, 0.37, 0.022, 32)
  roseDisc.translate(0, ROOM_H - 0.011, 2.02)
  mouldParts.push(roseOuter, roseMid, roseDisc)
  for (let p = 0; p < 12; p++) {
    const a = (p / 12) * Math.PI * 2
    const pet = new THREE.SphereGeometry(0.055, 8, 6)
    pet.scale(1.6, 0.35, 0.65)
    pet.rotateY(-a)
    pet.translate(Math.cos(a) * 0.14, ROOM_H - 0.026, 2.02 + Math.sin(a) * 0.14)
    mouldParts.push(pet)
  }

  const mouldMesh = new THREE.Mesh(mergeAndPush(mouldParts), mouldingMat)
  mouldMesh.castShadow = true
  mouldMesh.receiveShadow = true
  group.add(mouldMesh)

  // =========================================================================
  // 3. LEFT WALL: TWO TALL FRENCH BALCONY WINDOWS + VELVET DRAPES + PARISIAN VISTA
  // =========================================================================
  const vistaMat = new THREE.MeshStandardMaterial({
    map: tex.parisVistaColor,
    emissiveMap: tex.parisVistaColor,
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#fff2dc'),
    emissiveIntensity: 0.95,
    roughness: 0.92,
  })
  mats.push(vistaMat)

  const winFrameParts: THREE.BufferGeometry[] = []
  const ironBalconyParts: THREE.BufferGeometry[] = []

  // Soft slanting morning sunbeams through the French windows
  const rayC = document.createElement('canvas')
  rayC.width = 64
  rayC.height = 128
  const rctx = rayC.getContext('2d')!
  const rg = rctx.createLinearGradient(0, 0, 0, 128)
  rg.addColorStop(0, 'rgba(255, 244, 214, 0.24)')
  rg.addColorStop(0.6, 'rgba(255, 232, 188, 0.07)')
  rg.addColorStop(1, 'rgba(255, 224, 174, 0)')
  rctx.fillStyle = rg
  rctx.fillRect(0, 0, 64, 128)
  const rayTex = new THREE.CanvasTexture(rayC)
  rayTex.colorSpace = THREE.SRGBColorSpace
  extraTex.push(rayTex)
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    color: new THREE.Color('#ffeed0'),
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
  mats.push(rayMat)
  const rayMeshes: THREE.Mesh[] = []

  const winGlassMat = new THREE.MeshStandardMaterial({
    color: '#e8f2f6',
    roughness: 0.05,
    metalness: 0.14,
    transparent: true,
    opacity: 0.12,
    envMapIntensity: 1.5,
    depthWrite: false,
  })
  mats.push(winGlassMat)

  for (const [z0, z1] of winZones) {
    const ww = z1 - z0
    const wh = winYMax - winYMin
    const cz = (z0 + z1) * 0.5
    const cy = (winYMin + winYMax) * 0.5

    // Deep recessed Parisian window casing, sill & double casement muntins
    const addWF = (w: number, h: number, d: number, lz: number, ly: number, lx = 0) => {
      const b = bevelBox(d, h, w, 0.003)
      b.translate(-ROOM_HALF_X + lx, ly, lz)
      winFrameParts.push(b)
    }
    addWF(ww + 0.14, 0.08, 0.14, cz, winYMax + 0.035, 0.01)
    addWF(ww + 0.18, 0.06, 0.18, cz, winYMin - 0.025, 0.03)
    addWF(0.08, wh + 0.08, 0.14, z0 - 0.035, cy, 0.01)
    addWF(0.08, wh + 0.08, 0.14, z1 + 0.035, cy, 0.01)
    // Central vertical casement stiles + 3 horizontal muntin bars
    addWF(0.038, wh, 0.048, cz, cy, -0.02)
    for (const frac of [0.25, 0.5, 0.75]) {
      addWF(ww, 0.022, 0.034, cz, winYMin + wh * frac, -0.02)
    }

    // Antique brass cremone espagnolette vertical lock rod & ornate handle!
    const rod = new THREE.CylinderGeometry(0.0045, 0.0045, wh - 0.08, 8)
    rod.translate(-ROOM_HALF_X + 0.014, cy, cz)
    const latch = new THREE.SphereGeometry(0.016, 10, 8)
    latch.scale(1.4, 0.7, 0.7)
    latch.translate(-ROOM_HALF_X + 0.028, 1.32, cz)
    giltTrimParts.push(rod, latch)

    // Subtle reflective window glass
    const wg = new THREE.PlaneGeometry(ww - 0.02, wh - 0.02)
    wg.rotateY(Math.PI / 2)
    wg.translate(-ROOM_HALF_X - 0.025, cy, cz)
    geos.push(wg)
    group.add(new THREE.Mesh(wg, winGlassMat))

    // Exterior wrought-iron Parisian balcony balustrade visible through lower window panes!
    const topBar = bevelBox(0.020, 0.022, ww + 0.12, 0.002)
    topBar.translate(-ROOM_HALF_X - 0.12, winYMin + 0.56, cz)
    const botBar = bevelBox(0.020, 0.018, ww + 0.12, 0.002)
    botBar.translate(-ROOM_HALF_X - 0.12, winYMin + 0.06, cz)
    ironBalconyParts.push(topBar, botBar)
    for (let b = 0; b <= 8; b++) {
      const bz = z0 + (b / 8) * ww
      const bal = new THREE.CylinderGeometry(0.0055, 0.0055, 0.50, 6)
      bal.translate(-ROOM_HALF_X - 0.12, winYMin + 0.31, bz)
      ironBalconyParts.push(bal)
    }
    for (let s = 0; s < 4; s++) {
      const sz = z0 + 0.12 + (s / 3) * (ww - 0.24)
      const ring = new THREE.TorusGeometry(0.075, 0.005, 6, 16)
      ring.rotateY(Math.PI / 2)
      ring.translate(-ROOM_HALF_X - 0.12, winYMin + 0.31, sz)
      ironBalconyParts.push(ring)
    }

    // Gilded curtain rod with finial spears above each window!
    const cRod = new THREE.CylinderGeometry(0.010, 0.010, ww + 0.42, 12)
    cRod.rotateX(Math.PI / 2)
    cRod.translate(-ROOM_HALF_X + 0.095, winYMax + 0.14, cz)
    giltTrimParts.push(cRod)
    for (const fz of [z0 - 0.22, z1 + 0.22]) {
      const fin = new THREE.SphereGeometry(0.022, 10, 8)
      fin.translate(-ROOM_HALF_X + 0.095, winYMax + 0.14, fz)
      giltTrimParts.push(fin)
    }

    // Floor-to-ceiling pleated deep-burgundy velvet drapes framing each French window!
    for (const side of [-1, 1]) {
      const dH = winYMax + 0.12
      const dGeo = new THREE.PlaneGeometry(0.36, dH, 10, 14)
      const dPos = dGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < dPos.count; i++) {
        const px = dPos.getX(i)
        const py = dPos.getY(i)
        const u = (px + 0.18) / 0.36
        const v = (py + dH * 0.5) / dH
        const pinch = Math.exp(-Math.pow((v - 0.38) / 0.19, 2))
        const sweep = side * pinch * 0.11
        const pleat = Math.sin(u * Math.PI * 7) * 0.032 * (1 - pinch * 0.45) + 0.022
        dPos.setXYZ(i, px * (1 - pinch * 0.38) + sweep, py, pleat)
      }
      dGeo.computeVertexNormals()
      dGeo.rotateY(Math.PI / 2)
      dGeo.translate(-ROOM_HALF_X + 0.088, dH * 0.5, cz + side * (ww * 0.5 + 0.04))
      geos.push(dGeo)
      const dm = new THREE.Mesh(dGeo, velvetDrapeMat)
      dm.castShadow = true
      group.add(dm)

      // Gilded rope tie-back cuff
      const tie = new THREE.TorusGeometry(0.072, 0.008, 6, 16)
      tie.rotateX(Math.PI / 2)
      tie.scale(0.65, 1.2, 1)
      tie.translate(-ROOM_HALF_X + 0.095, 1.06, cz + side * (ww * 0.5 + 0.10))
      giltTrimParts.push(tie)
    }

    // Soft slanting morning sunbeam entering the room
    const rGeo = new THREE.PlaneGeometry(ww * 0.85, 2.8)
    rGeo.translate(0, -1.35, 0)
    rGeo.rotateX(-0.78)
    rGeo.rotateY(Math.PI / 2)
    rGeo.translate(-ROOM_HALF_X + 0.06, winYMax - 0.35, cz)
    geos.push(rGeo)
    const rm = new THREE.Mesh(rGeo, rayMat)
    rm.renderOrder = 4
    group.add(rm)
    rayMeshes.push(rm)
  }

  // Wide recessed Parisian Haussmann Avenue exterior panorama behind BOTH windows for rich parallax!
  const vistaGeo = new THREE.PlaneGeometry(4.4, 3.0)
  vistaGeo.rotateY(Math.PI / 2)
  vistaGeo.translate(-ROOM_HALF_X - 0.44, 1.56, 2.02)
  geos.push(vistaGeo)
  group.add(new THREE.Mesh(vistaGeo, vistaMat))

  const winFrameMesh = new THREE.Mesh(mergeAndPush(winFrameParts), mouldingMat)
  winFrameMesh.castShadow = true
  winFrameMesh.receiveShadow = true
  group.add(winFrameMesh)

  // =========================================================================
  // 4. RIGHT WALL: GRAND CARVED CARRARA MARBLE FIREPLACE + CRACKLING FIRE + LIVE REFLECTOR MIRROR!
  // =========================================================================
  const fpZ = 2.05
  const fpMarbleParts: THREE.BufferGeometry[] = []
  // Projecting marble hearth slab
  const hearth = bevelBox(0.46, 0.045, 1.62, 0.006)
  hearth.translate(ROOM_HALF_X - 0.23, 0.0225, fpZ)
  // Left & right carved marble jamb pilasters
  for (const sz of [-0.56, 0.56]) {
    const jam = bevelBox(0.28, 1.06, 0.24, 0.006)
    jam.translate(ROOM_HALF_X - 0.14, 0.55, fpZ + sz)
    const cap = bevelBox(0.32, 0.08, 0.28, 0.005)
    cap.translate(ROOM_HALF_X - 0.16, 1.06, fpZ + sz)
    fpMarbleParts.push(jam, cap)
  }
  // Carved frieze lintel + projecting mantel shelf (y = 1.18 m)
  const lintel = bevelBox(0.28, 0.24, 1.38, 0.005)
  lintel.translate(ROOM_HALF_X - 0.14, 0.98, fpZ)
  const mantel = bevelBox(0.38, 0.068, 1.56, 0.008)
  mantel.translate(ROOM_HALF_X - 0.19, 1.15, fpZ)
  fpMarbleParts.push(hearth, lintel, mantel)

  const fpMarbleMesh = new THREE.Mesh(mergeAndPush(fpMarbleParts), carraraMat)
  fpMarbleMesh.castShadow = true
  fpMarbleMesh.receiveShadow = true
  group.add(fpMarbleMesh)

  // Dark cast-iron firebox recess, grate & antique brass fender + fireplace tools
  const fireboxGeo = bevelBox(0.18, 0.84, 0.88, 0.003)
  fireboxGeo.translate(ROOM_HALF_X - 0.08, 0.45, fpZ)
  ironBalconyParts.push(fireboxGeo)
  // Cast-iron fire grate bars
  for (let b = 0; b < 5; b++) {
    const bar = bevelBox(0.22, 0.016, 0.016, 0.002)
    bar.translate(ROOM_HALF_X - 0.20, 0.11, fpZ - 0.24 + b * 0.12)
    ironBalconyParts.push(bar)
  }
  // Ornate brass fireplace fender rail + corner urn finials
  const fenderFront = bevelBox(0.022, 0.065, 1.32, 0.004)
  fenderFront.translate(ROOM_HALF_X - 0.40, 0.072, fpZ)
  giltTrimParts.push(fenderFront)
  for (const sz of [-0.65, 0.65]) {
    const fSide = bevelBox(0.32, 0.065, 0.022, 0.004)
    fSide.translate(ROOM_HALF_X - 0.24, 0.072, fpZ + sz)
    const fin = new THREE.SphereGeometry(0.026, 12, 10)
    fin.translate(ROOM_HALF_X - 0.40, 0.125, fpZ + sz)
    giltTrimParts.push(fSide, fin)
  }

  // Charred oak firewood logs + glowing pulsing ember bed + flickering fire tongues!
  const logMat = new THREE.MeshStandardMaterial({ color: '#322218', roughness: 0.94 })
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#3a1608',
    emissive: new THREE.Color('#ff5410'),
    emissiveIntensity: 2.2,
    roughness: 0.9,
  })
  mats.push(logMat, emberMat)
  const logParts: THREE.BufferGeometry[] = []
  for (const [lz, ly, ry, rz] of [
    [-0.12, 0.15, 0.22, 0.08],
    [0.10, 0.16, -0.28, -0.06],
    [0.0, 0.22, 0.08, 0.18],
  ]) {
    const lg = new THREE.CylinderGeometry(0.044, 0.052, 0.42, 10)
    lg.rotateX(Math.PI / 2)
    lg.rotateY(ry)
    lg.rotateZ(rz)
    lg.translate(ROOM_HALF_X - 0.21, ly, fpZ + lz)
    logParts.push(lg)
  }
  group.add(new THREE.Mesh(mergeAndPush(logParts), logMat))
  const emberGeo = new THREE.SphereGeometry(0.24, 14, 10)
  emberGeo.scale(0.55, 0.22, 1.15)
  emberGeo.translate(ROOM_HALF_X - 0.21, 0.105, fpZ)
  geos.push(emberGeo)
  group.add(new THREE.Mesh(emberGeo, emberMat))

  // Animated flickering hearth flames (InstancedMesh, zero GC allocations!)
  const FIRE_COUNT = 22
  const flameGeo = new THREE.ConeGeometry(0.032, 0.22, 6, 1, true)
  flameGeo.translate(0, 0.11, 0)
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#ff962e',
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  geos.push(flameGeo)
  mats.push(flameMat)
  const fireInst = new THREE.InstancedMesh(flameGeo, flameMat, FIRE_COUNT)
  fireInst.frustumCulled = false
  group.add(fireInst)

  const fireplaceLight = new THREE.PointLight('#ff8432', 2.2, 6.2, 2.0)
  fireplaceLight.position.set(ROOM_HALF_X - 0.34, 0.42, fpZ)
  group.add(fireplaceLight)

  // Clickable hit box over fireplace opening to toggle fire ON/OFF!
  const fpHitGeo = new THREE.BoxGeometry(0.36, 0.78, 0.86)
  geos.push(fpHitGeo)
  const fireplaceHit = new THREE.Mesh(fpHitGeo, hitInvisibleMat)
  fireplaceHit.position.set(ROOM_HALF_X - 0.22, 0.44, fpZ)
  fireplaceHit.name = 'fireplace-toggle-hit'
  group.add(fireplaceHit)

  // GRAND BAROQUE GILDED OVERMANTEL MIRROR (LIVE THREE.JS REFLECTOR!)
  const mirW = 1.06
  const mirH = 1.28
  const mirCY = 1.86
  const mirGeo = new THREE.PlaneGeometry(mirW, mirH)
  geos.push(mirGeo)
  const mirTexRes = quality === 'high' ? 512 : 256
  const reflector = new Reflector(mirGeo, {
    clipBias: 0.003,
    textureWidth: mirTexRes,
    textureHeight: mirTexRes,
    color: 0xd8d2c6, // Subtle warm antique silvered mirror tint!
  })
  reflector.rotation.y = -Math.PI / 2
  reflector.position.set(ROOM_HALF_X - 0.032, mirCY, fpZ)
  group.add(reflector)

  // Multi-stepped carved antique-gold baroque mirror frame + crest cartouche!
  const addFrameRect = (x: number, y: number, z: number, w: number, h: number, bar: number, depth: number, rotY: number) => {
    const p: THREE.BufferGeometry[] = []
    const top = bevelBox(w + bar * 2, bar, depth, 0.008)
    top.translate(0, h * 0.5 + bar * 0.5, 0)
    const bot = bevelBox(w + bar * 2, bar, depth, 0.008)
    bot.translate(0, -h * 0.5 - bar * 0.5, 0)
    const lft = bevelBox(bar, h, depth, 0.008)
    lft.translate(-w * 0.5 - bar * 0.5, 0, 0)
    const rgt = bevelBox(bar, h, depth, 0.008)
    rgt.translate(w * 0.5 + bar * 0.5, 0, 0)
    p.push(top, bot, lft, rgt)
    for (const g of p) {
      g.rotateY(rotY)
      g.translate(x, y, z)
      giltTrimParts.push(g)
    }
  }
  addFrameRect(ROOM_HALF_X - 0.036, mirCY, fpZ, mirW, mirH, 0.072, 0.055, -Math.PI / 2)
  // Baroque gilded crest medallion at top of mirror
  const crest = new THREE.SphereGeometry(0.11, 14, 10)
  crest.scale(0.32, 0.95, 1.65)
  crest.translate(ROOM_HALF_X - 0.055, mirCY + mirH * 0.5 + 0.11, fpZ)
  giltTrimParts.push(crest)

  // =========================================================================
  // 5. BACK WALL: GRAND GILDED CLASSICAL OIL PAINTING + WALL SCONCES + EUROPEAN BRASS SOCKET & PLUG
  // =========================================================================
  const artW = 0.90
  const artH = 1.08
  const artY = 1.82
  const oilMat = new THREE.MeshStandardMaterial({
    map: tex.oilPaintingColor,
    roughness: 0.38,
    metalness: 0.02,
    envMapIntensity: 0.8,
  })
  mats.push(oilMat)
  const artGeo = new THREE.PlaneGeometry(artW, artH)
  artGeo.translate(0, artY, 0.028)
  geos.push(artGeo)
  group.add(new THREE.Mesh(artGeo, oilMat))
  addFrameRect(0, artY, 0.034, artW, artH, 0.076, 0.058, 0)

  // Brass gallery picture light arched above the oil painting
  const plBar = new THREE.CylinderGeometry(0.012, 0.012, 0.36, 12)
  plBar.rotateZ(Math.PI / 2)
  plBar.translate(0, artY + artH * 0.5 + 0.12, 0.18)
  const plArm = new THREE.CylinderGeometry(0.005, 0.005, 0.18, 8)
  plArm.rotateX(Math.PI / 2)
  plArm.translate(0, artY + artH * 0.5 + 0.12, 0.09)
  giltTrimParts.push(plBar, plArm)

  // 4 Antique Twin-Arm Brass Wall Sconces (2 flanking the back painting + 2 flanking the overmantel mirror!)
  const addWallSconce = (x: number, y: number, z: number, rotY: number) => {
    const sg = new THREE.Group()
    sg.position.set(x, y, z)
    sg.rotation.y = rotY
    const backplate = new THREE.CylinderGeometry(0.042, 0.036, 0.016, 16)
    backplate.scale(0.8, 1, 1.8)
    backplate.rotateX(Math.PI / 2)
    geos.push(backplate)
    sg.add(new THREE.Mesh(backplate, giltMat))
    for (const sx of [-0.085, 0.085]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.02, 0.01),
        new THREE.Vector3(sx * 0.6, -0.06, 0.08),
        new THREE.Vector3(sx, 0.0, 0.115),
      ])
      const armGeo = new THREE.TubeGeometry(armCurve, 12, 0.0045, 6, false)
      const cup = new THREE.CylinderGeometry(0.016, 0.012, 0.016, 12)
      cup.translate(sx, 0.008, 0.115)
      const shade = new THREE.ConeGeometry(0.058, 0.105, 16, 1, true)
      shade.translate(sx, 0.082, 0.115)
      geos.push(armGeo, cup, shade)
      sg.add(new THREE.Mesh(armGeo, giltMat), new THREE.Mesh(cup, giltMat), new THREE.Mesh(shade, sconceShadeMat))
    }
    group.add(sg)
  }
  addWallSconce(-0.92, 1.92, 0.012, 0)
  addWallSconce(0.92, 1.92, 0.012, 0)
  addWallSconce(ROOM_HALF_X - 0.012, 1.88, fpZ - 0.86, -Math.PI / 2)
  addWallSconce(ROOM_HALF_X - 0.012, 1.88, fpZ + 0.86, -Math.PI / 2)

  // VINTAGE EUROPEAN BRASS WALL SOCKET + CLICKABLE IVORY CERAMIC 2-PIN PLUG + BRAIDED SILK CORD!
  const sockX = 0.56
  const sockY = 0.34
  const sockPlate = bevelBox(0.086, 0.086, 0.010, 0.0025)
  sockPlate.translate(sockX, sockY, 0.008)
  giltTrimParts.push(sockPlate)
  const sockRecess = new THREE.CylinderGeometry(0.024, 0.024, 0.008, 20)
  sockRecess.rotateX(Math.PI / 2)
  sockRecess.translate(sockX, sockY, 0.011)
  ironBalconyParts.push(sockRecess)

  const plugGroup = new THREE.Group()
  plugGroup.position.set(sockX, sockY, 0.024)
  const plugBody = new THREE.CylinderGeometry(0.018, 0.020, 0.028, 18)
  plugBody.rotateX(Math.PI / 2)
  const plugPinL = new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 8)
  plugPinL.rotateX(Math.PI / 2)
  plugPinL.translate(-0.0095, 0, -0.016)
  const plugPinR = new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 8)
  plugPinR.rotateX(Math.PI / 2)
  plugPinR.translate(0.0095, 0, -0.016)
  const plugHitGeo = new THREE.SphereGeometry(0.075, 10, 8)
  geos.push(plugBody, plugPinL, plugPinR, plugHitGeo)
  plugGroup.add(new THREE.Mesh(plugBody, creamSilkMat), new THREE.Mesh(plugPinL, agedBrassMat), new THREE.Mesh(plugPinR, agedBrassMat))
  const plugHit = new THREE.Mesh(plugHitGeo, hitInvisibleMat)
  plugHit.name = 'european-wall-plug-hit'
  plugGroup.add(plugHit)
  group.add(plugGroup)

  // Braided burgundy-gold silk power cord draping gracefully from behind lamp base down behind console into wall plug!
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.768, 0.32),
    new THREE.Vector3(0.08, 0.762, 0.14),
    new THREE.Vector3(0.22, 0.62, 0.08),
    new THREE.Vector3(0.40, 0.34, 0.08),
    new THREE.Vector3(sockX, sockY, 0.042),
  ])
  const cordGeo = new THREE.TubeGeometry(cordCurve, 36, 0.0038, 8, false)
  geos.push(cordGeo)
  group.add(new THREE.Mesh(cordGeo, velvetDrapeMat))

  // =========================================================================
  // 6. 6-ARM ANTIQUE BRASS & CUT-CRYSTAL PARISIAN SALON CHANDELIER (y = 2.38..3.12, z = 2.02)
  // =========================================================================
  const chandGroup = new THREE.Group()
  chandGroup.position.set(0, 2.52, 2.02)
  const chandBrass: THREE.BufferGeometry[] = []
  const chandCrystals: THREE.BufferGeometry[] = []
  const chandBulbs: THREE.BufferGeometry[] = []

  // Central suspension chain rod + turned baluster body
  const cStem = new THREE.CylinderGeometry(0.012, 0.018, 0.56, 12)
  cStem.translate(0, 0.30, 0)
  const cBaluster = new THREE.SphereGeometry(0.068, 16, 12)
  cBaluster.scale(1, 1.35, 1)
  const cFinial = new THREE.SphereGeometry(0.032, 12, 10)
  cFinial.translate(0, -0.14, 0)
  chandBrass.push(cStem, cBaluster, cFinial)
  chandCrystals.push(cFinial.clone())

  // 6 graceful S-curved chandelier arms with bobeches, candle sleeves, flame bulbs & crystal drops!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.05, -0.02, sa * 0.05),
      new THREE.Vector3(ca * 0.22, -0.13, sa * 0.22),
      new THREE.Vector3(ca * 0.36, -0.04, sa * 0.36),
      new THREE.Vector3(ca * 0.38, 0.05, sa * 0.38),
    ])
    chandBrass.push(new THREE.TubeGeometry(armCurve, 16, 0.007, 7, false))
    const bobeche = new THREE.CylinderGeometry(0.045, 0.020, 0.018, 14)
    bobeche.translate(ca * 0.38, 0.056, sa * 0.38)
    chandBrass.push(bobeche)

    // Glowing flame-tip candle bulb
    const bulb = new THREE.SphereGeometry(0.016, 10, 8)
    bulb.scale(0.85, 1.85, 0.85)
    bulb.translate(ca * 0.38, 0.135, sa * 0.38)
    chandBulbs.push(bulb)

    // Hanging faceted crystal prism drops under each bobeche & sweeping crystal garlands!
    for (let d = 0; d < 3; d++) {
      const da = a + (d - 1) * 0.28
      const drop = new THREE.OctahedronGeometry(0.018, 0)
      drop.scale(0.65, 1.8, 0.65)
      drop.translate(ca * 0.38 + Math.cos(da) * 0.032, 0.012, sa * 0.38 + Math.sin(da) * 0.032)
      chandCrystals.push(drop)
    }
    const midDrop = new THREE.OctahedronGeometry(0.022, 0)
    midDrop.scale(0.7, 1.9, 0.7)
    midDrop.translate(ca * 0.22, -0.18, sa * 0.22)
    chandCrystals.push(midDrop)
  }

  chandGroup.add(
    new THREE.Mesh(mergeAndPush(chandBrass), giltMat),
    new THREE.Mesh(mergeAndPush(chandCrystals), crystalMat),
    new THREE.Mesh(mergeAndPush(chandBulbs), bulbGlowMat)
  )

  const chandHitGeo = new THREE.SphereGeometry(0.42, 10, 8)
  geos.push(chandHitGeo)
  const chandelierHit = new THREE.Mesh(chandHitGeo, hitInvisibleMat)
  chandelierHit.name = 'chandelier-toggle-hit'
  chandGroup.add(chandelierHit)

  const chandelierLight = new THREE.PointLight('#ffd290', 0, 10.5, 2.0)
  chandelierLight.position.set(0, -0.06, 0)
  chandGroup.add(chandelierLight)
  group.add(chandGroup)

  // Merge iron & gilt trim static groups for low draw calls!
  const ironMesh = new THREE.Mesh(mergeAndPush(ironBalconyParts), ironMat)
  ironMesh.castShadow = true
  group.add(ironMesh)

  const giltMesh = new THREE.Mesh(mergeAndPush(giltTrimParts), giltMat)
  giltMesh.castShadow = true
  giltMesh.receiveShadow = true
  group.add(giltMesh)

  // Runtime animation state
  let firePower = 1
  let plugAnim = 1 // 1 plugged in, 0 unplugged
  let targetPlug = 1
  const dummy = new THREE.Object3D()

  return {
    group,
    fireplaceHit,
    chandelierHit,
    plugHit,

    setDaylight: (day01) => {
      const d = THREE.MathUtils.clamp(day01, 0, 1)
      vistaMat.emissiveIntensity = 0.05 + d * 1.15
      vistaMat.color.setRGB(0.12 + d * 0.88, 0.14 + d * 0.86, 0.22 + d * 0.78)
      rayMat.opacity = d * 0.22
      for (const rm of rayMeshes) rm.visible = d > 0.08
    },

    setChandelier: (on) => {
      chandelierLight.intensity = on ? 4.2 : 0
      bulbGlowMat.emissiveIntensity = on ? 3.5 : 0
      sconceShadeMat.emissiveIntensity = on ? 1.45 : 0
    },

    setPluggedIn: (plugged) => {
      targetPlug = plugged ? 1 : 0
    },

    update: (dt, time, fireplaceOn, _lampLit01) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt))
      firePower += ((fireplaceOn ? 1 : 0) - firePower) * Math.min(1, safeDt * 5.0)
      if (firePower < 0.005 && !fireplaceOn) firePower = 0

      // Animate smooth European plug slide in/out of brass wall socket
      plugAnim += (targetPlug - plugAnim) * Math.min(1, safeDt * 9.0)
      plugGroup.position.set(
        sockX + (1 - plugAnim) * 0.04,
        sockY - (1 - plugAnim) * 0.08,
        0.024 + (1 - plugAnim) * 0.09
      )
      plugGroup.rotation.x = (1 - plugAnim) * 0.55

      // Animate cozy flickering hearth flames & ember glow
      emberMat.emissiveIntensity = firePower * (1.8 + Math.sin(time * 9.5) * 0.35)
      fireInst.visible = firePower > 0.01
      if (firePower > 0.01) {
        for (let i = 0; i < FIRE_COUNT; i++) {
          const u = i / FIRE_COUNT
          const zOff = (u - 0.5) * 0.42 + Math.sin(time * 7 + i * 2.1) * 0.025
          const xOff = Math.cos(i * 3.7) * 0.055
          const flick = 0.65 + 0.45 * Math.sin(time * (11 + (i % 5) * 2.2) + i * 1.7)
          dummy.position.set(ROOM_HALF_X - 0.21 + xOff, 0.14, fpZ + zOff)
          dummy.rotation.set(Math.sin(time * 8 + i) * 0.18, i * 0.8, Math.cos(time * 9 + i) * 0.14)
          dummy.scale.set(firePower * (0.7 + (i % 3) * 0.25), firePower * flick * (0.85 + (i % 4) * 0.22), firePower * 0.8)
          dummy.updateMatrix()
          fireInst.setMatrixAt(i, dummy.matrix)
        }
        fireInst.instanceMatrix.needsUpdate = true
        fireplaceLight.intensity = firePower * (2.6 + Math.sin(time * 16) * 0.28 + Math.cos(time * 23) * 0.18)
      } else {
        fireplaceLight.intensity = 0
      }
      return firePower
    },

    dispose: () => {
      reflector.dispose()
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const t of extraTex) t.dispose()
    },
  }
}
