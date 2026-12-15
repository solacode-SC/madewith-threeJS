import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HALLWAY } from './palette'

const ORB_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec3 pos = position;
    float t = uTime * aSpeed + aPhase;
    pos.x += sin(t * 0.7) * 0.28;
    pos.y += sin(t * 0.55 + 1.4) * 0.22;
    pos.z += cos(t * 0.45) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float sizeScale = clamp(7.5 / max(1.8, -mvPos.z), 0.45, 2.2);
    gl_PointSize = aSize * sizeScale * uPixelRatio;

    vAlpha = 0.45 + 0.35 * sin(t * 1.45);
    vWarmth = fract(aPhase * 3.17);
  }
`

const ORB_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;

    // Crisp retro bokeh circle with soft inner glow
    float disc = 1.0 - smoothstep(0.32, 0.5, r);
    vec3 gold = vec3(0.97, 0.80, 0.44);
    vec3 cream = vec3(1.0, 0.96, 0.78);
    vec3 col = mix(gold, cream, vWarmth);

    gl_FragColor = vec4(col, disc * vAlpha * 0.85);
  }
`

const SPARKLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  varying float vTwinkle;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.9 + aPhase) * 0.14;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float sizeScale = clamp(6.5 / max(2.0, -mvPos.z), 0.5, 1.8);
    gl_PointSize = aSize * sizeScale * uPixelRatio;

    vTwinkle = pow(0.5 + 0.5 * sin(uTime * 2.8 + aPhase * 3.0), 2.5);
  }
`

const SPARKLE_FRAG = /* glsl */ `
  varying float vTwinkle;

  void main() {
    vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
    // 4-point diamond pixel sparkle
    float star = max(
      (1.0 - smoothstep(0.0, 0.22, p.x)) * (1.0 - smoothstep(0.0, 0.95, p.y)),
      (1.0 - smoothstep(0.0, 0.22, p.y)) * (1.0 - smoothstep(0.0, 0.95, p.x))
    );
    if (star < 0.08) discard;
    vec3 col = vec3(1.0, 0.97, 0.84);
    gl_FragColor = vec4(col, star * (0.25 + 0.75 * vTwinkle));
  }
`

interface DustMotesProps {
  enabled: boolean
}

export function DustMotes({ enabled }: DustMotesProps) {
  const orbMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const sparkleMatRef = useRef<THREE.ShaderMaterial | null>(null)

  const { orbGeo, sparkleGeo } = useMemo(() => {
    const orbCount = 135
    const orbPos = new Float32Array(orbCount * 3)
    const orbSize = new Float32Array(orbCount)
    const orbPhase = new Float32Array(orbCount)
    const orbSpeed = new Float32Array(orbCount)

    let seed = 42421
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }

    for (let i = 0; i < orbCount; i++) {
      orbPos[i * 3] = (rand() - 0.5) * (HALLWAY.width - 0.5)
      orbPos[i * 3 + 1] = 0.25 + rand() * (HALLWAY.height - 0.6)
      orbPos[i * 3 + 2] = HALLWAY.startZ - 2.0 - rand() * (HALLWAY.startZ - HALLWAY.endZ - 6.0)
      // Mix of delicate motes and a few soft warm bokeh orbs
      orbSize[i] = rand() < 0.14 ? 3.2 + rand() * 2.4 : 1.2 + rand() * 1.6
      orbPhase[i] = rand() * Math.PI * 2
      orbSpeed[i] = 0.45 + rand() * 0.65
    }

    const oGeo = new THREE.BufferGeometry()
    oGeo.setAttribute('position', new THREE.BufferAttribute(orbPos, 3))
    oGeo.setAttribute('aSize', new THREE.BufferAttribute(orbSize, 1))
    oGeo.setAttribute('aPhase', new THREE.BufferAttribute(orbPhase, 1))
    oGeo.setAttribute('aSpeed', new THREE.BufferAttribute(orbSpeed, 1))

    const sparkleCount = 65
    const spPos = new Float32Array(sparkleCount * 3)
    const spSize = new Float32Array(sparkleCount)
    const spPhase = new Float32Array(sparkleCount)

    for (let i = 0; i < sparkleCount; i++) {
      spPos[i * 3] = (rand() - 0.5) * (HALLWAY.width - 0.8)
      spPos[i * 3 + 1] = 0.18 + rand() * 2.4
      spPos[i * 3 + 2] = HALLWAY.startZ - 2.5 - rand() * 44.0
      spSize[i] = 2.4 + rand() * 2.0
      spPhase[i] = rand() * Math.PI * 2
    }

    const sGeo = new THREE.BufferGeometry()
    sGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3))
    sGeo.setAttribute('aSize', new THREE.BufferAttribute(spSize, 1))
    sGeo.setAttribute('aPhase', new THREE.BufferAttribute(spPhase, 1))

    return { orbGeo: oGeo, sparkleGeo: sGeo }
  }, [])

  const orbUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  const sparkleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const dpr = Math.min(state.gl.getPixelRatio(), 2)
    if (orbMatRef.current) {
      orbMatRef.current.uniforms.uTime.value += dt
      orbMatRef.current.uniforms.uPixelRatio.value = dpr
    }
    if (sparkleMatRef.current) {
      sparkleMatRef.current.uniforms.uTime.value += dt
      sparkleMatRef.current.uniforms.uPixelRatio.value = dpr
    }
  })

  if (!enabled) return null

  return (
    <group>
      <points geometry={orbGeo} frustumCulled={false}>
        <shaderMaterial
          ref={orbMatRef}
          uniforms={orbUniforms}
          vertexShader={ORB_VERT}
          fragmentShader={ORB_FRAG}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </points>
      <points geometry={sparkleGeo} frustumCulled={false}>
        <shaderMaterial
          ref={sparkleMatRef}
          uniforms={sparkleUniforms}
          vertexShader={SPARKLE_VERT}
          fragmentShader={SPARKLE_FRAG}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </points>
    </group>
  )
}
