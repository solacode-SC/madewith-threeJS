import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { KitchenAudio } from '../audio'
import { LAYOUT, PALETTE, projectCoordToDepth } from '../state'
import { FloralPanelId, FloralPanelMaps, generateFloralPanelMaps } from '../textures/floralPainter'
import { DistressedPaintMaps, KitchenSurfaceTextures } from '../textures/surfaces'
import {
  createArchedDoorFrame,
  createBevelledBox,
  createBrassButtHinge,
  createBrassCupPull,
  createBrassKnob,
  createBrassVerticalHandle,
  createScallopedBaseRail,
} from './geometry'

export interface ArticulatedElement {
  id: string
  kind: 'door' | 'drawer'
  group: THREE.Group // Hinge pivot for doors, sliding box group for drawers
  hitMesh: THREE.Object3D
  contentsGroup?: THREE.Group // Drawers hold movable items as children!
  hingeSide?: 'left' | 'right'
  openAmount: number // 0..1
  targetAmount: number // 0..1
  velocity: number
  maxAngle?: number // radians (110 deg)
  maxSlide?: number // metres (80% of depth)
  isUpper?: boolean
  width: number
  height: number
}

export interface KitchenCabinetryHandle {
  group: THREE.Group
  articulated: Map<string, ArticulatedElement>
  doorHitMeshes: THREE.Object3D[]
  tapLeverGroup: THREE.Group
  tapLeverHit: THREE.Mesh
  stopperMesh: THREE.Mesh
  coldValveGroup: THREE.Group
  hotValveGroup: THREE.Group
  coldValveHit: THREE.Mesh
  hotValveHit: THREE.Mesh
  spoutTipWorld: THREE.Vector3
  basinBounds: { minX: number; maxX: number; minZ: number; maxZ: number; floorY: number; topY: number; overflowY: number }
  upperCabinetBounds: { minX: number; maxX: number; minY: number; maxY: number; depth: number; shelfYs: number[] }
  underCabinetLight: THREE.PointLight
  setTapLeverAngle: (flow01: number) => void
  setStopperIn: (isIn: boolean) => void
  setValves: (coldOpen: boolean, hotOpen: boolean) => void
  setUnderCabinetLight: (on: boolean) => void
  toggleElement: (id: string) => void
  setAllOpen: (open: boolean) => void
  setOpenTarget: (id: string, amount: number) => void
  dragElementDelta: (id: string, deltaNormalized: number) => void
  update: (dt: number, onAmountPersist?: (id: string, val: number) => void) => boolean
  getUpperOpenFactor: () => number
  dispose: () => void
}

function makePaintMat(maps: DistressedPaintMaps): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: maps.colorMap,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: maps.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.48,
  })
}

function makeFloralMat(maps: FloralPanelMaps): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: maps.colorMap,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: maps.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
  })
}

