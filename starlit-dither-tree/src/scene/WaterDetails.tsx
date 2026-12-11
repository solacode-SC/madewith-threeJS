import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

const LOTUS_POSITIONS: { x: number; z: number; scale: number; phase: number }[] = [
  { x: -1.85, z: 1.15, scale: 0.14, phase: 0.2 },
  { x: 1.78, z: 1.12, scale: 0.13, phase: 2.4 },
  { x: -0.62, z: -1.32, scale: 0.15, phase: 1.9 },
  { x: -5.0, z: -1.65, scale: 0.14, phase: 0.9 },
  { x: 5.2, z: -1.25, scale: 0.13, phase: 3.1 },
]

const WATER_ROCKS: { x: number; z: number; rx: number; ry: number; rz: number }[] = [
  { x: -3.9, z: 1.6, rx: 0.24, ry: 0.12, rz: 0.2 },
  { x: 4.1, z: 1.4, rx: 0.28, ry: 0.14, rz: 0.22 },
  { x: 2.8, z: -4.2, rx: 0.34, ry: 0.16, rz: 0.26 },
  { x: -4.8, z: -5.4, rx: 0.38, ry: 0.18, rz: 0.28 },
]

const MIST_RIBBONS: { x: number; y: number; z: number; w: number; speed: number; phase: number }[] = [
  { x: -4.5, y: 0.24, z: -5.2, w: 4.8, speed: 0.18, phase: 0.4 },
  { x: 3.8, y: 0.22, z: -6.4, w: 5.4, speed: 0.14, phase: 2.1 },
  { x: -0.5, y: 0.26, z: -10.8, w: 6.2, speed: 0.12, phase: 4.0 },
]

const MIST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const MIST_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;

  void main() {
    // Soft feathered oval wisp that becomes a delicate sparse Bayer-dithered mist veil
    vec2 p = vUv * 2.0 - 1.0;
    float radial = 1.0 - dot(p * vec2(1.0, 1.35), p * vec2(1.0, 1.35));
    if (radial <= 0.0) discard;

    float wave = 0.5 + 0.5 * sin(vUv.x * 10.0 + uTime * 0.6 + uPhase);
    float lum = radial * (0.14 + 0.1 * wave);
    if (lum < 0.04) discard;

    // G = 0.0 so it passes through Bayer dithering as ultra-delicate sparse pixel mist
    gl_FragColor = vec4(lum, 0.0, 0.0, 1.0);
  }
