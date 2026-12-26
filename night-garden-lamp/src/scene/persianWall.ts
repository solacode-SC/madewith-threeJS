import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '../textures/random'
import type { PersianRoomSurfaceTextures } from '../textures/persianRoom'
import type { PersianWallTextures } from '../textures/persianWall'

export const WALL_Z = -0.35
export const FRONT_WALL_Z = 2.65
export const SIDE_WALL_X = 1.45
export const FLOOR_Y = -0.74
export const CEILING_Y = 1.32
export const TABLE_BACK_Z = -0.312
export const SOCKET_POS = new THREE.Vector3(0.42, 0.14, WALL_Z)

/**
 * Evaluates a classic Safavid four-centred pointed arch profile:
 * width = 0.70 m (x in [-0.35, +0.35]), springing at y = 0.66 m, apex at y = 0.95 m.
 */
function samplePointedArchPoints(
  halfWidth = 0.35,
  springY = 0.66,
  apexY = 0.95,
  segsPerSide = 22
): THREE.Vector2[] {
  const pts: THREE.Vector2[] = []
  const cLeft = new THREE.CubicBezierCurve(
    new THREE.Vector2(-halfWidth, springY),
    new THREE.Vector2(-halfWidth, springY + (apexY - springY) * 0.62),
    new THREE.Vector2(-halfWidth * 0.4, springY + (apexY - springY) * 0.86),
    new THREE.Vector2(0, apexY)
  )
  const cRight = new THREE.CubicBezierCurve(
    new THREE.Vector2(0, apexY),
    new THREE.Vector2(halfWidth * 0.4, springY + (apexY - springY) * 0.86),
    new THREE.Vector2(halfWidth, springY + (apexY - springY) * 0.62),
    new THREE.Vector2(halfWidth, springY)
  )
  const leftPts = cLeft.getPoints(segsPerSide)
  const rightPts = cRight.getPoints(segsPerSide)
  for (let i = 0; i < leftPts.length; i++) pts.push(leftPts[i])
  for (let i = 1; i < rightPts.length; i++) pts.push(rightPts[i])
  return pts
}

function applyWallStuccoUVs(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uvs = new Float32Array(pos.count * 2)
  const minX = -SIDE_WALL_X
  const maxX = SIDE_WALL_X
  const minY = 0.28
  const maxY = 1.38
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    uvs[i * 2] = THREE.MathUtils.clamp((x - minX) / (maxX - minX), 0, 1)
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((y - minY) / (maxY - minY), 0, 1)
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setAttribute('uv2', new THREE.BufferAttribute(uvs.slice(), 2))
}

/**
 * Builds the complete 360° Safavid Persian Reception Room enclosing the Night Garden lamp:
 * - Back wall (z = -0.35 m): 0.70 m pointed arch niche (apex y = 0.95), Shamseh medallion (y = 0.78),
 *   Khataei spandrels, vertical girih side panels, 3D 3-tier muqarnas cornice, 118+ tilted Haft-Rang
 *   glazed dado tiles, and a clean dedicated ivory-marble socket surround bay at (0.42, 0.14).
 * - Left wall (x = -1.45), Right wall (x = +1.45), Rear wall (z = +2.65): matching glazed dado,
 *   dado cap rails, carved ivory gach-bori stucco arcades, and continuous crown cornices.
 * - Floor (y = -0.74 m): honed Persian travertine stone flagstones & central woven Isfahan carpet.
 * - Roof / Ceiling (y = 1.32 m): coffered painted cedarwood & gilded girih star vault with real 3D beams.
 */
