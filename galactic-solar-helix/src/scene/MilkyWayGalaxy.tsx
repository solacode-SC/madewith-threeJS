import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface MilkyWayGalaxyProps {
  timeScale: number
}

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vTwinkle = 0.72 + 0.28 * sin(uTime * 2.4 + aPhase);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(1.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (190.0 / dist), 1.2, 26.0);
  }
`

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Bright pinpoint core + soft golden halo
    float core = exp(-d * d * 28.0);
    float halo = exp(-d * 5.2) * 0.55;
    float alpha = (core + halo) * vTwinkle;

    gl_FragColor = vec4(vColor * (1.0 + core * 0.85), alpha);
  }
`

export function MilkyWayGalaxy({ timeScale }: MilkyWayGalaxyProps) {
  const groupRef = useRef<THREE.Group>(null)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    }),
    []
  )

  const geometry = useMemo(() => {
    const count = 34000
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)

    const coreColor = new THREE.Color('#fff4d6')
    const armGold = new THREE.Color('#ffba52')
    const armAmber = new THREE.Color('#e07a24')
    const outerCopper = new THREE.Color('#8f4d1f')
    const blueGiant = new THREE.Color('#b8dcff')
    const tmp = new THREE.Color()

    const numArms = 4
    const maxRadius = 46

    for (let i = 0; i < count; i++) {
      // Distribution: dense near core & luminous along spiral arms, sparse outer halo
      const isArmStar = i < count * 0.84
      const u = Math.random()
      const r = isArmStar
        ? 4.4 + Math.pow(u, 1.38) * (maxRadius - 4.4)
        : 3.5 + Math.pow(u, 0.85) * (maxRadius * 1.15)

      const radiusNorm = (r - 4.0) / maxRadius
      const armIndex = i % numArms
      const armBaseAngle = (armIndex / numArms) * Math.PI * 2
      // Tight golden logarithmic spiral wind matching the reference images
      const spiralTwist = Math.log(r * 0.28 + 1.0) * 3.85

      // Tighter scatter on the 2 primary arms, slightly broader on secondary arms
      const isPrimary = armIndex % 2 === 0
      const scatterScale = isArmStar
        ? (isPrimary ? 0.16 : 0.24) + radiusNorm * 0.42
        : Math.PI * 2

      // Gaussian-like angular scatter
      const randSpread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.66
      const angle = armBaseAngle + spiralTwist + randSpread * scatterScale

      // Vertical disk thickness: slightly thicker near core bulge, thin in outer arms
      const verticalSpread = (0.35 + Math.exp(-radiusNorm * 4.0) * 1.35 + radiusNorm * 0.65)
      const y = (Math.random() + Math.random() - 1.0) * verticalSpread

      positions[i * 3] = Math.cos(angle) * r
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = Math.sin(angle) * r

      // Color grading: blazing white-gold core -> radiant amber arms -> copper rim
      if (Math.random() < 0.035 && radiusNorm > 0.25) {
        tmp.copy(blueGiant)
      } else if (radiusNorm < 0.22) {
        tmp.copy(coreColor).lerp(armGold, radiusNorm / 0.22)
      } else if (radiusNorm < 0.65) {
        tmp.copy(armGold).lerp(armAmber, (radiusNorm - 0.22) / 0.43)
      } else {
        tmp.copy(armAmber).lerp(outerCopper, (radiusNorm - 0.65) / 0.35)
      }

      // Slight brightness boost for stars tightly hugging the spiral ridge
      const ridgeBoost = isArmStar && Math.abs(randSpread) < 0.28 ? 1.22 : 0.82
      colors[i * 3] = tmp.r * ridgeBoost
      colors[i * 3 + 1] = tmp.g * ridgeBoost
      colors[i * 3 + 2] = tmp.b * ridgeBoost

      const sparkle = Math.random() < 0.06 ? 1.9 + Math.random() * 1.4 : 0.55 + Math.random() * 0.95
      sizes[i] = sparkle * (isPrimary ? 1.1 : 0.88)
      phases[i] = Math.random() * Math.PI * 2
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    return geo
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05) * timeScale
    uniforms.uTime.value += dt
    if (groupRef.current) {
      // Gentle galactic rotation
      groupRef.current.rotation.y += dt * 0.018
    }
  })

  return (
    <group ref={groupRef} name="milky-way-galaxy">
      <points geometry={geometry} renderOrder={1}>
        <shaderMaterial
          vertexShader={STAR_VERT}
          fragmentShader={STAR_FRAG}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
