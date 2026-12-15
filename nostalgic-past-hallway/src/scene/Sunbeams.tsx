import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BAY_Z_POSITIONS, HALLWAY, MOOD_THEMES, type MoodPresetId } from './palette'

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`

const BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBeamColor;
  uniform vec3 uSunColor;
  uniform float uOpacity;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    // vUv.x across width of shaft, vUv.y from bottom (0) to window top (1)
    float horiz = smoothstep(0.0, 0.24, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
    float vert = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));

    // Subtle internal volumetric light striations
    float streaks =
      0.78 +
      0.14 * sin(vUv.x * 18.0 + uTime * 0.45) +
      0.08 * sin(vUv.x * 34.0 - uTime * 0.3 + vUv.y * 4.0);

    float alpha = horiz * vert * streaks * uOpacity;

    // Fade gently at very far distance so corridor stays crisp
    float distFade = 1.0 - smoothstep(uFogNear + 10.0, uFogFar + 8.0, vFogDepth) * 0.65;
    alpha *= distFade;

    vec3 col = mix(uBeamColor, uSunColor, pow(vUv.y, 1.4) * 0.65);
    gl_FragColor = vec4(col, alpha);
  }
`

interface SunbeamsProps {
  mood: MoodPresetId
  enabled: boolean
}

export function Sunbeams({ mood, enabled }: SunbeamsProps) {
  const theme = MOOD_THEMES[mood]
  const matRef = useRef<THREE.ShaderMaterial | null>(null)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBeamColor: { value: new THREE.Color(theme.beamColor) },
      uSunColor: { value: new THREE.Color(theme.sunColor) },
      uOpacity: { value: 0.145 },
      uFogNear: { value: theme.fogNear },
      uFogFar: { value: theme.fogFar },
    }),
    [],
  )

  useEffect(() => {
    if (!matRef.current) return
    matRef.current.uniforms.uBeamColor.value.set(theme.beamColor)
    matRef.current.uniforms.uSunColor.value.set(theme.sunColor)
    matRef.current.uniforms.uFogNear.value = theme.fogNear
    matRef.current.uniforms.uFogFar.value = theme.fogFar
  }, [theme])

  useFrame((_, delta) => {
    if (!matRef.current) return
    matRef.current.uniforms.uTime.value += Math.min(delta, 0.05)
  })

  if (!enabled) return null

  return (
    <group>
      {BAY_Z_POSITIONS.map((z, i) => (
        <group
          key={`beam-${i}`}
          position={[HALLWAY.halfWidth - 1.55, 1.72, z + 0.25]}
          rotation={[0, 0, -0.76]}
        >
          {/* Two slightly crossed translucent planes per window for true 3D volume */}
          <mesh position={[0, 0, -0.55]} rotation={[0.06, 0, 0]}>
            <planeGeometry args={[3.9, 5.1]} />
            <shaderMaterial
              ref={i === 0 ? matRef : undefined}
              uniforms={uniforms}
              vertexShader={BEAM_VERT}
              fragmentShader={BEAM_FRAG}
              transparent
              depthWrite={false}
              blending={THREE.NormalBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0, 0.55]} rotation={[-0.06, 0, 0]}>
            <planeGeometry args={[3.6, 5.1]} />
            <shaderMaterial
              uniforms={uniforms}
              vertexShader={BEAM_VERT}
              fragmentShader={BEAM_FRAG}
              transparent
              depthWrite={false}
              blending={THREE.NormalBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}
