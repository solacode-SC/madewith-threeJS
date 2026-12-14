import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  GALACTIC_ORBIT_RADIUS,
  GALACTIC_WAVE_AMP,
  GALACTIC_WAVE_CYCLES,
  GALACTIC_WAVE_PHASE,
} from './galacticMath'

interface GalacticWaveRibbonProps {
  visible: boolean
  sunThetaRef: React.RefObject<number>
}

const RIBBON_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vY;
  void main() {
    vUv = uv;
    vY = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RIBBON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSunU;
  varying vec2 vUv;
  varying float vY;

  void main() {
    // vUv.y = 0 at galactic midplane (y=0), 1 at the undulating solar orbit edge
    float edgeGlow = pow(vUv.y, 3.2);

    // Fine vertical telemetry drop-lines connecting the undulating orbit to the galactic plane
    float tickPattern = smoothstep(0.82, 0.98, abs(sin(vUv.x * 3.14159 * 260.0)));
    float majorTick = smoothstep(0.94, 0.995, abs(sin(vUv.x * 3.14159 * 52.0)));

    // Distance along the circle to the Sun's current orbital position (wraps 0..1)
    float du = abs(vUv.x - uSunU);
    du = min(du, 1.0 - du);
    float sunProximity = exp(-du * 9.0);

    // Emerald / olive-jade scientific membrane + warm gold top rim (matching reference images)
    vec3 emeraldFill = vec3(0.08, 0.34, 0.16);
    vec3 jadeTick = vec3(0.28, 0.62, 0.34);
    vec3 goldRim = vec3(1.18, 0.88, 0.42);

    vec3 col = mix(emeraldFill, jadeTick, tickPattern * 0.65 + majorTick * 0.45);
    col = mix(col, goldRim, edgeGlow * 0.85 + sunProximity * edgeGlow * 0.5);

    // Subtle shimmer pulse
    float shimmer = 0.88 + 0.12 * sin(vUv.x * 62.83 - uTime * 1.4);

    float curtainAlpha = (0.09 + 0.14 * vUv.y + tickPattern * 0.12 + majorTick * 0.12 + edgeGlow * 0.52);
    curtainAlpha *= (0.78 + 0.55 * sunProximity) * shimmer;

    // Fade very gently right at the zero-crossings where height ~ 0
    float ampMask = smoothstep(0.08, 0.85, abs(vY));
    curtainAlpha *= mix(0.45, 1.0, ampMask);

    gl_FragColor = vec4(col, clamp(curtainAlpha, 0.0, 0.78));
  }
`

export function GalacticWaveRibbon({ visible, sunThetaRef }: GalacticWaveRibbonProps) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunU: { value: 0 },
    }),
    []
  )

  const { curtainGeo, topSplineGeo, baseRingGeo } = useMemo(() => {
    const segments = 360
    // 1. Undulating vertical curtain mesh between y = 0 and y = wave(theta)
    const positions = new Float32Array((segments + 1) * 2 * 3)
    const uvs = new Float32Array((segments + 1) * 2 * 2)
    const indices: number[] = []

    const topPoints: THREE.Vector3[] = []
    const basePoints: THREE.Vector3[] = []

    for (let i = 0; i <= segments; i++) {
      const u = i / segments
      const theta = u * Math.PI * 2
      const x = Math.cos(theta) * GALACTIC_ORBIT_RADIUS
      const z = Math.sin(theta) * GALACTIC_ORBIT_RADIUS
      const y =
        Math.sin(theta * GALACTIC_WAVE_CYCLES + GALACTIC_WAVE_PHASE) * GALACTIC_WAVE_AMP

      // Bottom vertex on galactic plane (y = 0)
      const bIdx = i * 2
      positions[bIdx * 3] = x
      positions[bIdx * 3 + 1] = 0
      positions[bIdx * 3 + 2] = z
      uvs[bIdx * 2] = u
      uvs[bIdx * 2 + 1] = 0

      // Top vertex on undulating solar path (y = wave)
      const tIdx = i * 2 + 1
      positions[tIdx * 3] = x
      positions[tIdx * 3 + 1] = y
      positions[tIdx * 3 + 2] = z
      uvs[tIdx * 2] = u
      uvs[tIdx * 2 + 1] = 1

      topPoints.push(new THREE.Vector3(x, y, z))
      basePoints.push(new THREE.Vector3(x, 0, z))

      if (i < segments) {
        const a = i * 2
        const b = a + 1
        const c = a + 2
        const d = a + 3
        indices.push(a, b, c, b, d, c)
      }
    }

    const curtain = new THREE.BufferGeometry()
    curtain.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    curtain.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    curtain.setIndex(indices)

    const topSpline = new THREE.BufferGeometry().setFromPoints(topPoints)
    const baseRing = new THREE.BufferGeometry().setFromPoints(basePoints)

    return { curtainGeo: curtain, topSplineGeo: topSpline, baseRingGeo: baseRing }
  }, [])

  const topLineObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: '#ffdb8a',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    return new THREE.Line(topSplineGeo, mat)
  }, [topSplineGeo])

  const baseLineObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: '#3f8a58',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    return new THREE.Line(baseRingGeo, mat)
  }, [baseRingGeo])

  const groupRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    uniforms.uTime.value += Math.min(delta, 0.05)
    const rawTheta = sunThetaRef.current ?? 0
    const normalized = ((rawTheta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    uniforms.uSunU.value = normalized / (Math.PI * 2)
  })

  if (!visible) return null

  return (
    <group ref={groupRef} name="galactic-wave-ribbon">
      {/* Vertical emerald-jade coordinate curtain with tick lines */}
      <mesh geometry={curtainGeo} renderOrder={2}>
        <shaderMaterial
          vertexShader={RIBBON_VERT}
          fragmentShader={RIBBON_FRAG}
          uniforms={uniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Luminous golden solar orbital wave spline */}
      <primitive object={topLineObj} renderOrder={3} />

      {/* Subtle emerald galactic midplane reference ring */}
      <primitive object={baseLineObj} renderOrder={2} />
    </group>
  )
}
