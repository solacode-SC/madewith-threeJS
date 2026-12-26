import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Builds a single sculpted curved lotus petal for the knop at y = 0.18 m.
 */
function buildLotusPetalGeometry(
  length: number,
  width: number,
  outwardTilt: number,
  baseRadius: number,
  baseY: number,
  angleY: number
): THREE.BufferGeometry {
  const segsU = 8
  const segsV = 10
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV // 0 base -> 1 pointed tip
    // Graceful spoon-like lotus petal width & outward cup curvature
    const halfW = Math.sin(Math.pow(v, 0.72) * Math.PI) * width * 0.5
    const radialReach = Math.sin(v * Math.PI * 0.78) * outwardTilt
    const localY = v * length

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU
      const s = (u - 0.5) * 2 // -1..1
      const cup = (1 - s * s) * 0.0032 * Math.sin(v * Math.PI)
      const r = baseRadius + radialReach + cup
      const x = s * halfW
      const z = r
      const y = baseY + localY

      // Rotate around Y by angleY
      const ca = Math.cos(angleY)
      const sa = Math.sin(angleY)
      positions.push(x * ca + z * sa, y, -x * sa + z * ca)
      uvs.push(u, v)
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu
      const b = a + 1
      const c = (iv + 1) * (segsU + 1) + iu
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds the turned bronze stem (0.050 to 0.400 m, radius 0.009 to 0.028 m)
 * with authentic architectural coves, beads, fillets, and a sculpted two-tier lotus knop at y = 0.18 m,
 * plus the brass/bronze socket & double-bow harp (0.400 to 0.450 m, reaching shade spider at 0.578 m).
 */
export function createStemAndSocketAssembly(bronzeMat: THREE.MeshStandardMaterial): {
  stemGroup: THREE.Group
  socketGroup: THREE.Group
  dispose: () => void
} {
  // --- 1. TURNED STEM + LOTUS KNOP (0.050 .. 0.400 m) ---
  const stemGroup = new THREE.Group()
  stemGroup.name = 'bronze-stem'

  const stemProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.023, 0.050),
    new THREE.Vector2(0.026, 0.055), // Lower torus bead
    new THREE.Vector2(0.022, 0.062),
    new THREE.Vector2(0.0145, 0.072), // Cove inward
    new THREE.Vector2(0.012, 0.088),
    new THREE.Vector2(0.014, 0.095), // Ring fillet
    new THREE.Vector2(0.0115, 0.102),
    new THREE.Vector2(0.011, 0.145),
    new THREE.Vector2(0.015, 0.156), // Approach to lotus knop
    new THREE.Vector2(0.021, 0.165),
    new THREE.Vector2(0.028, 0.178), // Lotus knop widest waist at y = 0.18
    new THREE.Vector2(0.027, 0.186),
    new THREE.Vector2(0.020, 0.197),
    new THREE.Vector2(0.014, 0.206), // Upper collar bead above knop
    new THREE.Vector2(0.0165, 0.212),
    new THREE.Vector2(0.0115, 0.218),
    new THREE.Vector2(0.0095, 0.260), // Graceful slender upper shaft (min r ~0.009 m)
    new THREE.Vector2(0.0092, 0.315),
    new THREE.Vector2(0.0125, 0.330), // Baluster neck bead
    new THREE.Vector2(0.010, 0.340),
    new THREE.Vector2(0.011, 0.372),
    new THREE.Vector2(0.016, 0.386), // Flared capital meeting socket
    new THREE.Vector2(0.019, 0.394),
    new THREE.Vector2(0.0165, 0.400),
  ]

  const stemParts: THREE.BufferGeometry[] = []
  stemParts.push(new THREE.LatheGeometry(stemProfile, 56))

  // Two rings of 8 curved lotus petals embracing the knop around y = 0.18 m
  // Lower upturned ring (8 petals) + upper slightly staggered inner ring (8 petals)
  for (let i = 0; i < 8; i++) {
    const aLower = (i / 8) * Math.PI * 2
    stemParts.push(buildLotusPetalGeometry(0.032, 0.016, 0.0105, 0.021, 0.160, aLower))

    const aUpper = ((i + 0.5) / 8) * Math.PI * 2
    stemParts.push(buildLotusPetalGeometry(0.026, 0.0135, 0.0078, 0.019, 0.174, aUpper))
  }

  const stemNonIdx = stemParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const stemMerged = mergeGeometries(stemNonIdx, false)
  for (const g of stemParts) g.dispose()
  for (const g of stemNonIdx) g.dispose()
  if (!stemMerged) throw new Error('Failed to merge stem geometry')
  stemMerged.computeVertexNormals()

  const stemMesh = new THREE.Mesh(stemMerged, bronzeMat)
  stemMesh.name = 'turned-bronze-stem'
  stemMesh.castShadow = true
  stemMesh.receiveShadow = true
  stemGroup.add(stemMesh)

  // --- 2. SOCKET & HARP ASSEMBLY (0.400 .. 0.450 m + harp bows to shade crown 0.578 m) ---
  const socketGroup = new THREE.Group()
  socketGroup.name = 'socket-and-harp'

  const socketParts: THREE.BufferGeometry[] = []

  // Turned antique brass/bronze lamp socket shell (0.400 to 0.448 m, r = 0.018 m)
  const socketProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0165, 0.400),
    new THREE.Vector2(0.0205, 0.405), // Harp saddle flange
    new THREE.Vector2(0.0185, 0.411),
    new THREE.Vector2(0.0180, 0.436),
    new THREE.Vector2(0.0195, 0.440), // Knurled rim bead
    new THREE.Vector2(0.0172, 0.446),
    new THREE.Vector2(0.0155, 0.450),
  ]
  socketParts.push(new THREE.LatheGeometry(socketProfile, 40))

  // Pull-chain bell nozzle protruding on front-right (+X, +Z quadrant) of socket
  const nozzle = new THREE.CylinderGeometry(0.0026, 0.0038, 0.014, 12)
  nozzle.rotateZ(-Math.PI * 0.42)
  nozzle.rotateY(-Math.PI * 0.25)
  nozzle.translate(0.017, 0.420, 0.017)
  socketParts.push(nozzle)

  // Classic antique lamp harp (two arched bronze wires rising around the bulb to the finial post at y = 0.580 m)
  for (const side of [-1, 1]) {
    const bowPts = [
      new THREE.Vector3(side * 0.019, 0.406, 0),
      new THREE.Vector3(side * 0.056, 0.432, 0),
      new THREE.Vector3(side * 0.062, 0.492, 0),
      new THREE.Vector3(side * 0.044, 0.556, 0),
      new THREE.Vector3(side * 0.008, 0.578, 0),
    ]
    const bowCurve = new THREE.CatmullRomCurve3(bowPts)
    socketParts.push(new THREE.TubeGeometry(bowCurve, 32, 0.0022, 8, false))
  }

  // Harp crown bridge & threaded finial stud at top of harp (y = 0.578..0.586 m)
  const crownStud = new THREE.CylinderGeometry(0.0045, 0.006, 0.012, 16)
  crownStud.translate(0, 0.580, 0)
  socketParts.push(crownStud)

  const socketNonIdx = socketParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const socketMerged = mergeGeometries(socketNonIdx, false)
  for (const g of socketParts) g.dispose()
  for (const g of socketNonIdx) g.dispose()
  if (!socketMerged) throw new Error('Failed to merge socket/harp geometry')
  socketMerged.computeVertexNormals()

  const socketMesh = new THREE.Mesh(socketMerged, bronzeMat)
  socketMesh.name = 'socket-harp-mesh'
  socketMesh.castShadow = true
  socketMesh.receiveShadow = true
  socketGroup.add(socketMesh)

  return {
    stemGroup,
    socketGroup,
    dispose: () => {
      stemMerged.dispose()
      socketMerged.dispose()
    },
  }
}