`

interface WaterDetailsProps {
  windEnabled: boolean
}

export function WaterDetails({ windEnabled }: WaterDetailsProps) {
  const boatRef = useRef<THREE.Group>(null)
  const lotusGroupRef = useRef<THREE.Group>(null)
  const driftwoodRef = useRef<THREE.Group>(null)
  const mistMatsRef = useRef<THREE.ShaderMaterial[]>([])

  const { woodMat, rockMat, sharpMat, mistMats, waterRingGeo } = useMemo(() => {
    const wMat = createDitherSurfaceMaterial({
      baseLuminance: 0.9,
      shadowFloor: 0.1,
      rimBoost: 0.25,
      windStrength: 0.0,
      aoBottom: -0.05,
      aoTop: 0.55,
    })

    const rMat = createDitherSurfaceMaterial({
      baseLuminance: 0.82,
      shadowFloor: 0.06,
      rimBoost: 0.22,
      windStrength: 0.0,
      aoBottom: -0.05,
      aoTop: 0.3,
    })

    const sMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    const mMats = MIST_RIBBONS.map(
      (m) =>
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: m.phase },
          },
          vertexShader: MIST_VERT,
          fragmentShader: MIST_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
    )

    const ringGeo = new THREE.RingGeometry(0.92, 1.06, 20)

    return {
      woodMat: wMat,
      rockMat: rMat,
      sharpMat: sMat,
      mistMats: mMats,
      waterRingGeo: ringGeo,
    }
  }, [])

  mistMatsRef.current = mistMats

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = windEnabled ? clock.getElapsedTime() : 0

    // Gentle rocking of the moored wooden rowboat on the lake swell
    if (boatRef.current) {
      boatRef.current.position.y = 0.03 + Math.sin(t * 1.35) * 0.025
      boatRef.current.rotation.z = Math.sin(t * 1.1 + 0.4) * 0.065
      boatRef.current.rotation.x = Math.cos(t * 0.95) * 0.04
      boatRef.current.rotation.y = 0.58 + Math.sin(t * 0.42) * 0.08
    }

    // Gentle bobbing of driftwood log
    if (driftwoodRef.current) {
      driftwoodRef.current.position.y = 0.02 + Math.sin(t * 1.15 + 1.4) * 0.015
      driftwoodRef.current.rotation.z = Math.sin(t * 0.85 + 0.9) * 0.04
    }

    // Gentle bobbing of floating moonlight lotus blossoms
    if (lotusGroupRef.current) {
      const children = lotusGroupRef.current.children
      for (let i = 0; i < children.length; i++) {
        const l = LOTUS_POSITIONS[i]
        children[i].position.y = 0.045 + Math.sin(t * 1.3 + l.phase) * 0.012
      }
    }

    // Animate low drifting mist ribbons
    for (let i = 0; i < mistMatsRef.current.length; i++) {
      if (windEnabled) {
        mistMatsRef.current[i].uniforms.uTime.value += dt
      }
    }
  })

  return (
    <group name="water-details">
      {/* ─── Small Weathered Wooden Mooring Pier & Glowing Lantern Post ─── */}
      <group position={[-1.92, 0, 0.56]} rotation={[0, -0.35, 0]} name="wooden-pier">
        {/* Four wooden pilings rising from lake */}
        {[-0.45, 0.45].map((x) =>
          [-0.22, 0.22].map((z) => (
            <mesh key={`pile-${x}-${z}`} position={[x, 0.08, z]} material={woodMat}>
              <cylinderGeometry args={[0.04, 0.048, 0.42, 6]} />
            </mesh>
          )),
        )}
        {/* Weathered deck planks */}
        {[-0.48, -0.24, 0.0, 0.24, 0.48].map((x, idx) => (
          <mesh key={`plank-${idx}`} position={[x, 0.16, 0]} material={woodMat}>
            <boxGeometry args={[0.19, 0.038, 0.58]} />
          </mesh>
        ))}
        {/* Tall mooring lantern post at the pier tip */}
        <mesh position={[-0.52, 0.46, 0.24]} material={woodMat}>
          <cylinderGeometry args={[0.032, 0.042, 0.96, 6]} />
        </mesh>
        <mesh position={[-0.42, 0.88, 0.24]} rotation={[0, 0, Math.PI / 2]} material={woodMat}>
          <cylinderGeometry args={[0.018, 0.018, 0.26, 5]} />
        </mesh>
        {/* Glowing hanging star-lantern */}
        <mesh position={[-0.31, 0.78, 0.24]} material={sharpMat}>
          <octahedronGeometry args={[0.068, 0]} />
        </mesh>
      </group>

      {/* ─── Poetic Wooden Rowboat gently bobbing in the calm bay ─── */}
      <group ref={boatRef} position={[-3.25, 0.03, 0.72]} rotation={[0, 0.58, 0]} scale={0.62}>
        {/* Curved hull shell */}
        <mesh position={[0, 0.14, 0]} scale={[0.52, 0.24, 1.35]} material={woodMat}>
          <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]} />
        </mesh>
        {/* Crisp gunwale rim */}
        <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.52, 1.32, 1]} material={sharpMat}>
          <torusGeometry args={[1, 0.035, 6, 24]} />
        </mesh>
        {/* Wooden rowing benches */}
        <mesh position={[0, 0.15, 0.22]} material={woodMat}>
          <boxGeometry args={[0.84, 0.045, 0.18]} />
        </mesh>
        <mesh position={[0, 0.15, -0.35]} material={woodMat}>
          <boxGeometry args={[0.76, 0.045, 0.18]} />
        </mesh>
        {/* Resting oar diagonally across gunwale */}
        <mesh position={[0.16, 0.21, -0.05]} rotation={[0.08, 0.26, 0.06]} material={sharpMat}>
          <cylinderGeometry args={[0.022, 0.022, 1.85, 5]} />
        </mesh>
        {/* Tiny glowing star-lantern perched on the bow */}
        <mesh position={[0, 0.28, 1.18]} material={sharpMat}>
          <octahedronGeometry args={[0.08, 0]} />
        </mesh>
        {/* Crisp water contact ripple ring */}
        <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.72, 1.48, 1]} geometry={waterRingGeo} material={sharpMat} />
      </group>

      {/* ─── Floating Moonlight Lotus Blossoms ─── */}
      <group ref={lotusGroupRef} name="moonlight-lotuses">
        {LOTUS_POSITIONS.map((l, idx) => (
          <group key={`lotus-${idx}`} position={[l.x, 0.045, l.z]} scale={l.scale}>
            {[0, 1, 2, 3, 4, 5].map((p) => {
              const a = (p / 6) * Math.PI * 2
              return (
                <mesh
                  key={p}
                  position={[Math.cos(a) * 0.42, 0.12, Math.sin(a) * 0.42]}
                  rotation={[Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45]}
                  material={sharpMat}
                >
                  <coneGeometry args={[0.24, 0.62, 4]} />
                </mesh>
              )
            })}
            <mesh position={[0, 0.18, 0]} material={sharpMat}>
              <sphereGeometry args={[0.22, 6, 5]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ─── Floating Driftwood Log near the right bay ─── */}
      <group ref={driftwoodRef} position={[3.35, 0.02, 0.45]} rotation={[0, -0.45, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={woodMat}>
          <cylinderGeometry args={[0.055, 0.085, 1.15, 7]} />
        </mesh>
        <mesh position={[0.22, 0.07, 0.12]} rotation={[0.45, 0.3, -0.6]} material={woodMat}>
          <cylinderGeometry args={[0.02, 0.04, 0.36, 5]} />
        </mesh>
      </group>

      {/* ─── Half-Submerged Water Stones with Crisp Shoreline Rings ─── */}
      {WATER_ROCKS.map((r, idx) => (
        <group key={`wrock-${idx}`} position={[r.x, 0, r.z]}>
          <mesh position={[0, 0.02, 0]} scale={[r.rx, r.ry, r.rz]} material={rockMat}>
            <dodecahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[r.rx * 1.15, r.rz * 1.15, 1]}
            geometry={waterRingGeo}
            material={sharpMat}
          />
        </group>
      ))}

      {/* ─── Delicate Drifting Lake Mist Ribbons ─── */}
      {MIST_RIBBONS.map((m, idx) => (
        <mesh key={`mist-${idx}`} position={[m.x, m.y, m.z]} material={mistMats[idx]}>
          <planeGeometry args={[m.w, 0.52]} />
        </mesh>
      ))}
    </group>
  )
}
