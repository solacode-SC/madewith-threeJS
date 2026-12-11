import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

interface BirdFlightSpec {
  id: number
  center: [number, number, number]
  radiusX: number
  radiusZ: number
  baseY: number
  bobAmp: number
  speed: number
  phase: number
  flapFreq: number
  scale: number
  direction: 1 | -1
}

const FLOCK_SPECS: BirdFlightSpec[] = [
  // Graceful high-sky flock circling behind & above the tree canopy
  {
    id: 0,
    center: [-0.4, 0, -4.2],
    radiusX: 7.4,
    radiusZ: 5.2,
    baseY: 4.9,
    bobAmp: 0.42,
    speed: 0.24,
    phase: 0.2,
    flapFreq: 6.4,
    scale: 0.22,
    direction: 1,
  },
  {
    id: 1,
    center: [-0.2, 0, -4.0],
    radiusX: 7.1,
    radiusZ: 4.9,
    baseY: 5.15,
    bobAmp: 0.36,
    speed: 0.24,
    phase: 0.46,
    flapFreq: 6.7,
    scale: 0.19,
    direction: 1,
  },
  {
    id: 2,
    center: [-0.6, 0, -4.5],
    radiusX: 7.8,
    radiusZ: 5.5,
    baseY: 4.65,
    bobAmp: 0.38,
    speed: 0.24,
    phase: 0.68,
    flapFreq: 6.2,
    scale: 0.18,
    direction: 1,
  },
  {
    id: 3,
    center: [0.3, 0, -3.5],
    radiusX: 6.4,
    radiusZ: 4.4,
    baseY: 5.45,
    bobAmp: 0.48,
    speed: 0.21,
    phase: 2.35,
    flapFreq: 5.8,
    scale: 0.21,
    direction: -1,
  },
  {
    id: 4,
    center: [0.5, 0, -3.7],
    radiusX: 6.8,
    radiusZ: 4.7,
    baseY: 5.2,
    bobAmp: 0.4,
    speed: 0.21,
    phase: 2.62,
    flapFreq: 6.1,
    scale: 0.17,
    direction: -1,
  },
  {
    id: 5,
    center: [0.0, 0, -1.2],
    radiusX: 8.6,
    radiusZ: 6.4,
    baseY: 3.9,
    bobAmp: 0.55,
    speed: 0.18,
    phase: 4.1,
    flapFreq: 5.6,
    scale: 0.23,
    direction: 1,
  },
  // Low lake-skimming swallow pair (casts crisp reflections on the water!)
  {
    id: 6,
    center: [0.0, 0, 1.4],
    radiusX: 5.6,
    radiusZ: 3.8,
    baseY: 0.92,
    bobAmp: 0.32,
    speed: 0.36,
    phase: 1.15,
    flapFreq: 8.4,
    scale: 0.17,
    direction: 1,
  },
  {
    id: 7,
    center: [0.2, 0, 1.5],
    radiusX: 5.2,
    radiusZ: 3.5,
    baseY: 1.08,
    bobAmp: 0.28,
    speed: 0.36,
    phase: 1.42,
    flapFreq: 8.7,
    scale: 0.15,
    direction: 1,
  },
]

interface PerchedBirdSpec {
  pos: [number, number, number]
  rotY: number
  scale: number
  phase: number
}

const PERCHED_BIRDS: PerchedBirdSpec[] = [
  { pos: [-1.18, 1.54, 0.08], rotY: 0.65, scale: 0.15, phase: 0.4 },
  { pos: [1.34, 1.62, 0.08], rotY: -0.95, scale: 0.14, phase: 2.1 },
]

