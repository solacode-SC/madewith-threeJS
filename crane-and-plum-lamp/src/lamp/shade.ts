import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const SHADE_HEM_Y = 0.42
export const SHADE_TOP_Y = 0.66

/**
 * Exact Crane and Plum shade radius equation (t in [0 hem, 1 top]):
 * r(t) = 0.185 - 0.060 * t - 0.012 * sin(PI * t)
 */
export function craneShadeRadius(t: number): number {
  return 0.185 - 0.06 * t - 0.012 * Math.sin(Math.PI * t)
}

export function craneShadeY(t: number): number {
  return SHADE_HEM_Y + (SHADE_TOP_Y - SHADE_HEM_Y) * t
}

/**
 * Builds:
 * 1. Round, level gently incurved silk shade (0.42 to 0.66 m) with seamless wrap normals
 * 2. Inner wire frame (top ring, hem ring, spider washer/spokes, 6 vertical ribs visible from below)
 * 3. Carved celadon jade disc (bi) finial with indigo silk decorative knot (0.66 to 0.72 m, r = 0.03 m)
 */
export function createShadeAndFinialAssembly(
  silkMat: THREE.MeshPhysicalMaterial,
  wireMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  jadeMat: THREE.MeshPhysicalMaterial,
  indigoKnotMat: THREE.MeshPhysicalMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'crane-plum-shade-and-finial'

  // --- 1. SILK SHADE (160 radial × 48 height segments, clean wrap seam normals) ---
  const radialSegs = 160
  const heightSegs = 48
  const cols = radialSegs + 1
  const rows = heightSegs + 1
  const positions = new Float32Array(cols * rows * 3)
  const uvs = new Float32Array(cols * rows * 2)
  const indices: number[] = []

  for (let iy = 0; iy < rows; iy++) {
    const t = iy / heightSegs
    const r = craneShadeRadius(t)
    const y = craneShadeY(t)
    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs
      const th = u * Math.PI * 2
      const idx = iy * cols + ix
      positions[idx * 3] = Math.cos(th) * r
      positions[idx * 3 + 1] = y
      positions[idx * 3 + 2] = Math.sin(th) * r
      uvs[idx * 2] = u
      uvs[idx * 2 + 1] = t
    }
  }
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * cols + ix
      const b = a + 1
      const c = (iy + 1) * cols + ix
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const shadeGeo = new THREE.BufferGeometry()
  shadeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  shadeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  shadeGeo.setIndex(indices)
  shadeGeo.computeVertexNormals()

  // Average normals seamlessly across u = 0 / 1 seam
  const norm = shadeGeo.attributes.normal as THREE.BufferAttribute
  for (let iy = 0; iy < rows; iy++) {
    const i0 = iy * cols
    const i1 = iy * cols + radialSegs
    const nx = norm.getX(i0) + norm.getX(i1)
    const ny = norm.getY(i0) + norm.getY(i1)
    const nz = norm.getZ(i0) + norm.getZ(i1)
    const len = Math.max(1e-6, Math.hypot(nx, ny, nz))
    norm.setXYZ(i0, nx / len, ny / len, nz / len)
    norm.setXYZ(i1, nx / len, ny / len, nz / len)
  }
  norm.needsUpdate = true

  const shadeMesh = new THREE.Mesh(shadeGeo, silkMat)
  shadeMesh.name = 'crane-plum-silk-shade'
  shadeMesh.castShadow = true
  shadeMesh.receiveShadow = true
  group.add(shadeMesh)

  // --- 2. INNER WIRE FRAME (visible from below) ---
  const wireParts: THREE.BufferGeometry[] = []
  const wR = 0.0014

  const hemRing = new THREE.TorusGeometry(craneShadeRadius(0) - 0.0022, wR, 8, 96)
  hemRing.rotateX(Math.PI / 2)
  hemRing.translate(0, SHADE_HEM_Y + 0.002, 0)
  wireParts.push(hemRing)

  const topRing = new THREE.TorusGeometry(craneShadeRadius(1) - 0.0022, wR, 8, 72)
  topRing.rotateX(Math.PI / 2)
  topRing.translate(0, SHADE_TOP_Y - 0.002, 0)
  wireParts.push(topRing)

  const spider = new THREE.TorusGeometry(0.009, 0.0022, 8, 24)
  spider.rotateX(Math.PI / 2)
  spider.translate(0, SHADE_TOP_Y - 0.002, 0)
  wireParts.push(spider)

  for (let k = 0; k < 6; k++) {
    const th = (k * Math.PI) / 3
    const ribPts: THREE.Vector3[] = []
    for (let s = 0; s <= 18; s++) {
      const t = s / 18
      const r = craneShadeRadius(t) - 0.0022
      ribPts.push(new THREE.Vector3(Math.cos(th) * r, craneShadeY(t), Math.sin(th) * r))
    }
    wireParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 24, wR, 6, false))

    // Radial crown spider spoke
    const spoke = new THREE.LineCurve3(
      new THREE.Vector3(Math.cos(th) * 0.009, SHADE_TOP_Y - 0.002, Math.sin(th) * 0.009),
      new THREE.Vector3(
        Math.cos(th) * (craneShadeRadius(1) - 0.0022),
        SHADE_TOP_Y - 0.002,
        Math.sin(th) * (craneShadeRadius(1) - 0.0022)
      )
    )
    wireParts.push(new THREE.TubeGeometry(spoke, 6, wR * 0.95, 6, false))
  }

  const wNonIdx = wireParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const wireGeo = mergeGeometries(wNonIdx, false)!
  for (const g of wireParts) g.dispose()
  for (const g of wNonIdx) g.dispose()
  wireGeo.computeVertexNormals()
  const wireMesh = new THREE.Mesh(wireGeo, wireMat)
  wireMesh.castShadow = true
  group.add(wireMesh)

  // --- 3. JADE BI-DISC FINIAL WITH INDIGO SILK KNOT (0.66 to 0.72 m, r = 0.03 m) ---
  // Turned brass finial stem mounting onto the harp stud (0.660..0.674 m)
  const stemProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.660),
    new THREE.Vector2(0.011, 0.660),
    new THREE.Vector2(0.012, 0.664),
    new THREE.Vector2(0.0065, 0.668),
    new THREE.Vector2(0.0085, 0.673),
    new THREE.Vector2(0.004, 0.676),
  ]
  const finialStemGeo = new THREE.LatheGeometry(stemProfile, 32)
  finialStemGeo.computeVertexNormals()
  const finialStemMesh = new THREE.Mesh(finialStemGeo, brassMat)
  finialStemMesh.castShadow = true
  group.add(finialStemMesh)

  // Carved Chinese Jade Bi-Disc standing vertically (centre y = 0.694 m, outer r = 0.025 m, inner hole r = 0.0085 m)
  const biShape = new THREE.Shape()
  biShape.absarc(0, 0, 0.0245, 0, Math.PI * 2, false)
  const biHole = new THREE.Path()
  biHole.absarc(0, 0, 0.0082, 0, Math.PI * 2, true)
  biShape.holes.push(biHole)
  const jadeGeo = new THREE.ExtrudeGeometry(biShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.002,
    bevelSegments: 3,
    curveSegments: 40,
  })
  jadeGeo.translate(0, 0.695, -0.003)
  jadeGeo.computeVertexNormals()
  const jadeMesh = new THREE.Mesh(jadeGeo, jadeMat)
  jadeMesh.name = 'jade-disc-finial'
  jadeMesh.castShadow = true
  group.add(jadeMesh)

  // Sculpted Indigo Silk Knot tied gracefully through the jade disc & crowning collar (0.672..0.720 m)
  const knotParts: THREE.BufferGeometry[] = []
  // Collar cord wrapping bottom of jade bi-disc
  const collarTorus = new THREE.TorusGeometry(0.0072, 0.0024, 10, 24)
  collarTorus.rotateX(Math.PI / 2)
  collarTorus.translate(0, 0.673, 0)
  knotParts.push(collarTorus)

  // Clover-leaf Chinese silk knot loop nestled at top & centre of the jade disc
  const knotCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.008, 0.715, 0.003),
      new THREE.Vector3(0.0, 0.720, 0.0),
      new THREE.Vector3(0.008, 0.715, -0.003),
      new THREE.Vector3(0.004, 0.706, 0.004),
      new THREE.Vector3(-0.004, 0.706, -0.004),
    ],
    true
  )
  knotParts.push(new THREE.TubeGeometry(knotCurve, 40, 0.0022, 8, true))
  // Short silk tie loop passing through central hole
  const holeLoop = new THREE.TorusGeometry(0.0055, 0.0018, 8, 20)
  holeLoop.rotateY(Math.PI / 2)
  holeLoop.translate(0, 0.702, 0)
  knotParts.push(holeLoop)

  const kNonIdx = knotParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const knotGeo = mergeGeometries(kNonIdx, false)!
  for (const g of knotParts) g.dispose()
  for (const g of kNonIdx) g.dispose()
  knotGeo.computeVertexNormals()
  const knotMesh = new THREE.Mesh(knotGeo, indigoKnotMat)
  knotMesh.castShadow = true
  group.add(knotMesh)

  return {
    group,
    dispose: () => {
      shadeGeo.dispose()
      wireGeo.dispose()
      finialStemGeo.dispose()
      jadeGeo.dispose()
      knotGeo.dispose()
    },
  }
}
