import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

interface LobeSpec {
  pos: [number, number, number]
  scale: [number, number, number]
  rot?: [number, number, number]
}

// Sculpted 3D canopy silhouette matching the reference tree:
// Twin rounded cloud domes on top, lush bulging right flank,
// layered scalloped ledges on the left, shadowed arch over the leaning trunk,
// and full 3D depth for 360° orbiting.
const CANOPY_LOBES: LobeSpec[] = [
  // Top twin domes (left-top & slightly higher right-top)
  { pos: [-0.38, 3.72, 0.04], scale: [1.15, 0.82, 0.95] },
  { pos: [0.82, 3.74, 0.06], scale: [1.18, 0.84, 0.98] },
  { pos: [0.22, 3.55, 0.25], scale: [0.95, 0.72, 0.85] },
  { pos: [0.25, 3.52, -0.35], scale: [1.12, 0.8, 0.92] },

  // Upper-left shoulder
  { pos: [-1.25, 3.32, 0.05], scale: [0.92, 0.74, 0.85] },
  { pos: [-1.62, 2.94, 0.08], scale: [0.76, 0.62, 0.76] },
  { pos: [-1.1, 3.12, -0.45], scale: [0.9, 0.72, 0.8] },
  { pos: [-1.1, 3.1, 0.52], scale: [0.85, 0.68, 0.75] },

  // Upper-right lush crown & slight characteristic outer notch
  { pos: [1.62, 3.24, 0.05], scale: [0.88, 0.72, 0.86] },
  { pos: [1.72, 2.74, 0.12], scale: [0.78, 0.62, 0.82] },
  { pos: [1.45, 3.05, -0.48], scale: [0.92, 0.72, 0.82] },
  { pos: [1.35, 3.02, 0.55], scale: [0.88, 0.68, 0.78] },

  // Mid-right full billow (widest bright cream section on the right)
  { pos: [1.85, 2.15, 0.16], scale: [0.94, 0.74, 0.88] },
  { pos: [1.35, 2.38, 0.42], scale: [1.05, 0.76, 0.85] },
  { pos: [1.42, 2.32, -0.46], scale: [1.02, 0.75, 0.86] },
  { pos: [0.65, 2.75, 0.48], scale: [1.08, 0.8, 0.86] },
  { pos: [0.65, 2.72, -0.52], scale: [1.05, 0.8, 0.88] },

  // Mid-center core volume
  { pos: [0.1, 2.85, 0.0], scale: [1.35, 0.92, 1.15] },
  { pos: [-0.25, 2.35, 0.45], scale: [0.98, 0.68, 0.82] },
  { pos: [-0.25, 2.35, -0.48], scale: [1.02, 0.7, 0.85] },
  { pos: [0.55, 2.08, 0.52], scale: [0.96, 0.64, 0.78] },
  { pos: [0.55, 2.08, -0.52], scale: [0.96, 0.64, 0.78] },

  // Left layered scalloped ledges (create the tiered dithered shadow lines on the left)
  { pos: [-1.82, 2.52, 0.15], scale: [0.78, 0.52, 0.74] },
  { pos: [-1.96, 2.02, 0.14], scale: [0.76, 0.5, 0.72] },
  { pos: [-1.42, 2.28, 0.46], scale: [0.82, 0.54, 0.72] },
  { pos: [-1.45, 2.24, -0.46], scale: [0.82, 0.54, 0.72] },
  { pos: [-0.88, 2.62, 0.48], scale: [0.88, 0.58, 0.74] },
  { pos: [-0.88, 2.62, -0.48], scale: [0.88, 0.58, 0.74] },

  // Lower-left & lower-right underside rim puffs (dithered checkerboard band)
  { pos: [-1.52, 1.66, 0.14], scale: [0.74, 0.46, 0.68] },
  { pos: [-0.96, 1.56, 0.34], scale: [0.72, 0.44, 0.66] },
  { pos: [-0.98, 1.58, -0.36], scale: [0.72, 0.44, 0.66] },
  { pos: [-0.4, 1.68, 0.48], scale: [0.68, 0.42, 0.62] },
  { pos: [-0.42, 1.68, -0.48], scale: [0.68, 0.42, 0.62] },

  { pos: [1.56, 1.68, 0.16], scale: [0.82, 0.48, 0.72] },
  { pos: [1.05, 1.58, 0.38], scale: [0.78, 0.46, 0.68] },
  { pos: [1.05, 1.58, -0.38], scale: [0.78, 0.46, 0.68] },
  { pos: [0.46, 1.72, 0.45], scale: [0.7, 0.44, 0.62] },
  { pos: [0.46, 1.72, -0.45], scale: [0.7, 0.44, 0.62] },

  // Front & back 3D depth lobes so side/rear orbits look lush and sculptural
  { pos: [0.15, 2.95, 0.95], scale: [1.05, 0.74, 0.68] },
  { pos: [0.15, 2.95, -0.98], scale: [1.08, 0.76, 0.72] },
  { pos: [-0.65, 2.38, 0.88], scale: [0.82, 0.56, 0.62] },
  { pos: [-0.65, 2.38, -0.9], scale: [0.84, 0.58, 0.64] },
  { pos: [0.95, 2.38, 0.88], scale: [0.86, 0.6, 0.64] },
  { pos: [0.95, 2.38, -0.9], scale: [0.88, 0.62, 0.66] },
  { pos: [0.2, 2.02, 0.96], scale: [0.86, 0.5, 0.58] },
  { pos: [0.2, 2.02, -0.96], scale: [0.86, 0.5, 0.58] },

  // Extra sculpted micro-foliage tufts for organic edge richness & depth
  { pos: [-1.88, 3.16, -0.18], scale: [0.46, 0.36, 0.44] },
  { pos: [-2.18, 2.32, -0.12], scale: [0.44, 0.32, 0.42] },
  { pos: [-1.85, 1.82, 0.42], scale: [0.46, 0.32, 0.42] },
  { pos: [2.12, 2.52, -0.18], scale: [0.52, 0.38, 0.48] },
  { pos: [2.15, 1.98, 0.35], scale: [0.48, 0.34, 0.44] },
  { pos: [1.85, 3.02, 0.44], scale: [0.48, 0.38, 0.44] },
  { pos: [0.22, 4.02, -0.12], scale: [0.56, 0.42, 0.52] },
  { pos: [1.18, 3.88, -0.22], scale: [0.54, 0.4, 0.5] },
  { pos: [-0.88, 3.68, 0.32], scale: [0.52, 0.38, 0.48] },
  { pos: [-1.12, 1.52, -0.64], scale: [0.46, 0.3, 0.42] },
  { pos: [1.26, 1.54, -0.62], scale: [0.48, 0.32, 0.44] },
  { pos: [0.12, 3.45, 1.12], scale: [0.58, 0.42, 0.46] },
  { pos: [0.18, 3.45, -1.14], scale: [0.58, 0.42, 0.46] },
]

