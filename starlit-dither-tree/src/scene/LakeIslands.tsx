import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

function createBranchGeo(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 16,
  radialSegments = 8,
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
    const flare = u < 0.2 ? Math.pow(1 - u / 0.2, 2) * radiusStart * 0.4 : 0
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.85)) + flare
    const N = frames.normals[i]
    const B = frames.binormals[i]

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2
      const sin = Math.sin(v)
      const cos = -Math.cos(v)
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z,
      ).normalize()
      vertex.set(p.x + r * normal.x, p.y + r * normal.y, p.z + r * normal.z)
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

function createOrganicPuffGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const bump =
      1.0 +
      0.08 * Math.sin(v.x * 3.4 + v.y * 2.5) +
      0.06 * Math.cos(v.z * 3.8 - v.y * 2.7)
    v.multiplyScalar(bump)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

function createPineTierGeo(radius: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 11, 2)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    // Organic jagged evergreen branch skirt at the bottom rim
    if (v.y < height * 0.1) {
      const angle = Math.atan2(v.z, v.x)
      const flare = 1.0 + 0.14 * Math.sin(angle * 5.0 + radius * 3.0)
      v.x *= flare
      v.z *= flare
      v.y -= 0.08 * Math.cos(angle * 6.0)
    }
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

interface IslandBaseProps {
  rx: number
  rz: number
  height: number
  bankMat: THREE.ShaderMaterial
  rockMat: THREE.ShaderMaterial
  sharpMat: THREE.ShaderMaterial
  rocks: { pos: [number, number, number]; scale: [number, number, number] }[]
}

