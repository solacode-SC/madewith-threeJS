import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

interface FishJumpSpec {
  id: number
  start: [number, number] // (x, z)
  end: [number, number]   // (x, z)
  apexY: number
  jumpDuration: number
  period: number
  offset: number
  scale: number
}

const FISH_SPECS: FishJumpSpec[] = [
  // Foreground-left leap (clearly visible from Hero & Shore views!)
  {
    id: 0,
    start: [-3.4, 2.7],
    end: [-2.1, 2.3],
    apexY: 1.05,
    jumpDuration: 1.15,
    period: 5.4,
    offset: 0.6,
    scale: 0.24,
  },
  // Foreground-right leap
  {
    id: 1,
    start: [3.6, 2.2],
    end: [2.3, 2.8],
    apexY: 1.15,
    jumpDuration: 1.2,
    period: 6.2,
    offset: 2.8,
    scale: 0.25,
  },
  // Near Weeping Willow island
  {
    id: 2,
    start: [-4.4, -0.8],
    end: [-5.4, 0.2],
    apexY: 0.95,
    jumpDuration: 1.08,
    period: 5.9,
    offset: 4.1,
    scale: 0.22,
  },
  // Near Twin Pine island
  {
    id: 3,
    start: [4.6, -0.4],
    end: [5.5, 0.6],
    apexY: 1.0,
    jumpDuration: 1.12,
    period: 6.8,
    offset: 1.5,
    scale: 0.23,
  },
  // Mid-lake jump between hero island & bonsai island
  {
    id: 4,
    start: [1.4, -4.6],
    end: [-0.2, -4.2],
    apexY: 1.25,
    jumpDuration: 1.25,
    period: 7.4,
    offset: 5.2,
    scale: 0.26,
  },
]

const DROPLET_DIRS: [number, number, number][] = [
  [0.55, 1.0, 0.25],
  [-0.5, 0.95, 0.3],
  [0.25, 1.15, -0.5],
  [-0.3, 1.05, -0.45],
  [0.65, 0.78, -0.15],
  [-0.62, 0.82, -0.1],
  [0.05, 1.22, 0.52],
]