function createTaperedBranchGeometry(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 20,
  radialSegments = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points)
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []

  const vertex = new THREE.Vector3()
  const normal = new THREE.Vector3()

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments
    const p = curve.getPointAt(u)
    // Smooth organic taper with slight root flare near u=0
    const flare = u < 0.18 ? Math.pow(1 - u / 0.18, 2) * radiusStart * 0.45 : 0
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.85)) + flare

    const N = frames.normals[i]
    const B = frames.binormals[i]

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2
      const sin = Math.sin(v)
      const cos = -Math.cos(v)

      normal.x = cos * N.x + sin * B.x
      normal.y = cos * N.y + sin * B.y
      normal.z = cos * N.z + sin * B.z
      normal.normalize()

      vertex.x = p.x + r * normal.x
      vertex.y = p.y + r * normal.y
      vertex.z = p.z + r * normal.z

      positions.push(vertex.x, vertex.y, vertex.z)
      normals.push(normal.x, normal.y, normal.z)
    }
  }

  const stride = radialSegments + 1
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setIndex(indices)
  return geo
}

function createOrganicLobeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 3)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    // Gentle organic billow bumps so silhouettes aren't sterile spheres
    const bump =
      1.0 +
      0.065 * Math.sin(v.x * 3.1 + v.y * 2.4) +
      0.05 * Math.cos(v.y * 3.7 - v.z * 2.9) +
      0.04 * Math.sin(v.z * 4.2 + v.x * 2.1)
    v.multiplyScalar(bump)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

interface StarlitTreeProps {
  windEnabled: boolean
}