export function createPersianWallAssembly(
  textures: PersianWallTextures,
  roomTextures: PersianRoomSurfaceTextures
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'persian-safavid-room'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []

  // --- MATERIALS ---
  const stuccoMat = new THREE.MeshStandardMaterial({
    map: textures.stuccoColorMap,
    normalMap: textures.stuccoNormalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.stuccoRoughnessMap,
    roughness: 1.0,
    aoMap: textures.stuccoAoMap,
    aoMapIntensity: 0.9,
    metalnessMap: textures.stuccoMetalnessMap,
    metalness: 0.72,
    envMapIntensity: 0.45,
  })
  const sideStuccoMat = new THREE.MeshStandardMaterial({
    map: roomTextures.sideWallColorMap,
    normalMap: roomTextures.sideWallNormalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: roomTextures.sideWallRoughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.3,
  })
  const trimStuccoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbd0b8'),
    normalMap: textures.stuccoNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.25,
  })
  const tileMat = new THREE.MeshPhysicalMaterial({
    map: textures.dadoColorMap,
    normalMap: textures.dadoNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.dadoRoughnessMap,
    roughness: 1.0,
    aoMap: textures.dadoAoMap,
    aoMapIntensity: 0.75,
    metalness: 0.0,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.9,
  })
  // Repeating tiled dado material for left, right & rear walls (clean & low draw-call)
  const sideDadoColor = textures.dadoColorMap.clone()
  sideDadoColor.needsUpdate = true
  sideDadoColor.repeat.set(7.5, 2.6)
  const sideDadoNormal = textures.dadoNormalMap.clone()
  sideDadoNormal.needsUpdate = true
  sideDadoNormal.repeat.set(7.5, 2.6)
  const sideDadoRough = textures.dadoRoughnessMap.clone()
  sideDadoRough.needsUpdate = true
  sideDadoRough.repeat.set(7.5, 2.6)
  const sideDadoMat = new THREE.MeshPhysicalMaterial({
    map: sideDadoColor,
    normalMap: sideDadoNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: sideDadoRough,
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.82,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.75,
  })

  const groutBackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#807566'),
    roughness: 0.95,
    metalness: 0.0,
  })
  // Clean honed ivory limestone / marble mounting plaque for the European wall socket
  const socketPlaqueMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eae1cc'),
    roughness: 0.24,
    metalness: 0.0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.75,
  })
  const socketPlaqueTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9f8046'),
    metalness: 0.92,
    roughness: 0.32,
    envMapIntensity: 1.2,
  })
  const floorMat = new THREE.MeshStandardMaterial({
    map: roomTextures.floorColorMap,
    roughnessMap: roomTextures.floorRoughnessMap,
    normalMap: roomTextures.floorNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.35,
  })
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: roomTextures.ceilingColorMap,
    roughnessMap: roomTextures.ceilingRoughnessMap,
    normalMap: roomTextures.ceilingNormalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.85,
    metalness: 0.12,
    envMapIntensity: 0.4,
  })
  const cedarBeamMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#342117'),
    roughness: 0.68,
    metalness: 0.04,
    envMapIntensity: 0.3,
  })

  materials.push(
    stuccoMat,
    sideStuccoMat,
    trimStuccoMat,
    tileMat,
    sideDadoMat,
    groutBackMat,
    socketPlaqueMat,
    socketPlaqueTrimMat,
    floorMat,
    ceilingMat,
    cedarBeamMat
  )

  const roomW = SIDE_WALL_X * 2 // 2.90 m
  const roomD = FRONT_WALL_Z - WALL_Z // 3.00 m
  const roomCenterZ = (WALL_Z + FRONT_WALL_Z) * 0.5 // +1.15 m

  // =========================================================================
  // 1. HERO BACK WALL (z = -0.35 m): POINTED ARCH NICHE, SHAMSEH & MUQARNAS
  // =========================================================================
  const wallOuter = new THREE.Shape()
  wallOuter.moveTo(-SIDE_WALL_X, 0.28)
  wallOuter.lineTo(SIDE_WALL_X, 0.28)
  wallOuter.lineTo(SIDE_WALL_X, 1.38)
  wallOuter.lineTo(-SIDE_WALL_X, 1.38)
  wallOuter.closePath()

  const archCurvePts = samplePointedArchPoints(0.35, 0.66, 0.95, 22)
  const archHole = new THREE.Path()
  archHole.moveTo(-0.35, 0.28)
  for (let i = 0; i < archCurvePts.length; i++) {
    archHole.lineTo(archCurvePts[i].x, archCurvePts[i].y)
  }
  archHole.lineTo(0.35, 0.28)
  archHole.closePath()
  wallOuter.holes.push(archHole)

  const mainWallGeo = new THREE.ShapeGeometry(wallOuter, 24)
  mainWallGeo.translate(0, 0, WALL_Z)
  applyWallStuccoUVs(mainWallGeo)
  geometries.push(mainWallGeo)

  const mainWallMesh = new THREE.Mesh(mainWallGeo, stuccoMat)
  mainWallMesh.name = 'stucco-main-wall'
  mainWallMesh.receiveShadow = true
  group.add(mainWallMesh)

  // Recessed arch niche back wall (68 mm deep -> z = -0.418)
  const nicheDepth = 0.068
  const nicheShape = new THREE.Shape()
  nicheShape.moveTo(-0.356, 0.275)
  for (let i = 0; i < archCurvePts.length; i++) {
    nicheShape.lineTo(archCurvePts[i].x * 1.015, archCurvePts[i].y + 0.004)
  }
  nicheShape.lineTo(0.356, 0.275)
  nicheShape.closePath()

  const nicheBackGeo = new THREE.ShapeGeometry(nicheShape, 24)
  nicheBackGeo.translate(0, 0, WALL_Z - nicheDepth)
  applyWallStuccoUVs(nicheBackGeo)
  geometries.push(nicheBackGeo)

  const nicheBackMesh = new THREE.Mesh(nicheBackGeo, stuccoMat)
  nicheBackMesh.name = 'arch-niche-back'
  nicheBackMesh.receiveShadow = true
  group.add(nicheBackMesh)

  // Merged 3D architectural relief: arch soffit, arch torus moulding, dado cap rails around all 4 walls,
  // 3-tier muqarnas cornice on back wall, and stepped crown cornices on side/rear walls!
  const archTrimParts: THREE.BufferGeometry[] = []

  const fullArchOutline: THREE.Vector2[] = [
    new THREE.Vector2(-0.35, 0.28),
    ...archCurvePts,
    new THREE.Vector2(0.35, 0.28),
  ]
  {
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    for (let i = 0; i < fullArchOutline.length; i++) {
      const pt = fullArchOutline[i]
      const u = i / (fullArchOutline.length - 1)
      positions.push(pt.x, pt.y, WALL_Z)
      uvs.push(u, 1)
      positions.push(pt.x, pt.y, WALL_Z - nicheDepth)
      uvs.push(u, 0)
    }
    for (let i = 0; i < fullArchOutline.length - 1; i++) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, c, b, b, c, d)
    }
    const soffitGeo = new THREE.BufferGeometry()
    soffitGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    soffitGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    soffitGeo.setIndex(indices)
    soffitGeo.computeVertexNormals()
    archTrimParts.push(soffitGeo)
  }

  const arch3D = fullArchOutline.map((p) => new THREE.Vector3(p.x, p.y, WALL_Z + 0.008))
  archTrimParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch3D), 76, 0.012, 10, false))

  const sillGeo = new THREE.BoxGeometry(0.74, 0.018, nicheDepth + 0.022)
  sillGeo.translate(0, 0.28, WALL_Z - nicheDepth * 0.5 + 0.008)
  archTrimParts.push(sillGeo)

  // Dado cap rails & skirting baseboards wrapping cleanly around ALL 4 walls!
  const backRail = new THREE.BoxGeometry(roomW, 0.022, 0.018)
  backRail.translate(0, 0.282, WALL_Z + 0.008)
  archTrimParts.push(backRail)

  const frontRail = new THREE.BoxGeometry(roomW, 0.022, 0.018)
  frontRail.translate(0, 0.282, FRONT_WALL_Z - 0.008)
  archTrimParts.push(frontRail)

  for (const side of [-1, 1]) {
    const sideRail = new THREE.BoxGeometry(0.018, 0.022, roomD)
    sideRail.translate(side * (SIDE_WALL_X - 0.008), 0.282, roomCenterZ)
    archTrimParts.push(sideRail)

    // Floor skirting plinth on left & right walls
    const sideSkirt = new THREE.BoxGeometry(0.022, 0.07, roomD)
    sideSkirt.translate(side * (SIDE_WALL_X - 0.010), FLOOR_Y + 0.035, roomCenterZ)
    archTrimParts.push(sideSkirt)

    // Stepped crown cornice on left & right walls matching back wall muqarnas height
    for (let t = 0; t < 3; t++) {
      const zOut = 0.018 + t * 0.020
      const step = new THREE.BoxGeometry(zOut, 0.055, roomD)
      step.translate(side * (SIDE_WALL_X - zOut * 0.5), 1.13 + t * 0.06, roomCenterZ)
      archTrimParts.push(step)
    }

    // Subtle carved ribs framing vertical girih panels on back wall
    const cx = side < 0 ? -0.595 : 0.595
    for (const dx of [-0.105, 0.105]) {
      const st = new THREE.BoxGeometry(0.012, 0.76, 0.008)
      st.translate(cx + dx, 0.69, WALL_Z + 0.004)
      archTrimParts.push(st)
    }
  }

  // Skirting plinth & stepped crown cornice on front/rear wall (z = FRONT_WALL_Z)
  const backSkirt = new THREE.BoxGeometry(roomW, 0.07, 0.022)
  backSkirt.translate(0, FLOOR_Y + 0.035, WALL_Z + 0.01)
  archTrimParts.push(backSkirt)

  const frontSkirt = new THREE.BoxGeometry(roomW, 0.07, 0.022)
  frontSkirt.translate(0, FLOOR_Y + 0.035, FRONT_WALL_Z - 0.01)
  archTrimParts.push(frontSkirt)

  for (let t = 0; t < 3; t++) {
    const zOut = 0.018 + t * 0.020
    const step = new THREE.BoxGeometry(roomW, 0.055, zOut)
    step.translate(0, 1.13 + t * 0.06, FRONT_WALL_Z - zOut * 0.5)
    archTrimParts.push(step)
  }

  // Three-tier 3D Muqarnas stalactite cornice along back wall top edge (y = 1.09 .. 1.29 m)
  const tiers = [
    { y0: 1.09, h: 0.055, zOut: 0.016, count: 32, shift: 0.0 },
    { y0: 1.145, h: 0.062, zOut: 0.036, count: 32, shift: 0.5 },
    { y0: 1.207, h: 0.065, zOut: 0.058, count: 32, shift: 0.0 },
  ]
  const corniceSpan = 2.88
  for (const tier of tiers) {
    const cellW = corniceSpan / tier.count
    const ledge = new THREE.BoxGeometry(corniceSpan, 0.012, tier.zOut)
    ledge.translate(0, tier.y0 + tier.h, WALL_Z + tier.zOut * 0.5)
    archTrimParts.push(ledge)

    for (let i = 0; i < tier.count; i++) {
      const cx = -corniceSpan * 0.5 + (i + 0.5 + tier.shift) * cellW
      if (Math.abs(cx) > corniceSpan * 0.5) continue
      const prism = new THREE.CylinderGeometry(cellW * 0.46, cellW * 0.16, tier.h, 5, 1)
      prism.scale(1.0, 1.0, (tier.zOut * 0.85) / (cellW * 0.46))
      prism.rotateY(Math.PI / 5)
      prism.translate(cx, tier.y0 + tier.h * 0.5, WALL_Z + tier.zOut * 0.46)
      archTrimParts.push(prism)
    }
  }
  const topCrown = new THREE.BoxGeometry(roomW, 0.034, 0.070)
  topCrown.translate(0, 1.29, WALL_Z + 0.034)
  archTrimParts.push(topCrown)

  const trimNonIdx = archTrimParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedArchTrim = mergeGeometries(trimNonIdx, false)!
  for (const g of archTrimParts) g.dispose()
  for (const g of trimNonIdx) g.dispose()
  mergedArchTrim.computeVertexNormals()
  geometries.push(mergedArchTrim)

  const archTrimMesh = new THREE.Mesh(mergedArchTrim, trimStuccoMat)
  archTrimMesh.name = 'arch-moulding-and-muqarnas'
  archTrimMesh.castShadow = true
  archTrimMesh.receiveShadow = true
  group.add(archTrimMesh)

  // =========================================================================
  // 2. LOWER DADO ON BACK WALL + CLEAN DEDICATED IVORY STONE SOCKET BAY
  // =========================================================================
  const dadoBackGeo = new THREE.PlaneGeometry(roomW + 0.02, 0.28 - FLOOR_Y)
  dadoBackGeo.translate(0, (0.28 + FLOOR_Y) * 0.5, WALL_Z - 0.002)
  geometries.push(dadoBackGeo)
  const dadoBackMesh = new THREE.Mesh(dadoBackGeo, groutBackMat)
  dadoBackMesh.name = 'dado-grout-backing'
  dadoBackMesh.receiveShadow = true
  group.add(dadoBackMesh)

  // Clean honed ivory limestone architectural socket plaque around (0.42, 0.14) so the wall socket
  // sits on a calm, refined frame instead of cluttered busy glazed tiles!
  const plaqueGeo = new THREE.BoxGeometry(0.146, 0.146, 0.009)
  plaqueGeo.translate(SOCKET_POS.x, SOCKET_POS.y, WALL_Z + 0.0045)
  geometries.push(plaqueGeo)
  const plaqueMesh = new THREE.Mesh(plaqueGeo, socketPlaqueMat)
  plaqueMesh.name = 'clean-socket-stone-plaque'
  plaqueMesh.castShadow = true
  plaqueMesh.receiveShadow = true
  group.add(plaqueMesh)

  // Slender aged-brass border moulding framing the clean ivory stone socket plaque
  const frameBars: THREE.BufferGeometry[] = []
  const pw = 0.152
  const barT = 0.0045
  const barD = 0.011
  const topBar = new THREE.BoxGeometry(pw, barT, barD)
  topBar.translate(SOCKET_POS.x, SOCKET_POS.y + pw * 0.5, WALL_Z + barD * 0.5)
  const botBar = new THREE.BoxGeometry(pw, barT, barD)
  botBar.translate(SOCKET_POS.x, SOCKET_POS.y - pw * 0.5, WALL_Z + barD * 0.5)
  const leftBar = new THREE.BoxGeometry(barT, pw, barD)
  leftBar.translate(SOCKET_POS.x - pw * 0.5, SOCKET_POS.y, WALL_Z + barD * 0.5)
  const rightBar = new THREE.BoxGeometry(barT, pw, barD)
  rightBar.translate(SOCKET_POS.x + pw * 0.5, SOCKET_POS.y, WALL_Z + barD * 0.5)
  frameBars.push(topBar, botBar, leftBar, rightBar)
  const fbNonIdx = frameBars.map((g) => (g.index ? g.toNonIndexed() : g))
  const plaqueFrameGeo = mergeGeometries(fbNonIdx, false)!
  for (const g of frameBars) g.dispose()
  for (const g of fbNonIdx) g.dispose()
  geometries.push(plaqueFrameGeo)
  const plaqueFrameMesh = new THREE.Mesh(plaqueFrameGeo, socketPlaqueTrimMat)
  plaqueFrameMesh.castShadow = true
  plaqueFrameMesh.receiveShadow = true
  group.add(plaqueFrameMesh)

  // Instanced individual micro-tilted Haft-Rang glazed tiles across the back dado
  // (cleanly omitting tiles inside the 14.6 cm ivory marble socket bay!)
  const cols = 30
  const rows = 10
  const tilePitch = 0.095
  const tileFace = 0.0925
  const tileDepth = 0.006

  const singleTileGeo = new THREE.BoxGeometry(tileFace, tileFace, tileDepth)
  const tileUv = singleTileGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < tileUv.count; i++) {
    tileUv.setXY(i, tileUv.getX(i) * 0.25, tileUv.getY(i) * 0.25)
  }
  singleTileGeo.setAttribute('uv2', tileUv.clone())
  geometries.push(singleTileGeo)

  const tileCoords: Array<{ x: number; y: number }> = []
  for (let r = 0; r < rows; r++) {
    const ty = 0.272 - (r + 0.5) * tilePitch
    if (ty < FLOOR_Y + 0.04) continue
    for (let c = 0; c < cols; c++) {
      const tx = -((cols - 1) * 0.5) * tilePitch + c * tilePitch
      // Clean cutout around the ivory stone socket surround!
      if (Math.abs(tx - SOCKET_POS.x) < 0.115 && Math.abs(ty - SOCKET_POS.y) < 0.115) {
        continue
      }
      tileCoords.push({ x: tx, y: ty })
    }
  }

  const tilesInst = new THREE.InstancedMesh(singleTileGeo, tileMat, tileCoords.length)
  tilesInst.name = 'haft-rang-glazed-tiles'
  tilesInst.castShadow = true
  tilesInst.receiveShadow = true

  const rng = createRng(77412)
  const dummy = new THREE.Object3D()
  const tint = new THREE.Color()
  for (let i = 0; i < tileCoords.length; i++) {
    const { x: tx, y: ty } = tileCoords[i]
    const zJitter = (rng() - 0.5) * 0.0011
    dummy.position.set(tx, ty, WALL_Z + tileDepth * 0.5 + zJitter)
    dummy.rotation.set(
      (rng() - 0.5) * 0.016,
      (rng() - 0.5) * 0.016,
      (rng() - 0.5) * 0.004
    )
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    tilesInst.setMatrixAt(i, dummy.matrix)

    const val = 0.91 + rng() * 0.16
    tint.setRGB(val * (0.98 + rng() * 0.04), val * (0.98 + rng() * 0.04), val)
    tilesInst.setColorAt(i, tint)
  }
  tilesInst.instanceMatrix.needsUpdate = true
  if (tilesInst.instanceColor) tilesInst.instanceColor.needsUpdate = true
  group.add(tilesInst)

  // =========================================================================
  // 3. LEFT, RIGHT & REAR SAFAVID WALLS (Full 360° Room Enclosure!)
  // =========================================================================
  const upperH = CEILING_Y - 0.28 // 1.04 m
  const upperCenterY = 0.28 + upperH * 0.5
  const dadoH = 0.28 - FLOOR_Y // 1.02 m
  const dadoCenterY = FLOOR_Y + dadoH * 0.5

  const upperWallParts: THREE.BufferGeometry[] = []
  const dadoWallParts: THREE.BufferGeometry[] = []

  // Left wall (x = -SIDE_WALL_X, facing +X)
  const leftUpper = new THREE.PlaneGeometry(roomD, upperH)
  leftUpper.rotateY(Math.PI / 2)
  leftUpper.translate(-SIDE_WALL_X, upperCenterY, roomCenterZ)
  upperWallParts.push(leftUpper)

  const leftDado = new THREE.PlaneGeometry(roomD, dadoH)
  leftDado.rotateY(Math.PI / 2)
  leftDado.translate(-SIDE_WALL_X, dadoCenterY, roomCenterZ)
  dadoWallParts.push(leftDado)

  // Right wall (x = +SIDE_WALL_X, facing -X)
  const rightUpper = new THREE.PlaneGeometry(roomD, upperH)
  rightUpper.rotateY(-Math.PI / 2)
  rightUpper.translate(SIDE_WALL_X, upperCenterY, roomCenterZ)
  upperWallParts.push(rightUpper)

  const rightDado = new THREE.PlaneGeometry(roomD, dadoH)
  rightDado.rotateY(-Math.PI / 2)
  rightDado.translate(SIDE_WALL_X, dadoCenterY, roomCenterZ)
  dadoWallParts.push(rightDado)

  // Rear wall behind camera (z = +FRONT_WALL_Z, facing -Z)
  const rearUpper = new THREE.PlaneGeometry(roomW, upperH)
  rearUpper.rotateY(Math.PI)
  rearUpper.translate(0, upperCenterY, FRONT_WALL_Z)
  upperWallParts.push(rearUpper)

  const rearDado = new THREE.PlaneGeometry(roomW, dadoH)
  rearDado.rotateY(Math.PI)
  rearDado.translate(0, dadoCenterY, FRONT_WALL_Z)
  dadoWallParts.push(rearDado)

  const mergedSideUpper = mergeGeometries(upperWallParts, false)!
  const mergedSideDado = mergeGeometries(dadoWallParts, false)!
  for (const g of [...upperWallParts, ...dadoWallParts]) g.dispose()
  geometries.push(mergedSideUpper, mergedSideDado)

  const sideUpperMesh = new THREE.Mesh(mergedSideUpper, sideStuccoMat)
  sideUpperMesh.name = 'side-and-rear-stucco-walls'
  sideUpperMesh.receiveShadow = true
  group.add(sideUpperMesh)

  const sideDadoMesh = new THREE.Mesh(mergedSideDado, sideDadoMat)
  sideDadoMesh.name = 'side-and-rear-glazed-dado'
  sideDadoMesh.receiveShadow = true
  group.add(sideDadoMesh)

  // =========================================================================
  // 4. TRAVERTINE STONE & WOVEN ISFAHAN PERSIAN CARPET FLOOR (y = -0.74 m)
  // =========================================================================
  const floorGeo = new THREE.PlaneGeometry(roomW + 0.04, roomD + 0.04)
  floorGeo.rotateX(-Math.PI / 2)
  floorGeo.translate(0, FLOOR_Y, roomCenterZ)
  geometries.push(floorGeo)

  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  floorMesh.name = 'persian-carpet-stone-floor'
  floorMesh.receiveShadow = true
  group.add(floorMesh)

  // =========================================================================
  // 5. COFFERED SAFAVID CEDARWOOD & GILDED GIRIH CEILING / ROOF (y = 1.32 m)
  // =========================================================================
  const ceilingGeo = new THREE.PlaneGeometry(roomW + 0.04, roomD + 0.04)
  ceilingGeo.rotateX(Math.PI / 2) // Faces downward (-Y) into room
  ceilingGeo.translate(0, CEILING_Y, roomCenterZ)
  geometries.push(ceilingGeo)

  const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat)
  ceilingMesh.name = 'coffered-persian-ceiling'
  ceilingMesh.receiveShadow = true
  group.add(ceilingMesh)

  // Real 3D carved cedarwood coffer ceiling beams & central octagonal dome tray
  const beamParts: THREE.BufferGeometry[] = []
  for (const bx of [-0.95, 0.95]) {
    const b = new THREE.BoxGeometry(0.065, 0.052, roomD)
    b.translate(bx, CEILING_Y - 0.024, roomCenterZ)
    beamParts.push(b)
  }
  for (const bz of [0.35, 1.95]) {
    const b = new THREE.BoxGeometry(roomW, 0.052, 0.065)
    b.translate(0, CEILING_Y - 0.024, bz)
    beamParts.push(b)
  }
  // Octagonal gilded-rim ceiling coffer ring framing the central dome above the lamp
  const domeRim = new THREE.TorusGeometry(0.62, 0.028, 8, 8)
  domeRim.rotateX(Math.PI / 2)
  domeRim.rotateY(Math.PI / 8)
  domeRim.translate(0, CEILING_Y - 0.02, roomCenterZ)
  beamParts.push(domeRim)

  const bNonIdx = beamParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedBeams = mergeGeometries(bNonIdx, false)!
  for (const g of beamParts) g.dispose()
  for (const g of bNonIdx) g.dispose()
  geometries.push(mergedBeams)

  const beamsMesh = new THREE.Mesh(mergedBeams, cedarBeamMat)
  beamsMesh.name = 'cedar-ceiling-beams'
  beamsMesh.receiveShadow = true
  group.add(beamsMesh)

  return {
    group,
    dispose: () => {
      sideDadoColor.dispose()
      sideDadoNormal.dispose()
      sideDadoRough.dispose()
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
