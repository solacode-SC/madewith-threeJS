import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CABLE_SEGMENTS, CORD_RADIUS, PowerCableSim } from '../physics/cable'
import { SOCKET_POS, WALL_Z, ZELLIGE_TILE_DEPTH, ZELLIGE_TILE_FACE } from '../scene/persianWall'
import type { PersianWallTextures } from '../textures/persianWall'

export interface WallSocketAndPlugAssembly {
  socketGroup: THREE.Group
  plugGroup: THREE.Group
  cordMesh: THREE.Mesh
  plugHitTarget: THREE.Mesh
  sim: PowerCableSim
  setPluggedVisual: (plugged: boolean) => void
  updateFromSim: () => void
  dispose: () => void
}

/**
 * Builds:
 * 1. Round recessed European Type C/F wall socket at (0.42, 0.14, WALL_Z) with aged brass faceplate,
 *    two slotted mounting screws, deep dark socket recess & two dark pin holes.
 * 2. Matching ceramic European 2-pin plug with ivory glazed ceramic body, grip ridges,
 *    two 19 mm brass pins, and dark ribbed rubber strain relief.
 * 3. Zero-allocation dynamic braided indigo & antique-gold tube mesh rebuilt in-place every frame.
 */
export function createWallSocketAndPlugAssembly(
  persianTex: PersianWallTextures,
  initialPlugged: boolean,
  onPlugStateChange: (plugged: boolean) => void
): WallSocketAndPlugAssembly {
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []

  // --- MATERIALS ---
  const agedBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a88749'),
    metalness: 0.92,
    roughness: 0.34,
    envMapIntensity: 1.25,
  })
  const brightBrassPinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d2b068'),
    metalness: 0.96,
    roughness: 0.22,
    envMapIntensity: 1.4,
  })
  const socketRecessMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1c1a18'),
    roughness: 0.85,
    metalness: 0.08,
  })
  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#efe7d4'),
    roughness: 0.17,
    metalness: 0.0,
    clearcoat: 0.65,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0,
  })
  const rubberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#232226'),
    roughness: 0.84,
    metalness: 0.04,
  })
  const braidedCordMat = new THREE.MeshStandardMaterial({
    map: persianTex.cordColorMap,
    normalMap: persianTex.cordNormalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.86,
    metalness: 0.12,
  })
  materials.push(
    agedBrassMat,
    brightBrassPinMat,
    socketRecessMat,
    ceramicMat,
    rubberMat,
    braidedCordMat
  )

  // =========================================================================
  // 1. SINGLE-ZELLIGE-TILE SQUARE AGED-BRASS EUROPEAN WALL SOCKET (Type C/F)
  //    Occupies literally ONE exact 92.5 mm × 92.5 mm zellige square flush in the dado grid!
  // =========================================================================
  const socketGroup = new THREE.Group()
  socketGroup.name = 'european-wall-socket'
  // Mount seated cleanly inside the omitted single zellige tile bay (front face flush with tile depth)
  socketGroup.position.set(SOCKET_POS.x, SOCKET_POS.y, WALL_Z + ZELLIGE_TILE_DEPTH)

  const brassParts: THREE.BufferGeometry[] = []

  // Exact single-tile square brass faceplate (92.5 mm × 92.5 mm) with circular cutout for recessed well
  const halfT = ZELLIGE_TILE_FACE * 0.5 - 0.0012 // 45.05 mm half-size -> with 1.2 mm bevel = exact 92.5 mm tile!
  const cRad = 0.0022
  const tileShape = new THREE.Shape()
  tileShape.moveTo(-halfT + cRad, -halfT)
  tileShape.lineTo(halfT - cRad, -halfT)
  tileShape.quadraticCurveTo(halfT, -halfT, halfT, -halfT + cRad)
  tileShape.lineTo(halfT, halfT - cRad)
  tileShape.quadraticCurveTo(halfT, halfT, halfT - cRad, halfT)
  tileShape.lineTo(-halfT + cRad, halfT)
  tileShape.quadraticCurveTo(-halfT, halfT, -halfT, halfT - cRad)
  tileShape.lineTo(-halfT, -halfT + cRad)
  tileShape.quadraticCurveTo(-halfT, -halfT, -halfT + cRad, -halfT)

  const wellHole = new THREE.Path()
  wellHole.absarc(0, 0, 0.0174, 0, Math.PI * 2, true)
  tileShape.holes.push(wellHole)

  const squarePlateGeo = new THREE.ExtrudeGeometry(tileShape, {
    depth: 0.0046,
    bevelEnabled: true,
    bevelThickness: 0.0014,
    bevelSize: 0.0012,
    bevelSegments: 2,
    curveSegments: 36,
  })
  // Back sits flush at WALL_Z (-ZELLIGE_TILE_DEPTH), front sits cleanly level with neighboring zellige glaze
  squarePlateGeo.translate(0, 0, -0.0044)
  brassParts.push(squarePlateGeo)

  // Subtle recessed decorative inner brass frame ring around the socket well (echoing Persian tile framing)
  const wellLipGeo = new THREE.TorusGeometry(0.0184, 0.0014, 10, 40)
  wellLipGeo.translate(0, 0, 0.0018)
  brassParts.push(wellLipGeo)

  // Two small slotted brass mounting screws at ±28 mm
  for (const side of [-1, 1]) {
    const head = new THREE.CylinderGeometry(0.0026, 0.0026, 0.0018, 14)
    head.rotateX(Math.PI / 2)
    head.translate(side * 0.028, 0, 0.0024)
    brassParts.push(head)
  }

  // Subtle Type F top & bottom brass earth-contact clips inside the well
  for (const side of [-1, 1]) {
    const clip = new THREE.BoxGeometry(0.0034, 0.0026, 0.008)
    clip.translate(0, side * 0.0156, -0.0015)
    brassParts.push(clip)
  }

  const brassNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedSocketBrass = mergeGeometries(brassNonIdx, false)!
  for (const g of brassParts) g.dispose()
  for (const g of brassNonIdx) g.dispose()
  mergedSocketBrass.computeVertexNormals()
  geometries.push(mergedSocketBrass)

  const socketBrassMesh = new THREE.Mesh(mergedSocketBrass, agedBrassMat)
  socketBrassMesh.castShadow = true
  socketBrassMesh.receiveShadow = true
  socketGroup.add(socketBrassMesh)

  // Dark recessed well cylinder + back wall + two dark pin holes (19 mm spacing = ±9.5 mm)
  const recessParts: THREE.BufferGeometry[] = []
  const wellWall = new THREE.CylinderGeometry(0.0172, 0.0172, 0.009, 32, 1, true)
  wellWall.rotateX(Math.PI / 2)
  wellWall.scale(-1, 1, 1)
  wellWall.translate(0, 0, -0.0025)
  recessParts.push(wellWall)

  const wellBack = new THREE.CircleGeometry(0.0173, 32)
  wellBack.translate(0, 0, -0.0056)
  recessParts.push(wellBack)

  for (const side of [-1, 1]) {
    const hole = new THREE.CircleGeometry(0.0027, 16)
    hole.translate(side * 0.0095, 0, -0.0050)
    recessParts.push(hole)

    const slot = new THREE.BoxGeometry(0.0038, 0.00055, 0.0006)
    slot.rotateZ(side > 0 ? 0.38 : -0.52)
    slot.translate(side * 0.028, 0, 0.0034)
    recessParts.push(slot)
  }

  const recNonIdx = recessParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedRecess = mergeGeometries(recNonIdx, false)!
  for (const g of recessParts) g.dispose()
  for (const g of recNonIdx) g.dispose()
  mergedRecess.computeVertexNormals()
  geometries.push(mergedRecess)

  const recessMesh = new THREE.Mesh(mergedRecess, socketRecessMat)
  recessMesh.receiveShadow = true
  socketGroup.add(recessMesh)

  // Tiny jewel pilot indicator neatly integrated near the top centre of the square brass tile
  const pilotBezelGeo = new THREE.TorusGeometry(0.0028, 0.0009, 8, 16)
  pilotBezelGeo.translate(0, 0.030, 0.0020)
  geometries.push(pilotBezelGeo)
  const pilotBezelMesh = new THREE.Mesh(pilotBezelGeo, agedBrassMat)
  socketGroup.add(pilotBezelMesh)

  const pilotJewelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPlugged ? '#f5b858' : '#2a2420'),
    emissive: new THREE.Color('#ffaa38'),
    emissiveIntensity: initialPlugged ? 1.85 : 0.0,
    roughness: 0.18,
    metalness: 0.05,
  })
  materials.push(pilotJewelMat)
  const pilotJewelGeo = new THREE.SphereGeometry(0.0022, 12, 10)
  pilotJewelGeo.scale(1, 1, 0.55)
  pilotJewelGeo.translate(0, 0.030, 0.0024)
  geometries.push(pilotJewelGeo)
  const pilotJewelMesh = new THREE.Mesh(pilotJewelGeo, pilotJewelMat)
  pilotJewelMesh.name = 'socket-mains-pilot-jewel'
  socketGroup.add(pilotJewelMesh)

  const setPluggedVisual = (plugged: boolean) => {
    pilotJewelMat.color.set(plugged ? '#f5b858' : '#2a2420')
    pilotJewelMat.emissiveIntensity = plugged ? 1.85 : 0.0
  }

  // =========================================================================
  // 2. SLEEK MATCHING IVORY CERAMIC 2-PIN EUROPEAN PLUG
  //    Local origin (0,0,0) = front face; -Z = 19mm brass pins; +Z = grip & strain relief
  // =========================================================================
  const plugGroup = new THREE.Group()
  plugGroup.name = 'ceramic-power-plug'

  const ceramicParts: THREE.BufferGeometry[] = []

  // Sleek vintage ivory ceramic plug body scaled cleanly to fit the compact 68 mm brass bezel
  const plugProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.0148, 0.0),      // Front pin-face entering recessed well
    new THREE.Vector2(0.0156, 0.002),
    new THREE.Vector2(0.0156, 0.013),    // Fits smoothly inside 17.2 mm well
    new THREE.Vector2(0.0176, 0.016),    // Refined finger collar lip
    new THREE.Vector2(0.0166, 0.024),
    new THREE.Vector2(0.0132, 0.034),    // Tapered vintage dome handle
    new THREE.Vector2(0.0085, 0.041),
    new THREE.Vector2(0.0064, 0.044),
    new THREE.Vector2(0.0, 0.044),
  ]
  const bodyLathe = new THREE.LatheGeometry(plugProfile, 36)
  bodyLathe.rotateX(Math.PI / 2)
  ceramicParts.push(bodyLathe)

  // Tactile moulded ceramic grip ridges along left & right sides
  for (const side of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      const ridge = new THREE.BoxGeometry(0.0018, 0.012, 0.002)
      ridge.translate(side * 0.0168, 0, 0.018 + r * 0.0038)
      ceramicParts.push(ridge)
    }
  }

  const cerNonIdx = ceramicParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedCeramic = mergeGeometries(cerNonIdx, false)!
  for (const g of ceramicParts) g.dispose()
  for (const g of cerNonIdx) g.dispose()
  mergedCeramic.computeVertexNormals()
  geometries.push(mergedCeramic)

  const ceramicMesh = new THREE.Mesh(mergedCeramic, ceramicMat)
  ceramicMesh.castShadow = true
  ceramicMesh.receiveShadow = true
  plugGroup.add(ceramicMesh)

  // Two 19 mm solid brass pins (spaced 19 mm apart, extending from z = 0 to z = -0.019 m)
  const pinParts: THREE.BufferGeometry[] = []
  for (const side of [-1, 1]) {
    const shaft = new THREE.CylinderGeometry(0.00235, 0.00235, 0.0175, 14)
    shaft.rotateX(Math.PI / 2)
    shaft.translate(side * 0.0095, 0, -0.00875)
    pinParts.push(shaft)

    const tip = new THREE.SphereGeometry(0.00235, 12, 10)
    tip.translate(side * 0.0095, 0, -0.0175)
    pinParts.push(tip)
  }
  const pinNonIdx = pinParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedPins = mergeGeometries(pinNonIdx, false)!
  for (const g of pinParts) g.dispose()
  for (const g of pinNonIdx) g.dispose()
  mergedPins.computeVertexNormals()
  geometries.push(mergedPins)

  const pinsMesh = new THREE.Mesh(mergedPins, brightBrassPinMat)
  pinsMesh.castShadow = true
  plugGroup.add(pinsMesh)

  // Ribbed dark rubber strain-relief boot (z = +0.044 .. +0.062 m)
  const bootProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0072, 0.043),
    new THREE.Vector2(0.0078, 0.046),
    new THREE.Vector2(0.0062, 0.048),
    new THREE.Vector2(0.0070, 0.050),
    new THREE.Vector2(0.0056, 0.052),
    new THREE.Vector2(0.0062, 0.054),
    new THREE.Vector2(0.0050, 0.056),
    new THREE.Vector2(0.0044, 0.060),
    new THREE.Vector2(0.0038, 0.062),
  ]
  const bootGeo = new THREE.LatheGeometry(bootProfile, 20)
  bootGeo.rotateX(Math.PI / 2)
  bootGeo.computeVertexNormals()
  geometries.push(bootGeo)

  const bootMesh = new THREE.Mesh(bootGeo, rubberMat)
  bootMesh.castShadow = true
  plugGroup.add(bootMesh)

  // Generous touch/mouse grab hit target around ceramic plug
  const hitGeo = new THREE.SphereGeometry(0.038, 12, 10)
  hitGeo.translate(0, 0, 0.022)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  geometries.push(hitGeo)
  materials.push(hitMat)
  const plugHitTarget = new THREE.Mesh(hitGeo, hitMat)
  plugHitTarget.name = 'power-plug-hit-target'
  plugGroup.add(plugHitTarget)

  // =========================================================================
  // 3. ZERO-ALLOCATION DYNAMIC BRAIDED POWER CORD TUBE (64 segments × 10 radial)
  // =========================================================================
  const radialSegs = 10
  const ringCount = CABLE_SEGMENTS + 1
  const cols = radialSegs + 1
  const vertCount = ringCount * cols

  const positions = new Float32Array(vertCount * 3)
  const normals = new Float32Array(vertCount * 3)
  const uvs = new Float32Array(vertCount * 2)
  const indices: number[] = []

  for (let i = 0; i < ringCount; i++) {
    const u = i / CABLE_SEGMENTS
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs
      const idx = i * cols + j
      uvs[idx * 2] = u
      uvs[idx * 2 + 1] = v
    }
  }
  for (let i = 0; i < CABLE_SEGMENTS; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j
      const b = a + 1
      const c = (i + 1) * cols + j
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const cordGeo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(positions, 3)
  posAttr.setUsage(THREE.DynamicDrawUsage)
  const normAttr = new THREE.BufferAttribute(normals, 3)
  normAttr.setUsage(THREE.DynamicDrawUsage)
  cordGeo.setAttribute('position', posAttr)
  cordGeo.setAttribute('normal', normAttr)
  cordGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  cordGeo.setIndex(indices)
  geometries.push(cordGeo)

  const cordMesh = new THREE.Mesh(cordGeo, braidedCordMat)
  cordMesh.name = 'verlet-braided-power-cord'
  cordMesh.castShadow = true
  cordMesh.receiveShadow = true
  cordMesh.frustumCulled = false

  // Physics instance
  const sim = new PowerCableSim(initialPlugged, onPlugStateChange)

  // Pre-allocated parallel-transport Bishop frame scratch vectors (ZERO allocations per frame!)
  const prevTan = new THREE.Vector3()
  const curTan = new THREE.Vector3()
  const normalVec = new THREE.Vector3()
  const binormalVec = new THREE.Vector3()
  const rotAxis = new THREE.Vector3()
  const rotQuat = new THREE.Quaternion()
  const cosTable = new Float32Array(cols)
  const sinTable = new Float32Array(cols)
  for (let j = 0; j <= radialSegs; j++) {
    const ang = (j / radialSegs) * Math.PI * 2
    cosTable[j] = Math.cos(ang)
    sinTable[j] = Math.sin(ang)
  }

  const updateFromSim = () => {
    // Sync plug visual group
    plugGroup.position.copy(sim.plugPos)
    plugGroup.quaternion.copy(sim.plugQuat)

    const nodes = sim.nodes

    // Initial tangent & perpendicular frame at node 0
    prevTan.set(
      nodes[1].x - nodes[0].x,
      nodes[1].y - nodes[0].y,
      nodes[1].z - nodes[0].z
    )
    if (prevTan.lengthSq() < 1e-9) prevTan.set(0, 0, -1)
    else prevTan.normalize()

    if (Math.abs(prevTan.y) < 0.9) normalVec.set(0, 1, 0)
    else normalVec.set(1, 0, 0)
    binormalVec.crossVectors(prevTan, normalVec).normalize()
    normalVec.crossVectors(binormalVec, prevTan).normalize()

    // Rebuild tube ring vertices in-place along the 65 Verlet rope nodes!
    for (let i = 0; i < ringCount; i++) {
      const n = nodes[i]
      if (i > 0) {
        const a = nodes[Math.max(0, i - 1)]
        const b = nodes[Math.min(ringCount - 1, i + 1)]
        curTan.set(b.x - a.x, b.y - a.y, b.z - a.z)
        if (curTan.lengthSq() > 1e-9) {
          curTan.normalize()
          const dot = THREE.MathUtils.clamp(prevTan.dot(curTan), -1, 1)
          if (dot < 0.99999) {
            rotAxis.crossVectors(prevTan, curTan)
            if (rotAxis.lengthSq() > 1e-10) {
              rotAxis.normalize()
              rotQuat.setFromAxisAngle(rotAxis, Math.acos(dot))
              normalVec.applyQuaternion(rotQuat).normalize()
            }
          }
          prevTan.copy(curTan)
          binormalVec.crossVectors(prevTan, normalVec).normalize()
          normalVec.crossVectors(binormalVec, prevTan).normalize()
        }
      }

      const rowBase = i * cols
      for (let j = 0; j <= radialSegs; j++) {
        const c = cosTable[j]
        const s = sinTable[j]
        const nx = normalVec.x * c + binormalVec.x * s
        const ny = normalVec.y * c + binormalVec.y * s
        const nz = normalVec.z * c + binormalVec.z * s

        const vIdx = (rowBase + j) * 3
        positions[vIdx] = n.x + nx * CORD_RADIUS
        positions[vIdx + 1] = n.y + ny * CORD_RADIUS
        positions[vIdx + 2] = n.z + nz * CORD_RADIUS

        normals[vIdx] = nx
        normals[vIdx + 1] = ny
        normals[vIdx + 2] = nz
      }
    }

    posAttr.needsUpdate = true
    normAttr.needsUpdate = true
  }

  updateFromSim()

  return {
    socketGroup,
    plugGroup,
    cordMesh,
    plugHitTarget,
    sim,
    setPluggedVisual,
    updateFromSim,
    dispose: () => {
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
