import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

const BODY_SEGMENTS = 12
const START_XZ: [number, number] = [-5.8, -14.2]
const END_XZ: [number, number] = [4.4, -12.6]
const APEX_Y = 8.6

const SPLASH_DIRS: [number, number, number][] = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2
  const r = 0.7 + (i % 3) * 0.35
  const h = 1.4 + ((i * 5) % 4) * 0.32
  return [Math.cos(a) * r, h, Math.sin(a) * r]
})

function evalMonsterArc(u: number, out: THREE.Vector3) {
  const x = THREE.MathUtils.lerp(START_XZ[0], END_XZ[0], u)
  const z = THREE.MathUtils.lerp(START_XZ[1], END_XZ[1], u)
  // Deep underwater (-3.5) -> huge breaching arch (+8.6) -> plunges back deep underwater (-3.5)
  const y = 4 * (APEX_Y + 2.2) * u * (1 - u) - 2.2
  out.set(x, y, z)
}

interface LakeMonsterProps {
  roarProgressRef: React.RefObject<number>
}

export function LakeMonster({ roarProgressRef }: LakeMonsterProps) {
  const segRefs = useRef<(THREE.Group | null)[]>([])
  const breachSplashRef = useRef<THREE.Group>(null)
  const plungeSplashRef = useRef<THREE.Group>(null)
  const breachRingRef = useRef<THREE.Mesh>(null)
  const plungeRingRef = useRef<THREE.Mesh>(null)

  const posNow = useMemo(() => new THREE.Vector3(), [])
  const posNext = useMemo(() => new THREE.Vector3(), [])

  const { bodyMat, accentMat, redEyeMat, ringGeo } = useMemo(() => {
    const bMat = createDitherSurfaceMaterial({
      baseLuminance: 0.96,
      shadowFloor: 0.08,
      rimBoost: 0.34,
      windStrength: 0.0,
      aoBottom: 0.0,
      aoTop: 9.0,
    })

    const aMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    // Glowing blood-red monster eyes (G = 0.5 red channel!)
    const rMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        void main() {
          gl_FragColor = vec4(1.0, 0.5, 1.0, 1.0);
        }
      `,
    })

    const rGeo = new THREE.RingGeometry(0.84, 1.0, 32)
    return { bodyMat: bMat, accentMat: aMat, redEyeMat: rMat, ringGeo: rGeo }
  }, [])

  useFrame(({ clock }) => {
    const roarU = roarProgressRef.current
    const t = clock.getElapsedTime()

    // Monster breaches right as the dragon shouts (roarU 0.06 -> 0.96)
    const active = roarU > 0.02 && roarU < 0.99
    // Head travels from u = -0.15 to u = 1.45 so the entire 12-segment tail clears & plunges back!
    const headU = THREE.MathUtils.lerp(-0.14, 1.42, (roarU - 0.02) / 0.97)

    for (let i = 0; i < BODY_SEGMENTS; i++) {
      const seg = segRefs.current[i]
      if (!seg) continue

      if (!active) {
        seg.visible = false
        continue
      }

      const segU = headU - i * 0.042
      if (segU < -0.05 || segU > 1.05) {
        seg.visible = false
        continue
      }

      evalMonsterArc(segU, posNow)
      evalMonsterArc(segU + 0.02, posNext)

      // Subtle sinuous aquatic undulation along the body
      const wiggle = Math.sin(t * 7.5 - i * 0.65) * 0.24
      posNow.z += wiggle
      posNext.z += Math.sin(t * 7.5 - (i - 0.5) * 0.65) * 0.24

      // Hide segments below the lake surface
      seg.visible = posNow.y > -0.75
      seg.position.copy(posNow)
      seg.lookAt(posNext)
    }

    // Animate colossal breach & plunge water eruptions
    const updateColossalSplash = (
      progress: number,
      originX: number,
      originZ: number,
      splashGroup: THREE.Group | null,
      ringMesh: THREE.Mesh | null,
    ) => {
      if (splashGroup) {
        if (active && progress >= 0 && progress <= 1.0) {
          splashGroup.visible = true
          splashGroup.position.set(originX, 0.04, originZ)
          const children = splashGroup.children
          for (let i = 0; i < children.length; i++) {
            const [dx, dy, dz] = SPLASH_DIRS[i]
            const c = children[i]
            const age = progress * 1.15
            c.position.set(
              dx * age * 2.6,
              Math.max(0, dy * age * 3.8 - 4.2 * age * age),
              dz * age * 2.6,
            )
            const s = (1 - progress) * 0.28
            c.scale.setScalar(Math.max(0.001, s))
          }
        } else {
          splashGroup.visible = false
        }
      }

      if (ringMesh) {
        if (active && progress >= 0 && progress <= 1.35) {
          const p = Math.min(1, progress / 1.35)
          const rad = 0.6 + p * 5.6
          ringMesh.position.set(originX, 0.04, originZ)
          ringMesh.scale.set(rad, rad, 1)
          ringMesh.visible = p < 0.85 || Math.floor(p * 24) % 2 === 0
        } else {
          ringMesh.visible = false
        }
      }
    }

    // Breach splash when head breaks surface (roarU ~ 0.14)
    updateColossalSplash(
      (roarU - 0.13) / 0.28,
      START_XZ[0],
      START_XZ[1],
      breachSplashRef.current,
      breachRingRef.current,
    )

    // Plunge splash when head dives back in (roarU ~ 0.64)
    updateColossalSplash(
      (roarU - 0.63) / 0.3,
      END_XZ[0],
      END_XZ[1],
      plungeSplashRef.current,
      plungeRingRef.current,
    )
  })

  return (
    <group name="lake-monster">
      {/* ─── Segment 0: Fearsome Armored Leviathan Head ─── */}
      <group
        ref={(el) => {
          segRefs.current[0] = el
        }}
        visible={false}
      >
        {/* Broad armored skull */}
        <mesh material={bodyMat} scale={[0.92, 0.72, 1.35]}>
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
        {/* Upper jaw & snout */}
        <mesh position={[0, 0.16, 1.25]} material={bodyMat}>
          <boxGeometry args={[1.1, 0.42, 1.45]} />
        </mesh>
        {/* Wide-open roaring lower jaw */}
        <mesh position={[0, -0.45, 1.1]} rotation={[0.42, 0, 0]} material={bodyMat}>
          <boxGeometry args={[0.96, 0.28, 1.35]} />
        </mesh>
        {/* Sharp 1-bit fangs along upper & lower jaw */}
        {[-0.36, 0, 0.36].map((x, idx) => (
          <group key={`fang-${idx}`}>
            <mesh position={[x, -0.1, 1.72]} rotation={[Math.PI, 0, 0]} material={accentMat}>
              <coneGeometry args={[0.09, 0.34, 4]} />
            </mesh>
            <mesh position={[x * 0.85, -0.34, 1.56]} rotation={[0.35, 0, 0]} material={accentMat}>
              <coneGeometry args={[0.08, 0.28, 4]} />
            </mesh>
          </group>
        ))}
        {/* Swept-back aquatic horns, cheek frills & glowing red eyes */}
        {[-1, 1].map((side) => (
          <group key={`mhead-${side}`}>
            <mesh
              position={[side * 0.62, 0.55, -0.25]}
              rotation={[-0.85, side * 0.32, -side * 0.28]}
              material={accentMat}
            >
              <coneGeometry args={[0.18, 1.55, 5]} />
            </mesh>
            <mesh
              position={[side * 0.92, 0.08, -0.2]}
              rotation={[-0.6, side * 0.75, -side * 0.4]}
              material={bodyMat}
            >
              <coneGeometry args={[0.22, 1.25, 4]} />
            </mesh>
            {/* Glowing crimson monster eye */}
            <mesh position={[side * 0.62, 0.22, 0.88]} material={redEyeMat}>
              <boxGeometry args={[0.2, 0.16, 0.26]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ─── Segments 1..11: Colossal Undulating Serpent Body, Flippers & Tail Fluke ─── */}
      {Array.from({ length: BODY_SEGMENTS - 1 }, (_, idx) => {
        const segIndex = idx + 1
        const t = segIndex / (BODY_SEGMENTS - 1)
        const radius = THREE.MathUtils.lerp(0.95, 0.24, Math.pow(t, 1.15))
        const isFlipperSeg = segIndex === 2 || segIndex === 5
        const isTailTip = segIndex === BODY_SEGMENTS - 1

        return (
          <group
            key={`mseg-${segIndex}`}
            ref={(el) => {
              segRefs.current[segIndex] = el
            }}
            visible={false}
          >
            {/* Scaled torso segment */}
            <mesh material={bodyMat} scale={[radius, radius * 0.92, radius * 1.48]}>
              <dodecahedronGeometry args={[1, 1]} />
            </mesh>
            {/* Tall jagged dorsal fin crest */}
            <mesh
              position={[0, radius * 1.12, 0]}
              rotation={[-0.35, 0, 0]}
              material={accentMat}
            >
              <coneGeometry args={[radius * 0.28, radius * 1.25, 4]} />
            </mesh>

            {/* Sweeping pectoral aquatic flippers */}
            {isFlipperSeg &&
              [-1, 1].map((side) => (
                <mesh
                  key={`flip-${side}`}
                  position={[side * (radius + 0.75), -0.25, -0.2]}
                  rotation={[0.25, side * 0.45, -side * 0.32]}
                  material={bodyMat}
                  scale={[1.45, 0.14, 0.65]}
                >
                  <octahedronGeometry args={[1, 0]} />
                </mesh>
              ))}

            {/* Massive crescent sea-serpent tail fluke */}
            {isTailTip && (
              <group position={[0, 0, -0.85]}>
                <mesh
                  position={[0.75, 0.05, -0.45]}
                  rotation={[0, 0.55, 0.12]}
                  scale={[1.15, 0.14, 0.55]}
                  material={accentMat}
                >
                  <octahedronGeometry args={[1, 0]} />
                </mesh>
                <mesh
                  position={[-0.75, 0.05, -0.45]}
                  rotation={[0, -0.55, -0.12]}
                  scale={[1.15, 0.14, 0.55]}
                  material={accentMat}
                >
                  <octahedronGeometry args={[1, 0]} />
                </mesh>
              </group>
            )}
          </group>
        )
      })}

      {/* ─── Colossal Breach & Plunge Splash Eruptions ─── */}
      <group ref={breachSplashRef} visible={false}>
        {SPLASH_DIRS.map((_, idx) => (
          <mesh key={`bs-${idx}`} material={accentMat}>
            <boxGeometry args={[1, 1, 1]} />
          </mesh>
        ))}
      </group>
      <group ref={plungeSplashRef} visible={false}>
        {SPLASH_DIRS.map((_, idx) => (
          <mesh key={`ps-${idx}`} material={accentMat}>
            <boxGeometry args={[1, 1, 1]} />
          </mesh>
        ))}
      </group>

      {/* Colossal expanding water ripple rings */}
      <mesh
        ref={breachRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={ringGeo}
        material={accentMat}
        visible={false}
      />
      <mesh
        ref={plungeRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={ringGeo}
        material={accentMat}
        visible={false}
      />
    </group>
  )
}
