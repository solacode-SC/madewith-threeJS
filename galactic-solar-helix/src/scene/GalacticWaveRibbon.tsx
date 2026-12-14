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
    // vUv.y = 0 at galactic midplane (y = 0), 1 at undulating solar orbit curve
    float edgeGlow = pow(vUv.y, 3.6);

    // Fine vertical scientific altitude telemetry ticks
    float tickPattern = smoothstep(0.84, 0.985, abs(sin(vUv.x * 3.14159265 * 280.0)));
    float majorTick = smoothstep(0.955, 0.996, abs(sin(vUv.x * 3.14159265 * 56.0)));

    // Subtle horizontal altitude iso-line halfway up the membrane
    float midIso = exp(-pow((vUv.y - 0.5) * 42.0, 2.0)) * 0.24;

    // Distance along the galactic circle to the Sun's current orbital angle
    float du = abs(vUv.x - uSunU);
    du = min(du, 1.0 - du);
    float sunProximity = exp(-du * 9.5);

    vec3 emeraldFill = vec3(0.06, 0.30, 0.18);
    vec3 jadeTick = vec3(0.24, 0.64, 0.42);
    vec3 goldRim = vec3(1.18, 0.88, 0.44);

    vec3 col = mix(emeraldFill, jadeTick, tickPattern * 0.58 + majorTick * 0.45 + midIso);
    col = mix(col, goldRim, edgeGlow * 0.85 + sunProximity * edgeGlow * 0.48);

    float shimmer = 0.90 + 0.10 * sin(vUv.x * 62.83 - uTime * 1.25);

    float curtainAlpha =
      0.065 +
      0.11 * vUv.y +
      tickPattern * 0.095 +
      majorTick * 0.11 +
      midIso * 0.16 +
      edgeGlow * 0.48;
    curtainAlpha *= (0.74 + 0.58 * sunProximity) * shimmer;

    // Fade gently at galactic plane zero-crossings
    float ampMask = smoothstep(0.08, 0.85, abs(vY));
    curtainAlpha *= mix(0.42, 1.0, ampMask);

    gl_FragColor = vec4(col, clamp(curtainAlpha, 0.0, 0.72));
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

  const { curtainGeo, topSplineGeo, baseRingGeo, nodePositions } = useMemo(() => {
    const segments = 480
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

      const bIdx = i * 2
      positions[bIdx * 3] = x
      positions[bIdx * 3 + 1] = 0
      positions[bIdx * 3 + 2] = z
      uvs[bIdx * 2] = u
      uvs[bIdx * 2 + 1] = 0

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

    // Compute exact galactic-midplane crossing nodes (2 * GALACTIC_WAVE_CYCLES nodes around the orbit)
    const nodes: [number, number, number][] = []
    const totalCrossings = GALACTIC_WAVE_CYCLES * 2
    for (let k = 0; k < totalCrossings; k++) {
      const th = (k * Math.PI - GALACTIC_WAVE_PHASE) / GALACTIC_WAVE_CYCLES
      nodes.push([
        Math.cos(th) * GALACTIC_ORBIT_RADIUS,
        0,
        Math.sin(th) * GALACTIC_ORBIT_RADIUS,
      ])
    }

    return {
      curtainGeo: curtain,
      topSplineGeo: topSpline,
      baseRingGeo: baseRing,
      nodePositions: nodes,
    }
  }, [])

  const topLineObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: '#ffdf92',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    return new THREE.Line(topSplineGeo, mat)
  }, [topSplineGeo])

  const baseLineObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: '#46a874',
      transparent: true,
      opacity: 0.26,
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
      {/* Vertical emerald-jade coordinate curtain with telemetry ticks */}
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

      {/* Galactic midplane crossing node markers (~32 Myr intervals) */}
      {nodePositions.map((pos, idx) => (
        <mesh key={idx} position={pos} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <ringGeometry args={[0.16, 0.28, 24]} />
          <meshBasicMaterial
            color="#72f0b0"
            transparent
            opacity={0.45}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}
