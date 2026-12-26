import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { evaluateShadePoint } from './shade'

/**
 * Builds a shallow, slightly raised 3D ribbon swept along the shade surface between t0 and t1
 * (used for the 12 mm woven silver braid at hem and crown, and the 25 mm openwork lace band).
 */
function buildShadeRibbonGeometry(
  t0: number,
  t1: number,
  radialOffset: number,
  radialSegs: number,
  heightSegs: number,
  uRepeat: number,
  crownBulge = 0.0009
): THREE.BufferGeometry {
  const cols = radialSegs + 1
  const rows = heightSegs + 1
  const positions = new Float32Array(cols * rows * 3)
  const uvs = new Float32Array(cols * rows * 2)
  const indices: number[] = []
  const p = new THREE.Vector3()

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / heightSegs
    const t = THREE.MathUtils.lerp(t0, t1, v)
    // Gentle pillowy braid cross-section so the trim reads as real 3D textile thickness
    const bulge = Math.sin(v * Math.PI) * crownBulge

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs
      const theta = u * Math.PI * 2
      evaluateShadePoint(theta, t, radialOffset + bulge, true, p)

      const idx = iy * cols + ix
      positions[idx * 3] = p.x
      positions[idx * 3 + 1] = p.y
      positions[idx * 3 + 2] = p.z
      uvs[idx * 2] = u * uRepeat
      uvs[idx * 2 + 1] = v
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

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  // Seamless normals across wrap seam
  const norm = geo.attributes.normal as THREE.BufferAttribute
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
  return geo
}

/**
 * Builds 6 narrow twisted cords (two intertwined helical tubes per rib!) over the 6 shade valleys.
 */
function buildTwistedRibCordsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const strandRadius = 0.00115
  const helixRadius = 0.00105
  const twists = 22
  const samples = 88
  const p = new THREE.Vector3()
  const nextP = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const radialOut = new THREE.Vector3()
  const sideAxis = new THREE.Vector3()

  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3
    const cosT = Math.cos(theta)
    const sinT = Math.sin(theta)

    for (const strandPhase of [0, Math.PI]) {
      const pts: THREE.Vector3[] = []
      for (let i = 0; i <= samples; i++) {
        const t = i / samples
        evaluateShadePoint(theta, t, 0.0018, false, p)
        evaluateShadePoint(theta, Math.min(1, t + 0.01), 0.0018, false, nextP)
        tangent.subVectors(nextP, p).normalize()
        sideAxis.set(-sinT, 0, cosT).normalize()
        radialOut.crossVectors(sideAxis, tangent).normalize()

        const twistAngle = t * Math.PI * 2 * twists + strandPhase
        const pt = p
          .clone()
          .addScaledVector(sideAxis, Math.cos(twistAngle) * helixRadius)
          .addScaledVector(radialOut, Math.sin(twistAngle) * helixRadius * 0.7)
        pts.push(pt)
      }
      const curve = new THREE.CatmullRomCurve3(pts)
      parts.push(new THREE.TubeGeometry(curve, samples, strandRadius, 6, false))
    }
  }

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(nonIdx, false)
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  if (!merged) throw new Error('Failed to merge twisted rib cords')
  merged.computeVertexNormals()
  return merged
}

/**
 * Creates the antique silver trim assembly:
 * - 12 mm woven silver braid along scalloped hem & crown
 * - 6 narrow twisted two-ply cords over the valleys
 * - 25 mm openwork metallic lace band just above the hem (offset +1.3 mm from silk)
 */
export function createTrimAssembly(
  silverTrimMat: THREE.MeshStandardMaterial,
  silverCordMat: THREE.MeshStandardMaterial,
  laceMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'antique-silver-trim'

  // 12 mm woven silver braid at hem (t = 0.000 -> 0.055 ≈ 12 mm along slope) and crown (t = 0.935 -> 1.000)
  const hemBraidGeo = buildShadeRibbonGeometry(0.0, 0.056, 0.0016, 192, 6, 18, 0.0012)
  const crownBraidGeo = buildShadeRibbonGeometry(0.935, 1.0, 0.0015, 128, 6, 6, 0.0011)
  const braidNonIdx = [hemBraidGeo.toNonIndexed(), crownBraidGeo.toNonIndexed()]
  const mergedBraidGeo = mergeGeometries(braidNonIdx, false)!
  hemBraidGeo.dispose()
  crownBraidGeo.dispose()
  for (const g of braidNonIdx) g.dispose()

  const braidMesh = new THREE.Mesh(mergedBraidGeo, silverTrimMat)
  braidMesh.name = 'woven-silver-braids'
  braidMesh.castShadow = true
  braidMesh.receiveShadow = true
  group.add(braidMesh)

  // Six narrow double-helical twisted cords over the ribs
  const cordsGeo = buildTwistedRibCordsGeometry()
  const cordsMesh = new THREE.Mesh(cordsGeo, silverCordMat)
  cordsMesh.name = 'twisted-rib-cords'
  cordsMesh.castShadow = true
  cordsMesh.receiveShadow = true
  group.add(cordsMesh)

  // 25 mm openwork metallic lace band just above hem braid (t = 0.048 -> 0.168 ≈ 25 mm)
  // Offset +1.3 mm from silk so zero z-fighting and warm light shines through filigree holes!
  const laceGeo = buildShadeRibbonGeometry(0.048, 0.168, 0.00135, 192, 8, 6, 0.0002)
  const laceMesh = new THREE.Mesh(laceGeo, laceMat)
  laceMesh.name = 'openwork-metallic-lace'
  laceMesh.castShadow = true
  laceMesh.receiveShadow = true
  group.add(laceMesh)

  return {
    group,
    dispose: () => {
      mergedBraidGeo.dispose()
      cordsGeo.dispose()
      laceGeo.dispose()
    },
  }
}
