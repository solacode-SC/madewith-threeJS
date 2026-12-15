import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HALL, MOOD_THEMES, type MoodPresetId } from './palette'

const RAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RAY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uRimCol;
  uniform vec3 uSunCore;
  varying vec2 vUv;

  void main() {
    float horiz = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
    float vert = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
    float streaks = 0.72 + 0.18 * sin(vUv.x * 16.0 + uTime * 0.25) + 0.10 * cos(vUv.x * 30.0 - uTime * 0.18);
    float alpha = horiz * vert * streaks * 0.135;
    vec3 col = mix(uRimCol, uSunCore, pow(vUv.y, 1.3) * 0.65);
    gl_FragColor = vec4(col, alpha);
  }
`

const DUST_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  varying float vAlpha;
  varying float vWarm;

  void main() {
    vec3 pos = position;
    float t = uTime * aSpeed + aPhase;
    pos.x += sin(t * 0.65) * 0.35;
    pos.y += sin(t * 0.45 + 1.2) * 0.28;
    pos.z += cos(t * 0.55) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * clamp(10.0 / max(2.2, -mvPos.z), 0.55, 2.6);

    vAlpha = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 1.9), 2.0);
    vWarm = fract(aPhase * 3.71);
  }
`

const DUST_FRAG = /* glsl */ `
  uniform vec3 uRimCol;
  uniform vec3 uSunCore;
  varying float vAlpha;
  varying float vWarm;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    if (max(abs(p.x), abs(p.y)) > 0.46) discard;
    vec3 col = mix(uRimCol, uSunCore, vWarm);
    gl_FragColor = vec4(col, vAlpha * 0.9);
  }
`

interface GoldenAtmosphereProps {
  mood: MoodPresetId
  sunbeamsEnabled: boolean
  dustEnabled: boolean
}

export function GoldenAtmosphere({
  mood,
  sunbeamsEnabled,
  dustEnabled,
}: GoldenAtmosphereProps) {
  const theme = MOOD_THEMES[mood]
  const rayMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const dustMatRef = useRef<THREE.ShaderMaterial | null>(null)

  const rayUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRimCol: { value: new THREE.Color(theme.rimGold) },
      uSunCore: { value: new THREE.Color(theme.sunCore) },
    }),
    [],
  )

  const dustUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRimCol: { value: new THREE.Color(theme.rimGold) },
      uSunCore: { value: new THREE.Color(theme.sunCore) },
    }),
    [],
  )

  useEffect(() => {
    if (rayMatRef.current) {
      rayMatRef.current.uniforms.uRimCol.value.set(theme.rimGold)
      rayMatRef.current.uniforms.uSunCore.value.set(theme.sunCore)
    }
    if (dustMatRef.current) {
      dustMatRef.current.uniforms.uRimCol.value.set(theme.rimGold)
      dustMatRef.current.uniforms.uSunCore.value.set(theme.sunCore)
    }
  }, [theme])

  const dustGeo = useMemo(() => {
    const count = 240
    const pos = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const phase = new Float32Array(count)
    const speed = new Float32Array(count)

    let seed = 77315
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }

    for (let i = 0; i < count; i++) {
      // Concentrate glowing dust motes in the golden sunlit zone, with softer drift throughout the hall
      const inBeam = i < 160
      pos[i * 3] = inBeam ? -4.2 + rand() * 9.8 : (rand() - 0.5) * 17.0
      pos[i * 3 + 1] = 0.6 + rand() * 13.8
      pos[i * 3 + 2] = inBeam ? -9.2 + rand() * 9.5 : (rand() - 0.5) * 18.0
      size[i] = 1.6 + rand() * 2.4
      phase[i] = rand() * Math.PI * 2
      speed[i] = 0.4 + rand() * 0.65
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    return geo
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (rayMatRef.current) rayMatRef.current.uniforms.uTime.value += dt
    if (dustMatRef.current) dustMatRef.current.uniforms.uTime.value += dt
  })

  return (
    <group>
      {/* Volumetric Golden Sunbeams Streaming Through the Gothic Window */}
      {sunbeamsEnabled && (
        <group
          position={[HALL.windowCenterX + 1.35, 5.4, -5.6]}
          rotation={[0.42, -0.22, -0.22]}
        >
          <mesh position={[0, 0, -0.4]}>
            <planeGeometry args={[5.8, 12.6]} />
            <shaderMaterial
              ref={rayMatRef}
              uniforms={rayUniforms}
              vertexShader={RAY_VERT}
              fragmentShader={RAY_FRAG}
              transparent
              depthWrite={false}
              blending={THREE.NormalBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0.4, -0.2, 0.6]} rotation={[0, 0.35, 0]}>
            <planeGeometry args={[5.4, 12.2]} />
            <shaderMaterial
              uniforms={rayUniforms}
              vertexShader={RAY_VERT}
              fragmentShader={RAY_FRAG}
              transparent
              depthWrite={false}
              blending={THREE.NormalBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Drifting Golden Dust Motes & Sunlit Pixel Sparks */}
      {dustEnabled && (
        <points geometry={dustGeo} frustumCulled={false}>
          <shaderMaterial
            ref={dustMatRef}
            uniforms={dustUniforms}
            vertexShader={DUST_VERT}
            fragmentShader={DUST_FRAG}
            transparent
            depthWrite={false}
            blending={THREE.NormalBlending}
          />
        </points>
      )}
    </group>
  )
}