function SingleJumpingFish({
  spec,
  material,
  ringGeo,
}: {
  spec: FishJumpSpec
  material: THREE.ShaderMaterial
  ringGeo: THREE.RingGeometry
}) {
  const fishRef = useRef<THREE.Group>(null)
  const tailRef = useRef<THREE.Group>(null)
  const launchSplashRef = useRef<THREE.Group>(null)
  const landSplashRef = useRef<THREE.Group>(null)
  const launchRingRef = useRef<THREE.Mesh>(null)
  const landRingRef = useRef<THREE.Mesh>(null)

  const posNow = useMemo(() => new THREE.Vector3(), [])
  const posNext = useMemo(() => new THREE.Vector3(), [])

  const evalArc = (u: number, out: THREE.Vector3) => {
    const x = THREE.MathUtils.lerp(spec.start[0], spec.end[0], u)
    const z = THREE.MathUtils.lerp(spec.start[1], spec.end[1], u)
    // Parabolic arch: 0 at u=0 and u=1, apexY at u=0.5, dips slightly under water at ends
    const y = 4 * spec.apexY * u * (1 - u) - 0.14
    out.set(x, y, z)
  }

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const cycleT = (t + spec.offset) % spec.period

    // 1. Update Fish body & tail wag along parabolic jump
    if (fishRef.current) {
      if (cycleT >= 0 && cycleT <= spec.jumpDuration) {
        const u = cycleT / spec.jumpDuration
        evalArc(u, posNow)
        evalArc(Math.min(1, u + 0.03), posNext)

        fishRef.current.visible = posNow.y > -0.1
        fishRef.current.position.copy(posNow)
        fishRef.current.lookAt(posNext)

        if (tailRef.current) {
          tailRef.current.rotation.y = Math.sin(t * 26.0 + spec.id * 2.0) * 0.48
        }
      } else {
        fishRef.current.visible = false
      }
    }

    // Helper to animate a splash droplet fountain + expanding water ripple ring
    const updateSplash = (
      age: number,
      originX: number,
      originZ: number,
      splashGroup: THREE.Group | null,
      ringMesh: THREE.Mesh | null,
    ) => {
      if (splashGroup) {
        const dropletDur = 0.58
        if (age >= 0 && age <= dropletDur) {
          splashGroup.visible = true
          splashGroup.position.set(originX, 0.02, originZ)
          const p = age / dropletDur
          const children = splashGroup.children
          for (let i = 0; i < children.length; i++) {
            const [dx, dy, dz] = DROPLET_DIRS[i]
            const c = children[i]
            c.position.set(
              dx * age * 1.1,
              Math.max(0, dy * age * 1.65 - 2.6 * age * age),
              dz * age * 1.1,
            )
            const s = (1 - p) * 0.075
            c.scale.setScalar(Math.max(0.001, s))
          }
        } else {
          splashGroup.visible = false
        }
      }

      if (ringMesh) {
        const ringDur = 1.6
        if (age >= 0 && age <= ringDur) {
          ringMesh.visible = true
          const p = age / ringDur
          const rad = 0.14 + p * 1.25
          ringMesh.position.set(originX, 0.024, originZ)
          ringMesh.scale.set(rad, rad, 1)
          // Fade out by thinning the ring via visibility blink near end
          ringMesh.visible = p < 0.85 || Math.floor(p * 24) % 2 === 0
        } else {
          ringMesh.visible = false
        }
      }
    }

    // Launch splash at cycleT = 0.05
    updateSplash(
      cycleT - 0.04,
      spec.start[0],
      spec.start[1],
      launchSplashRef.current,
      launchRingRef.current,
    )

    // Re-entry splash at cycleT = spec.jumpDuration - 0.04
    updateSplash(
      cycleT - (spec.jumpDuration - 0.05),
      spec.end[0],
      spec.end[1],
      landSplashRef.current,
      landRingRef.current,
    )
  })

  return (
    <group>
      {/* Articulated 3D Jumping Fish */}
      <group ref={fishRef} scale={spec.scale} visible={false}>
        {/* Sleek streamlined body */}
        <mesh material={material} scale={[0.38, 0.56, 1.35]}>
          <sphereGeometry args={[0.5, 10, 8]} />
        </mesh>
        {/* Dorsal fin */}
        <mesh position={[0, 0.32, -0.05]} rotation={[-0.35, 0, 0]} material={material}>
          <boxGeometry args={[0.07, 0.34, 0.42]} />
        </mesh>
        {/* Pectoral side fins */}
        <mesh position={[0.22, -0.08, 0.16]} rotation={[0.2, 0.4, -0.5]} material={material}>
          <boxGeometry args={[0.3, 0.05, 0.22]} />
        </mesh>
        <mesh position={[-0.22, -0.08, 0.16]} rotation={[0.2, -0.4, 0.5]} material={material}>
          <boxGeometry args={[0.3, 0.05, 0.22]} />
        </mesh>
        {/* Wagging forked tail */}
        <group ref={tailRef} position={[0, 0, -0.62]}>
          <mesh position={[0, 0.14, -0.28]} rotation={[0.45, 0, 0]} material={material}>
            <boxGeometry args={[0.07, 0.38, 0.26]} />
          </mesh>
          <mesh position={[0, -0.14, -0.28]} rotation={[-0.45, 0, 0]} material={material}>
            <boxGeometry args={[0.07, 0.38, 0.26]} />
          </mesh>
        </group>
      </group>

      {/* Launch splash droplets */}
      <group ref={launchSplashRef} visible={false}>
        {DROPLET_DIRS.map((_, idx) => (
          <mesh key={`ls-${idx}`} material={material}>
            <boxGeometry args={[1, 1, 1]} />
          </mesh>
        ))}
      </group>

      {/* Re-entry splash droplets */}
      <group ref={landSplashRef} visible={false}>
        {DROPLET_DIRS.map((_, idx) => (
          <mesh key={`es-${idx}`} material={material}>
            <boxGeometry args={[1, 1, 1]} />
          </mesh>
        ))}
      </group>

      {/* Expanding 1-bit water splash rings */}
      <mesh
        ref={launchRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={ringGeo}
        material={material}
        visible={false}
      />
      <mesh
        ref={landRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={ringGeo}
        material={material}
        visible={false}
      />
    </group>
  )
}

interface JumpingFishProps {
  enabled: boolean
}

export function JumpingFish({ enabled }: JumpingFishProps) {
  const { fishMat, ringGeo } = useMemo(() => {
    const mat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })
    const rGeo = new THREE.RingGeometry(0.84, 1.0, 24)
    return { fishMat: mat, ringGeo: rGeo }
  }, [])

  if (!enabled) return null

  return (
    <group name="jumping-fish">
      {FISH_SPECS.map((spec) => (
        <SingleJumpingFish
          key={spec.id}
          spec={spec}
          material={fishMat}
          ringGeo={ringGeo}
        />
      ))}
    </group>
  )
}