export function createKitchenCabinetry(
  surf: KitchenSurfaceTextures,
  highQuality: boolean,
  audio: KitchenAudio,
  initialOpen: Record<string, number>
): KitchenCabinetryHandle {
  const group = new THREE.Group()
  group.name = 'painted-floral-cabinetry'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const floralSuites: FloralPanelMaps[] = []

  // --- SHARED PBR MATERIALS ---
  const basePinkMat = makePaintMat(surf.paintBasePink)
  const upperWhiteMat = makePaintMat(surf.paintUpperWhite)
  const b1Mat = makePaintMat(surf.paintWhiteWashB1)
  const b2Mat = makePaintMat(surf.paintWhiteWashB2)
  const b3Mat = makePaintMat(surf.paintSolidPinkB3)
  const mustardMat = makePaintMat(surf.paintMustard)
  const paleYellowMat = makePaintMat(surf.paintPaleYellow)
  const dustyPinkMat = makePaintMat(surf.paintDustyPink)
  const duckEggMat = makePaintMat(surf.paintDuckEggBlue)

  const interiorWoodMat = new THREE.MeshStandardMaterial({
    map: surf.woodColor,
    normalMap: surf.woodNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: '#d9bc98',
    roughness: 0.68,
    metalness: 0.0,
  })
  const beadboardBackMat = new THREE.MeshStandardMaterial({
    map: surf.beadboardColor,
    normalMap: surf.beadboardNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.62,
    metalness: 0.0,
  })
  const ledDiffuserMat = new THREE.MeshStandardMaterial({
    color: '#f5efe4',
    emissive: new THREE.Color('#ffda9c'),
    emissiveIntensity: 0.0,
    roughness: 0.28,
  })
  const naturalWoodMat = new THREE.MeshStandardMaterial({
    map: surf.woodColor,
    normalMap: surf.woodNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.58,
    metalness: 0.0,
  })
  const stoneMat = new THREE.MeshStandardMaterial({
    map: surf.stoneColor,
    normalMap: surf.stoneNormal,
    roughnessMap: surf.stoneRough,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 1.0,
    metalness: 0.02,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    map: surf.brassColor,
    roughnessMap: surf.brassRough,
    metalness: 1.0,
    roughness: 0.85,
    envMapIntensity: 1.25,
  })
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#f2f7f8',
    roughness: 0.04,
    metalness: 0.08,
    transparent: true,
    opacity: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.9,
    envMapIntensity: 1.45,
    depthWrite: false,
  })
  const pipeChromeMat = new THREE.MeshStandardMaterial({
    color: '#a9a69d',
    metalness: 0.92,
    roughness: 0.34,
  })
  const hoseMat = new THREE.MeshStandardMaterial({
    color: '#7a7c7e',
    metalness: 0.55,
    roughness: 0.58,
  })
  const coldValveMat = new THREE.MeshStandardMaterial({ color: '#2c68a8', roughness: 0.42, metalness: 0.2 })
  const hotValveMat = new THREE.MeshStandardMaterial({ color: '#b8362e', roughness: 0.42, metalness: 0.2 })
  const rubberMat = new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: 0.75, metalness: 0.05 })

  mats.push(
    basePinkMat,
    upperWhiteMat,
    b1Mat,
    b2Mat,
    b3Mat,
    mustardMat,
    paleYellowMat,
    dustyPinkMat,
    duckEggMat,
    interiorWoodMat,
    beadboardBackMat,
    ledDiffuserMat,
    naturalWoodMat,
    stoneMat,
    brassMat,
    glassMat,
    pipeChromeMat,
    hoseMat,
    coldValveMat,
    hotValveMat,
    rubberMat
  )

  // Generate all 7 bespoke hand-painted floral door/drawer texture maps!
  const floralIds: FloralPanelId[] = ['drawerA', 'doorA', 'drawerC', 'doorCL', 'doorCR', 'upper2', 'upper3']
  const floralMats = {} as Record<FloralPanelId, THREE.MeshPhysicalMaterial>
  for (const fid of floralIds) {
    const fm = generateFloralPanelMaps(fid, highQuality)
    floralSuites.push(fm)
    const mat = makeFloralMat(fm)
    mats.push(mat)
    floralMats[fid] = mat
  }

  // Reusable brass hardware geometries
  const cupPullGeo = createBrassCupPull()
  const vertHandleGeo = createBrassVerticalHandle()
  const knobGeo = createBrassKnob()
  const hingeGeo = createBrassButtHinge()
  geos.push(cupPullGeo, vertHandleGeo, knobGeo, hingeGeo)

  // =========================================================================
  // 1. HOLLOW BASE UNIT CARCASS (x: -0.67 .. +0.69, y: 0.084 .. 0.777, z: 0 .. 0.55)
  // =========================================================================
  const baseMinX = -0.67
  const baseMaxX = 0.69
  const baseW = baseMaxX - baseMinX
  const baseCX = (baseMinX + baseMaxX) * 0.5
  const baseD = LAYOUT.depths.base // 0.55
  const baseBotY = 0.084
  const baseTopY = LAYOUT.counter.topY - LAYOUT.counter.thickness // 0.777
  const baseH = baseTopY - baseBotY
  const panelT = 0.018

  // Scalloped natural-wood bottom rail & square feet (y = 0 .. 0.084)
  const railGeo = createScallopedBaseRail(baseMinX, baseMaxX, baseD, baseBotY)
  geos.push(railGeo)
  const railMesh = new THREE.Mesh(railGeo, naturalWoodMat)
  railMesh.castShadow = true
  railMesh.receiveShadow = true
  group.add(railMesh)

  // Hollow pink carcass outer walls + face-frame stiles & rails
  const basePinkParts: THREE.BufferGeometry[] = []
  const addBasePink = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = createBevelledBox(w, h, d, 0.002)
    g.translate(x, y, z)
    basePinkParts.push(g)
  }
  // Left & right side panels
  addBasePink(panelT, baseH, baseD, baseMinX + panelT * 0.5, baseBotY + baseH * 0.5, baseD * 0.5)
  addBasePink(panelT, baseH, baseD, baseMaxX - panelT * 0.5, baseBotY + baseH * 0.5, baseD * 0.5)
  // Front face-frame outer stiles & horizontal rails (leaving clean open apertures for doors & drawers!)
  addBasePink(0.040, baseH, 0.022, baseMinX + 0.020, baseBotY + baseH * 0.5, baseD - 0.011)
  addBasePink(0.036, baseH, 0.022, baseMaxX - 0.018, baseBotY + baseH * 0.5, baseD - 0.011)
  // Vertical face-frame mullions between A | B | C
  addBasePink(0.032, baseH, 0.022, -0.334, baseBotY + baseH * 0.5, baseD - 0.011)
  addBasePink(0.030, baseH, 0.022, 0.027, baseBotY + baseH * 0.5, baseD - 0.011)
  // Top & bottom front face rails
  addBasePink(baseW, 0.044, 0.022, baseCX, baseTopY - 0.022, baseD - 0.011)
  addBasePink(baseW, 0.018, 0.022, baseCX, baseBotY + 0.009, baseD - 0.011)
  // Horizontal dividers between stacked drawers in column B & C
  addBasePink(0.35, 0.028, 0.022, -0.152, 0.583, baseD - 0.011)
  addBasePink(0.35, 0.034, 0.022, -0.152, 0.386, baseD - 0.011)
  addBasePink(0.64, 0.032, 0.022, 0.348, 0.584, baseD - 0.011)

  const bpNonIdx = basePinkParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedBasePink = mergeGeometries(bpNonIdx, false)!
  for (const g of basePinkParts) g.dispose()
  for (const g of bpNonIdx) g.dispose()
  geos.push(mergedBasePink)
  const basePinkMesh = new THREE.Mesh(mergedBasePink, basePinkMat)
  basePinkMesh.castShadow = true
  basePinkMesh.receiveShadow = true
  group.add(basePinkMesh)

  // Hollow interior carcass floor, back panel & compartment dividers (warm natural wood inside!)
  const baseIntParts: THREE.BufferGeometry[] = []
  const addBaseInt = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = createBevelledBox(w, h, d, 0.0015)
    g.translate(x, y, z)
    baseIntParts.push(g)
  }
  // Cabinet interior floor (y = 0.095 m)
  addBaseInt(baseW - panelT * 2, 0.018, baseD - 0.03, baseCX, baseBotY + 0.014, baseD * 0.5)
  // Interior vertical compartment dividers (separating Door A, B drawers, and Under-Sink bay!)
  addBaseInt(panelT, baseH - 0.02, baseD - 0.04, -0.334, baseBotY + baseH * 0.5, baseD * 0.5 - 0.005)
  addBaseInt(panelT, baseH - 0.02, baseD - 0.04, 0.027, baseBotY + baseH * 0.5, baseD * 0.5 - 0.005)
  // Mid shelf inside Door A cabinet bay (pots & pan!)
  addBaseInt(0.30, 0.016, baseD - 0.07, -0.495, 0.37, baseD * 0.5 - 0.01)

  const biNonIdx = baseIntParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedBaseInt = mergeGeometries(biNonIdx, false)!
  for (const g of baseIntParts) g.dispose()
  for (const g of biNonIdx) g.dispose()
  geos.push(mergedBaseInt)
  const baseIntMesh = new THREE.Mesh(mergedBaseInt, interiorWoodMat)
  baseIntMesh.receiveShadow = true
  group.add(baseIntMesh)

  // Painted cream tongue-and-groove beadboard rear panel inside base cabinets!
  const baseBackGeo = new THREE.PlaneGeometry(baseW - panelT * 2, baseH - 0.01)
  baseBackGeo.translate(baseCX, baseBotY + baseH * 0.5, 0.020)
  geos.push(baseBackGeo)
  const baseBackMesh = new THREE.Mesh(baseBackGeo, beadboardBackMat)
  baseBackMesh.receiveShadow = true
  group.add(baseBackMesh)

  // =========================================================================
  // 2. MOTTLED STONE COUNTER, BACKSPLASH, INSET BASIN & ANTIQUE BRASS TAP
  // =========================================================================
  const cMinX = LAYOUT.counter.x[0] // -0.70
  const cMaxX = LAYOUT.counter.x[1] // +0.72
  const cW = cMaxX - cMinX
  const cCX = (cMinX + cMaxX) * 0.5
  const cTopY = LAYOUT.counter.topY // 0.81
  const cThick = LAYOUT.counter.thickness // 0.033
  const cD = LAYOUT.depths.counter // 0.58

  // Basin bounds (inset x 0.10..0.56, front-to-back 0.30 m -> z 0.15..0.45, depth 0.16 m)
  const basinBounds = {
    minX: LAYOUT.basin.x[0], // 0.10
    maxX: LAYOUT.basin.x[1], // 0.56
    minZ: 0.15,
    maxZ: 0.45,
    floorY: cTopY - LAYOUT.basin.depth, // 0.65
    topY: cTopY,
    overflowY: cTopY - 0.036,
  }

  // Stone counter top slab built as Shape with true rectangular cutout for the inset basin + bevelled bullnose!
  const counterShape = new THREE.Shape()
  counterShape.moveTo(cMinX, 0)
  counterShape.lineTo(cMaxX, 0)
  counterShape.lineTo(cMaxX, cD)
  counterShape.lineTo(cMinX, cD)
  counterShape.closePath()

  const sinkHole = new THREE.Path()
  sinkHole.moveTo(basinBounds.minX, basinBounds.minZ)
  sinkHole.lineTo(basinBounds.maxX, basinBounds.minZ)
  sinkHole.lineTo(basinBounds.maxX, basinBounds.maxZ)
  sinkHole.lineTo(basinBounds.minX, basinBounds.maxZ)
  sinkHole.closePath()
  counterShape.holes.push(sinkHole)

  const counterSlabGeo = new THREE.ExtrudeGeometry(counterShape, {
    depth: cThick - 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 3,
  })
  // Rotate so shape X stays X, shape Y becomes +Z, extrude depth runs down from cTopY!
  counterSlabGeo.rotateX(Math.PI / 2)
  counterSlabGeo.translate(0, cTopY - 0.004, 0)
  // Map world (x, z) cleanly to [0..1] UVs so dynamic wet darkening aligns around the sink basin!
  const csPos = counterSlabGeo.attributes.position as THREE.BufferAttribute
  const csUv = counterSlabGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < csPos.count; i++) {
    csUv.setXY(
      i,
      THREE.MathUtils.clamp((csPos.getX(i) - cMinX) / cW, 0, 1),
      THREE.MathUtils.clamp(csPos.getZ(i) / cD, 0, 1)
    )
  }
  csUv.needsUpdate = true
  counterSlabGeo.computeVertexNormals()
  geos.push(counterSlabGeo)
  const counterMesh = new THREE.Mesh(counterSlabGeo, stoneMat)
  counterMesh.name = 'stone-countertop'
  counterMesh.castShadow = true
  counterMesh.receiveShadow = true
  group.add(counterMesh)

  // Stone Backsplash (0.14 m tall, matching stone, bevelled top edge) + Inset Stone Basin walls & floor
  const stoneExtraParts: THREE.BufferGeometry[] = []
  const splashH = LAYOUT.counter.splashHeight // 0.14
  const splashGeo = createBevelledBox(cW - 0.01, splashH, 0.020, 0.0025)
  splashGeo.translate(cCX, cTopY + splashH * 0.5 - 0.002, 0.010)
  stoneExtraParts.push(splashGeo)

  // Basin 4 vertical stone walls + bottom floor (with slight bowl thickness visible from underneath!)
  const bW = basinBounds.maxX - basinBounds.minX
  const bD = basinBounds.maxZ - basinBounds.minZ
  const bH = LAYOUT.basin.depth
  const bCX = (basinBounds.minX + basinBounds.maxX) * 0.5
  const bCZ = (basinBounds.minZ + basinBounds.maxZ) * 0.5
  const bWallT = 0.014

  const bFloor = createBevelledBox(bW + bWallT * 2, 0.016, bD + bWallT * 2, 0.002)
  bFloor.translate(bCX, basinBounds.floorY - 0.008, bCZ)
  stoneExtraParts.push(bFloor)

  const bBack = createBevelledBox(bW + bWallT * 2, bH, bWallT, 0.0015)
  bBack.translate(bCX, basinBounds.floorY + bH * 0.5, basinBounds.minZ - bWallT * 0.5)
  const bFront = createBevelledBox(bW + bWallT * 2, bH, bWallT, 0.0015)
  bFront.translate(bCX, basinBounds.floorY + bH * 0.5, basinBounds.maxZ + bWallT * 0.5)
  const bLeft = createBevelledBox(bWallT, bH, bD, 0.0015)
  bLeft.translate(basinBounds.minX - bWallT * 0.5, basinBounds.floorY + bH * 0.5, bCZ)
  const bRight = createBevelledBox(bWallT, bH, bD, 0.0015)
  bRight.translate(basinBounds.maxX + bWallT * 0.5, basinBounds.floorY + bH * 0.5, bCZ)
  stoneExtraParts.push(bBack, bFront, bLeft, bRight)

  const seNonIdx = stoneExtraParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedStoneExtra = mergeGeometries(seNonIdx, false)!
  for (const g of stoneExtraParts) g.dispose()
  for (const g of seNonIdx) g.dispose()
  geos.push(mergedStoneExtra)
  const stoneExtraMesh = new THREE.Mesh(mergedStoneExtra, stoneMat)
  stoneExtraMesh.castShadow = true
  stoneExtraMesh.receiveShadow = true
  group.add(stoneExtraMesh)

  // Drain strainer ring & overflow slot inside basin
  const drainRing = new THREE.TorusGeometry(0.026, 0.004, 10, 28)
  drainRing.rotateX(Math.PI / 2)
  drainRing.translate(bCX, basinBounds.floorY + 0.002, bCZ)
  const drainHole = new THREE.CircleGeometry(0.024, 24)
  drainHole.rotateX(-Math.PI / 2)
  drainHole.translate(bCX, basinBounds.floorY + 0.001, bCZ)
  const overflowSlot = new THREE.BoxGeometry(0.044, 0.008, 0.004)
  overflowSlot.translate(bCX, basinBounds.overflowY, basinBounds.minZ + 0.002)
  geos.push(drainRing, drainHole, overflowSlot)
  group.add(new THREE.Mesh(drainRing, brassMat))
  group.add(new THREE.Mesh(drainHole, rubberMat))
  group.add(new THREE.Mesh(overflowSlot, rubberMat))

  // Clickable Drain Stopper (sits inside drain when in, or rests beside rear rim when out!)
  const stopperGeo = new THREE.CylinderGeometry(0.023, 0.021, 0.011, 24)
  geos.push(stopperGeo)
  const stopperMesh = new THREE.Mesh(stopperGeo, brassMat)
  stopperMesh.name = 'basin-stopper'
  stopperMesh.castShadow = true
  group.add(stopperMesh)

  const setStopperIn = (isIn: boolean) => {
    if (isIn) {
      stopperMesh.position.set(bCX, basinBounds.floorY + 0.006, bCZ)
    } else {
      stopperMesh.position.set(bCX + 0.12, basinBounds.floorY + 0.006, basinBounds.minZ + 0.04)
    }
  }
  setStopperIn(false)

  // --- ANTIQUE BRASS TAP (x = 0.336, height = 0.35 m, straight riser + curved downward spout + right lever) ---
  const tapX = LAYOUT.tap.x // 0.336
  const tapZ = 0.088
  const tapParts: THREE.BufferGeometry[] = []

  // Turned brass escutcheon collar & straight vertical riser
  const tapBaseProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.026, 0.0),
    new THREE.Vector2(0.024, 0.012),
    new THREE.Vector2(0.017, 0.022),
    new THREE.Vector2(0.019, 0.036),
    new THREE.Vector2(0.015, 0.052),
    new THREE.Vector2(0.016, 0.082),
    new THREE.Vector2(0.012, 0.095),
    new THREE.Vector2(0.011, 0.215),
    new THREE.Vector2(0.013, 0.222),
  ]
  tapParts.push(new THREE.LatheGeometry(tapBaseProfile, 28))

  // Graceful gooseneck curved spout rising to +0.35 m and turning downward toward the basin!
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.218, 0),
    new THREE.Vector3(0, 0.315, 0.012),
    new THREE.Vector3(0, 0.348, 0.068),
    new THREE.Vector3(0, 0.330, 0.132),
    new THREE.Vector3(0, 0.278, 0.160),
    new THREE.Vector3(0, 0.244, 0.164),
  ])
  tapParts.push(new THREE.TubeGeometry(spoutCurve, 36, 0.0105, 16, false))

  // Turned aerator nozzle ring at spout tip
  const nozzle = new THREE.CylinderGeometry(0.0125, 0.011, 0.016, 20)
  nozzle.translate(0, 0.240, 0.164)
  tapParts.push(nozzle)

  // Valve boss collar on right side of riser for the lever knob
  const valveBoss = new THREE.CylinderGeometry(0.011, 0.012, 0.026, 16)
  valveBoss.rotateZ(Math.PI / 2)
  valveBoss.translate(0.022, 0.066, 0)
  tapParts.push(valveBoss)

  const tpNonIdx = tapParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedTap = mergeGeometries(tpNonIdx, false)!
  for (const g of tapParts) g.dispose()
  for (const g of tpNonIdx) g.dispose()
  mergedTap.computeVertexNormals()
  geos.push(mergedTap)

  const tapMesh = new THREE.Mesh(mergedTap, brassMat)
  tapMesh.position.set(tapX, cTopY, tapZ)
  tapMesh.castShadow = true
  tapMesh.receiveShadow = true
  group.add(tapMesh)

  const spoutTipWorld = new THREE.Vector3(tapX, cTopY + 0.232, tapZ + 0.164)

  // Interactive pivoting antique-brass tap lever on the right side
  const tapLeverGroup = new THREE.Group()
  tapLeverGroup.name = 'tap-lever'
  tapLeverGroup.position.set(tapX + 0.036, cTopY + 0.066, tapZ)
  const leverParts: THREE.BufferGeometry[] = []
  const hub = new THREE.SphereGeometry(0.011, 14, 12)
  leverParts.push(hub)
  const stem = new THREE.CylinderGeometry(0.0042, 0.0055, 0.056, 12)
  stem.translate(0, 0.028, 0)
  leverParts.push(stem)
  const tipBall = new THREE.SphereGeometry(0.0085, 12, 10)
  tipBall.translate(0, 0.058, 0)
  leverParts.push(tipBall)
  const lNonIdx = leverParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const leverGeo = mergeGeometries(lNonIdx, false)!
  for (const g of leverParts) g.dispose()
  for (const g of lNonIdx) g.dispose()
  geos.push(leverGeo)
  const leverMesh = new THREE.Mesh(leverGeo, brassMat)
  leverMesh.castShadow = true
  tapLeverGroup.add(leverMesh)

  // Generous invisible touch/mouse grab target for tap lever
  const leverHitGeo = new THREE.SphereGeometry(0.055, 10, 8)
  leverHitGeo.translate(0, 0.025, 0.01)
  const hitInvisibleMat = new THREE.MeshBasicMaterial({ visible: false })
  geos.push(leverHitGeo)
  mats.push(hitInvisibleMat)
  const tapLeverHit = new THREE.Mesh(leverHitGeo, hitInvisibleMat)
  tapLeverHit.name = 'tap-lever-hit'
  tapLeverGroup.add(tapLeverHit)
  group.add(tapLeverGroup)

  const setTapLeverAngle = (flow01: number) => {
    // Closed = upright (0), open = tilts smoothly forward/outward (+0.95 rad)
    tapLeverGroup.rotation.x = flow01 * 0.92
    tapLeverGroup.rotation.z = -flow01 * 0.25
  }
  setTapLeverAngle(0)

  // --- UNDER-THE-SINK PLUMBING (Behind Doors C: U-trap, braided hoses, clickable shut-off valves) ---
  const uTrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bCX, basinBounds.floorY - 0.014, bCZ),
    new THREE.Vector3(bCX, 0.50, bCZ),
    new THREE.Vector3(bCX, 0.42, bCZ - 0.04),
    new THREE.Vector3(bCX, 0.43, bCZ - 0.11),
    new THREE.Vector3(bCX, 0.51, bCZ - 0.13),
    new THREE.Vector3(bCX, 0.51, 0.018),
  ])
  const uTrapGeo = new THREE.TubeGeometry(uTrapCurve, 44, 0.019, 14, false)
  geos.push(uTrapGeo)
  const uTrapMesh = new THREE.Mesh(uTrapGeo, pipeChromeMat)
  uTrapMesh.castShadow = true
  group.add(uTrapMesh)

  // Two braided flexible supply hoses from back-wall shut-off valves up to tap underside
  const makeHose = (vx: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, 0.34, 0.045),
      new THREE.Vector3(vx + (tapX - vx) * 0.2, 0.46, 0.12),
      new THREE.Vector3(vx + (tapX - vx) * 0.7, 0.62, 0.10),
      new THREE.Vector3(tapX + (vx < tapX ? -0.012 : 0.012), cTopY - 0.03, tapZ),
    ])
    const g = new THREE.TubeGeometry(curve, 24, 0.0065, 8, false)
    geos.push(g)
    const m = new THREE.Mesh(g, hoseMat)
    group.add(m)
  }
  makeHose(0.22)
  makeHose(0.45)

  // Chrome wall escutcheons & brass slip-joint nuts on under-sink plumbing!
  const escGeo = new THREE.CylinderGeometry(0.028, 0.030, 0.008, 18)
  escGeo.rotateX(Math.PI / 2)
  escGeo.translate(bCX, 0.51, 0.023)
  const trapNut = new THREE.CylinderGeometry(0.025, 0.025, 0.014, 6)
  trapNut.translate(bCX, 0.57, bCZ)
  geos.push(escGeo, trapNut)
  group.add(new THREE.Mesh(escGeo, pipeChromeMat), new THREE.Mesh(trapNut, brassMat))

  const makeShutoffValve = (x: number, mat: THREE.MeshStandardMaterial, name: string) => {
    const vg = new THREE.Group()
    vg.name = name
    vg.position.set(x, 0.34, 0.045)
    const wallEsc = new THREE.CylinderGeometry(0.019, 0.020, 0.006, 16)
    wallEsc.rotateX(Math.PI / 2)
    wallEsc.translate(0, 0, -0.023)
    const body = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 12)
    body.rotateX(Math.PI / 2)
    body.translate(0, 0, -0.015)
    const bar = new THREE.BoxGeometry(0.046, 0.010, 0.008)
    bar.translate(0, 0, 0.014)
    geos.push(wallEsc, body, bar)
    vg.add(new THREE.Mesh(wallEsc, pipeChromeMat), new THREE.Mesh(body, brassMat))
    const handle = new THREE.Mesh(bar, mat)
    vg.add(handle)
    const hitG = new THREE.SphereGeometry(0.045, 8, 8)
    geos.push(hitG)
    const hit = new THREE.Mesh(hitG, hitInvisibleMat)
    hit.name = `${name}-hit`
    vg.add(hit)
    group.add(vg)
    return { vg, handle, hit }
  }
  const hotValve = makeShutoffValve(0.22, hotValveMat, 'hot-shutoff-valve')
  const coldValve = makeShutoffValve(0.45, coldValveMat, 'cold-shutoff-valve')

  const setValves = (coldOpen: boolean, hotOpen: boolean) => {
    coldValve.handle.rotation.z = coldOpen ? 0 : Math.PI / 2
    hotValve.handle.rotation.z = hotOpen ? 0 : Math.PI / 2
  }
  setValves(true, true)

  // =========================================================================
  // 3. HOLLOW UPPER CABINET (Chalky distressed white, stepped cornice, shelves at y=1.50 & 1.72)
  //    Perspective-adjusted from z = 0.55 reference plane to z = 0.30 upper cabinet front!
  // =========================================================================
  const upD = LAYOUT.depths.upper // 0.30
  const [upMinX, upMinY] = projectCoordToDepth(LAYOUT.upperCabinet.x[0], LAYOUT.upperCabinet.y[0], upD)
  const [upMaxX, upMaxY] = projectCoordToDepth(LAYOUT.upperCabinet.x[1], LAYOUT.upperCabinet.y[1], upD)
  const upW = upMaxX - upMinX
  const upH = upMaxY - upMinY
  const upCX = (upMinX + upMaxX) * 0.5
  const upCY = (upMinY + upMaxY) * 0.5
  const shelfYs = LAYOUT.shelfY.map((sy) => projectCoordToDepth(0, sy, upD)[1])

  const upParts: THREE.BufferGeometry[] = []
  const addUp = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = createBevelledBox(w, h, d, 0.0022)
    g.translate(x, y, z)
    upParts.push(g)
  }
  // Outer box walls (hollow interior!)
  addUp(panelT, upH, upD, upMinX + panelT * 0.5, upCY, upD * 0.5)
  addUp(panelT, upH, upD, upMaxX - panelT * 0.5, upCY, upD * 0.5)
  addUp(upW, panelT, upD, upCX, upMinY + panelT * 0.5, upD * 0.5)
  addUp(upW, panelT, upD, upCX, upMaxY - panelT * 0.5, upD * 0.5)
  // Bottom projecting valance lip matching photo
  addUp(upW + 0.028, 0.016, upD + 0.018, upCX, upMinY + 0.006, upD * 0.5 + 0.008)
  // Multi-stepped top crown cornice matching photo!
  addUp(upW + 0.024, 0.018, upD + 0.016, upCX, upMaxY - 0.008, upD * 0.5 + 0.007)
  addUp(upW + 0.052, 0.020, upD + 0.032, upCX, upMaxY + 0.008, upD * 0.5 + 0.014)

  // Front vertical stiles separating the 4 upper doors cleanly
  const divXs = [-0.311, -0.001, 0.310].map((dx) => projectCoordToDepth(dx, 1.6, upD)[0])
  for (const dx of divXs) {
    addUp(0.026, upH - 0.03, 0.020, dx, upCY, upD - 0.010)
  }
  addUp(0.030, upH - 0.03, 0.020, upMinX + 0.018, upCY, upD - 0.010)
  addUp(0.030, upH - 0.03, 0.020, upMaxX - 0.018, upCY, upD - 0.010)

  const uNonIdx = upParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedUp = mergeGeometries(uNonIdx, false)!
  for (const g of upParts) g.dispose()
  for (const g of uNonIdx) g.dispose()
  geos.push(mergedUp)
  const upperCarcassMesh = new THREE.Mesh(mergedUp, upperWhiteMat)
  upperCarcassMesh.castShadow = true
  upperCarcassMesh.receiveShadow = true
  group.add(upperCarcassMesh)

  // Warm natural-wood interior of the upper cabinet (back wall, bay partitions, & shelves at y=1.50, 1.72!)
  const upIntParts: THREE.BufferGeometry[] = []
  const addUpInt = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = createBevelledBox(w, h, d, 0.0015)
    g.translate(x, y, z)
    upIntParts.push(g)
  }
  // Interior partitions behind stiles + two continuous interior shelves at y = 1.50 and y = 1.72!
  for (const dx of divXs) {
    addUpInt(0.016, upH - panelT * 2, upD - 0.032, dx, upCY, upD * 0.5)
  }
  for (const sy of shelfYs) {
    addUpInt(upW - panelT * 2, 0.016, upD - 0.036, upCX, sy, upD * 0.5 - 0.004)
  }
  const uiNonIdx = upIntParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedUpInt = mergeGeometries(uiNonIdx, false)!
  for (const g of upIntParts) g.dispose()
  for (const g of uiNonIdx) g.dispose()
  geos.push(mergedUpInt)
  const upIntMesh = new THREE.Mesh(mergedUpInt, interiorWoodMat)
  upIntMesh.receiveShadow = true
  group.add(upIntMesh)

  // Painted tongue-and-groove vertical beadboard back wall inside upper cabinet (crisp cottage joinery!)
  const upBackGeo = new THREE.PlaneGeometry(upW - panelT * 2, upH - panelT * 2)
  upBackGeo.translate(upCX, upCY, 0.016)
  geos.push(upBackGeo)
  const upBackMesh = new THREE.Mesh(upBackGeo, beadboardBackMat)
  upBackMesh.receiveShadow = true
  group.add(upBackMesh)

  // Subtle interior upper-cabinet light (gentle warm display glow + brightens when doors open!)
  const upperInteriorLightL = new THREE.PointLight('#ffe8c4', 0.25, 1.5, 2)
  upperInteriorLightL.position.set(upCX - 0.36, upCY + 0.14, upD * 0.56)
  const upperInteriorLightR = new THREE.PointLight('#ffe8c4', 0.25, 1.5, 2)
  upperInteriorLightR.position.set(upCX + 0.36, upCY + 0.14, upD * 0.56)
  group.add(upperInteriorLightL, upperInteriorLightR)

  // Physical antique-brass under-cabinet warm LED strip fixture + balanced twin task lights
  const barHousing = createBevelledBox(upW - 0.18, 0.014, 0.026, 0.002)
  barHousing.translate(upCX, upMinY - 0.007, upD * 0.42)
  const barDiffuser = new THREE.BoxGeometry(upW - 0.21, 0.006, 0.016)
  barDiffuser.translate(upCX, upMinY - 0.014, upD * 0.42)
  geos.push(barHousing, barDiffuser)
  group.add(new THREE.Mesh(barHousing, brassMat), new THREE.Mesh(barDiffuser, ledDiffuserMat))

  const underCabinetLight = new THREE.PointLight('#ffdfaa', 0, 2.2, 1.8)
  underCabinetLight.position.set(upCX - 0.30, upMinY - 0.035, upD * 0.55)
  const underCabinetLightR = new THREE.PointLight('#ffdfaa', 0, 2.2, 1.8)
  underCabinetLightR.position.set(upCX + 0.30, upMinY - 0.035, upD * 0.55)
  group.add(underCabinetLight, underCabinetLightR)

  const setUnderCabinetLight = (on: boolean) => {
    underCabinetLight.intensity = on ? 1.45 : 0
    underCabinetLightR.intensity = on ? 1.45 : 0
    ledDiffuserMat.emissiveIntensity = on ? 3.2 : 0
  }

  // =========================================================================
  // 4. ALL 7 ARTICULATED DOORS & 5 FULL WOODEN DRAWER BOXES (From layout.json!)
  // =========================================================================
  const articulated = new Map<string, ArticulatedElement>()
  const doorHitMeshes: THREE.Object3D[] = []

  const buildDoor = (
    el: (typeof LAYOUT.elements)[number],
    zFace: number,
    isUpper: boolean,
    frameMat: THREE.Material,
    panelMat: THREE.Material,
    hasGlass: boolean,
    handleKind: 'knob' | 'vertL' | 'vertR' | 'none'
  ) => {
    const [x0, y0] = isUpper ? projectCoordToDepth(el.x[0], el.y[0], zFace) : [el.x[0], el.y[0]]
    const [x1, y1] = isUpper ? projectCoordToDepth(el.x[1], el.y[1], zFace) : [el.x[1], el.y[1]]
    const w = x1 - x0
    const h = y1 - y0
    const hingeSide = (el.hinge === 'right' ? 'right' : 'left') as 'left' | 'right'

    // Door group origin is STRICTLY ON THE HINGE AXIS!
    const pivotGroup = new THREE.Group()
    pivotGroup.name = `door-${el.id}`
    const hingeX = hingeSide === 'left' ? x0 : x1
    const midY = (y0 + y1) * 0.5
    pivotGroup.position.set(hingeX, midY, zFace + 0.002)

    const localCenterX = hingeSide === 'left' ? w * 0.5 : -w * 0.5
    const doorDepth = 0.018
    const frameW = isUpper ? 0.036 : 0.034
    const archRise = isUpper ? 0.022 : 0.024

    const { frameGeo, panelGeo } = createArchedDoorFrame(w, h, doorDepth, frameW, archRise)
    geos.push(frameGeo, panelGeo)

    const frameMesh = new THREE.Mesh(frameGeo, frameMat)
    frameMesh.position.set(localCenterX, 0, 0)
    frameMesh.castShadow = true
    frameMesh.receiveShadow = true
    frameMesh.userData.articulatedId = el.id
    pivotGroup.add(frameMesh)

    const panelMesh = new THREE.Mesh(panelGeo, panelMat)
    panelMesh.position.set(localCenterX, 0, hasGlass ? 0.001 : 0.0)
    panelMesh.castShadow = !hasGlass
    panelMesh.receiveShadow = true
    panelMesh.userData.articulatedId = el.id
    pivotGroup.add(panelMesh)

    // Two real antique brass butt hinges sitting right on the hinge pivot axis (x = 0)!
    for (const fy of [-0.34, 0.34]) {
      const hm = new THREE.Mesh(hingeGeo, brassMat)
      hm.position.set(0, h * fy, 0.009)
      if (hingeSide === 'right') hm.rotation.y = Math.PI
      hm.castShadow = true
      pivotGroup.add(hm)
    }

    // Matching brass door hardware
    const knobSideSign = hingeSide === 'left' ? 1 : -1
    if (handleKind === 'knob') {
      const km = new THREE.Mesh(knobGeo, brassMat)
      km.position.set(localCenterX + knobSideSign * (w * 0.5 - 0.020), -h * 0.06, 0.009)
      km.castShadow = true
      km.userData.articulatedId = el.id
      pivotGroup.add(km)
    } else if (handleKind === 'vertL' || handleKind === 'vertR') {
      const vm = new THREE.Mesh(vertHandleGeo, brassMat)
      const hx = handleKind === 'vertL' ? localCenterX + w * 0.5 - 0.024 : localCenterX - w * 0.5 + 0.024
      vm.position.set(hx, h * 0.08, 0.009)
      vm.castShadow = true
      vm.userData.articulatedId = el.id
      pivotGroup.add(vm)
    }

    group.add(pivotGroup)
    doorHitMeshes.push(frameMesh, panelMesh)

    const initA = THREE.MathUtils.clamp(initialOpen[el.id] ?? 0, 0, 1)
    // Inner doors adjacent to neighboring doors/drawers stop cleanly at 90° so they NEVER clip adjacent fronts or open drawers;
    // outer end doors swing freely to 104°!
    const isInnerDoor = el.id === 'upper2' || el.id === 'upper3' || el.id === 'doorCL'
    const maxAngle = THREE.MathUtils.degToRad(isInnerDoor ? 90 : 104)
    pivotGroup.rotation.y = (hingeSide === 'left' ? -1 : 1) * initA * maxAngle

    articulated.set(el.id, {
      id: el.id,
      kind: 'door',
      group: pivotGroup,
      hitMesh: frameMesh,
      hingeSide,
      openAmount: initA,
      targetAmount: initA,
      velocity: 0,
      maxAngle,
      isUpper,
      width: w,
      height: h,
    })
  }

  const buildDrawer = (
    el: (typeof LAYOUT.elements)[number],
    frontMat: THREE.Material,
    hasPull: boolean,
    raisedPanel = false
  ) => {
    const x0 = el.x[0]
    const x1 = el.x[1]
    const y0 = el.y[0]
    const y1 = el.y[1]
    const w = x1 - x0
    const h = y1 - y0
    const cx = (x0 + x1) * 0.5
    const cy = (y0 + y1) * 0.5

    // Shorter drawer box depth under sink (drawerC) so it clears the stone basin!
    const boxDepth = el.id === 'drawerC' ? 0.11 : 0.44
    const maxSlide = el.id === 'drawerC' ? 0.095 : boxDepth * 0.78

    const drawerGroup = new THREE.Group()
    drawerGroup.name = `drawer-${el.id}`
    const closedZ = baseD + 0.002
    drawerGroup.position.set(cx, cy, closedZ)

    // Bevelled drawer front face
    const frontGeo = createBevelledBox(w, h, 0.018, 0.0022)
    geos.push(frontGeo)
    const frontMesh = new THREE.Mesh(frontGeo, frontMat)
    frontMesh.castShadow = true
    frontMesh.receiveShadow = true
    frontMesh.userData.articulatedId = el.id
    drawerGroup.add(frontMesh)

    // Raised decorative square panel on deep Drawer B3 matching the photo!
    if (raisedPanel) {
      const rpGeo = createBevelledBox(w * 0.62, h * 0.62, 0.010, 0.003)
      rpGeo.translate(0, 0, 0.008)
      geos.push(rpGeo)
      const rpMesh = new THREE.Mesh(rpGeo, frontMat)
      rpMesh.castShadow = true
      rpMesh.receiveShadow = true
      rpMesh.userData.articulatedId = el.id
      drawerGroup.add(rpMesh)
    }

    // Antique brass cup pull (drawerC is push-to-open with NO pull per spec!)
    if (hasPull) {
      const pm = new THREE.Mesh(cupPullGeo, brassMat)
      pm.position.set(0, 0.002, raisedPanel ? 0.013 : 0.009)
      pm.castShadow = true
      pm.userData.articulatedId = el.id
      drawerGroup.add(pm)
    }

    // Real 5-sided wooden drawer box (left, right, back, bottom, side wooden runners) extending along -Z!
    const bxW = w - 0.024
    const bxH = Math.max(0.046, h - 0.022)
    const boxParts: THREE.BufferGeometry[] = []
    const sideT = 0.012
    const leftS = createBevelledBox(sideT, bxH, boxDepth, 0.0012)
    leftS.translate(-bxW * 0.5 + sideT * 0.5, -0.003, -boxDepth * 0.5 - 0.008)
    const rightS = createBevelledBox(sideT, bxH, boxDepth, 0.0012)
    rightS.translate(bxW * 0.5 - sideT * 0.5, -0.003, -boxDepth * 0.5 - 0.008)
    const backS = createBevelledBox(bxW - sideT * 2, bxH, sideT, 0.0012)
    backS.translate(0, -0.003, -boxDepth - 0.002)
    const botS = createBevelledBox(bxW - 0.006, 0.010, boxDepth - 0.006, 0.001)
    botS.translate(0, -bxH * 0.5 + 0.004, -boxDepth * 0.5 - 0.008)
    // Side runners
    for (const sx of [-1, 1]) {
      const run = createBevelledBox(0.006, 0.012, boxDepth * 0.92, 0.001)
      run.translate(sx * (bxW * 0.5 + 0.003), -0.008, -boxDepth * 0.5 - 0.008)
      boxParts.push(run)
    }
    boxParts.push(leftS, rightS, backS, botS)
    const bxNonIdx = boxParts.map((g) => (g.index ? g.toNonIndexed() : g))
    const mergedBox = mergeGeometries(bxNonIdx, false)!
    for (const g of boxParts) g.dispose()
    for (const g of bxNonIdx) g.dispose()
    geos.push(mergedBox)
    const boxMesh = new THREE.Mesh(mergedBox, interiorWoodMat)
    boxMesh.castShadow = true
    boxMesh.receiveShadow = true
    boxMesh.userData.articulatedId = el.id
    drawerGroup.add(boxMesh)

    // Contents group parented directly to the drawer so items inside slide cleanly with it!
    const contentsGroup = new THREE.Group()
    contentsGroup.name = `drawer-contents-${el.id}`
    contentsGroup.position.set(0, -bxH * 0.5 + 0.009, -0.012)
    drawerGroup.add(contentsGroup)

    group.add(drawerGroup)
    doorHitMeshes.push(frontMesh, boxMesh)

    const initA = THREE.MathUtils.clamp(initialOpen[el.id] ?? 0, 0, 1)
    drawerGroup.position.z = closedZ + initA * maxSlide

    articulated.set(el.id, {
      id: el.id,
      kind: 'drawer',
      group: drawerGroup,
      hitMesh: frontMesh,
      contentsGroup,
      openAmount: initA,
      targetAmount: initA,
      velocity: 0,
      maxSlide,
      width: w,
      height: h,
    })
  }

  for (const el of LAYOUT.elements) {
    switch (el.id) {
      case 'drawerA':
        buildDrawer(el, floralMats.drawerA, true, false)
        break
      case 'doorA':
        buildDoor(el, baseD, false, basePinkMat, floralMats.doorA, false, 'knob')
        break
      case 'drawerB1':
        buildDrawer(el, b1Mat, true, false)
        break
      case 'drawerB2':
        buildDrawer(el, b2Mat, true, false)
        break
      case 'drawerB3':
        buildDrawer(el, b3Mat, true, true)
        break
      case 'drawerC':
        buildDrawer(el, floralMats.drawerC, false, false) // Push-to-open, no pull!
        break
      case 'doorCL':
        buildDoor(el, baseD, false, basePinkMat, floralMats.doorCL, false, 'vertL')
        break
      case 'doorCR':
        buildDoor(el, baseD, false, basePinkMat, floralMats.doorCR, false, 'vertR')
        break
      case 'upper1':
        buildDoor(el, upD, true, mustardMat, glassMat, true, 'knob')
        break
      case 'upper2':
        buildDoor(el, upD, true, duckEggMat, floralMats.upper2, false, 'knob')
        break
      case 'upper3':
        buildDoor(el, upD, true, dustyPinkMat, floralMats.upper3, false, 'knob')
        break
      case 'upper4':
        buildDoor(el, upD, true, paleYellowMat, glassMat, true, 'knob')
        break
    }
  }

  const closedBaseZ = baseD + 0.002

  return {
    group,
    articulated,
    doorHitMeshes,
    tapLeverGroup,
    tapLeverHit,
    stopperMesh,
    coldValveGroup: coldValve.vg,
    hotValveGroup: hotValve.vg,
    coldValveHit: coldValve.hit,
    hotValveHit: hotValve.hit,
    spoutTipWorld,
    basinBounds,
    upperCabinetBounds: {
      minX: upMinX,
      maxX: upMaxX,
      minY: upMinY,
      maxY: upMaxY,
      depth: upD,
      shelfYs,
    },
    underCabinetLight,
    setTapLeverAngle,
    setStopperIn,
    setValves,
    setUnderCabinetLight,
    toggleElement: (id) => {
      const el = articulated.get(id)
      if (!el) return
      el.targetAmount = el.targetAmount > 0.35 ? 0 : 0.92
    },
    setAllOpen: (open) => {
      for (const el of articulated.values()) {
        el.targetAmount = open ? 0.88 : 0
      }
    },
    setOpenTarget: (id, amount) => {
      const el = articulated.get(id)
      if (!el) return
      el.targetAmount = THREE.MathUtils.clamp(amount, 0, 1)
    },
    dragElementDelta: (id, deltaNorm) => {
      const el = articulated.get(id)
      if (!el) return
      el.targetAmount = THREE.MathUtils.clamp(el.targetAmount + deltaNorm, 0, 1)
      el.velocity += deltaNorm * 6.5
    },
    getUpperOpenFactor: () => {
      let maxU = 0
      for (const el of articulated.values()) {
        if (el.isUpper && el.openAmount > maxU) maxU = el.openAmount
      }
      return maxU
    },
    update: (dt, onAmountPersist) => {
      let anyMoving = false
      let leftOpen = 0
      let rightOpen = 0

      // Physical clearance guard: if middle drawers (B2/B3) are open, keep doorCL <= 86° so handles never touch drawer sides
      const midDrawerOpen = Math.max(
        articulated.get('drawerB2')?.openAmount ?? 0,
        articulated.get('drawerB3')?.openAmount ?? 0
      )
      const doorCL = articulated.get('doorCL')
      if (doorCL && midDrawerOpen > 0.08 && doorCL.targetAmount > 0.94) {
        doorCL.targetAmount = 0.94
      }

      for (const el of articulated.values()) {
        const diff = el.targetAmount - el.openAmount
        if (Math.abs(diff) > 0.0008 || Math.abs(el.velocity) > 0.001) {
          anyMoving = true
          // Spring-damped eased articulation with magnetic catch near closed!
          const stiffness = el.kind === 'door' ? 26 : 30
          const damping = el.kind === 'door' ? 9.5 : 10.5
          el.velocity += (diff * stiffness - el.velocity * damping) * dt
          const prev = el.openAmount
          el.openAmount = THREE.MathUtils.clamp(el.openAmount + el.velocity * dt, 0, 1)

          // Soft magnetic catch & wood tap when closing
          if (el.targetAmount === 0 && el.openAmount < 0.025 && prev >= 0.025) {
            el.openAmount = 0
            el.velocity = 0
            audio.playWoodTap(0.75)
            onAmountPersist?.(el.id, 0)
          } else if (Math.abs(el.velocity) > 0.15) {
            if (el.kind === 'door') audio.playHingeCreak(Math.abs(el.velocity))
            else audio.playDrawerRumble(Math.abs(el.velocity) * 0.4)
          }

          if (Math.abs(diff) < 0.002 && Math.abs(el.velocity) < 0.01) {
            el.openAmount = el.targetAmount
            el.velocity = 0
            onAmountPersist?.(el.id, el.openAmount)
          }

          if (el.kind === 'door') {
            const sign = el.hingeSide === 'left' ? -1 : 1
            el.group.rotation.y = sign * el.openAmount * (el.maxAngle ?? 1.88)
          } else {
            el.group.position.z = closedBaseZ + el.openAmount * (el.maxSlide ?? 0.34)
          }
        }

        if (el.id === 'upper1' || el.id === 'upper2') leftOpen = Math.max(leftOpen, el.openAmount)
        if (el.id === 'upper3' || el.id === 'upper4') rightOpen = Math.max(rightOpen, el.openAmount)
      }

      // Subtle daylight bounce inside glass doors + brighter interior light when upper doors open!
      upperInteriorLightL.intensity = 0.28 + leftOpen * 0.95
      upperInteriorLightR.intensity = 0.28 + rightOpen * 0.95
      return anyMoving
    },
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const f of floralSuites) f.dispose()
    },
  }
}
