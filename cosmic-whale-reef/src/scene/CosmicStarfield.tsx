import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { WhaleFeedingState } from './palette'

// Smooth circular anti-aliased multi-spectral stars with optional optical diffraction cross
const STAR_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uTwinkleEnabled;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aPhase;
  attribute float aKind; // 0 = pinpoint star, 1 = 4-point diffraction beacon
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vKind;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vKind = aKind;

    float tw = 0.65 + 0.35 * sin(uTime * (1.8 + mod(aPhase, 2.4)) + aPhase * 12.0);
    vTwinkle = mix(0.88, tw, uTwinkleEnabled);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float distScale = 280.0 / max(14.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * distScale * (0.9 + 0.18 * vTwinkle), 2.0, 22.0);
  }
`

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vKind;
  varying float vTwinkle;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    float core = exp(-d * d * 32.0);
    float halo = exp(-d * 5.8) * 0.48;
    float spike = 0.0;

    if (vKind > 0.5) {
      float sx = exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 6.0);
      float sy = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 6.0);
      spike = (sx + sy) * 0.72;
    }

    float intensity = (core * 1.45 + halo + spike) * vTwinkle;
    if (intensity < 0.015) discard;
    gl_FragColor = vec4(vColor * (1.05 + core * 0.65), clamp(intensity, 0.0, 1.0));
  }
`

// Translucent rising underwater ocean air bubbles & bioluminescent plankton
const BUBBLE_VERT = /* glsl */ `
  uniform float uPixelRatio;
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;

  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float distScale = 120.0 / max(2.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * distScale, 2.0, 14.0);
  }
`

const BUBBLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    // Glossy bubble rim + tiny specular highlight dot
    float rim = smoothstep(0.18, 0.45, d) * smoothstep(0.5, 0.42, d);
    float spec = exp(-length(p - vec2(-0.14, -0.14)) * 16.0);
    float fill = smoothstep(0.5, 0.0, d) * 0.16;
    float alpha = clamp(rim * 0.65 + spec * 0.85 + fill, 0.0, 0.88);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(vColor * (0.85 + spec * 0.65), alpha);
  }
`

// Star Breach & Feeding Gulp radial bubble/stardust burst
const BURST_VERT = /* glsl */ `
  uniform float uAge;
  uniform vec3 uOrigin;
  uniform float uPixelRatio;

  attribute vec3 aVelocity;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float life = clamp(uAge / 2.0, 0.0, 1.0);
    vAlpha = (1.0 - life) * smoothstep(0.0, 0.06, life);

    vec3 pos = uOrigin + aVelocity * uAge + vec3(0.0, 0.65 * uAge * uAge, 0.0);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((1.0 - life * 0.55) * uPixelRatio * 95.0 / max(2.0, -mvPos.z), 1.8, 13.0);
  }
`

const BURST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.02) discard;
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float glow = exp(-d * d * 24.0) + smoothstep(0.24, 0.44, d) * smoothstep(0.5, 0.42, d) * 0.55;
    gl_FragColor = vec4(vColor, clamp(glow * vAlpha, 0.0, 1.0));
  }
`

function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface CosmicStarfieldProps {
  starlightEnabled: boolean
  speedMultiplier?: number
  burstRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
  feedingStateRef: React.RefObject<WhaleFeedingState>
}