function FlyingBird({
  spec,
  material,
  active,
}: {
  spec: BirdFlightSpec
  material: THREE.ShaderMaterial
  active: boolean
}) {
  const rootRef = useRef<THREE.Group>(null)
  const leftInnerRef = useRef<THREE.Group>(null)
  const leftOuterRef = useRef<THREE.Group>(null)
  const rightInnerRef = useRef<THREE.Group>(null)
  const rightOuterRef = useRef<THREE.Group>(null)

  const posNow = useMemo(() => new THREE.Vector3(), [])
  const posNext = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }) => {
    if (!rootRef.current) return
    const t = active ? clock.getElapsedTime() : 0

    const samplePos = (time: number, out: THREE.Vector3) => {
      const a = time * spec.speed * spec.direction + spec.phase
      // Subtle figure-eight harmonic for organic flight paths
      const x =
        spec.center[0] +
        Math.cos(a) * spec.radiusX +
        Math.sin(a * 2.0) * 0.45
      const z = spec.center[2] + Math.sin(a) * spec.radiusZ
      const y =
        spec.baseY +
        Math.sin(a * 2.0 + spec.phase) * spec.bobAmp +
        Math.cos(a * 3.0) * 0.12
      out.set(x, y, z)
    }

    samplePos(t, posNow)
    samplePos(t + 0.06, posNext)

    rootRef.current.position.copy(posNow)
    rootRef.current.lookAt(posNext)

    // Natural banking into turns
    const bank = Math.sin(t * spec.speed * spec.direction + spec.phase) * 0.32 * spec.direction
    rootRef.current.rotateZ(bank)

    // Alternating active flapping bursts and graceful soaring glides
    const glideCycle = Math.sin(t * 0.75 + spec.phase * 1.7)
    const flapStrength = glideCycle > -0.25 ? 1.0 : 0.14
    const flapAngle = Math.sin(t * spec.flapFreq + spec.phase * 3.0) * 0.78 * flapStrength
    const outerLag = Math.sin(t * spec.flapFreq + spec.phase * 3.0 - 0.65) * 0.52 * flapStrength

    if (leftInnerRef.current && rightInnerRef.current) {
      leftInnerRef.current.rotation.z = flapAngle
      rightInnerRef.current.rotation.z = -flapAngle
    }
    if (leftOuterRef.current && rightOuterRef.current) {
      leftOuterRef.current.rotation.z = outerLag
      rightOuterRef.current.rotation.z = -outerLag
    }
  })

  return (
    <group ref={rootRef} scale={spec.scale}>
      {/* Sleek 3D body */}
      <mesh material={material} scale={[0.38, 0.32, 1.15]}>
        <sphereGeometry args={[0.5, 8, 6]} />
      </mesh>
      {/* Head & beak */}
      <mesh position={[0, 0.08, 0.56]} material={material} scale={[0.28, 0.28, 0.34]}>
        <sphereGeometry args={[0.5, 6, 6]} />
      </mesh>
      {/* Forked swallow tail */}
      <mesh position={[0, 0.02, -0.78]} rotation={[0.12, 0, 0]} material={material}>
        <boxGeometry args={[0.42, 0.07, 0.65]} />
      </mesh>

      {/* Articulated Left Wing */}
      <group ref={leftInnerRef} position={[0.16, 0.05, 0.08]}>
        <mesh position={[0.52, 0, 0]} material={material}>
          <boxGeometry args={[1.05, 0.08, 0.44]} />
        </mesh>
        <group ref={leftOuterRef} position={[1.04, 0, -0.04]}>
          <mesh position={[0.48, 0, -0.06]} rotation={[0, 0.18, 0]} material={material}>
            <boxGeometry args={[0.98, 0.065, 0.32]} />
          </mesh>
        </group>
      </group>

      {/* Articulated Right Wing */}
      <group ref={rightInnerRef} position={[-0.16, 0.05, 0.08]}>
        <mesh position={[-0.52, 0, 0]} material={material}>
          <boxGeometry args={[1.05, 0.08, 0.44]} />
        </mesh>
        <group ref={rightOuterRef} position={[-1.04, 0, -0.04]}>
          <mesh position={[-0.48, 0, -0.06]} rotation={[0, -0.18, 0]} material={material}>
            <boxGeometry args={[0.98, 0.065, 0.32]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

function PerchedBird({
  spec,
  material,
}: {
  spec: PerchedBirdSpec
  material: THREE.ShaderMaterial
}) {
  const headRef = useRef<THREE.Group>(null)
  const tailRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (headRef.current) {
      // Curious little head turns
      headRef.current.rotation.y = Math.sin(t * 1.1 + spec.phase) * 0.45
      headRef.current.rotation.x = Math.sin(t * 2.2 + spec.phase) * 0.12
    }
    if (tailRef.current) {
      tailRef.current.rotation.x = -0.35 + Math.sin(t * 2.6 + spec.phase) * 0.14
    }
  })

  return (
    <group position={spec.pos} rotation={[0, spec.rotY, 0]} scale={spec.scale}>
      {/* Plump resting body */}
      <mesh position={[0, 0.35, 0]} rotation={[-0.25, 0, 0]} material={material} scale={[0.55, 0.58, 0.9]}>
        <sphereGeometry args={[0.55, 8, 6]} />
      </mesh>
      {/* Head + tiny beak */}
      <group ref={headRef} position={[0, 0.72, 0.25]}>
        <mesh material={material}>
          <sphereGeometry args={[0.32, 8, 6]} />
        </mesh>
        <mesh position={[0, -0.02, 0.34]} rotation={[Math.PI / 2, 0, 0]} material={material}>
          <coneGeometry args={[0.1, 0.28, 5]} />
        </mesh>
      </group>
      {/* Tail */}
      <mesh ref={tailRef} position={[0, 0.18, -0.52]} rotation={[-0.35, 0, 0]} material={material}>
        <boxGeometry args={[0.24, 0.09, 0.62]} />
      </mesh>
    </group>
  )
}

interface NightBirdsProps {
  enabled: boolean
}

export function NightBirds({ enabled }: NightBirdsProps) {
  // Crisp bright 1-bit cream silhouette so birds read cleanly at any dither resolution
  const birdMat = useMemo(
    () =>
      createDitherSurfaceMaterial({
        baseLuminance: 1.0,
        sharpMode: true,
        windStrength: 0.0,
      }),
    [],
  )

  if (!enabled) return null

  return (
    <group name="night-birds">
      {FLOCK_SPECS.map((spec) => (
        <FlyingBird key={spec.id} spec={spec} material={birdMat} active={enabled} />
      ))}
      {PERCHED_BIRDS.map((spec, idx) => (
        <PerchedBird key={`perched-${idx}`} spec={spec} material={birdMat} />
      ))}
    </group>
  )
}
