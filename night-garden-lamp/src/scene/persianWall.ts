import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '../textures/random'
import type { PersianWallTextures } from '../textures/persianWall'

export const WALL_Z = -0.35
export const TABLE_BACK_Z = -0.312
export const SOCKET_POS = new THREE.Vector3(0.42, 0.14, WALL_Z)

/**
 * Evaluates a classic Safavid four-centred pointed arch profile:
 * width = 0.70 m (x in [-0.35, +0.35]), springing at y = 0.66 m, apex at y = 0.95 m.
 */
function samplePointedArchPoints(halfWidth = 0.35, springY = 0.66, apexY = 0.95, segsPerSide = 22): THREE.Vector2[] {
  const pts: THREE.Vector2[] = []
  // Left rising curve (-halfWidth, springY) -> (0, apexY)
  const cLeft = new THREE.CubicBezierCurve(
    new THREE.Vector2(-halfWidth, springY),
    new THREE.Vector2(-halfWidth, springY + (apexY - springY) * 0.62),
    new THREE.Vector2(-halfWidth * 0.4, springY + (apexY - springY) * 0.86),
    new THREE.Vector2(0, apexY)
  )
  // Right descending curve (0, apexY) -> (+halfWidth, springY)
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

/**
 * Assigns planar UV2 + world-aligned stucco UV1 on geometry spanning x ∈ [-1.45, +1.45], y ∈ [0.28, 1.38]
 * so every carved moulding, spandrel, and recessed niche aligns seamlessly with the 2K stucco maps!
 */
function applyWallStuccoUVs(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uvs = new Float32Array(pos.count * 2)
  const minX = -1.45
  const maxX = 1.45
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
 * Builds the 3D Safavid reception-room Persian wall at z = -0.35 m:
 * - Lower dado (y <= 0.28) with individually micro-tilted glossy Haft-Rang glazed tiles over recessed grout
 * - Main carved ivory stucco (gach-bori) wall with real recessed 0.70 m pointed Persian arch niche (apex y = 0.95)
 * - Swept 3D pointed arch mouldings & dado cap rail
 * - Real 3D three-tier corbelled Muqarnas stalactite cornice along the top edge (y = 1.12..1.28)
 */
export function createPersianWallAssembly(textures: PersianWallTextures): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'persian-safavid-wall'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []

  // --- MATERIALS ---
  // 1. Matte carved ivory stucco (gach-bori) with AO dust in carved recesses & sparing worn gold
  const stuccoMat = new THREE.MeshStandardMaterial({
    map: textures.stuccoColorMap,
    normalMap: textures.stuccoNormalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.stuccoRoughnessMap,
    roughness: 1.0,
    aoMap: textures.stuccoAoMap,
    aoMapIntensity: 0.9,
    metalnessMap: textures.stuccoMetalnessMap,
    metalness: 0.72, // Only nonzero where worn gold leaf is painted in metalnessMap
    envMapIntensity: 0.45,
  })
  materials.push(stuccoMat)

  // 2. Plain warm ivory carved stucco trim for real 3D arch mouldings & muqarnas facets
  const trimStuccoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbd0b8'),
    normalMap: textures.stuccoNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.25,
  })
  materials.push(trimStuccoMat)

  // 3. Glossy Haft-Rang glazed ceramic tiles (roughness ~0.12 + clearcoat!)
  const tileMat = new THREE.MeshPhysicalMaterial({
    map: textures.dadoColorMap,
    normalMap: textures.dadoNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.dadoRoughnessMap,
    roughness: 1.0, // Driven by roughnessMap (~0.12 on glaze, ~0.88 on grout seams)
    aoMap: textures.dadoAoMap,
    aoMapIntensity: 0.75,
    metalness: 0.0,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.9,
  })
  materials.push(tileMat)

  // 4. Matte recessed plaster grout backing behind dado tiles
  const groutBackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#807566'),
    roughness: 0.95,
    metalness: 0.0,
  })
  materials.push(groutBackMat)

  // --- 1. MAIN WALL WITH REAL CUTOUT FOR POINTED PERSIAN ARCH NICHE (0.70 m wide, apex y = 0.95) ---
  const wallOuter = new THREE.Shape()
  wallOuter.moveTo(-1.45, 0.28)
  wallOuter.lineTo(1.45, 0.28)
  wallOuter.lineTo(1.45, 1.38)
  wallOuter.lineTo(-1.45, 1.38)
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

  // --- 2. RECESSED ARCH NICHE BACK WALL (0.068 m deep -> z = WALL_Z - 0.068) & CURVED REVEAL SOFFIT ---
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

  // Real 3D extruded arch reveal jambs & soffit + projecting sculpted arch moulding (merged!)
  const archTrimParts: THREE.BufferGeometry[] = []

  // Build curved niche soffit reveal connecting z = WALL_Z back to z = WALL_Z - nicheDepth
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
      // Faces inward into the arch opening
      indices.push(a, c, b, b, c, d)
    }
    const soffitGeo = new THREE.BufferGeometry()
    soffitGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    soffitGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    soffitGeo.setIndex(indices)
    soffitGeo.computeVertexNormals()
    archTrimParts.push(soffitGeo)
  }

  // Projecting 3D torus-bead moulding tracing the pointed Persian arch (catches raking lamp light!)
  const arch3D = fullArchOutline.map((p) => new THREE.Vector3(p.x, p.y, WALL_Z + 0.008))
  const archTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch3D), 76, 0.012, 10, false)
  archTrimParts.push(archTube)

  // Recessed niche sill shelf at y = 0.28 m
  const sillGeo = new THREE.BoxGeometry(0.74, 0.018, nicheDepth + 0.022)
  sillGeo.translate(0, 0.28, WALL_Z - nicheDepth * 0.5 + 0.008)
  archTrimParts.push(sillGeo)

  // Dado moulded cap rail along y = 0.28 m separating glazed tiles from upper stucco
  const dadoRailGeo = new THREE.BoxGeometry(2.90, 0.022, 0.018)
  dadoRailGeo.translate(0, 0.282, WALL_Z + 0.008)
  archTrimParts.push(dadoRailGeo)

  // Subtle carved framing ribs around left/right vertical girih panels
  for (const side of [-1, 1]) {
    const cx = side < 0 ? -0.595 : 0.595
    for (const dx of [-0.105, 0.105]) {
      const st = new THREE.BoxGeometry(0.012, 0.76, 0.008)
      st.translate(cx + dx, 0.69, WALL_Z + 0.004)
      archTrimParts.push(st)
    }
  }

  // --- 3. SHALLOW 3D MUQARNAS CORNICE ALONG TOP EDGE (y = 1.09 .. 1.28 m) ---
  // Three progressively corbelled stalactite tiers with faceted prismatic honeycomb niches
  const tiers = [
    { y0: 1.09, h: 0.055, zOut: 0.016, count: 32, shift: 0.0 },
    { y0: 1.145, h: 0.062, zOut: 0.036, count: 32, shift: 0.5 },
    { y0: 1.207, h: 0.065, zOut: 0.058, count: 32, shift: 0.0 },
  ]
  const corniceSpan = 2.88
  for (const tier of tiers) {
    const cellW = corniceSpan / tier.count
    // Backing ledge under tier
    const ledge = new THREE.BoxGeometry(corniceSpan, 0.012, tier.zOut)
    ledge.translate(0, tier.y0 + tier.h, WALL_Z + tier.zOut * 0.5)
    archTrimParts.push(ledge)

    for (let i = 0; i < tier.count; i++) {
      const cx = -corniceSpan * 0.5 + (i + 0.5 + tier.shift) * cellW
      if (Math.abs(cx) > corniceSpan * 0.5) continue
      // Faceted pointed muqarnas prism bracket (narrow pointed foot widening to concave corbel cap)
      const prism = new THREE.CylinderGeometry(cellW * 0.46, cellW * 0.16, tier.h, 5, 1)
      prism.scale(1.0, 1.0, (tier.zOut * 0.85) / (cellW * 0.46))
      prism.rotateY(Math.PI / 5)
      prism.translate(cx, tier.y0 + tier.h * 0.5, WALL_Z + tier.zOut * 0.46)
      archTrimParts.push(prism)
    }
  }
  // Top crowning fascia cap above muqarnas
  const topCrown = new THREE.BoxGeometry(2.90, 0.034, 0.070)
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

  // --- 4. LOWER DADO (y <= 0.28 m): INSTANCED HAFT-RANG GLAZED TILES WITH PER-TILE TILT & TONE ---
  // Recessed matte plaster grout wall behind tiles
  const dadoBackGeo = new THREE.PlaneGeometry(2.92, 0.74)
  dadoBackGeo.translate(0, -0.09, WALL_Z - 0.002)
  geometries.push(dadoBackGeo)
  const dadoBackMesh = new THREE.Mesh(dadoBackGeo, groutBackMat)
  dadoBackMesh.name = 'dado-grout-backing'
  dadoBackMesh.receiveShadow = true
  group.add(dadoBackMesh)

  // Instanced individual glazed tiles spanning x ∈ [-1.42, +1.42], y ∈ [-0.14, 0.275]
  // Each tile is 0.094 × 0.094 m with 2.5 mm mortar joint, slight ±0.45° micro-tilt & subtle per-tile glaze tone!
  const cols = 30
  const rows = 4
  const tilePitch = 0.095
  const tileFace = 0.0925
  const tileDepth = 0.006

  // Single tile geometry mapped cleanly to one 1/4 × 1/4 girih repeat (exact seamless join across tiles!)
  const singleTileGeo = new THREE.BoxGeometry(tileFace, tileFace, tileDepth)
  const tileUv = singleTileGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < tileUv.count; i++) {
    tileUv.setXY(i, tileUv.getX(i) * 0.25, tileUv.getY(i) * 0.25)
  }
  singleTileGeo.setAttribute('uv2', tileUv.clone())
  geometries.push(singleTileGeo)

  const tileCount = cols * rows
  const tilesInst = new THREE.InstancedMesh(singleTileGeo, tileMat, tileCount)
  tilesInst.name = 'haft-rang-glazed-tiles'
  tilesInst.castShadow = true
  tilesInst.receiveShadow = true

  const rng = createRng(77412)
  const dummy = new THREE.Object3D()
  const tint = new THREE.Color()
  let idx = 0

  for (let r = 0; r < rows; r++) {
    const ty = 0.272 - (r + 0.5) * tilePitch
    for (let c = 0; c < cols; c++) {
      const tx = -((cols - 1) * 0.5) * tilePitch + c * tilePitch
      // Subtle hand-set artisan tilt (±0.5 deg) & depth offset (±0.5 mm) so grazing light glints differently per tile!
      const zJitter = (rng() - 0.5) * 0.0011
      dummy.position.set(tx, ty, WALL_Z + tileDepth * 0.5 + zJitter)
      dummy.rotation.set(
        (rng() - 0.5) * 0.016,
        (rng() - 0.5) * 0.016,
        (rng() - 0.5) * 0.004
      )
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      tilesInst.setMatrixAt(idx, dummy.matrix)

      // Subtle per-tile kiln colour/value modulation (muted antique hand-glazed character)
      const val = 0.91 + rng() * 0.16
      tint.setRGB(val * (0.98 + rng() * 0.04), val * (0.98 + rng() * 0.04), val)
      tilesInst.setColorAt(idx, tint)
      idx++
    }
  }
  tilesInst.instanceMatrix.needsUpdate = true
  if (tilesInst.instanceColor) tilesInst.instanceColor.needsUpdate = true
  group.add(tilesInst)

  // Extended matte surround frame far outside the 2.90 m ornamented section so wide orbits see a seamless room
  const wingWallGeo = new THREE.PlaneGeometry(5.2, 3.2)
  wingWallGeo.translate(0, 0.72, WALL_Z - 0.014)
  geometries.push(wingWallGeo)
  const wingWallMesh = new THREE.Mesh(wingWallGeo, groutBackMat)
  wingWallMesh.receiveShadow = true
  group.add(wingWallMesh)

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