export function CosmicStarfield({
  starlightEnabled,
  speedMultiplier = 1,
  burstRef,
  feedingStateRef,
}: CosmicStarfieldProps) {
  const starPointsRef = useRef<THREE.Points | null>(null)
  const driftPointsRef = useRef<THREE.Points | null>(null)
  const simTimeRef = useRef(0)
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

  // 1. 4,200 luminous sky & deep-space stars
  const { starGeo, starMat } = useMemo(() => {
    const rng = seededRandom(9001)
    const count = 4200

    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const kinds = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    const cGold = new THREE.Color('#fff1a8')
    const cWhite = new THREE.Color('#ffffff')
    const cCyan = new THREE.Color('#9af4ff')
    const cBlue = new THREE.Color('#bad2ff')
    const cPink = new THREE.Color('#ffd6f5')

    for (let i = 0; i < count; i++) {
      // Spread 4,200 stars deep through the 540-radius cosmos so even at 3x zoom-out you stay surrounded by stars!
      const isNearParallax = i < count * 0.28
      const r = isNearParallax ? 68.0 + rng() * 95.0 : 165.0 + rng() * 260.0
      const theta = rng() * Math.PI * 2
      const cosPhi = i < count * 0.72 ? -0.22 + rng() * 1.22 : 2 * rng() - 1
      const phi = Math.acos(Math.max(-1, Math.min(1, cosPhi)))

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      const isCross = rng() > 0.86
      kinds[i] = isCross ? 1.0 : 0.0
      sizes[i] = isCross ? 2.1 + rng() * 1.9 : 0.85 + Math.pow(rng(), 1.8) * 1.85
      phases[i] = rng() * 10.0

      const pick = rng()
      const col =
        pick < 0.36 ? cWhite : pick < 0.60 ? cBlue : pick < 0.78 ? cGold : pick < 0.92 ? cCyan : cPink
      const dim = 0.62 + rng() * 0.38
      colors[i * 3] = col.r * dim
      colors[i * 3 + 1] = col.g * dim
      colors[i * 3 + 2] = col.b * dim
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTwinkleEnabled: { value: 1 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { starGeo: geo, starMat: mat }
  }, [pixelRatio])

  // 2. 220 rising ocean air bubbles & bioluminescent marine snow drifting up from the seagrass meadow
  const { driftGeo, driftMat, driftBasePos } = useMemo(() => {
    const rng = seededRandom(3141)
    const count = 220
    const positions = new Float32Array(count * 3)
    const base = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    const cBubble = new THREE.Color('#a8f4ff')
    const cPlankton = new THREE.Color('#80f2d4')
    const cGold = new THREE.Color('#fff2b2')

    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 30
      const y = -9.5 + rng() * 16.5
      const z = (rng() - 0.5) * 24
      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z
      base[i * 3] = x
      base[i * 3 + 1] = y
      base[i * 3 + 2] = z
      sizes[i] = 0.22 + rng() * 0.42
      const pick = rng()
      const col = pick < 0.62 ? cBubble : pick < 0.88 ? cPlankton : cGold
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: pixelRatio } },
      vertexShader: BUBBLE_VERT,
      fragmentShader: BUBBLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { driftGeo: geo, driftMat: mat, driftBasePos: base }
  }, [pixelRatio])

  // 3. Star Breach & Whale Gulp Bubble Splash Bursts
  const makeBurst = (seed: number, count: number, colorsHex: string[]) => {
    const rng = seededRandom(seed)
    const positions = new Float32Array(count * 3)
    const velocities = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const palette = colorsHex.map((h) => new THREE.Color(h))

    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(2 * rng() - 1)
      const speed = 1.2 + rng() * 2.8
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed
      velocities[i * 3 + 1] = Math.cos(phi) * speed * 0.8 + 0.5
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed

      const c = palette[i % palette.length]
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uAge: { value: 99 },
        uOrigin: { value: new THREE.Vector3(0, 0, 0) },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: BURST_VERT,
      fragmentShader: BURST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { geo, mat }
  }

  const breachBurst = useMemo(
    () => makeBurst(5555, 84, ['#fff4a6', '#8cf4ff', '#ffb8f0', '#ffffff']),
    [pixelRatio],
  )
  const gulpBurst = useMemo(
    () => makeBurst(8811, 56, ['#8ef6ff', '#d8fcff', '#72f0c4', '#ffffff']),
    [pixelRatio],
  )

  useEffect(() => {
    return () => {
      starGeo.dispose()
      starMat.dispose()
      driftGeo.dispose()
      driftMat.dispose()
      breachBurst.geo.dispose()
      breachBurst.mat.dispose()
      gulpBurst.geo.dispose()
      gulpBurst.mat.dispose()
    }
  }, [starGeo, starMat, driftGeo, driftMat, breachBurst, gulpBurst])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    simTimeRef.current += dt * (0.45 + 0.55 * speedMultiplier)
    const t = simTimeRef.current

    starMat.uniforms.uTime.value = t
    starMat.uniforms.uTwinkleEnabled.value = starlightEnabled ? 1.0 : 0.0

    if (starPointsRef.current && starlightEnabled) {
      starPointsRef.current.rotation.y = t * 0.008
    }

    // Rising ocean air bubbles & bioluminescent plankton
    if (driftPointsRef.current && starlightEnabled) {
      const posAttr = driftGeo.attributes.position as THREE.BufferAttribute
      const arr = posAttr.array as Float32Array
      for (let i = 0; i < 220; i++) {
        const bx = driftBasePos[i * 3]
        const by = driftBasePos[i * 3 + 1]
        const bz = driftBasePos[i * 3 + 2]
        const y = ((by + 9.5 + t * (0.42 + (i % 6) * 0.08)) % 16.5) - 9.5
        arr[i * 3] = bx + Math.sin(t * 0.9 + i) * 0.35
        arr[i * 3 + 1] = y
        arr[i * 3 + 2] = bz + Math.cos(t * 0.75 + i * 1.3) * 0.35
      }
      posAttr.needsUpdate = true
    }

    // Star Breach burst
    if (burstRef.current.age >= 0) {
      burstRef.current.age += dt
      breachBurst.mat.uniforms.uAge.value = burstRef.current.age
      breachBurst.mat.uniforms.uOrigin.value.copy(burstRef.current.origin)
      if (burstRef.current.age > 2.2) {
        burstRef.current.age = -1
        breachBurst.mat.uniforms.uAge.value = 99
      }
    }

    // Live Whale Feeding Gulp bubble burst right at the mouth when fish are swallowed!
    const feed = feedingStateRef.current
    if (feed.lastEatAge >= 0 && feed.lastEatAge < 2.1) {
      gulpBurst.mat.uniforms.uAge.value = feed.lastEatAge
      gulpBurst.mat.uniforms.uOrigin.value.copy(feed.lastEatPos)
    } else {
      gulpBurst.mat.uniforms.uAge.value = 99
    }
  })

  return (
    <group>
      <points ref={starPointsRef} geometry={starGeo} material={starMat} />
      <points ref={driftPointsRef} geometry={driftGeo} material={driftMat} />
      <points geometry={breachBurst.geo} material={breachBurst.mat} frustumCulled={false} />
      <points geometry={gulpBurst.geo} material={gulpBurst.mat} frustumCulled={false} />
    </group>
  )
}
