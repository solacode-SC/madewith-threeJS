import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

interface DashSpec {
  x: number
  z: number
  len: number
  y?: number
}

// Crisp broken shoreline dashes stretching across the horizon, matching the reference
const SHORELINE_DASHES: DashSpec[] = [
  { x: -5.45, z: 0.0, len: 0.14 },
  { x: -4.95, z: 0.02, len: 0.12 },
  { x: -4.2, z: -0.02, len: 0.62 },
  { x: -3.28, z: 0.04, len: 0.16 },
  { x: -2.42, z: 0.06, len: 0.96 },
  { x: -1.45, z: 0.08, len: 0.55 },
  { x: -0.58, z: 0.12, len: 0.72 },
  { x: 0.42, z: 0.14, len: 0.85 },
  { x: 1.48, z: 0.1, len: 0.68 },
  { x: 2.38, z: 0.05, len: 0.92 },
  { x: 3.45, z: 0.02, len: 0.56 },
  { x: 4.45, z: -0.02, len: 0.78 },
  { x: 5.22, z: 0.0, len: 0.14 },
  { x: 5.65, z: 0.0, len: 0.22 },
]

interface GrassSpec {
  x: number
  z: number
  h: number
  lean: number
}

const GRASS_TUFTS: GrassSpec[] = [
  { x: -4.35, z: 0.02, h: 0.14, lean: -0.2 },
  { x: -3.82, z: 0.05, h: 0.18, lean: 0.15 },
  { x: -3.15, z: 0.08, h: 0.12, lean: -0.1 },
  { x: -2.05, z: 0.12, h: 0.16, lean: -0.18 },
  { x: -1.52, z: 0.22, h: 0.2, lean: 0.14 },
  { x: -1.05, z: 0.28, h: 0.16, lean: -0.12 },
  { x: -0.68, z: 0.34, h: 0.22, lean: -0.22 },
  { x: 0.78, z: 0.32, h: 0.2, lean: 0.2 },
  { x: 1.18, z: 0.24, h: 0.16, lean: 0.14 },
  { x: 1.72, z: 0.18, h: 0.18, lean: -0.15 },
  { x: 2.68, z: 0.1, h: 0.14, lean: 0.18 },
  { x: 3.22, z: 0.08, h: 0.22, lean: 0.1 },
  { x: 3.85, z: 0.04, h: 0.24, lean: -0.08 },
  // 3D depth tufts around the little peninsula
  { x: -0.82, z: -0.45, h: 0.18, lean: -0.15 },
  { x: 0.55, z: -0.52, h: 0.2, lean: 0.16 },
  { x: -0.2, z: -0.68, h: 0.16, lean: 0.1 },
  { x: 1.15, z: -0.34, h: 0.15, lean: -0.12 },
  { x: -1.35, z: -0.26, h: 0.19, lean: -0.18 },
  { x: 0.28, z: 0.56, h: 0.14, lean: 0.12 },
]

interface RockSpec {
  pos: [number, number, number]
  scale: [number, number, number]
  rot: [number, number, number]
}

// Sculpted smooth shoreline stones tucked around the roots & water's edge
const SHORE_ROCKS: RockSpec[] = [
  { pos: [-1.22, 0.04, 0.38], scale: [0.34, 0.17, 0.26], rot: [0.1, 0.4, -0.08] },
  { pos: [-0.92, 0.03, 0.58], scale: [0.22, 0.11, 0.18], rot: [-0.05, 1.1, 0.06] },
  { pos: [1.18, 0.04, 0.44], scale: [0.32, 0.15, 0.24], rot: [0.06, -0.6, 0.08] },
  { pos: [1.46, 0.02, 0.22], scale: [0.19, 0.1, 0.16], rot: [0.0, 0.8, -0.05] },
  { pos: [-0.46, 0.05, -0.62], scale: [0.38, 0.19, 0.28], rot: [0.12, 0.3, 0.05] },
  { pos: [0.76, 0.04, -0.58], scale: [0.3, 0.16, 0.24], rot: [-0.08, -0.9, 0.1] },
  // Half-submerged stepping stones out in the shallow water
  { pos: [-2.15, 0.01, 0.65], scale: [0.26, 0.1, 0.2], rot: [0, 0.5, 0] },
  { pos: [2.25, 0.01, -0.42], scale: [0.28, 0.11, 0.22], rot: [0, -0.4, 0] },
]

