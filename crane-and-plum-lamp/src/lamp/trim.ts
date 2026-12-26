import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craneShadeRadius, craneShadeY } from './shade'

function buildBandGeometry(
  t0: number,
  t1: number,
  radialOffset: number,
  radialSegs = 128,
  heightSegs = 4
): THREE.BufferGeometry {
  const cols = radialSegs + 1
  const rows = heightSegs + 1
  const positions = new Float32Array(cols * rows * 3)
  const uvs = new Float32Array(cols * rows * 2)
  const indices: number[] = []

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / heightSegs
    const t = THREE.MathUtils.lerp(t0, t1, v)
    const bulge = Math.sin(v * Math.PI) * 0.0005
    const r = craneShadeRadius(t) + radialOffset + bulge
    const y = craneShadeY(t)
    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs
      const th = u * Math.PI * 2
      const idx = iy * cols + ix
      positions[idx * 3] = Math.cos(th) * r
      positions[idx * 3 + 1] = y
      positions[idx * 3 + 2] = Math.sin(th) * r
      uvs[idx * 2] = u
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
  return geo
}

/**
 * Builds the flat celadon silk braids at hem & crown edges + narrow gold key-fret band above hem.
 */
export function createShadeTrimAssembly(
  celadonBraidMat: THREE.MeshPhysicalMaterial,
  goldKeyFretMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'shade-trim'

  // Flat celadon silk braids at hem (t = 0.00..0.045 ≈ 11 mm) and top crown (t = 0.955..1.00 ≈ 11 mm)
  const hemBraid = buildBandGeometry(0.0, 0.045, 0.0012, 128, 4)
  const topBraid = buildBandGeometry(0.955, 1.0, 0.0012, 128, 4)
  const bNonIdx = [hemBraid.toNonIndexed(), topBraid.toNonIndexed()]
  const braidGeo = mergeGeometries(bNonIdx, false)!
  hemBraid.dispose()
  topBraid.dispose()
  for (const g of bNonIdx) g.dispose()
  const braidMesh = new THREE.Mesh(braidGeo, celadonBraidMat)
  braidMesh.castShadow = true
  group.add(braidMesh)

  // Narrow gold Chinese key-fret (huiwen) band just above the hem braid (t = 0.046..0.112 ≈ 16 mm)
  const fretGeo = buildBandGeometry(0.046, 0.112, 0.0011, 128, 4)
  const fretMesh = new THREE.Mesh(fretGeo, goldKeyFretMat)
  fretMesh.castShadow = true
  group.add(fretMesh)

  return {
    group,
    dispose: () => {
      braidGeo.dispose()
      fretGeo.dispose()
    },
  }
}
