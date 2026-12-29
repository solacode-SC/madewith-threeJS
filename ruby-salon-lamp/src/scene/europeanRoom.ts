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
  socketHit: THREE.Mesh
  inlineSwitchHit: THREE.Mesh
  isElectricallySeated: () => boolean
  setDaylight: (day01: number) => void
  setChandelier: (on: boolean) => void
  setPluggedIn: (plugged: boolean) => void
  update: (dt: number, time: number, fireplaceOn: boolean, lampLit01: number, lampYaw?: number, lampSwitchOn?: boolean) => number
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
    map: tex.ceilingFrescoColor,
    normalMap: tex.plasterNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.84,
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

  // Classical Dentil Block Cornice Row around all 4 upper walls (authentic Haussmann palace detail!)
  const dentilY = ROOM_H - 0.142
  for (let x = -ROOM_HALF_X + 0.14; x <= ROOM_HALF_X - 0.14; x += 0.12) {
    const db = bevelBox(0.044, 0.032, 0.042, 0.002)
    db.translate(x, dentilY, 0.022)
    const df = bevelBox(0.044, 0.032, 0.042, 0.002)
    df.translate(x, dentilY, ROOM_D - 0.022)
    mouldParts.push(db, df)
  }
  for (let z = 0.14; z <= ROOM_D - 0.14; z += 0.12) {
    const dl = bevelBox(0.042, 0.032, 0.044, 0.002)
    dl.translate(-ROOM_HALF_X + 0.022, dentilY, z)
    const dr = bevelBox(0.042, 0.032, 0.044, 0.002)
    dr.translate(ROOM_HALF_X - 0.022, dentilY, z)
    mouldParts.push(dl, dr)
  }

  // Deep Multi-Tiered Architectural Coffered Palace Ceiling (stepped dropped tray + gilded coving + inner coffer beams!)
  const trayDrop = 0.075
  const trayW = 0.48
  // Perimeter ceiling soffit drop framing the recessed central coffer
  const sofBack = bevelBox(ROOM_W, trayDrop, trayW, 0.004)
  sofBack.translate(0, ROOM_H - trayDrop * 0.5, trayW * 0.5)
  const sofRear = bevelBox(ROOM_W, trayDrop, trayW, 0.004)
  sofRear.translate(0, ROOM_H - trayDrop * 0.5, ROOM_D - trayW * 0.5)
  const sofLeft = bevelBox(trayW, trayDrop, ROOM_D - trayW * 2, 0.004)
  sofLeft.translate(-ROOM_HALF_X + trayW * 0.5, ROOM_H - trayDrop * 0.5, ROOM_D * 0.5)
  const sofRight = bevelBox(trayW, trayDrop, ROOM_D - trayW * 2, 0.004)
  sofRight.translate(ROOM_HALF_X - trayW * 0.5, ROOM_H - trayDrop * 0.5, ROOM_D * 0.5)
  mouldParts.push(sofBack, sofRear, sofLeft, sofRight)

  // Stepped plaster & gilded cove moulding bordering the recessed palace ceiling tray!
  for (const cz of [trayW, ROOM_D - trayW]) {
    const cb = bevelBox(ROOM_W - trayW * 2 + 0.08, 0.042, 0.068, 0.005)
    cb.translate(0, ROOM_H - trayDrop + 0.012, cz)
    mouldParts.push(cb)
    const gf = bevelBox(ROOM_W - trayW * 2, 0.016, 0.018, 0.003)
    gf.translate(0, ROOM_H - trayDrop - 0.004, cz + (cz < 1 ? 0.032 : -0.032))
    giltTrimParts.push(gf)
  }
  for (const cx of [-ROOM_HALF_X + trayW, ROOM_HALF_X - trayW]) {
    const cb = bevelBox(0.068, 0.042, ROOM_D - trayW * 2 + 0.08, 0.005)
    cb.translate(cx, ROOM_H - trayDrop + 0.012, ROOM_D * 0.5)
    mouldParts.push(cb)
    const gf = bevelBox(0.018, 0.016, ROOM_D - trayW * 2, 0.003)
    gf.translate(cx + (cx < 0 ? 0.032 : -0.032), ROOM_H - trayDrop - 0.004, ROOM_D * 0.5)
    giltTrimParts.push(gf)
  }

  // Secondary inner recessed coffer frame + 4 corner carved stucco fan medallions!
  for (const cz of [0.96, ROOM_D - 0.96]) {
    const beam = bevelBox(ROOM_W - 1.92, 0.028, 0.052, 0.004)
    beam.translate(0, ROOM_H - 0.014, cz)
    mouldParts.push(beam)
  }
  for (const cx of [-ROOM_HALF_X + 0.96, ROOM_HALF_X - 0.96]) {
    const beam = bevelBox(0.052, 0.028, ROOM_D - 1.92, 0.004)
    beam.translate(cx, ROOM_H - 0.014, ROOM_D * 0.5)
    mouldParts.push(beam)
  }
  for (const [fx, fz] of [
    [-ROOM_HALF_X + 0.72, 0.72],
    [ROOM_HALF_X - 0.72, 0.72],
    [-ROOM_HALF_X + 0.72, ROOM_D - 0.72],
    [ROOM_HALF_X - 0.72, ROOM_D - 0.72],
  ]) {
    const cBoss = new THREE.TorusGeometry(0.11, 0.012, 8, 20)
    cBoss.rotateX(Math.PI / 2)
    cBoss.translate(fx, ROOM_H - 0.014, fz)
    mouldParts.push(cBoss)
    const gDot = new THREE.SphereGeometry(0.032, 10, 8)
    gDot.scale(1, 0.45, 1)
    gDot.translate(fx, ROOM_H - 0.014, fz)
    giltTrimParts.push(gDot)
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

  // Grand Multi-Ring Sculpted 3D Palace Ceiling Rosette (24 Acanthus Leaves + Gilded Beaded Wreath!) at (0, ROOM_H, 2.02)
  const roseOuter = new THREE.TorusGeometry(0.48, 0.028, 12, 42)
  roseOuter.rotateX(Math.PI / 2)
  roseOuter.translate(0, ROOM_H - 0.016, 2.02)
  const roseGiltRing = new THREE.TorusGeometry(0.42, 0.011, 8, 36)
  roseGiltRing.rotateX(Math.PI / 2)
  roseGiltRing.translate(0, ROOM_H - 0.032, 2.02)
  const roseMid = new THREE.TorusGeometry(0.26, 0.020, 10, 32)
  roseMid.rotateX(Math.PI / 2)
  roseMid.translate(0, ROOM_H - 0.026, 2.02)
  const roseDisc = new THREE.CylinderGeometry(0.46, 0.49, 0.024, 36)
  roseDisc.translate(0, ROOM_H - 0.012, 2.02)
  const roseBoss = new THREE.SphereGeometry(0.11, 16, 10)
  roseBoss.scale(1, 0.42, 1)
  roseBoss.translate(0, ROOM_H - 0.034, 2.02)
  mouldParts.push(roseOuter, roseMid, roseDisc, roseBoss)
  giltTrimParts.push(roseGiltRing)
  for (let p = 0; p < 16; p++) {
    const a = (p / 16) * Math.PI * 2
    const outerLeaf = new THREE.SphereGeometry(0.068, 8, 6)
    outerLeaf.scale(1.85, 0.34, 0.58)
    outerLeaf.rotateY(-a)
    outerLeaf.translate(Math.cos(a) * 0.32, ROOM_H - 0.030, 2.02 + Math.sin(a) * 0.32)
    mouldParts.push(outerLeaf)
  }
  for (let p = 0; p < 12; p++) {
    const a = (p / 12) * Math.PI * 2 + Math.PI / 12
    const innerLeaf = new THREE.SphereGeometry(0.052, 8, 6)
    innerLeaf.scale(1.6, 0.38, 0.62)
    innerLeaf.rotateY(-a)
    innerLeaf.translate(Math.cos(a) * 0.16, ROOM_H - 0.036, 2.02 + Math.sin(a) * 0.16)
    mouldParts.push(innerLeaf)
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
  // 4. RIGHT WALL: CARVED CARRARA MARBLE FIREPLACE + VOLUMETRIC GLSL FIRE + ARCHED BAROQUE MIRROR!
  // =========================================================================
  const fpZ = 2.05
  const fpMarbleParts: THREE.BufferGeometry[] = []
  // Projecting dark-beveled Carrara marble hearth slab
  const hearth = bevelBox(0.48, 0.048, 1.66, 0.008)
  hearth.translate(ROOM_HALF_X - 0.24, 0.024, fpZ)
  // Left & right carved marble jamb pilasters with classical vertical flutes & plinth/capitals!
  for (const sz of [-0.56, 0.56]) {
    const plinth = bevelBox(0.31, 0.12, 0.27, 0.006)
    plinth.translate(ROOM_HALF_X - 0.155, 0.09, fpZ + sz)
    const jam = bevelBox(0.28, 0.94, 0.24, 0.006)
    jam.translate(ROOM_HALF_X - 0.14, 0.60, fpZ + sz)
    // 5 carved classical vertical pilaster ribs on each jamb face
    for (let fl = -2; fl <= 2; fl++) {
      const flute = bevelBox(0.014, 0.78, 0.018, 0.003)
      flute.translate(ROOM_HALF_X - 0.282, 0.58, fpZ + sz + fl * 0.042)
      fpMarbleParts.push(flute)
    }
    const cap = bevelBox(0.34, 0.085, 0.30, 0.006)
    cap.translate(ROOM_HALF_X - 0.17, 1.06, fpZ + sz)
    fpMarbleParts.push(plinth, jam, cap)
  }
  // Carved frieze lintel + central raised marble tablet + projecting stepped ogee mantel shelf (y = 1.184 m)
  const lintel = bevelBox(0.28, 0.24, 1.38, 0.006)
  lintel.translate(ROOM_HALF_X - 0.14, 0.98, fpZ)
  const friezeTab = bevelBox(0.024, 0.14, 0.42, 0.005)
  friezeTab.translate(ROOM_HALF_X - 0.285, 0.98, fpZ)
  const mantelSub = bevelBox(0.35, 0.036, 1.50, 0.006)
  mantelSub.translate(ROOM_HALF_X - 0.175, 1.12, fpZ)
  const mantel = bevelBox(0.41, 0.056, 1.60, 0.008)
  mantel.translate(ROOM_HALF_X - 0.205, 1.158, fpZ)
  fpMarbleParts.push(hearth, lintel, friezeTab, mantelSub, mantel)

  // Gilded bronze Louis XVI central laurel rosette mounted on the marble frieze tablet!
  const fpRosette = new THREE.SphereGeometry(0.044, 14, 10)
  fpRosette.scale(0.35, 0.95, 1.85)
  fpRosette.translate(ROOM_HALF_X - 0.302, 0.98, fpZ)
  giltTrimParts.push(fpRosette)

  const fpMarbleMesh = new THREE.Mesh(mergeAndPush(fpMarbleParts), carraraMat)
  fpMarbleMesh.castShadow = true
  fpMarbleMesh.receiveShadow = true
  group.add(fpMarbleMesh)

  // Deep soot-darkened firebox recess + arched relief cast-iron fireback (plaque de cheminée) + grate!
  const fireboxMat = new THREE.MeshStandardMaterial({ color: '#141110', roughness: 0.96, metalness: 0.12 })
  mats.push(fireboxMat)
  const fireboxGeo = bevelBox(0.22, 0.84, 0.88, 0.003)
  fireboxGeo.translate(ROOM_HALF_X - 0.10, 0.45, fpZ)
  geos.push(fireboxGeo)
  group.add(new THREE.Mesh(fireboxGeo, fireboxMat))

  // Sculpted arched cast-iron fireback relief plate against rear of firebox
  const fbArch = new THREE.CylinderGeometry(0.28, 0.28, 0.022, 20, 1, false, 0, Math.PI)
  fbArch.rotateZ(Math.PI / 2)
  fbArch.translate(ROOM_HALF_X - 0.06, 0.56, fpZ)
  const fbBase = bevelBox(0.022, 0.52, 0.56, 0.004)
  fbBase.translate(ROOM_HALF_X - 0.06, 0.30, fpZ)
  ironBalconyParts.push(fbArch, fbBase)

  // Cast-iron fire grate bars
  for (let b = 0; b < 6; b++) {
    const bar = bevelBox(0.24, 0.016, 0.016, 0.002)
    bar.translate(ROOM_HALF_X - 0.20, 0.11, fpZ - 0.25 + b * 0.10)
    ironBalconyParts.push(bar)
  }

  // Pair of sculpted French antique-brass & cast-iron Chenets (Andirons) flanking the logs!
  for (const sz of [-0.30, 0.30]) {
    const postProf = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.036, 0),
      new THREE.Vector2(0.026, 0.045),
      new THREE.Vector2(0.014, 0.12),
      new THREE.Vector2(0.030, 0.18),
      new THREE.Vector2(0.034, 0.23),
      new THREE.Vector2(0.014, 0.28),
      new THREE.Vector2(0.004, 0.32),
    ]
    const chenet = new THREE.LatheGeometry(postProf, 14)
    chenet.translate(ROOM_HALF_X - 0.30, 0.048, fpZ + sz)
    giltTrimParts.push(chenet)
    const ironDog = bevelBox(0.26, 0.022, 0.022, 0.003)
    ironDog.translate(ROOM_HALF_X - 0.19, 0.082, fpZ + sz)
    ironBalconyParts.push(ironDog)
  }

  // Ornate brass fireplace fender rail + corner urn finials
  const fenderFront = bevelBox(0.022, 0.065, 1.36, 0.004)
  fenderFront.translate(ROOM_HALF_X - 0.42, 0.078, fpZ)
  giltTrimParts.push(fenderFront)
  for (const sz of [-0.67, 0.67]) {
    const fSide = bevelBox(0.34, 0.065, 0.022, 0.004)
    fSide.translate(ROOM_HALF_X - 0.25, 0.078, fpZ + sz)
    const fin = new THREE.SphereGeometry(0.026, 12, 10)
    fin.translate(ROOM_HALF_X - 0.42, 0.132, fpZ + sz)
    giltTrimParts.push(fSide, fin)
  }

  // Sculpted charred split oak logs with GLOWING incandescent ember cracks!
  const logMat = new THREE.MeshStandardMaterial({
    color: '#281b12',
    roughness: 0.94,
    emissive: new THREE.Color('#ff6a16'),
    emissiveMap: tex.charredLogEmissive,
    emissiveIntensity: 2.2,
  })
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#2b0d04',
    emissive: new THREE.Color('#ff5e12'),
    emissiveMap: tex.charredLogEmissive,
    emissiveIntensity: 3.0,
    roughness: 0.9,
  })
  mats.push(logMat, emberMat)
  const logParts: THREE.BufferGeometry[] = []
  for (const [lx, lz, ly, ry, rz, rad, len] of [
    [-0.18, -0.14, 0.145, 0.24, 0.06, 0.048, 0.44],
    [-0.22, 0.12, 0.152, -0.32, -0.05, 0.044, 0.42],
    [-0.19, -0.02, 0.215, 0.14, 0.22, 0.040, 0.38],
    [-0.23, 0.04, 0.205, -0.68, -0.18, 0.034, 0.34],
  ]) {
    const lg = new THREE.CylinderGeometry(rad * 0.88, rad, len, 12)
    lg.rotateX(Math.PI / 2)
    lg.rotateY(ry)
    lg.rotateZ(rz)
    lg.translate(ROOM_HALF_X + lx, ly, fpZ + lz)
    logParts.push(lg)
  }
  group.add(new THREE.Mesh(mergeAndPush(logParts), logMat))

  // Glowing pulsing bed of incandescent coals beneath the logs
  const emberGeo = new THREE.SphereGeometry(0.24, 16, 10)
  emberGeo.scale(0.58, 0.22, 1.25)
  emberGeo.translate(ROOM_HALF_X - 0.20, 0.102, fpZ)
  geos.push(emberGeo)
  group.add(new THREE.Mesh(emberGeo, emberMat))

  // PHOTOREALISTIC VOLUMETRIC PROCEDURAL GLSL WOOD FIRE (7 organic curling flame ribbons, ZERO spiky cones!)
  const fireUniforms = {
    uTime: { value: 0 },
    uPower: { value: 1 },
  }
  const fireShaderMat = new THREE.ShaderMaterial({
    uniforms: fireUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uPower;
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        vec3 p = position;
        float sway = sin(uTime * (3.6 + aSeed * 1.4) + p.y * 10.5 + aSeed * 12.0) * 0.028 * uv.y * uv.y;
        float swayZ = cos(uTime * (2.9 + aSeed * 1.2) + p.y * 8.5 + aSeed * 7.0) * 0.024 * uv.y * uv.y;
        p.x += sway;
        p.z += swayZ;
        p.y *= mix(0.2, 1.0, uPower);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPower;
      varying vec2 vUv;
      varying float vSeed;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uPower <= 0.01) discard;
        vec2 uv = vUv;
        float t = uTime * (2.6 + vSeed * 0.65);
        // Organic turbulent upward curl
        vec2 q = vec2(uv.x * 2.8 + vSeed * 5.1, uv.y * 3.1 - t);
        float n1 = fbm(q);
        float n2 = fbm(vec2(uv.x * 5.2 - n1 * 0.9, uv.y * 4.8 - t * 1.45 + vSeed * 3.0));
        float turb = n1 * 0.6 + n2 * 0.4;

        // Natural teardrop wood-flame silhouette tapering smoothly at the top & edges
        float cx = (uv.x - 0.5) * 2.0 + (turb - 0.5) * 0.68 * (0.25 + uv.y * 0.95);
        float width = mix(0.88, 0.08, pow(uv.y, 0.72));
        float shape = 1.0 - smoothstep(width * 0.35, width, abs(cx));
        float heightFade = smoothstep(0.0, 0.14, uv.y) * (1.0 - smoothstep(0.32 + turb * 0.58, 0.96, uv.y));
        float density = clamp(shape * heightFade * (0.65 + turb * 1.15), 0.0, 1.0);
        if (density < 0.04) discard;

        // Physically plausible blackbody wood-fire color ramp (white-gold core -> amber -> deep scarlet tips)
        vec3 cRed = vec3(0.86, 0.14, 0.02);
        vec3 cAmber = vec3(1.0, 0.54, 0.08);
        vec3 cCore = vec3(1.0, 0.93, 0.70);
        float heat = clamp(density * (1.35 - uv.y * 0.85), 0.0, 1.0);
        vec3 col = mix(cRed, cAmber, smoothstep(0.12, 0.52, heat));
        col = mix(col, cCore, smoothstep(0.56, 0.92, heat));

        float alpha = smoothstep(0.05, 0.55, density) * uPower * 0.82;
        gl_FragColor = vec4(col * alpha * 1.35, alpha);
      }
    `,
  })
  mats.push(fireShaderMat)

  const flamePlanes: THREE.BufferGeometry[] = []
  const flameSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-0.19, 0.0, 0.13, 0.36, 0.50, Math.PI * 0.5, 0.12],
    [-0.20, -0.12, 0.13, 0.30, 0.42, Math.PI * 0.36, 0.37],
    [-0.20, 0.13, 0.13, 0.30, 0.44, Math.PI * 0.64, 0.61],
    [-0.17, -0.05, 0.15, 0.28, 0.40, Math.PI * 0.22, 0.83],
    [-0.21, 0.06, 0.15, 0.28, 0.39, Math.PI * 0.78, 0.49],
    [-0.18, 0.02, 0.17, 0.26, 0.54, Math.PI * 0.52, 0.91],
    [-0.22, -0.07, 0.14, 0.26, 0.36, Math.PI * 0.45, 0.24],
  ]
  for (const [fx, fz, fy, fw, fh, ry, seed] of flameSpecs) {
    const pg = new THREE.PlaneGeometry(fw, fh, 4, 10)
    pg.translate(0, fh * 0.5, 0)
    pg.rotateY(ry)
    pg.translate(ROOM_HALF_X + fx, fy, fpZ + fz)
    const cnt = pg.attributes.position.count
    const seeds = new Float32Array(cnt).fill(seed)
    pg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    flamePlanes.push(pg)
  }
  const fireMesh = new THREE.Mesh(mergeAndPush(flamePlanes), fireShaderMat)
  fireMesh.renderOrder = 3
  group.add(fireMesh)

  // Floating glowing wood-hearth ember sparks drifting lazily up the flue!
  const SPARK_COUNT = 34
  const sparkPos = new Float32Array(SPARK_COUNT * 3)
  const sparkSeeds = new Float32Array(SPARK_COUNT * 3)
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkSeeds[i * 3] = ((i * 73) % 100) / 100 // phase
    sparkSeeds[i * 3 + 1] = (((i * 37) % 100) / 100 - 0.5) * 0.34 // z base
    sparkSeeds[i * 3 + 2] = 0.24 + (((i * 53) % 100) / 100) * 0.35 // speed
  }
  const sparkGeo = new THREE.BufferGeometry()
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
  const sparkMat = new THREE.PointsMaterial({
    color: '#ffae3c',
    size: 0.012,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  geos.push(sparkGeo)
  mats.push(sparkMat)
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat)
  group.add(sparkPoints)

  const fireplaceLight = new THREE.PointLight('#ff8432', 2.4, 6.4, 1.9)
  fireplaceLight.position.set(ROOM_HALF_X - 0.34, 0.42, fpZ)
  group.add(fireplaceLight)

  // Clickable hit box over fireplace opening to toggle fire ON/OFF!
  const fpHitGeo = new THREE.BoxGeometry(0.36, 0.78, 0.86)
  geos.push(fpHitGeo)
  const fireplaceHit = new THREE.Mesh(fpHitGeo, hitInvisibleMat)
  fireplaceHit.position.set(ROOM_HALF_X - 0.22, 0.44, fpZ)
  fireplaceHit.name = 'fireplace-toggle-hit'
  group.add(fireplaceHit)

  // GRAND ARCHED BAROQUE GILDED OVERMANTEL MIRROR (CRISP 768px LIVE THREE.JS REFLECTOR + BEVELED MERCURY GLASS!)
  const mirW = 1.08
  const mirRectH = 1.12
  const mirArchR = 0.22
  const mirBotY = 1.245
  const mirShape = new THREE.Shape()
  mirShape.moveTo(-mirW * 0.5, 0)
  mirShape.lineTo(mirW * 0.5, 0)
  mirShape.lineTo(mirW * 0.5, mirRectH)
  mirShape.quadraticCurveTo(mirW * 0.5, mirRectH + mirArchR, 0, mirRectH + mirArchR)
  mirShape.quadraticCurveTo(-mirW * 0.5, mirRectH + mirArchR, -mirW * 0.5, mirRectH)
  mirShape.closePath()

  const mirGeo = new THREE.ShapeGeometry(mirShape, 24)
  // Normalize UVs cleanly to [0..1] for the antique beveled patina overlay
  const mPos = mirGeo.attributes.position as THREE.BufferAttribute
  const mUv = mirGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < mPos.count; i++) {
    mUv.setXY(i, (mPos.getX(i) + mirW * 0.5) / mirW, mPos.getY(i) / (mirRectH + mirArchR))
  }
  mUv.needsUpdate = true
  geos.push(mirGeo)

  const mirTexRes = quality === 'high' ? 768 : 384
  const reflector = new Reflector(mirGeo, {
    clipBias: 0.003,
    textureWidth: mirTexRes,
    textureHeight: mirTexRes,
    color: 0xe6e0d6, // Crisp luminous antique silvered mirror reflection!
  })
  reflector.rotation.y = -Math.PI / 2
  reflector.position.set(ROOM_HALF_X - 0.032, mirBotY, fpZ)
  group.add(reflector)

  // Subtle beveled antique mercury-glass sheen & warm edge patina overlay (1.5mm in front of Reflector!)
  const mirOverlayMat = new THREE.MeshBasicMaterial({
    map: tex.mirrorBevelOverlay,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  })
  mats.push(mirOverlayMat)
  const mirOverlayMesh = new THREE.Mesh(mirGeo, mirOverlayMat)
  mirOverlayMesh.rotation.y = -Math.PI / 2
  mirOverlayMesh.position.set(ROOM_HALF_X - 0.035, mirBotY, fpZ)
  group.add(mirOverlayMesh)

  // Sculpted Multi-Tiered Arched Baroque Giltwood Mirror Frame (extruded outer frame + inner beaded astragal + Louis XV Crest!)
  const frameOuter = new THREE.Shape()
  const fw = 0.088
  frameOuter.moveTo(-mirW * 0.5 - fw, -fw * 0.7)
  frameOuter.lineTo(mirW * 0.5 + fw, -fw * 0.7)
  frameOuter.lineTo(mirW * 0.5 + fw, mirRectH + 0.02)
  frameOuter.quadraticCurveTo(mirW * 0.5 + fw, mirRectH + mirArchR + fw * 1.15, 0, mirRectH + mirArchR + fw * 1.15)
  frameOuter.quadraticCurveTo(-mirW * 0.5 - fw, mirRectH + mirArchR + fw * 1.15, -mirW * 0.5 - fw, mirRectH + 0.02)
  frameOuter.closePath()
  const frameHole = new THREE.Path()
  frameHole.moveTo(-mirW * 0.5 + 0.006, 0.006)
  frameHole.lineTo(mirW * 0.5 - 0.006, 0.006)
  frameHole.lineTo(mirW * 0.5 - 0.006, mirRectH)
  frameHole.quadraticCurveTo(mirW * 0.5 - 0.006, mirRectH + mirArchR - 0.006, 0, mirRectH + mirArchR - 0.006)
  frameHole.quadraticCurveTo(-mirW * 0.5 + 0.006, mirRectH + mirArchR - 0.006, -mirW * 0.5 + 0.006, mirRectH)
  frameHole.closePath()
  frameOuter.holes.push(frameHole)

  const archFrameGeo = new THREE.ExtrudeGeometry(frameOuter, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 24,
  })
  archFrameGeo.rotateY(-Math.PI / 2)
  archFrameGeo.translate(ROOM_HALF_X - 0.020, mirBotY, fpZ)
  giltTrimParts.push(archFrameGeo)

  // Inner beaded gilded pearl-astragal rim along the mirror arch & sides!
  for (let b = 0; b <= 24; b++) {
    const t = b / 24
    const yL = mirBotY + t * mirRectH
    for (const sz of [-mirW * 0.5 - 0.012, mirW * 0.5 + 0.012]) {
      const bead = new THREE.SphereGeometry(0.010, 6, 5)
      bead.translate(ROOM_HALF_X - 0.072, yL, fpZ + sz)
      giltTrimParts.push(bead)
    }
  }
  for (let b = 0; b <= 18; b++) {
    const u = b / 18
    const s = u * 2 - 1
    const bz = fpZ + s * (mirW * 0.5 + 0.012)
    const by = mirBotY + mirRectH + (1 - s * s) * (mirArchR + 0.012)
    const bead = new THREE.SphereGeometry(0.010, 6, 5)
    bead.translate(ROOM_HALF_X - 0.072, by, bz)
    giltTrimParts.push(bead)
  }

  // Elaborate Louis XV Sculpted Scallop-Shell & Twin C-Scroll Acanthus Crest Cartouche crowning the arch!
  const crestY = mirBotY + mirRectH + mirArchR + fw * 1.12
  for (let r = -3; r <= 3; r++) {
    const ray = new THREE.SphereGeometry(0.038, 10, 8)
    ray.scale(0.35, 1.95 - Math.abs(r) * 0.16, 0.55)
    ray.rotateX(r * 0.24)
    ray.translate(ROOM_HALF_X - 0.068, crestY + 0.055, fpZ + r * 0.032)
    giltTrimParts.push(ray)
  }
  const crestCab = new THREE.SphereGeometry(0.056, 14, 10)
  crestCab.scale(0.42, 1.1, 1.35)
  crestCab.translate(ROOM_HALF_X - 0.078, crestY + 0.025, fpZ)
  giltTrimParts.push(crestCab)
  for (const dir of [-1, 1]) {
    const scrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ROOM_HALF_X - 0.068, crestY + 0.04, fpZ + dir * 0.08),
      new THREE.Vector3(ROOM_HALF_X - 0.074, crestY + 0.075, fpZ + dir * 0.20),
      new THREE.Vector3(ROOM_HALF_X - 0.068, crestY + 0.005, fpZ + dir * 0.32),
      new THREE.Vector3(ROOM_HALF_X - 0.064, crestY - 0.065, fpZ + dir * 0.42),
    ])
    giltTrimParts.push(new THREE.TubeGeometry(scrollCurve, 16, 0.016, 7, false))
    // Lower Baroque corner rosette flourishes
    const cornerFl = new THREE.SphereGeometry(0.036, 10, 8)
    cornerFl.scale(0.45, 1.0, 1.0)
    cornerFl.translate(ROOM_HALF_X - 0.076, mirBotY + 0.01, fpZ + dir * (mirW * 0.5 + fw * 0.5))
    giltTrimParts.push(cornerFl)
  }

  // Helper for rectangular oil painting gilded frame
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

  // =========================================================================
  // 5B. PARISIAN TYPE-E BRASS & PORCELAIN WALL SOCKET + 2-STAGE PLUG + INLINE SWITCH + VERLET SILK CORD!
  //     Positioned cleanly on the plaster wall right of the console (x = 0.78, y = 0.34) for full visibility!
  // =========================================================================
  const sockX = 0.78
  const sockY = 0.34

  // Procedural twisted braided antique-gold & burgundy silk fabric cord texture
  const cordCanvas = document.createElement('canvas')
  cordCanvas.width = 128
  cordCanvas.height = 256
  const cc = cordCanvas.getContext('2d')!
  cc.fillStyle = '#4c141d'
  cc.fillRect(0, 0, 128, 256)
  for (let y = -128; y < 384; y += 16) {
    // Diagonal intertwined burgundy & antique-gold silk herringbone braid
    cc.strokeStyle = '#7e2030'
    cc.lineWidth = 6
    cc.beginPath()
    cc.moveTo(0, y)
    cc.lineTo(128, y + 64)
    cc.stroke()

    cc.strokeStyle = '#c49648'
    cc.lineWidth = 3.2
    cc.beginPath()
    cc.moveTo(0, y + 6)
    cc.lineTo(128, y + 70)
    cc.stroke()

    cc.strokeStyle = '#2d0a10'
    cc.lineWidth = 2.5
    cc.beginPath()
    cc.moveTo(128, y)
    cc.lineTo(0, y + 64)
    cc.stroke()
  }
  const braidedCordTex = new THREE.CanvasTexture(cordCanvas)
  braidedCordTex.colorSpace = THREE.SRGBColorSpace
  braidedCordTex.wrapS = braidedCordTex.wrapT = THREE.RepeatWrapping
  braidedCordTex.repeat.set(1, 22)
  extraTex.push(braidedCordTex)

  const braidedCordMat = new THREE.MeshStandardMaterial({
    map: braidedCordTex,
    roughness: 0.76,
    metalness: 0.14,
    envMapIntensity: 0.75,
  })
  const porcelainPlugMat = new THREE.MeshPhysicalMaterial({
    color: '#f2eadb',
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  })
  const darkContactMat = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.85, metalness: 0.2 })
  const rubberBootMat = new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.78, metalness: 0.05 })
  const socketLedMat = new THREE.MeshStandardMaterial({
    color: '#5a3818',
    emissive: new THREE.Color('#ffaa44'),
    emissiveIntensity: 0.8,
    roughness: 0.25,
  })
  mats.push(braidedCordMat, porcelainPlugMat, darkContactMat, rubberBootMat, socketLedMat)

  // --- Vintage Parisian Brass Escutcheon Wall Socket (French Type-E recessed ceramic well + earth pin + 4 screws) ---
  const sockPlate = bevelBox(0.094, 0.094, 0.011, 0.003)
  sockPlate.translate(sockX, sockY, 0.0085)
  giltTrimParts.push(sockPlate)

  // Raised chamfered brass bezel ring framing the recessed porcelain socket cup
  const sockBezel = new THREE.TorusGeometry(0.0275, 0.0042, 10, 28)
  sockBezel.translate(sockX, sockY, 0.014)
  giltTrimParts.push(sockBezel)

  // 4 slotted antique-brass corner mounting screws on the socket faceplate
  for (const sx of [-0.036, 0.036]) {
    for (const sy of [-0.036, 0.036]) {
      const screw = new THREE.CylinderGeometry(0.0036, 0.0036, 0.003, 10)
      screw.rotateX(Math.PI / 2)
      screw.translate(sockX + sx, sockY + sy, 0.0145)
      giltTrimParts.push(screw)
    }
  }

  // Recessed glazed ivory-porcelain cylindrical socket well (side wall + inner recessed face)
  const wellWall = new THREE.CylinderGeometry(0.0255, 0.0245, 0.012, 24, 1, true)
  wellWall.rotateX(Math.PI / 2)
  wellWall.translate(sockX, sockY, 0.014)
  const wellBack = new THREE.CircleGeometry(0.0248, 24)
  wellBack.translate(sockX, sockY, 0.0135)
  geos.push(wellWall, wellBack)
  group.add(new THREE.Mesh(wellWall, porcelainPlugMat), new THREE.Mesh(wellBack, porcelainPlugMat))

  // Twin dark recessed pin receptacles (European 19 mm spacing) + brass contact collars + Type-E top earth pin!
  for (const hx of [-0.0095, 0.0095]) {
    const hole = new THREE.CircleGeometry(0.0034, 12)
    hole.translate(sockX + hx, sockY, 0.0144)
    const rim = new THREE.TorusGeometry(0.0037, 0.0008, 6, 14)
    rim.translate(sockX + hx, sockY, 0.0146)
    geos.push(hole)
    giltTrimParts.push(rim)
    group.add(new THREE.Mesh(hole, darkContactMat))
  }
  // Authentic French Type-E protruding brass earth grounding pin (upper center of well)
  const earthPin = new THREE.CylinderGeometry(0.0022, 0.0022, 0.016, 10)
  earthPin.rotateX(Math.PI / 2)
  earthPin.translate(sockX, sockY + 0.0115, 0.021)
  giltTrimParts.push(earthPin)

  // Tiny warm amber jewel indicator at top of brass socket plate (glows softly when plug is seated!)
  const jewelGeo = new THREE.SphereGeometry(0.0032, 10, 8)
  jewelGeo.translate(sockX, sockY + 0.036, 0.0145)
  geos.push(jewelGeo)
  group.add(new THREE.Mesh(jewelGeo, socketLedMat))

  // Clickable hit target on the wall socket itself (works even when unplugged!)
  const sockHitGeo = new THREE.BoxGeometry(0.13, 0.13, 0.07)
  geos.push(sockHitGeo)
  const socketHit = new THREE.Mesh(sockHitGeo, hitInvisibleMat)
  socketHit.position.set(sockX, sockY, 0.035)
  socketHit.name = 'european-wall-socket-hit'
  group.add(socketHit)

  // --- Sculpted Vintage Ivory-Porcelain & Brass European 2-Pin Plug (with finger flutes & strain-relief boot!) ---
  const plugGroup = new THREE.Group()
  plugGroup.position.set(sockX, sockY, 0.024)

  // Stepped cylindrical ergonomic European plug body (local -Z enters wall, +Z exits toward cord tail)
  const plugProf = [
    new THREE.Vector2(0, -0.010),
    new THREE.Vector2(0.0195, -0.010),
    new THREE.Vector2(0.0205, -0.004),
    new THREE.Vector2(0.0205, 0.006),
    new THREE.Vector2(0.0235, 0.010),
    new THREE.Vector2(0.0230, 0.020),
    new THREE.Vector2(0.0175, 0.027),
    new THREE.Vector2(0.0105, 0.030),
    new THREE.Vector2(0, 0.030),
  ]
  const plugBodyGeo = new THREE.LatheGeometry(plugProf, 24)
  plugBodyGeo.rotateX(Math.PI / 2)
  // Brass trim ring around plug waist + ribbed flexible strain-relief cord boot at rear (+Z)
  const plugCollar = new THREE.TorusGeometry(0.0225, 0.0020, 8, 24)
  plugCollar.translate(0, 0, 0.012)
  const plugBoot = new THREE.CylinderGeometry(0.0085, 0.0052, 0.020, 12)
  plugBoot.rotateX(Math.PI / 2)
  plugBoot.translate(0, 0, 0.037)
  // Twin solid machined antique-brass European cylindrical contact pins (rounded tips!)
  const pinParts: THREE.BufferGeometry[] = []
  for (const px of [-0.0095, 0.0095]) {
    const shaft = new THREE.CylinderGeometry(0.0024, 0.0024, 0.020, 10)
    shaft.rotateX(Math.PI / 2)
    shaft.translate(px, 0, -0.020)
    const tip = new THREE.SphereGeometry(0.0024, 8, 6)
    tip.translate(px, 0, -0.030)
    pinParts.push(shaft, tip)
  }
  const earthHole = new THREE.CircleGeometry(0.0030, 10)
  earthHole.rotateY(Math.PI)
  earthHole.translate(0, 0.0115, -0.0104)

  const plugHitGeo = new THREE.SphereGeometry(0.072, 10, 8)
  geos.push(plugBodyGeo, plugCollar, plugBoot, earthHole, plugHitGeo)
  plugGroup.add(
    new THREE.Mesh(plugBodyGeo, porcelainPlugMat),
    new THREE.Mesh(plugCollar, agedBrassMat),
    new THREE.Mesh(plugBoot, rubberBootMat),
    new THREE.Mesh(mergeAndPush(pinParts), agedBrassMat),
    new THREE.Mesh(earthHole, darkContactMat)
  )
  const plugHit = new THREE.Mesh(plugHitGeo, hitInvisibleMat)
  plugHit.name = 'european-wall-plug-hit'
  plugGroup.add(plugHit)
  group.add(plugGroup)

  // --- Clickable Vintage Ivory-Porcelain & Brass Inline Torpedo Cord Switch on Marble Console! ---
  const swX = 0.178
  const swY = 0.768
  const swZ = 0.226
  const swYaw = 0.56 // Positive Y rotation aligns local -X toward lamp foot & local +X toward rear-right console drop!
  const inlineSwitchGroup = new THREE.Group()
  inlineSwitchGroup.position.set(swX, swY, swZ)
  inlineSwitchGroup.rotation.y = swYaw

  const swBody = bevelBox(0.056, 0.016, 0.024, 0.0055)
  const swBezel = bevelBox(0.024, 0.004, 0.013, 0.0012)
  swBezel.translate(0, 0.0085, 0)
  const swCapL = new THREE.CylinderGeometry(0.0055, 0.0072, 0.008, 10)
  swCapL.rotateZ(Math.PI / 2)
  swCapL.translate(-0.030, 0, 0)
  const swCapR = new THREE.CylinderGeometry(0.0055, 0.0072, 0.008, 10)
  swCapR.rotateZ(Math.PI / 2)
  swCapR.translate(0.030, 0, 0)
  const swRockerGeo = bevelBox(0.018, 0.008, 0.009, 0.0018)
  swRockerGeo.translate(0, 0.003, 0)
  const swHitGeo = new THREE.SphereGeometry(0.052, 8, 8)
  geos.push(swBody, swBezel, swCapL, swCapR, swRockerGeo, swHitGeo)

  const swBodyMesh = new THREE.Mesh(swBody, porcelainPlugMat)
  swBodyMesh.castShadow = true
  const swRockerPivot = new THREE.Group()
  swRockerPivot.position.set(0, 0.009, 0)
  const swRockerMesh = new THREE.Mesh(swRockerGeo, agedBrassMat)
  swRockerPivot.add(swRockerMesh)

  const inlineSwitchHit = new THREE.Mesh(swHitGeo, hitInvisibleMat)
  inlineSwitchHit.name = 'inline-cord-switch-hit'
  inlineSwitchGroup.add(
    swBodyMesh,
    new THREE.Mesh(swBezel, agedBrassMat),
    new THREE.Mesh(swCapL, agedBrassMat),
    new THREE.Mesh(swCapR, agedBrassMat),
    swRockerPivot,
    inlineSwitchHit
  )
  group.add(inlineSwitchGroup)

  // --- REAL 20-NODE VERLET PHYSICS BRAIDED SILK POWER CORD + ZERO-ALLOCATION DYNAMIC TUBE! ---
  const ROPE_N = 20
  const ROPE_ANCHOR = new THREE.Vector3(0.285, 0.742, 0.104)
  const ROPE_SEG_LEN = 0.88 / (ROPE_N - 1) // ~0.88 m hanging cord gives realistic Parisian catenary drape!
  const ropePos: THREE.Vector3[] = []
  const ropePrev: THREE.Vector3[] = []
  const initTail = new THREE.Vector3(sockX, sockY, 0.070)
  for (let i = 0; i < ROPE_N; i++) {
    const t = i / (ROPE_N - 1)
    const p = new THREE.Vector3().lerpVectors(ROPE_ANCHOR, initTail, t)
    p.y -= Math.sin(t * Math.PI) * 0.24
    p.z += Math.sin(t * Math.PI) * 0.025
    ropePos.push(p)
    ropePrev.push(p.clone())
  }

  // Pre-allocated dynamic TubeGeometry buffer (48 rings × 8 radial sides -> zero per-frame allocations!)
  const CORD_RINGS = 48
  const CORD_RADIAL = 8
  const CORD_RADIUS = 0.0042
  const cCols = CORD_RADIAL + 1
  const cVerts = (CORD_RINGS + 1) * cCols
  const cordPosArr = new Float32Array(cVerts * 3)
  const cordNormArr = new Float32Array(cVerts * 3)
  const cordUvArr = new Float32Array(cVerts * 2)
  const cordIdx: number[] = []
  const cCos = new Float32Array(cCols)
  const cSin = new Float32Array(cCols)
  for (let j = 0; j <= CORD_RADIAL; j++) {
    const a = (j / CORD_RADIAL) * Math.PI * 2
    cCos[j] = Math.cos(a)
    cSin[j] = Math.sin(a)
  }
  for (let i = 0; i <= CORD_RINGS; i++) {
    for (let j = 0; j <= CORD_RADIAL; j++) {
      const k = i * cCols + j
      cordUvArr[k * 2] = j / CORD_RADIAL
      cordUvArr[k * 2 + 1] = i / CORD_RINGS
    }
  }
  for (let i = 0; i < CORD_RINGS; i++) {
    for (let j = 0; j < CORD_RADIAL; j++) {
      const a = i * cCols + j
      const b = a + 1
      const c = (i + 1) * cCols + j
      const d = c + 1
      cordIdx.push(a, c, b, b, c, d)
    }
  }
  const cordGeo = new THREE.BufferGeometry()
  const cordPosAttr = new THREE.BufferAttribute(cordPosArr, 3)
  const cordNormAttr = new THREE.BufferAttribute(cordNormArr, 3)
  cordPosAttr.setUsage(THREE.DynamicDrawUsage)
  cordNormAttr.setUsage(THREE.DynamicDrawUsage)
  cordGeo.setAttribute('position', cordPosAttr)
  cordGeo.setAttribute('normal', cordNormAttr)
  cordGeo.setAttribute('uv', new THREE.BufferAttribute(cordUvArr, 2))
  cordGeo.setIndex(cordIdx)
  geos.push(cordGeo)

  const cordMesh = new THREE.Mesh(cordGeo, braidedCordMat)
  cordMesh.castShadow = true
  cordMesh.frustumCulled = false
  group.add(cordMesh)

  // Scratch vectors for zero-allocation Verlet & tube rebuild
  // Note: Three.js +Y rotation maps local (+dx, 0, 0) -> (+dx*cos(yaw), 0, -dx*sin(yaw))!
  const swDirX = Math.cos(swYaw)
  const swDirZ = -Math.sin(swYaw)
  const tmpTailWorld = new THREE.Vector3()
  const tmpSwPre = new THREE.Vector3(swX - swDirX * 0.056, 0.7644, swZ - swDirZ * 0.056)
  const tmpSwIn = new THREE.Vector3(swX - swDirX * 0.032, 0.7662, swZ - swDirZ * 0.032)
  const tmpSwOut = new THREE.Vector3(swX + swDirX * 0.032, 0.7662, swZ + swDirZ * 0.032)
  const tmpSwPost = new THREE.Vector3(swX + swDirX * 0.060, 0.7644, swZ + swDirZ * 0.060)
  const tmpConsoleDrop = new THREE.Vector3(0.268, 0.7632, 0.122)
  const tmpDelta = new THREE.Vector3()
  const tmpT = new THREE.Vector3()
  const tmpN = new THREE.Vector3()
  const tmpB = new THREE.Vector3()
  const tmpPrevT = new THREE.Vector3()
  const tmpRotAxis = new THREE.Vector3()
  const tmpQuat = new THREE.Quaternion()
  const cordSamplePts: THREE.Vector3[] = Array.from({ length: CORD_RINGS + 1 }, () => new THREE.Vector3())

  const updateCordMeshGeometry = (lampYaw: number) => {
    // 1. Lamp base brass grommet exit (rotates cleanly with lampYaw, wrapping outside brass foot if spun front!)
    const gx = -Math.sin(lampYaw) * 0.084
    const gz = 0.40 - Math.cos(lampYaw) * 0.084
    const pts: THREE.Vector3[] = [new THREE.Vector3(gx, 0.7688, gz)]
    if (gz > 0.36) {
      // Smoothly route around right side of brass foot on marble tabletop so cord NEVER passes through base!
      pts.push(new THREE.Vector3(0.108, 0.7644, 0.36))
    } else {
      pts.push(new THREE.Vector3(gx * 0.52 + 0.052, 0.7644, Math.min(0.32, gz - 0.025)))
    }
    pts.push(tmpSwPre, tmpSwIn, tmpSwOut, tmpSwPost, tmpConsoleDrop)
    for (let i = 0; i < ROPE_N; i++) pts.push(ropePos[i])

    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.4)
    for (let i = 0; i <= CORD_RINGS; i++) {
      curve.getPoint(i / CORD_RINGS, cordSamplePts[i])
    }

    // Parallel-transport Frenet frames for twist-free smooth braided silk cylinder
    tmpT.subVectors(cordSamplePts[1], cordSamplePts[0]).normalize()
    tmpN.set(0, 1, 0)
    if (Math.abs(tmpT.dot(tmpN)) > 0.92) tmpN.set(1, 0, 0)
    tmpB.crossVectors(tmpT, tmpN).normalize()
    tmpN.crossVectors(tmpB, tmpT).normalize()
    tmpPrevT.copy(tmpT)

    for (let i = 0; i <= CORD_RINGS; i++) {
      const p = cordSamplePts[i]
      if (i > 0 && i < CORD_RINGS) {
        tmpT.subVectors(cordSamplePts[i + 1], cordSamplePts[i - 1]).normalize()
      } else if (i === CORD_RINGS) {
        tmpT.subVectors(cordSamplePts[i], cordSamplePts[i - 1]).normalize()
      }
      if (i > 0) {
        tmpRotAxis.crossVectors(tmpPrevT, tmpT)
        const sinA = tmpRotAxis.length()
        if (sinA > 1e-5) {
          tmpRotAxis.divideScalar(sinA)
          const cosA = THREE.MathUtils.clamp(tmpPrevT.dot(tmpT), -1, 1)
          tmpQuat.setFromAxisAngle(tmpRotAxis, Math.atan2(sinA, cosA))
          tmpN.applyQuaternion(tmpQuat).normalize()
          tmpB.crossVectors(tmpT, tmpN).normalize()
        }
        tmpPrevT.copy(tmpT)
      }
      for (let j = 0; j <= CORD_RADIAL; j++) {
        const nx = tmpN.x * cCos[j] + tmpB.x * cSin[j]
        const ny = tmpN.y * cCos[j] + tmpB.y * cSin[j]
        const nz = tmpN.z * cCos[j] + tmpB.z * cSin[j]
        const idx3 = (i * cCols + j) * 3
        cordPosArr[idx3] = p.x + nx * CORD_RADIUS
        cordPosArr[idx3 + 1] = p.y + ny * CORD_RADIUS
        cordPosArr[idx3 + 2] = p.z + nz * CORD_RADIUS
        cordNormArr[idx3] = nx
        cordNormArr[idx3 + 1] = ny
        cordNormArr[idx3 + 2] = nz
      }
    }
    cordPosAttr.needsUpdate = true
    cordNormAttr.needsUpdate = true
  }

  // =========================================================================
  // 6. 8-ARM EMPIRE / LOUIS XVI GILT-BRONZE & CUT-CRYSTAL PARISIAN CHANDELIER (y = 2.34..3.12, z = 2.02)
  // =========================================================================
  const chandGroup = new THREE.Group()
  chandGroup.position.set(0, 2.52, 2.02)
  const chandBrass: THREE.BufferGeometry[] = []
  const chandCrystals: THREE.BufferGeometry[] = []
  const chandSleeves: THREE.BufferGeometry[] = []
  const chandBulbs: THREE.BufferGeometry[] = []

  // Central ornamental suspension chain + turned crystal & gilt-bronze multi-tier baluster column!
  const cStem = new THREE.CylinderGeometry(0.010, 0.015, 0.56, 12)
  cStem.translate(0, 0.30, 0)
  const cCrownRing = new THREE.TorusGeometry(0.11, 0.011, 8, 24)
  cCrownRing.rotateX(Math.PI / 2)
  cCrownRing.translate(0, 0.34, 0)
  const cMidRing = new THREE.TorusGeometry(0.24, 0.010, 8, 28)
  cMidRing.rotateX(Math.PI / 2)
  cMidRing.translate(0, -0.02, 0)
  const cBaluster = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.012, -0.14),
      new THREE.Vector2(0.052, -0.08),
      new THREE.Vector2(0.076, -0.01),
      new THREE.Vector2(0.032, 0.06),
      new THREE.Vector2(0.058, 0.14),
      new THREE.Vector2(0.020, 0.24),
    ],
    18
  )
  const cFinial = new THREE.OctahedronGeometry(0.044, 1)
  cFinial.scale(0.85, 1.35, 0.85)
  cFinial.translate(0, -0.19, 0)
  chandBrass.push(cStem, cCrownRing, cMidRing)
  chandCrystals.push(cBaluster, cFinial)

  // 8 graceful double-S scrolled arms with fluted crystal bobêches, beeswax sleeves, flame bulbs & draped crystal garlands!
  const ARMS = 8
  for (let i = 0; i < ARMS; i++) {
    const a = (i / ARMS) * Math.PI * 2
    const aNext = ((i + 1) / ARMS) * Math.PI * 2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.06, -0.03, sa * 0.06),
      new THREE.Vector3(ca * 0.24, -0.15, sa * 0.24),
      new THREE.Vector3(ca * 0.40, -0.05, sa * 0.40),
      new THREE.Vector3(ca * 0.43, 0.04, sa * 0.43),
    ])
    chandBrass.push(new THREE.TubeGeometry(armCurve, 16, 0.0068, 7, false))
    // Decorative upper scroll brace connecting arm to crown
    const braceCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.11, 0.34, sa * 0.11),
      new THREE.Vector3(ca * 0.25, 0.14, sa * 0.25),
      new THREE.Vector3(ca * 0.39, 0.01, sa * 0.39),
    ])
    // Draped crystal bead festoon from upper crown to each arm!
    for (let k = 1; k <= 6; k++) {
      const pt = braceCurve.getPoint(k / 7)
      const bead = new THREE.OctahedronGeometry(0.012, 0)
      bead.translate(pt.x, pt.y, pt.z)
      chandCrystals.push(bead)
    }

    // Sweeping catenary crystal bead swag connecting adjacent bobêches around the perimeter!
    const p0 = new THREE.Vector3(ca * 0.41, 0.025, sa * 0.41)
    const p1 = new THREE.Vector3(Math.cos(aNext) * 0.41, 0.025, Math.sin(aNext) * 0.41)
    for (let k = 1; k <= 5; k++) {
      const t = k / 6
      const sag = Math.sin(t * Math.PI) * 0.095
      const sx = THREE.MathUtils.lerp(p0.x, p1.x, t)
      const sz = THREE.MathUtils.lerp(p0.z, p1.z, t)
      const bead = new THREE.OctahedronGeometry(0.011, 0)
      bead.translate(sx, 0.025 - sag, sz)
      chandCrystals.push(bead)
    }

    // Gilded cup + cut-crystal bobêche drip saucer + ivory candle sleeve + glowing flame bulb!
    const bobeche = new THREE.CylinderGeometry(0.048, 0.020, 0.016, 14)
    bobeche.translate(ca * 0.43, 0.046, sa * 0.43)
    chandCrystals.push(bobeche)
    const sleeve = new THREE.CylinderGeometry(0.011, 0.012, 0.072, 10)
    sleeve.translate(ca * 0.43, 0.088, sa * 0.43)
    chandSleeves.push(sleeve)
    const bulb = new THREE.SphereGeometry(0.015, 10, 8)
    bulb.scale(0.82, 1.9, 0.82)
    bulb.translate(ca * 0.43, 0.145, sa * 0.43)
    chandBulbs.push(bulb)

    // Hanging faceted teardrop crystal prisms beneath each arm & central tier
    for (let d = 0; d < 3; d++) {
      const da = a + (d - 1) * 0.25
      const drop = new THREE.OctahedronGeometry(0.017, 0)
      drop.scale(0.62, 1.9, 0.62)
      drop.translate(ca * 0.43 + Math.cos(da) * 0.036, 0.002, sa * 0.43 + Math.sin(da) * 0.036)
      chandCrystals.push(drop)
    }
    const lowDrop = new THREE.OctahedronGeometry(0.021, 0)
    lowDrop.scale(0.66, 2.0, 0.66)
    lowDrop.translate(ca * 0.24, -0.195, sa * 0.24)
    chandCrystals.push(lowDrop)
  }

  chandGroup.add(
    new THREE.Mesh(mergeAndPush(chandBrass), giltMat),
    new THREE.Mesh(mergeAndPush(chandCrystals), crystalMat),
    new THREE.Mesh(mergeAndPush(chandSleeves), creamSilkMat),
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
  let plugAnim = 1 // 1.0 = fully seated in brass contacts, 0.0 = withdrawn & dangling on Verlet silk cord
  let targetPlug = 1
  let plugSwing = 0
  let plugSwingVel = 0

  // Initial settle of Verlet braided silk cord so frame 0 is already a graceful physical catenary!
  for (let s = 0; s < 40; s++) {
    ropePos[0].copy(ROPE_ANCHOR)
    ropePos[ROPE_N - 1].set(sockX, sockY, 0.068)
    for (let i = 1; i < ROPE_N - 1; i++) {
      ropePos[i].y -= 0.0009
    }
    for (let it = 0; it < 12; it++) {
      for (let i = 0; i < ROPE_N - 1; i++) {
        tmpDelta.subVectors(ropePos[i + 1], ropePos[i])
        const d = tmpDelta.length()
        if (d > 1e-5) {
          const diff = (d - ROPE_SEG_LEN) / d
          if (i > 0) ropePos[i].addScaledVector(tmpDelta, diff * 0.5)
          if (i + 1 < ROPE_N - 1) ropePos[i + 1].addScaledVector(tmpDelta, -diff * 0.5)
        }
      }
      ropePos[0].copy(ROPE_ANCHOR)
      ropePos[ROPE_N - 1].set(sockX, sockY, 0.068)
      for (let i = 1; i < ROPE_N - 1; i++) {
        ropePos[i].y = Math.max(0.012, ropePos[i].y)
        ropePos[i].z = Math.max(0.026, ropePos[i].z)
      }
    }
  }
  for (let i = 0; i < ROPE_N; i++) ropePrev[i].copy(ropePos[i])
  updateCordMeshGeometry(0)

  return {
    group,
    fireplaceHit,
    chandelierHit,
    plugHit,
    socketHit,
    inlineSwitchHit,
    isElectricallySeated: () => plugAnim >= 0.86,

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
      const next = plugged ? 1 : 0
      if (next !== targetPlug) {
        targetPlug = next
        // Tactile physical impulse on the hanging braided silk cord & dangling plug!
        plugSwingVel += plugged ? -1.4 : 2.1
        for (let i = 5; i < ROPE_N - 1; i++) {
          ropePrev[i].x += (plugged ? 0.0018 : -0.0022) * (i / ROPE_N)
          ropePrev[i].z -= (plugged ? -0.0015 : 0.0020) * (i / ROPE_N)
        }
      }
    },

    update: (dt, time, fireplaceOn, _lampLit01, lampYaw = 0, lampSwitchOn = true) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt))
      firePower += ((fireplaceOn ? 1 : 0) - firePower) * Math.min(1, safeDt * 5.0)
      if (firePower < 0.005 && !fireplaceOn) firePower = 0

      // Animate inline porcelain/brass cord switch rocker!
      const rockerTarget = lampSwitchOn ? -0.26 : 0.26
      swRockerPivot.rotation.z += (rockerTarget - swRockerPivot.rotation.z) * Math.min(1, safeDt * 18)

      // 2-STAGE PRECISION MECHANICAL EUROPEAN PLUG MOTION:
      // Stage 1 (plugAnim 1.0 -> 0.62): pure straight-out withdrawal along +Z so twin brass pins clear holes cleanly!
      // Stage 2 (plugAnim 0.62 -> 0.00): smooth gravity arc down & gentle damped pendulum hang on Verlet silk cord!
      const prevPlug = plugAnim
      const rate = targetPlug > plugAnim ? 4.2 : 3.6
      plugAnim += (targetPlug - plugAnim) * Math.min(1, safeDt * rate)
      if (Math.abs(targetPlug - plugAnim) < 0.002) plugAnim = targetPlug

      // Damped harmonic pendulum sway for the dangling unplugged plug
      const acc = -24 * plugSwing - 4.2 * plugSwingVel
      plugSwingVel += acc * safeDt
      plugSwing = THREE.MathUtils.clamp(plugSwing + plugSwingVel * safeDt, -0.35, 0.35)

      if (plugAnim >= 0.62) {
        // Pure axial pin engagement along Z (zero sideways clipping through brass socket well!)
        const s = (plugAnim - 0.62) / 0.38 // 1 seated, 0 pins just cleared well
        plugGroup.position.set(sockX, sockY, THREE.MathUtils.lerp(0.072, 0.024, s))
        plugGroup.rotation.set(0, 0, 0)
      } else {
        // Smooth gravity arc from front of socket down to resting dangle beside wainscoting!
        const d = 1 - plugAnim / 0.62 // 0 just cleared, 1 hanging freely
        const ease = d * d * (3 - 2 * d)
        const swayX = plugSwing * ease * 0.032
        plugGroup.position.set(
          sockX - ease * 0.055 + swayX,
          sockY - ease * 0.175,
          THREE.MathUtils.lerp(0.072, 0.118, ease)
        )
        // Natural gravity droop: plug tilts gently downward & angled along cord tension so twin brass pins point down-forward!
        plugGroup.rotation.set(-ease * 0.42, -ease * 0.24, ease * 0.18 + plugSwing * ease * 0.45)
      }
      plugGroup.updateMatrixWorld()
      socketLedMat.emissiveIntensity = plugAnim >= 0.86 ? 1.15 : 0.0

      // Compute exact world mouth of plug's rubber strain-relief tail boot (cord stays 100% locked inside!)
      tmpTailWorld.set(0, 0, 0.044).applyMatrix4(plugGroup.matrixWorld)

      // Advance 20-node Verlet physics braided silk cable (2 substeps for crisp, zero-jitter catenary physics!)
      const subSteps = 2
      const h = safeDt / subSteps
      const gravY = -9.6 * h * h
      const damp = 0.965
      for (let st = 0; st < subSteps; st++) {
        for (let i = 1; i < ROPE_N - 1; i++) {
          const p = ropePos[i]
          const pr = ropePrev[i]
          const vx = (p.x - pr.x) * damp
          const vy = (p.y - pr.y) * damp
          const vz = (p.z - pr.z) * damp
          pr.copy(p)
          p.x += vx
          p.y += vy + gravY
          p.z += vz
        }
        ropePos[0].copy(ROPE_ANCHOR)
        ropePos[ROPE_N - 1].copy(tmpTailWorld)

        for (let it = 0; it < 10; it++) {
          for (let i = 0; i < ROPE_N - 1; i++) {
            tmpDelta.subVectors(ropePos[i + 1], ropePos[i])
            const dist = tmpDelta.length()
            if (dist > 1e-5) {
              const corr = (dist - ROPE_SEG_LEN) / dist
              if (i > 0) ropePos[i].addScaledVector(tmpDelta, corr * 0.5)
              if (i + 1 < ROPE_N - 1) ropePos[i + 1].addScaledVector(tmpDelta, -corr * 0.5)
            }
          }
          ropePos[0].copy(ROPE_ANCHOR)
          ropePos[ROPE_N - 1].copy(tmpTailWorld)
          for (let i = 1; i < ROPE_N - 1; i++) {
            const p = ropePos[i]
            // Hard wall, baseboard, floor & console-apron collision constraints (zero clipping!)
            if (p.y < 0.010) p.y = 0.010
            if (p.z < 0.026) p.z = 0.026
            if (p.y > 0.62 && p.x < 0.65 && p.z > 0.112) p.z = 0.112
          }
        }
      }
      if (Math.abs(prevPlug - plugAnim) > 1e-5 || Math.abs(plugSwingVel) > 1e-3 || true) {
        updateCordMeshGeometry(lampYaw)
      }

      // Animate volumetric GLSL wood fire, glowing charred log fissures & floating ember sparks!
      const flick = Math.sin(time * 9.5) * 0.25 + Math.cos(time * 15.2) * 0.15
      emberMat.emissiveIntensity = firePower * (2.6 + flick)
      logMat.emissiveIntensity = firePower * (1.8 + flick * 0.8)
      fireUniforms.uTime.value = time
      fireUniforms.uPower.value = firePower
      fireMesh.visible = firePower > 0.01
      sparkPoints.visible = firePower > 0.04
      if (firePower > 0.01) {
        if (sparkPoints.visible) {
          const spAttr = sparkGeo.attributes.position as THREE.BufferAttribute
          for (let i = 0; i < SPARK_COUNT; i++) {
            const phase = sparkSeeds[i * 3]
            const zBase = sparkSeeds[i * 3 + 1]
            const spd = sparkSeeds[i * 3 + 2]
            const life = (time * spd + phase) % 1
            const sy = 0.16 + life * 0.62
            const sz = fpZ + zBase + Math.sin(time * 3.8 + phase * 18.0) * 0.045 * life
            const sx = ROOM_HALF_X - 0.19 + Math.cos(time * 4.5 + phase * 14.0) * 0.035 * life
            spAttr.setXYZ(i, sx, sy, sz)
          }
          spAttr.needsUpdate = true
          sparkMat.opacity = firePower * 0.82
        }
        fireplaceLight.intensity = firePower * (2.5 + Math.sin(time * 14) * 0.26 + Math.cos(time * 21) * 0.16)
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
