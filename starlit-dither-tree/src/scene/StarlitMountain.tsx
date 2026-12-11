import { useMemo } from 'react'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

// Single colossal 5x mountain positioned far across the lake from the hero tree
export const DRAGON_PERCH_POS = new THREE.Vector3(18.5, 23.85, -32.0)

// Boulder talus & craggy buttress rocks hugging the single mountain's shoreline
const BASE_BOULDERS: { pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }[] = [
  { pos: [-10.8, 0.9, 5.2], scale: [2.6, 1.8, 2.2], rot: [0.1, 0.5, 0.1] },
  { pos: [-6.4, 1.3, 9.2], scale: [3.1, 2.2, 2.4], rot: [-0.1, 1.1, 0.05] },
  { pos: [1.5, 1.1, 10.6], scale: [2.8, 1.9, 2.3], rot: [0.05, -0.4, 0.12] },
  { pos: [8.6, 1.2, 7.6], scale: [2.9, 2.1, 2.2], rot: [0.08, 0.9, -0.08] },
  { pos: [11.6, 0.8, 1.2], scale: [2.5, 1.6, 2.4], rot: [-0.06, 0.2, 0.1] },
  { pos: [-11.8, 0.7, -2.5], scale: [2.7, 1.7, 2.3], rot: [0.12, -0.7, 0.04] },
]

// Tiny alpine pines clinging to the lower slopes to emphasize the mountain's massive 5x scale
const SLOPE_PINES: { pos: [number, number, number]; scale: number }[] = [
  { pos: [-8.6, 3.2, 5.8], scale: 0.72 },
  { pos: [-7.4, 4.1, 6.4], scale: 0.62 },
  { pos: [-4.2, 5.2, 7.8], scale: 0.68 },
  { pos: [-2.8, 4.4, 8.6], scale: 0.58 },
  { pos: [2.6, 4.8, 8.2], scale: 0.65 },
  { pos: [4.2, 3.9, 8.5], scale: 0.56 },
  { pos: [7.4, 3.6, 6.2], scale: 0.64 },
  { pos: [8.8, 2.8, 5.1], scale: 0.54 },
]

// Dramatic rocky teeth framing the back edge of the dragon's summit perch
const SUMMIT_CRAGS: { pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }[] = [
  { pos: [1.55, 23.6, -0.85], scale: [0.65, 1.65, 0.58], rot: [0.18, 0.4, -0.22] },
  { pos: [1.85, 23.2, 0.55], scale: [0.55, 1.25, 0.52], rot: [-0.15, -0.3, -0.28] },
  { pos: [0.45, 23.4, -1.55], scale: [0.6, 1.4, 0.55], rot: [0.24, 0.1, -0.1] },
]

function createSingleMountainGeo(
  radius: number,
  height: number,
  radialSegs: number,
  heightSegs: number,
): THREE.BufferGeometry {
  const topRadius = 1.75
  const geo = new THREE.CylinderGeometry(topRadius, radius, height, radialSegs, heightSegs, false)
  geo.translate(0, height * 0.5, 0)

  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const hNorm = THREE.MathUtils.clamp(v.y / height, 0, 1)
    const angle = Math.atan2(v.z, v.x)

    // Sharp faceted alpine ribs & cliff ledges sweeping down from the summit
    const ridge1 = Math.sin(angle * 3.0 + 0.8) * 0.17
    const ridge2 = Math.cos(angle * 5.0 - 1.4 + hNorm * 2.6) * 0.12
    const crag = Math.sin(v.y * 0.72 + angle * 4.0 + 1.1) * 0.075
    const strata = Math.sin(v.y * 1.45) * 0.03

    const amp = 1.0 - Math.pow(hNorm, 3.2)
    const scale = 1.0 + (ridge1 + ridge2 + crag + strata) * amp

    const slopeCurve = Math.pow(1.0 - hNorm * 0.22, 0.88)
    v.x *= scale * slopeCurve
    v.z *= scale * slopeCurve * 0.84

    pos.setXYZ(i, v.x, v.y, v.z)
  }

  geo.computeVertexNormals()
  return geo
}

export function StarlitMountain() {
  const { mountainMat, ledgeMat, pineMat, sharpMat, mountainGeo, rimGeo } = useMemo(() => {
    const mMat = createDitherSurfaceMaterial({
      baseLuminance: 0.98,
      shadowFloor: 0.04,
      rimBoost: 0.26,
      windStrength: 0.0,
      aoBottom: 0.0,
      aoTop: 24.0,
    })

    const lMat = createDitherSurfaceMaterial({
      baseLuminance: 0.92,
      shadowFloor: 0.08,
      rimBoost: 0.25,
      windStrength: 0.0,
      aoBottom: 19.0,
      aoTop: 24.5,
    })

    const pMat = createDitherSurfaceMaterial({
      baseLuminance: 0.88,
      shadowFloor: 0.06,
      rimBoost: 0.22,
      windStrength: 0.4,
      aoBottom: 2.0,
      aoTop: 7.0,
    })

    const sMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    const geo = createSingleMountainGeo(13.2, 24.0, 16, 14)

    const rGeo = new THREE.TorusGeometry(12.9, 0.07, 6, 56)
    rGeo.rotateX(Math.PI / 2)
    rGeo.scale(1.0, 1.0, 0.84)

    return {
      mountainMat: mMat,
      ledgeMat: lMat,
      pineMat: pMat,
      sharpMat: sMat,
      mountainGeo: geo,
      rimGeo: rGeo,
    }
  }, [])

  return (
    <group position={[DRAGON_PERCH_POS.x, 0, DRAGON_PERCH_POS.z]} name="starlit-mountain">
      {/* Single colossal 5x alpine mountain */}
      <mesh position={[0, -0.2, 0]} geometry={mountainGeo} material={mountainMat} />

      {/* Sculpted flat rocky summit tabletop for the dragon perch */}
      <mesh position={[0, DRAGON_PERCH_POS.y - 0.16, 0]} scale={[1.85, 0.24, 1.55]} material={ledgeMat}>
        <cylinderGeometry args={[1, 1.28, 1, 10]} />
      </mesh>

      {/* Jagged summit crag spires framing the back edge of the perch */}
      {SUMMIT_CRAGS.map((c, idx) => (
        <mesh key={`crag-${idx}`} position={c.pos} scale={c.scale} rotation={c.rot} material={ledgeMat}>
          <coneGeometry args={[1, 1.8, 5]} />
        </mesh>
      ))}

      {/* Boulder talus & rocky buttresses around the mountain base */}
      {BASE_BOULDERS.map((b, idx) => (
        <mesh key={`boulder-${idx}`} position={b.pos} scale={b.scale} rotation={b.rot} material={mountainMat}>
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}

      {/* Tiny alpine pines clinging to lower slopes for immense scale contrast */}
      {SLOPE_PINES.map((p, idx) => (
        <group key={`mpine-${idx}`} position={p.pos} scale={p.scale}>
          <mesh position={[0, 0.65, 0]} material={pineMat}>
            <coneGeometry args={[0.52, 1.15, 7]} />
          </mesh>
          <mesh position={[0, 1.25, 0]} material={pineMat}>
            <coneGeometry args={[0.38, 1.0, 7]} />
          </mesh>
          <mesh position={[0, 1.78, 0]} material={pineMat}>
            <coneGeometry args={[0.22, 0.78, 6]} />
          </mesh>
        </group>
      ))}

      {/* Crisp waterline ring around the far mountain's lake base */}
      <mesh position={[0, 0.03, 0]} geometry={rimGeo} material={sharpMat} />
    </group>
  )
}
