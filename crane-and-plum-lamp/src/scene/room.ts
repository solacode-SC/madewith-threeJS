import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { WINDOW_Y_MAX, WINDOW_Y_MIN, WINDOW_Z_MAX, WINDOW_Z_MIN } from '../art/lattice'
import { RoomTextureSuite } from '../textures/roomTextures'

export const ROOM_HALF = 1.80 // 3.6 m wide × 3.6 m deep
export const ROOM_HEIGHT = 2.80 // 2.8 m high
export const DADO_HEIGHT = 0.72

/**
 * Builds the fully enclosed 3.6 × 3.6 × 2.8 m room (floor y = 0):
 * - Dark timber plank floor with varied grain & soft satin reflection
 * - Woven wool rug with cloud-scroll border
 * - Four warm mineral plaster walls (with true geometric cutout on left wall for the ice-crack lattice window)
 * - Carved rosewood dado wainscoting, skirting baseboards, dado cap rails, and 4 corner posts
 */
export function createChineseRoom(
  roomTex: RoomTextureSuite,
  rosewoodMat: THREE.MeshPhysicalMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'chinese-lamp-room'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  // --- 1. DARK TIMBER PLANK FLOOR (y = 0.000 m) ---
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: roomTex.floorColorMap,
    roughnessMap: roomTex.floorRoughnessMap,
    normalMap: roomTex.floorNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 1.0,
    metalness: 0.04,
    clearcoat: 0.32,
    clearcoatRoughness: 0.36,
  })
  mats.push(floorMat)
  const floorGeo = new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2)
  floorGeo.rotateX(-Math.PI / 2)
  geos.push(floorGeo)
  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  floorMesh.name = 'timber-plank-floor'
  floorMesh.receiveShadow = true
  group.add(floorMesh)

  // --- 2. WOVEN CHINESE WOOL RUG WITH CLOUD-SCROLL BORDER (y = 0.004 m) ---
  const rugMat = new THREE.MeshPhysicalMaterial({
    map: roomTex.rugColorMap,
    roughnessMap: roomTex.rugRoughnessMap,
    normalMap: roomTex.rugNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#c8bea8'),
  })
  mats.push(rugMat)
  const rugGeo = new THREE.BoxGeometry(2.16, 0.007, 1.66)
  rugGeo.translate(0, 0.0035, -0.22)
  geos.push(rugGeo)
  const rugMesh = new THREE.Mesh(rugGeo, rugMat)
  rugMesh.name = 'cloud-scroll-wool-rug'
  rugMesh.receiveShadow = true
  group.add(rugMesh)

  // --- 3. WARM MINERAL PLASTER UPPER WALLS (y = 0.72 .. 2.80 m) ---
  const plasterMat = new THREE.MeshStandardMaterial({
    map: roomTex.plasterColorMap,
    normalMap: roomTex.plasterNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.90,
    metalness: 0.0,
  })
  mats.push(plasterMat)

  const upperH = ROOM_HEIGHT - DADO_HEIGHT
  const upperMidY = DADO_HEIGHT + upperH * 0.5
  const wallSpan = ROOM_HALF * 2

  // Back wall (-Z), Front wall (+Z), Right wall (+X)
  const backWall = new THREE.PlaneGeometry(wallSpan, upperH)
  backWall.translate(0, upperMidY, -ROOM_HALF)
  geos.push(backWall)
  const backMesh = new THREE.Mesh(backWall, plasterMat)
  backMesh.receiveShadow = true
  group.add(backMesh)

  const frontWall = new THREE.PlaneGeometry(wallSpan, upperH)
  frontWall.rotateY(Math.PI)
  frontWall.translate(0, upperMidY, ROOM_HALF)
  geos.push(frontWall)
  const frontMesh = new THREE.Mesh(frontWall, plasterMat)
  frontMesh.receiveShadow = true
  group.add(frontMesh)

  const rightWall = new THREE.PlaneGeometry(wallSpan, upperH)
  rightWall.rotateY(-Math.PI / 2)
  rightWall.translate(ROOM_HALF, upperMidY, 0)
  geos.push(rightWall)
  const rightMesh = new THREE.Mesh(rightWall, plasterMat)
  rightMesh.receiveShadow = true
  group.add(rightMesh)

  // Left wall (-X, facing +X) built with true rectangular window opening for moonlight!
  // Local shape coords: X maps to -Z after rotateY(+PI/2), wait:
  // For Plane rotated +PI/2 around Y: local (+x, +y, 0) -> world (0, +y, -x).
  // So local x = -worldZ! Therefore world Z in [WINDOW_Z_MIN, WINDOW_Z_MAX] -> local x in [-WINDOW_Z_MAX, -WINDOW_Z_MIN].
  const leftShape = new THREE.Shape()
  leftShape.moveTo(-ROOM_HALF, DADO_HEIGHT)
  leftShape.lineTo(ROOM_HALF, DADO_HEIGHT)
  leftShape.lineTo(ROOM_HALF, ROOM_HEIGHT)
  leftShape.lineTo(-ROOM_HALF, ROOM_HEIGHT)
  leftShape.closePath()

  const winHole = new THREE.Path()
  const hx0 = -WINDOW_Z_MAX
  const hx1 = -WINDOW_Z_MIN
  winHole.moveTo(hx0, WINDOW_Y_MIN)
  winHole.lineTo(hx1, WINDOW_Y_MIN)
  winHole.lineTo(hx1, WINDOW_Y_MAX)
  winHole.lineTo(hx0, WINDOW_Y_MAX)
  winHole.closePath()
  leftShape.holes.push(winHole)

  const leftWallGeo = new THREE.ShapeGeometry(leftShape, 1)
  // Normalize UVs cleanly to match wall tiling (0..1 across 3.6m × 2.08m)
  const lPos = leftWallGeo.attributes.position as THREE.BufferAttribute
  const lUv = leftWallGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < lPos.count; i++) {
    lUv.setXY(
      i,
      (lPos.getX(i) + ROOM_HALF) / wallSpan,
      (lPos.getY(i) - DADO_HEIGHT) / upperH
    )
  }
  lUv.needsUpdate = true
  leftWallGeo.rotateY(Math.PI / 2)
  leftWallGeo.translate(-ROOM_HALF, 0, 0)
  geos.push(leftWallGeo)
  const leftMesh = new THREE.Mesh(leftWallGeo, plasterMat)
  leftMesh.receiveShadow = true
  leftMesh.castShadow = true // Casts clean window aperture shadow from exterior moonlight!
  group.add(leftMesh)

  // --- 4. CARVED ROSEWOOD DADO WAINSCOTING (y = 0 .. 0.72 m on all 4 walls) ---
  const dadoMat = new THREE.MeshPhysicalMaterial({
    map: roomTex.dadoColorMap,
    normalMap: roomTex.dadoNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
  })
  mats.push(dadoMat)

  const dadoParts: THREE.BufferGeometry[] = []
  const dBack = new THREE.PlaneGeometry(wallSpan, DADO_HEIGHT)
  dBack.translate(0, DADO_HEIGHT * 0.5, -ROOM_HALF + 0.004)
  dadoParts.push(dBack)

  const dFront = new THREE.PlaneGeometry(wallSpan, DADO_HEIGHT)
  dFront.rotateY(Math.PI)
  dFront.translate(0, DADO_HEIGHT * 0.5, ROOM_HALF - 0.004)
  dadoParts.push(dFront)

  const dRight = new THREE.PlaneGeometry(wallSpan, DADO_HEIGHT)
  dRight.rotateY(-Math.PI / 2)
  dRight.translate(ROOM_HALF - 0.004, DADO_HEIGHT * 0.5, 0)
  dadoParts.push(dRight)

  const dLeft = new THREE.PlaneGeometry(wallSpan, DADO_HEIGHT)
  dLeft.rotateY(Math.PI / 2)
  dLeft.translate(-ROOM_HALF + 0.004, DADO_HEIGHT * 0.5, 0)
  dadoParts.push(dLeft)

  const dNonIdx = dadoParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedDado = mergeGeometries(dNonIdx, false)!
  for (const g of dadoParts) g.dispose()
  for (const g of dNonIdx) g.dispose()
  geos.push(mergedDado)
  const dadoMesh = new THREE.Mesh(mergedDado, dadoMat)
  dadoMesh.receiveShadow = true
  group.add(dadoMesh)

  // --- 5. ARCHITECTURAL ROSEWOOD TRIM: SKIRTING, DADO RAILS & 4 CORNER POSTS (1 draw call) ---
  const trimParts: THREE.BufferGeometry[] = []

  // Skirting baseboards (0.095 m tall, 0.022 m proud) & Dado cap rails (y = 0.725 m, 0.035 m tall)
  for (const side of [-1, 1]) {
    // Along X (back & front walls)
    const skX = new THREE.BoxGeometry(wallSpan, 0.095, 0.024)
    skX.translate(0, 0.0475, side * (ROOM_HALF - 0.012))
    trimParts.push(skX)

    const capX = new THREE.BoxGeometry(wallSpan, 0.036, 0.034)
    capX.translate(0, DADO_HEIGHT + 0.004, side * (ROOM_HALF - 0.017))
    trimParts.push(capX)

    // Along Z (left & right walls)
    const skZ = new THREE.BoxGeometry(0.024, 0.095, wallSpan)
    skZ.translate(side * (ROOM_HALF - 0.012), 0.0475, 0)
    trimParts.push(skZ)

    const capZ = new THREE.BoxGeometry(0.034, 0.036, wallSpan)
    capZ.translate(side * (ROOM_HALF - 0.017), DADO_HEIGHT + 0.004, 0)
    trimParts.push(capZ)
  }

  // Four solid rosewood structural corner posts (0.095 × 2.80 × 0.095 m) eliminating all corner seams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.BoxGeometry(0.095, ROOM_HEIGHT, 0.095)
      post.translate(sx * (ROOM_HALF - 0.0475), ROOM_HEIGHT * 0.5, sz * (ROOM_HALF - 0.0475))
      trimParts.push(post)
    }
  }

  const tNonIdx = trimParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedTrim = mergeGeometries(tNonIdx, false)!
  for (const g of trimParts) g.dispose()
  for (const g of tNonIdx) g.dispose()
  mergedTrim.computeVertexNormals()
  geos.push(mergedTrim)

  const trimMesh = new THREE.Mesh(mergedTrim, rosewoodMat)
  trimMesh.castShadow = true
  trimMesh.receiveShadow = true
  group.add(trimMesh)

  return {
    group,
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