interface ReedSpec {
  x: number
  z: number
  h: number
  leanX: number
  leanZ: number
  hasCattail?: boolean
}

// Tall swaying lakeside reeds & cattails flanking the island
const LAKESIDE_REEDS: ReedSpec[] = [
  { x: -1.68, z: 0.14, h: 0.54, leanX: -0.14, leanZ: 0.05, hasCattail: true },
  { x: -1.78, z: 0.05, h: 0.42, leanX: -0.22, leanZ: -0.04 },
  { x: -1.58, z: -0.08, h: 0.48, leanX: -0.08, leanZ: -0.1, hasCattail: true },
  { x: 1.72, z: 0.08, h: 0.52, leanX: 0.16, leanZ: 0.06, hasCattail: true },
  { x: 1.84, z: -0.04, h: 0.44, leanX: 0.24, leanZ: -0.05 },
  { x: 1.62, z: -0.18, h: 0.46, leanX: 0.1, leanZ: -0.12 },
  { x: -0.95, z: -0.78, h: 0.5, leanX: -0.12, leanZ: -0.15, hasCattail: true },
  { x: 0.92, z: -0.74, h: 0.48, leanX: 0.12, leanZ: -0.14, hasCattail: true },
]

interface LilyPadSpec {
  x: number
  z: number
  r: number
  rotY: number
  phase: number
}

const LILY_PADS: LilyPadSpec[] = [
  { x: -1.85, z: 1.15, r: 0.2, rotY: 0.8, phase: 0.2 },
  { x: -1.52, z: 1.38, r: 0.14, rotY: 2.3, phase: 1.1 },
  { x: 1.78, z: 1.12, r: 0.19, rotY: -1.1, phase: 2.4 },
  { x: 2.15, z: 0.92, r: 0.15, rotY: 1.7, phase: 0.7 },
  { x: -0.62, z: -1.32, r: 0.21, rotY: 0.4, phase: 1.9 },
  { x: 0.88, z: -1.25, r: 0.16, rotY: -2.2, phase: 3.1 },
]

interface ShorelineProps {
  windEnabled: boolean
}

