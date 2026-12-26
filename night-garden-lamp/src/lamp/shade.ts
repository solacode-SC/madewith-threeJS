import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { periodicNoise2D } from '../textures/random'

/**
 * Exact Night Garden six-lobed scalloped silk dome equations (units in metres).
 */
export function shadeProfile(t: number): number {
  return 0.055 + 0.135 * Math.pow(Math.cos((t * Math.PI) / 2), 0.75)
}

export function shadeLobe(theta: number, t: number): number {
  return 1 + 0.07 * (1 - 0.6 * t) * (Math.abs(Math.sin(3 * theta)) - 0.5)
}

export function shadeRadius(theta: number, t: number): number {
  return shadeProfile(t) * shadeLobe(theta, t)
}

export function shadeY(theta: number, t: number): number {
  return 0.38 + 0.2 * t - 0.02 * Math.abs(Math.sin(3 * theta)) * Math.pow(1 - t, 4)
}

/**
 * Evaluates a point on the silk dome surface with subtle micro-imperfection (<0.6 mm)
 * and slight realistic fabric tension sag between the six wire ribs.
 */
export function evaluateShadePoint(
  theta: number,
  t: number,
  radialOffset = 0,
  includeImperfection = true,
  target = new THREE.Vector3()
): THREE.Vector3 {
  let r = shadeRadius(theta, t) + radialOffset
  let y = shadeY(theta, t)

  if (includeImperfection) {
    const u = ((theta / (Math.PI * 2)) % 1 + 1) % 1
    // Slight inward tension sag between ribs (peak at mid-panel & mid-height)
    const sag = Math.abs(Math.sin(3 * theta)) * Math.sin(t * Math.PI) * 0.0018
    // Very fine hand-stretched silk micro-noise strictly under 0.6 mm (<= 0.00055 m)
    const micro = (periodicNoise2D(u * 18, t * 14, 18, 14, 712) - 0.5) * 0.0009
    r += micro - sag
    y += (periodicNoise2D(u * 12, t * 10, 12, 10, 913) - 0.5) * 0.0005
  }

  target.set(Math.cos(theta) * r, y, Math.sin(theta) * r)
  return target
}

/**
 * Builds the 6-lobed silk shade BufferGeometry (192 radial × 64 vertical segments),
 * clean seam-matched normals across θ = 0 / 2π, and clean UVs (u = θ / 2π, v = t).
 */
export function buildSilkShadeGeometry(radialSegs = 192, heightSegs = 64): THREE.BufferGeometry {
  const cols = radialSegs + 1
  const rows = heightSegs + 1
  const vertCount = cols * rows

  const positions = new Float32Array(vertCount * 3)
  const uvs = new Float32Array(vertCount * 2)
  const indices: number[] = []
  const p = new THREE.Vector3()

  for (let iy = 0; iy < rows; iy++) {
    const t = iy / heightSegs
    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs
      const theta = u * Math.PI * 2
      evaluateShadePoint(theta, t, 0, true, p)

      const idx = iy * cols + ix
      positions[idx * 3] = p.x
      positions[idx * 3 + 1] = p.y
      positions[idx * 3 + 2] = p.z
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
      // Outward-facing CCW winding (since +theta rotates from +X toward +Z, -Y around Y)
      indices.push(a, c, b)
      indices.push(b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  // Average normals seamlessly across the θ = 0 / 2π wrap column so no crease appears!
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
 * Builds the merged interior antique wire frame visible from below:
 * - Scalloped hem ring (t = 0)
 * - Crown ring (t = 1) + spider fitter ring & 6 spokes meeting the finial post
 * - Six structural vertical ribs nestled inside the valleys (θ = k * π / 3)
 */
export function buildWireFrameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const wireR = 0.00145

  // 1. Scalloped hem wire ring (t = 0, tucked 2 mm inside silk)
  const hemPts: THREE.Vector3[] = []
  const ringSamples = 144
  for (let i = 0; i < ringSamples; i++) {
    const theta = (i / ringSamples) * Math.PI * 2
    hemPts.push(evaluateShadePoint(theta, 0.005, -0.0022, false, new THREE.Vector3()))
  }
  const hemCurve = new THREE.CatmullRomCurve3(hemPts, true)
  parts.push(new THREE.TubeGeometry(hemCurve, 144, wireR, 8, true))

  // 2. Crown wire ring (t = 0.995)
  const crownPts: THREE.Vector3[] = []
  for (let i = 0; i < 72; i++) {
    const theta = (i / 72) * Math.PI * 2
    crownPts.push(evaluateShadePoint(theta, 0.992, -0.0018, false, new THREE.Vector3()))
  }
  const crownCurve = new THREE.CatmullRomCurve3(crownPts, true)
  parts.push(new THREE.TubeGeometry(crownCurve, 72, wireR * 1.05, 8, true))

  // 3. Central spider fitter washer at y = 0.578m (connects shade to harp top & finial)
  const spiderWasher = new THREE.TorusGeometry(0.009, 0.0024, 10, 24)
  spiderWasher.rotateX(Math.PI / 2)
  spiderWasher.translate(0, 0.578, 0)
  parts.push(spiderWasher)

  // 4. Six interior ribs along valleys θ = k * π/3 + six crown spider spokes
  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3
    const ribPts: THREE.Vector3[] = []
    for (let s = 0; s <= 24; s++) {
      const t = s / 24
      ribPts.push(evaluateShadePoint(theta, t, -0.0022, false, new THREE.Vector3()))
    }
    const ribCurve = new THREE.CatmullRomCurve3(ribPts, false)
    parts.push(new THREE.TubeGeometry(ribCurve, 28, wireR, 7, false))

    // Radial spider spoke from crown ring inward to central fitter washer
    const outerPt = evaluateShadePoint(theta, 0.992, -0.002, false, new THREE.Vector3())
    const innerPt = new THREE.Vector3(Math.cos(theta) * 0.009, 0.578, Math.sin(theta) * 0.009)
    const spokeCurve = new THREE.LineCurve3(innerPt, outerPt)
    parts.push(new THREE.TubeGeometry(spokeCurve, 6, wireR * 0.9, 6, false))
  }

  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(normalized, false)
  for (const g of parts) g.dispose()
  for (const g of normalized) g.dispose()
  if (!merged) {
    throw new Error('Failed to merge shade wireframe geometries')
  }
  merged.computeVertexNormals()
  return merged
}

export function createShadeAssembly(
  silkMat: THREE.MeshPhysicalMaterial,
  wireMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  silkMesh: THREE.Mesh
  wireMesh: THREE.Mesh
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'shade-assembly'

  const silkGeo = buildSilkShadeGeometry(192, 64)
  const silkMesh = new THREE.Mesh(silkGeo, silkMat)
  silkMesh.name = 'silk-shade'
  silkMesh.castShadow = true
  silkMesh.receiveShadow = true
  group.add(silkMesh)

  const wireGeo = buildWireFrameGeometry()
  const wireMesh = new THREE.Mesh(wireGeo, wireMat)
  wireMesh.name = 'shade-wire-frame'
  wireMesh.castShadow = true
  group.add(wireMesh)

  return {
    group,
    silkMesh,
    wireMesh,
    dispose: () => {
      silkGeo.dispose()
      wireGeo.dispose()
    },
  }
}
