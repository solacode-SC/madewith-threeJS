import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HALLWAY, MOOD_THEMES, type MoodPresetId } from './palette'

const HALO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const HALO_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float pulse = 0.94 + 0.06 * sin(uTime * 1.4);
    float glow = exp(-d * d * 2.6) * pulse;
    float core = exp(-d * d * 9.0);
    vec3 col = mix(uOuterColor, uCoreColor, core);
    gl_FragColor = vec4(col, glow * 0.78);
  }
`

interface MemoryDoorwayProps {
  mood: MoodPresetId
}

export function MemoryDoorway({ mood }: MemoryDoorwayProps) {
  const theme = MOOD_THEMES[mood]
  const haloMatRef = useRef<THREE.ShaderMaterial | null>(null)

  const haloUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#fffdf4') },
      uOuterColor: { value: new THREE.Color('#f7b9a4') },
    }),
    [],
  )

  useFrame((_, delta) => {
    if (haloMatRef.current) {
      haloMatRef.current.uniforms.uTime.value += Math.min(delta, 0.05)
    }
  })

  const endZ = HALLWAY.endZ

  return (
    <group position={[0, 0, endZ]}>
      {/* End corridor rose-plum wall */}
      <mesh position={[0, HALLWAY.height * 0.5, 0]}>
        <planeGeometry args={[HALLWAY.width + 0.4, HALLWAY.height + 0.4]} />
        <meshBasicMaterial color={theme.fogHex} />
      </mesh>

      {/* Bright glowing doorway portal at vanishing point */}
      <mesh position={[0, 1.68, 0.08]}>
        <planeGeometry args={[1.45, 2.72]} />
        <meshBasicMaterial color="#fffdf5" fog={false} />
      </mesh>

      {/* Soft rounded arch cap */}
      <mesh position={[0, 3.02, 0.08]}>
        <circleGeometry args={[0.725, 20, 0, Math.PI]} />
        <meshBasicMaterial color="#fffdf5" fog={false} />
      </mesh>

      {/* Layered radiant rose-gold atmospheric halo */}
      <mesh position={[0, 1.95, 0.16]}>
        <planeGeometry args={[6.2, 5.4]} />
        <shaderMaterial
          ref={haloMatRef}
          uniforms={haloUniforms}
          vertexShader={HALO_VERT}
          fragmentShader={HALO_FRAG}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>
    </group>
  )
}