export function Shoreline({ windEnabled }: ShorelineProps) {
  const grassMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const lilyGroupRef = useRef<THREE.Group>(null)

  const { bankMat, rockMat, sharpMat, grassMat, ringGeo, lilyGeo } = useMemo(() => {
    // Low organic earth bank under the roots
    const bMat = createDitherSurfaceMaterial({
      baseLuminance: 0.52,
      shadowFloor: 0.02,
      rimBoost: 0.15,
      windStrength: 0.0,
      aoBottom: -0.12,
      aoTop: 0.22,
    })

    // Dithered shoreline stones catching moonlight on their upper-right facets
    const rMat = createDitherSurfaceMaterial({
      baseLuminance: 0.86,
      shadowFloor: 0.06,
      rimBoost: 0.24,
      windStrength: 0.0,
      aoBottom: -0.05,
      aoTop: 0.28,
    })

    // Crisp 1-bit shoreline highlights & dashes
    const sMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    // Grass tufts & reeds swaying smoothly in the wind
    const gMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 2.1,
    })

    // Thin bright shoreline rim hugging the little 3D island
    const rGeo = new THREE.TorusGeometry(1.38, 0.028, 6, 48)
    rGeo.rotateX(Math.PI / 2)
    rGeo.scale(1.18, 1.0, 0.72)

    // Notched circular lily pad geometry
    const lGeo = new THREE.CylinderGeometry(1, 1, 0.025, 14, 1, false, 0, Math.PI * 1.82)

    return {
      bankMat: bMat,
      rockMat: rMat,
      sharpMat: sMat,
      grassMat: gMat,
      ringGeo: rGeo,
      lilyGeo: lGeo,
    }
  }, [])

  grassMatRef.current = grassMat

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    if (grassMatRef.current) {
      grassMatRef.current.uniforms.uWindStrength.value = windEnabled ? 2.1 : 0.0
      if (windEnabled) {
        grassMatRef.current.uniforms.uTime.value += dt
      }
    }

    // Subtle floating bob on the lily pads
    if (lilyGroupRef.current) {
      const t = windEnabled ? clock.getElapsedTime() : 0
      const children = lilyGroupRef.current.children
      for (let i = 0; i < children.length; i++) {
        const pad = LILY_PADS[i]
        const child = children[i]
        child.position.y = 0.015 + Math.sin(t * 1.3 + pad.phase) * 0.012
        child.rotation.z = Math.sin(t * 0.9 + pad.phase) * 0.04
      }
    }
  })

  return (
    <group name="shoreline">
      {/* Subtle 3D island earth bank supporting the tree roots */}
      <mesh
        position={[0.04, -0.05, 0.0]}
        scale={[1.55, 0.16, 0.96]}
        material={bankMat}
      >
        <sphereGeometry args={[1, 24, 14]} />
      </mesh>

      {/* Crisp shoreline ring around the island for 360° orbit views */}
      <mesh position={[0.04, 0.02, 0.0]} geometry={ringGeo} material={sharpMat} />

      {/* Sculpted mossy shoreline stones & stepping rocks */}
      {SHORE_ROCKS.map((rock, idx) => (
        <mesh
          key={`rock-${idx}`}
          position={rock.pos}
          scale={rock.scale}
          rotation={rock.rot}
          material={rockMat}
        >
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}

      {/* Iconic broken horizontal shoreline dashes */}
      {SHORELINE_DASHES.map((d, i) => (
        <mesh
          key={`dash-${i}`}
          position={[d.x, d.y ?? 0.025, d.z]}
          material={sharpMat}
        >
          <boxGeometry args={[d.len, 0.055, 0.06]} />
        </mesh>
      ))}

      {/* Tiny 3D grass blades & shoreline tufts */}
      {GRASS_TUFTS.map((g, i) => (
        <mesh
          key={`grass-${i}`}
          position={[g.x, g.h * 0.5 + 0.01, g.z]}
          rotation={[0, 0, g.lean]}
          material={grassMat}
        >
          <boxGeometry args={[0.048, g.h, 0.048]} />
        </mesh>
      ))}

      {/* Swaying tall lakeside reeds & cattails */}
      {LAKESIDE_REEDS.map((r, i) => (
        <group
          key={`reed-${i}`}
          position={[r.x, 0.0, r.z]}
          rotation={[r.leanZ, 0, r.leanX]}
        >
          <mesh position={[0, r.h * 0.5, 0]} material={grassMat}>
            <cylinderGeometry args={[0.012, 0.02, r.h, 5]} />
          </mesh>
          {r.hasCattail && (
            <mesh position={[0, r.h * 0.84, 0]} material={rockMat}>
              <capsuleGeometry args={[0.032, 0.1, 4, 6]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Tiny glowing woodland mushrooms nestled around the tree roots */}
      {[
        { x: -0.52, z: 0.28, s: 0.055 },
        { x: -0.44, z: 0.34, s: 0.038 },
        { x: 0.64, z: 0.24, s: 0.05 },
        { x: 0.72, z: 0.18, s: 0.034 },
        { x: -0.18, z: -0.52, s: 0.048 },
      ].map((m, i) => (
        <group key={`mush-${i}`} position={[m.x, 0.05, m.z]} scale={m.s}>
          <mesh position={[0, 0.5, 0]} material={sharpMat}>
            <cylinderGeometry args={[0.24, 0.32, 1.0, 5]} />
          </mesh>
          <mesh position={[0, 1.05, 0]} material={sharpMat}>
            <coneGeometry args={[0.92, 0.75, 6]} />
          </mesh>
        </group>
      ))}

      {/* Floating lily pads resting gently on the calm lake */}
      <group ref={lilyGroupRef} name="lily-pads">
        {LILY_PADS.map((pad, i) => (
          <mesh
            key={`lily-${i}`}
            position={[pad.x, 0.015, pad.z]}
            rotation={[0, pad.rotY, 0]}
            scale={[pad.r, 1, pad.r]}
            geometry={lilyGeo}
            material={rockMat}
          />
        ))}
      </group>
    </group>
  )
}