export function StarlitTree({ windEnabled }: StarlitTreeProps) {
  const canopyMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const trunkMatRef = useRef<THREE.ShaderMaterial | null>(null)

  const { lobeGeo, branchGeos, canopyMat, trunkMat } = useMemo(() => {
    const lobeGeometry = createOrganicLobeGeometry()

    // Iconic leaning trunk + spreading roots + visible under-canopy boughs
    const branches = [
      // Main curved leaning trunk (leans right as it climbs)
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(-0.08, -0.05, 0.0),
          new THREE.Vector3(0.06, 0.42, 0.02),
          new THREE.Vector3(0.32, 0.92, 0.03),
          new THREE.Vector3(0.55, 1.48, 0.02),
          new THREE.Vector3(0.42, 2.05, 0.0),
        ],
        0.34,
        0.13,
        22,
        12,
      ),
      // Flared left root
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(-0.02, 0.36, 0.02),
          new THREE.Vector3(-0.34, 0.14, 0.06),
          new THREE.Vector3(-0.76, -0.02, 0.08),
        ],
        0.22,
        0.05,
        12,
        8,
      ),
      // Flared right root
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.12, 0.34, 0.0),
          new THREE.Vector3(0.42, 0.12, 0.05),
          new THREE.Vector3(0.84, -0.02, 0.04),
        ],
        0.2,
        0.045,
        12,
        8,
      ),
      // Back-left & front-right stabilizing roots for 360° realism
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.0, 0.3, -0.04),
          new THREE.Vector3(-0.26, 0.1, -0.36),
          new THREE.Vector3(-0.52, -0.03, -0.62),
        ],
        0.18,
        0.04,
        10,
        8,
      ),
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.06, 0.28, 0.06),
          new THREE.Vector3(0.24, 0.1, 0.38),
          new THREE.Vector3(0.45, -0.03, 0.62),
        ],
        0.16,
        0.04,
        10,
        8,
      ),
      // Left under-canopy reaching bough (visible silhouette under left canopy)
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.26, 0.96, 0.02),
          new THREE.Vector3(-0.22, 1.18, 0.06),
          new THREE.Vector3(-0.85, 1.38, 0.08),
          new THREE.Vector3(-1.35, 1.62, 0.05),
        ],
        0.16,
        0.045,
        16,
        8,
      ),
      // Secondary lower-left twig
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(-0.28, 1.16, 0.06),
          new THREE.Vector3(-0.58, 1.38, -0.05),
          new THREE.Vector3(-0.82, 1.72, -0.1),
        ],
        0.09,
        0.03,
        10,
        7,
      ),
      // Right sweeping bough
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.44, 1.18, 0.02),
          new THREE.Vector3(0.95, 1.38, 0.06),
          new THREE.Vector3(1.42, 1.62, 0.08),
        ],
        0.16,
        0.05,
        14,
        8,
      ),
      // Front-arching & back-arching 3D boughs
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.4, 1.24, 0.04),
          new THREE.Vector3(0.32, 1.54, 0.48),
          new THREE.Vector3(0.18, 1.88, 0.82),
        ],
        0.12,
        0.04,
        12,
        7,
      ),
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.38, 1.24, -0.04),
          new THREE.Vector3(0.28, 1.56, -0.52),
          new THREE.Vector3(0.12, 1.92, -0.84),
        ],
        0.12,
        0.04,
        12,
        7,
      ),
      // Delicate secondary under-canopy twigs & exposed surface root tendrils
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.68, 1.26, 0.04),
          new THREE.Vector3(0.92, 1.18, 0.24),
          new THREE.Vector3(1.18, 1.24, 0.36),
        ],
        0.075,
        0.022,
        10,
        6,
      ),
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(-0.62, 1.28, 0.07),
          new THREE.Vector3(-0.98, 1.18, 0.26),
          new THREE.Vector3(-1.28, 1.25, 0.34),
        ],
        0.07,
        0.02,
        10,
        6,
      ),
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(-0.22, 0.22, 0.08),
          new THREE.Vector3(-0.65, 0.06, 0.32),
          new THREE.Vector3(-1.02, -0.04, 0.44),
        ],
        0.11,
        0.025,
        10,
        6,
      ),
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(0.26, 0.2, -0.06),
          new THREE.Vector3(0.68, 0.06, -0.28),
          new THREE.Vector3(1.06, -0.04, -0.4),
        ],
        0.11,
        0.025,
        10,
        6,
      ),
    ]

    const cMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      shadowFloor: 0.05,
      rimBoost: 0.12,
      windStrength: 1.0,
      aoBottom: 1.3,
      aoTop: 3.9,
      canopySculpt: true,
    })

    const tMat = createDitherSurfaceMaterial({
      baseLuminance: 0.98,
      shadowFloor: 0.14,
      rimBoost: 0.22,
      windStrength: 0.28,
      aoBottom: 0.0,
      aoTop: 1.6,
      canopySculpt: false,
    })

    return {
      lobeGeo: lobeGeometry,
      branchGeos: branches,
      canopyMat: cMat,
      trunkMat: tMat,
    }
  }, [])

  canopyMatRef.current = canopyMat
  trunkMatRef.current = trunkMat

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (canopyMatRef.current) {
      canopyMatRef.current.uniforms.uWindStrength.value = windEnabled ? 1.0 : 0.0
      if (windEnabled) {
        canopyMatRef.current.uniforms.uTime.value += dt
      }
    }
    if (trunkMatRef.current) {
      trunkMatRef.current.uniforms.uWindStrength.value = windEnabled ? 0.25 : 0.0
      if (windEnabled) {
        trunkMatRef.current.uniforms.uTime.value += dt
      }
    }
  })

  return (
    <group name="starlit-tree">
      {/* Trunk & organic boughs */}
      <group name="tree-trunk-group">
        {branchGeos.map((geo, idx) => (
          <mesh key={`branch-${idx}`} geometry={geo} material={trunkMat} />
        ))}
      </group>

      {/* Billowy 3D canopy */}
      <group name="tree-canopy-group">
        {CANOPY_LOBES.map((lobe, idx) => (
          <mesh
            key={`lobe-${idx}`}
            geometry={lobeGeo}
            material={canopyMat}
            position={lobe.pos}
            scale={lobe.scale}
            rotation={lobe.rot}
          />
        ))}
      </group>
    </group>
  )
}