function IslandBase({
  rx,
  rz,
  height,
  bankMat,
  rockMat,
  sharpMat,
  rocks,
}: IslandBaseProps) {
  const rimGeo = useMemo(() => {
    const g = new THREE.TorusGeometry(1, 0.024, 6, 40)
    g.rotateX(Math.PI / 2)
    g.scale(rx * 0.96, 1, rz * 0.96)
    return g
  }, [rx, rz])

  return (
    <group>
      {/* Sculpted land mound rising out of the lake */}
      <mesh position={[0, -0.06, 0]} scale={[rx, height, rz]} material={bankMat}>
        <sphereGeometry args={[1, 22, 12]} />
      </mesh>
      {/* Secondary terrain ridge for natural landmass contour */}
      <mesh
        position={[rx * 0.22, -0.04, -rz * 0.14]}
        scale={[rx * 0.68, height * 1.15, rz * 0.62]}
        material={bankMat}
      >
        <sphereGeometry args={[1, 16, 10]} />
      </mesh>
      {/* Crisp 1-bit waterline rim */}
      <mesh position={[0, 0.02, 0]} geometry={rimGeo} material={sharpMat} />
      {/* Shoreline boulders */}
      {rocks.map((r, i) => (
        <mesh key={i} position={r.pos} scale={r.scale} material={rockMat}>
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  )
}

interface LakeIslandsProps {
  windEnabled: boolean
}

// Exported island footprints so LakeReflection can render lapping shoreline ripples around each
export const EXTRA_ISLANDS = [
  { name: 'willow', x: -6.4, z: -2.8, rx: 1.75, rz: 1.25 },
  { name: 'pine', x: 6.6, z: -2.0, rx: 1.55, rz: 1.18 },
  { name: 'bonsai', x: -2.4, z: -8.6, rx: 1.95, rz: 1.25 },
] as const

export function LakeIslands({ windEnabled }: LakeIslandsProps) {
  const foliageMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const vineMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const trunkMatRef = useRef<THREE.ShaderMaterial | null>(null)

  const {
    bankMat,
    rockMat,
    sharpMat,
    trunkMat,
    foliageMat,
    vineMat,
    puffGeo,
    willowBranches,
    willowVines,
    pineTiers,
    smallPineTiers,
    bonsaiBranches,
  } = useMemo(() => {
    const bMat = createDitherSurfaceMaterial({
      baseLuminance: 0.54,
      shadowFloor: 0.03,
      rimBoost: 0.16,
      windStrength: 0.0,
      aoBottom: -0.1,
      aoTop: 0.35,
    })

    const rMat = createDitherSurfaceMaterial({
      baseLuminance: 0.85,
      shadowFloor: 0.06,
      rimBoost: 0.22,
      windStrength: 0.0,
      aoBottom: -0.05,
      aoTop: 0.4,
    })

    const sMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    const tMat = createDitherSurfaceMaterial({
      baseLuminance: 0.96,
      shadowFloor: 0.12,
      rimBoost: 0.2,
      windStrength: 0.2,
      aoBottom: 0.0,
      aoTop: 2.0,
    })

    const fMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      shadowFloor: 0.07,
      rimBoost: 0.18,
      windStrength: 1.05,
      aoBottom: 0.8,
      aoTop: 4.0,
    })

    // Swaying weeping willow curtains
    const vMat = createDitherSurfaceMaterial({
      baseLuminance: 0.94,
      shadowFloor: 0.14,
      rimBoost: 0.18,
      windStrength: 2.2,
      aoBottom: 0.2,
      aoTop: 2.8,
    })

    const pGeo = createOrganicPuffGeo()

    // 1. Weeping Willow branches (left island)
    const wBranches = [
      createBranchGeo(
        [
          new THREE.Vector3(0.0, 0.0, 0.0),
          new THREE.Vector3(-0.18, 0.75, 0.05),
          new THREE.Vector3(-0.06, 1.55, 0.08),
          new THREE.Vector3(0.18, 2.25, 0.04),
        ],
        0.26,
        0.1,
      ),
      createBranchGeo(
        [
          new THREE.Vector3(-0.06, 1.48, 0.06),
          new THREE.Vector3(-0.68, 1.98, 0.12),
          new THREE.Vector3(-1.35, 1.85, 0.16),
        ],
        0.13,
        0.04,
      ),
      createBranchGeo(
        [
          new THREE.Vector3(0.1, 1.75, 0.04),
          new THREE.Vector3(0.75, 2.12, -0.08),
          new THREE.Vector3(1.38, 1.88, -0.14),
        ],
        0.13,
        0.04,
      ),
      createBranchGeo(
        [
          new THREE.Vector3(0.02, 1.72, 0.05),
          new THREE.Vector3(-0.1, 2.15, 0.65),
          new THREE.Vector3(-0.18, 1.92, 1.15),
        ],
        0.11,
        0.035,
      ),
      createBranchGeo(
        [
          new THREE.Vector3(0.02, 1.72, -0.02),
          new THREE.Vector3(0.12, 2.14, -0.68),
          new THREE.Vector3(0.18, 1.9, -1.12),
        ],
        0.11,
        0.035,
      ),
    ]

    // 22 draping weeping willow curtains hanging around the crown perimeter
    const wVines: { x: number; y: number; z: number; len: number }[] = []
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2
      const rad = 0.85 + (i % 3) * 0.28
      const len = 1.15 + ((i * 7) % 5) * 0.18
      wVines.push({
        x: Math.cos(a) * rad,
        y: 2.15 - (i % 2) * 0.16,
        z: Math.sin(a) * rad * 0.88,
        len,
      })
    }

    // 2. Layered Evergreen Pine tiers (right island)
    const pTiers = [
      { y: 1.15, geo: createPineTierGeo(1.18, 1.05) },
      { y: 1.75, geo: createPineTierGeo(1.0, 0.98) },
      { y: 2.32, geo: createPineTierGeo(0.82, 0.92) },
      { y: 2.86, geo: createPineTierGeo(0.64, 0.85) },
      { y: 3.36, geo: createPineTierGeo(0.45, 0.78) },
      { y: 3.82, geo: createPineTierGeo(0.26, 0.65) },
    ]

    const sPineTiers = [
      { y: 0.78, geo: createPineTierGeo(0.68, 0.68) },
      { y: 1.2, geo: createPineTierGeo(0.52, 0.62) },
      { y: 1.58, geo: createPineTierGeo(0.36, 0.56) },
      { y: 1.92, geo: createPineTierGeo(0.2, 0.48) },
    ]

    // 3. Wind-Swept Twisted Bonsai branches (far island)
    const bBranches = [
      createBranchGeo(
        [
          new THREE.Vector3(-0.55, 0.0, 0.0),
          new THREE.Vector3(-0.32, 0.55, 0.08),
          new THREE.Vector3(0.18, 0.95, 0.12),
          new THREE.Vector3(0.88, 1.22, 0.06),
          new THREE.Vector3(1.52, 1.48, 0.02),
        ],
        0.28,
        0.075,
        20,
        9,
      ),
      // Upper counter-branch
      createBranchGeo(
        [
          new THREE.Vector3(0.1, 0.92, 0.1),
          new THREE.Vector3(-0.22, 1.48, -0.06),
          new THREE.Vector3(-0.68, 1.88, -0.14),
        ],
        0.15,
        0.05,
        14,
        7,
      ),
      // Crown branch
      createBranchGeo(
        [
          new THREE.Vector3(0.58, 1.12, 0.08),
          new THREE.Vector3(0.42, 1.75, 0.02),
          new THREE.Vector3(0.68, 2.25, -0.05),
        ],
        0.14,
        0.045,
        14,
        7,
      ),
    ]

    return {
      bankMat: bMat,
      rockMat: rMat,
      sharpMat: sMat,
      trunkMat: tMat,
      foliageMat: fMat,
      vineMat: vMat,
      puffGeo: pGeo,
      willowBranches: wBranches,
      willowVines: wVines,
      pineTiers: pTiers,
      smallPineTiers: sPineTiers,
      bonsaiBranches: bBranches,
    }
  }, [])

  foliageMatRef.current = foliageMat
  vineMatRef.current = vineMat
  trunkMatRef.current = trunkMat

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (foliageMatRef.current) {
      foliageMatRef.current.uniforms.uWindStrength.value = windEnabled ? 1.05 : 0.0
      if (windEnabled) foliageMatRef.current.uniforms.uTime.value += dt
    }
    if (vineMatRef.current) {
      vineMatRef.current.uniforms.uWindStrength.value = windEnabled ? 2.2 : 0.0
      if (windEnabled) vineMatRef.current.uniforms.uTime.value += dt
    }
    if (trunkMatRef.current) {
      trunkMatRef.current.uniforms.uWindStrength.value = windEnabled ? 0.2 : 0.0
      if (windEnabled) trunkMatRef.current.uniforms.uTime.value += dt
    }
  })

  return (
    <group name="lake-islands">
      {/* ─── ISLAND 1: Weeping Willow Island (Mid-Left Lake) ─── */}
      <group position={[-6.4, 0, -2.8]} name="willow-island">
        <IslandBase
          rx={1.75}
          rz={1.25}
          height={0.28}
          bankMat={bankMat}
          rockMat={rockMat}
          sharpMat={sharpMat}
          rocks={[
            { pos: [-1.15, 0.06, 0.45], scale: [0.32, 0.16, 0.25] },
            { pos: [1.05, 0.05, 0.52], scale: [0.26, 0.14, 0.22] },
            { pos: [0.45, 0.08, -0.78], scale: [0.38, 0.2, 0.3] },
          ]}
        />
        {willowBranches.map((geo, i) => (
          <mesh key={`wb-${i}`} geometry={geo} material={trunkMat} />
        ))}
        {/* Soft domed willow crown */}
        <mesh position={[0.05, 2.45, 0]} scale={[1.38, 0.76, 1.22]} geometry={puffGeo} material={foliageMat} />
        <mesh position={[-0.78, 2.15, 0.12]} scale={[0.92, 0.58, 0.85]} geometry={puffGeo} material={foliageMat} />
        <mesh position={[0.88, 2.18, -0.08]} scale={[0.96, 0.6, 0.88]} geometry={puffGeo} material={foliageMat} />
        {/* Draping weeping willow vine curtains */}
        {willowVines.map((v, i) => (
          <mesh
            key={`wv-${i}`}
            position={[v.x, v.y - v.len * 0.5, v.z]}
            material={vineMat}
          >
            <boxGeometry args={[0.065, v.len, 0.065]} />
          </mesh>
        ))}
      </group>

      {/* ─── ISLAND 2: Tall Twin Pine Island (Mid-Right Lake) ─── */}
      <group position={[6.6, 0, -2.0]} name="pine-island">
        <IslandBase
          rx={1.55}
          rz={1.18}
          height={0.34}
          bankMat={bankMat}
          rockMat={rockMat}
          sharpMat={sharpMat}
          rocks={[
            { pos: [-0.95, 0.12, 0.35], scale: [0.42, 0.26, 0.32] },
            { pos: [0.85, 0.08, 0.52], scale: [0.28, 0.18, 0.24] },
            { pos: [0.15, 0.1, -0.75], scale: [0.36, 0.22, 0.28] },
          ]}
        />
        {/* Main Tall Evergreen Pine */}
        <group position={[-0.12, 0.12, -0.05]}>
          <mesh position={[0, 1.15, 0]} material={trunkMat}>
            <cylinderGeometry args={[0.08, 0.2, 2.3, 8]} />
          </mesh>
          {pineTiers.map((tier, i) => (
            <mesh key={`pt-${i}`} position={[0, tier.y, 0]} geometry={tier.geo} material={foliageMat} />
          ))}
        </group>
        {/* Smaller companion pine sapling */}
        <group position={[0.72, 0.08, 0.28]}>
          <mesh position={[0, 0.62, 0]} material={trunkMat}>
            <cylinderGeometry args={[0.05, 0.12, 1.25, 7]} />
          </mesh>
          {smallPineTiers.map((tier, i) => (
            <mesh key={`spt-${i}`} position={[0, tier.y, 0]} geometry={tier.geo} material={foliageMat} />
          ))}
        </group>
      </group>

      {/* ─── ISLAND 3: Wind-Swept Ancient Bonsai Island (Far Lake) ─── */}
      <group position={[-2.4, 0, -8.6]} name="bonsai-island">
        <IslandBase
          rx={1.95}
          rz={1.25}
          height={0.32}
          bankMat={bankMat}
          rockMat={rockMat}
          sharpMat={sharpMat}
          rocks={[
            { pos: [-1.25, 0.1, 0.28], scale: [0.46, 0.24, 0.34] },
            { pos: [1.15, 0.06, 0.38], scale: [0.32, 0.15, 0.26] },
            { pos: [-0.25, 0.12, -0.78], scale: [0.44, 0.25, 0.32] },
          ]}
        />
        <group position={[0, 0.12, 0]}>
          {bonsaiBranches.map((geo, i) => (
            <mesh key={`bb-${i}`} geometry={geo} material={trunkMat} />
          ))}
          {/* Flat sculpted bonsai cloud-pad foliage tiers */}
          <mesh position={[1.56, 1.56, 0.02]} scale={[1.05, 0.34, 0.78]} geometry={puffGeo} material={foliageMat} />
          <mesh position={[0.72, 2.34, -0.05]} scale={[1.22, 0.42, 0.88]} geometry={puffGeo} material={foliageMat} />
          <mesh position={[-0.72, 1.96, -0.14]} scale={[0.96, 0.34, 0.74]} geometry={puffGeo} material={foliageMat} />
          <mesh position={[0.05, 2.62, 0.02]} scale={[0.82, 0.32, 0.66]} geometry={puffGeo} material={foliageMat} />
          <mesh position={[1.18, 2.02, 0.35]} scale={[0.68, 0.26, 0.56]} geometry={puffGeo} material={foliageMat} />
        </group>
      </group>
    </group>
  )
}
