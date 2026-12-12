import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const STAR_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uTwinkleEnabled;

  attribute float aSize;
  attribute float aPhase;
  attribute float aKind; // 0 = dot star, 1 = 4-point pixel cross sparkle
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vKind;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vKind = aKind;

    float tw = 0.55 + 0.45 * sin(uTime * (2.0 + mod(aPhase, 2.5)) + aPhase * 12.0);
    vTwinkle = mix(0.85, tw, uTwinkleEnabled);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float distScale = 72.0 / max(2.0, -mvPos.z);
    gl_PointSize = clamp(aSize * distScale * (0.85 + 0.25 * vTwinkle), 1.0, 5.2);
  }
`

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vKind;
  varying float vTwinkle;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float alpha = 0.0;

    if (vKind > 0.5) {
      // Iconic 4-point pixel-art "+" cross sparkle
      float horiz = step(abs(p.y), 0.14) * step(abs(p.x), 0.46);
      float vert  = step(abs(p.x), 0.14) * step(abs(p.y), 0.46);
      float core  = step(length(p), 0.22);
      alpha = clamp(horiz + vert + core, 0.0, 1.0);
    } else {
      // Crisp pixel square/diamond star
      float d = max(abs(p.x), abs(p.y));
      alpha = step(d, 0.34);
    }

    if (alpha < 0.1) discard;
    gl_FragColor = vec4(vColor * (0.8 + 0.35 * vTwinkle), alpha * vTwinkle);
  }
`

const BURST_VERT = /* glsl */ `
  uniform float uAge;
  uniform vec3 uOrigin;

  attribute vec3 aVelocity;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float life = clamp(uAge / 2.2, 0.0, 1.0);
    vAlpha = (1.0 - life) * smoothstep(0.0, 0.08, life);

    vec3 pos = uOrigin + aVelocity * uAge + vec3(0.0, 0.45 * uAge * uAge, 0.0);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((1.0 - life) * 75.0 / max(2.0, -mvPos.z), 1.5, 5.5);
  }
`

const BURST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.05) discard;
    vec2 p = gl_PointCoord - 0.5;
    float crossMask = clamp(
      step(abs(p.y), 0.16) * step(abs(p.x), 0.45) +
      step(abs(p.x), 0.16) * step(abs(p.y), 0.45),
      0.0,
      1.0
    );
    if (crossMask < 0.1) discard;
    gl_FragColor = vec4(vColor, vAlpha);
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
  burstRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
}

export function CosmicStarfield({ starlightEnabled, burstRef }: CosmicStarfieldProps) {
  const starPointsRef = useRef<THREE.Points | null>(null)
  const driftPointsRef = useRef<THREE.Points | null>(null)

  const { starGeo, starMat } = useMemo(() => {
    const rng = seededRandom(9001)
    const count = 420

    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const kinds = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    const cGold = new THREE.Color('#fff29c')
    const cWhite = new THREE.Color('#ffffff')
    const cCyan = new THREE.Color('#a4f4ff')
    const cPink = new THREE.Color('#ffd0f4')

    for (let i = 0; i < count; i++) {
      // Distribute stars across 360-degree cosmic sphere + some mid-ground parallax sparkles
      const isForegroundSparkle = i < 95
      const r = isForegroundSparkle ? 7.5 + rng() * 10.5 : 18.0 + rng() * 32.0
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(2 * rng() - 1)

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      const isCross = rng() > 0.68
      kinds[i] = isCross ? 1.0 : 0.0
      sizes[i] = isCross ? 0.55 + rng() * 0.55 : 0.22 + rng() * 0.34
      phases[i] = rng() * 10.0

      const pick = rng()
      const col = pick < 0.38 ? cGold : pick < 0.72 ? cWhite : pick < 0.9 ? cCyan : cPink
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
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
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { starGeo: geo, starMat: mat }
  }, [])

  // Gentle rising stardust bubbles drifting up from the cosmic reef
  const { driftGeo, driftMat, driftBasePos } = useMemo(() => {
    const rng = seededRandom(3141)
    const count = 90
    const positions = new Float32Array(count * 3)
    const base = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const kinds = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    const cCyan = new THREE.Color('#9ff4ff')
    const cGold = new THREE.Color('#fff2a6')

    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 20
      const y = -5.0 + rng() * 13.0
      const z = (rng() - 0.5) * 14
      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z
      base[i * 3] = x
      base[i * 3 + 1] = y
      base[i * 3 + 2] = z
      sizes[i] = 0.25 + rng() * 0.28
      phases[i] = rng() * 10
      kinds[i] = rng() > 0.72 ? 1.0 : 0.0
      const col = rng() > 0.45 ? cCyan : cGold
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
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
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { driftGeo: geo, driftMat: mat, driftBasePos: base }
  }, [])

  // Interactive starburst particles emitted when clicking the whale or triggering Star Breach
  const { burstGeo, burstMat } = useMemo(() => {
    const rng = seededRandom(5555)
    const count = 64
    const positions = new Float32Array(count * 3)
    const velocities = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)

    const palette = [
      new THREE.Color('#fff29c'),
      new THREE.Color('#9af4ff'),
      new THREE.Color('#ffb8f0'),
      new THREE.Color('#ffffff'),
    ]

    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(2 * rng() - 1)
      const speed = 1.6 + rng() * 3.4
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed
      velocities[i * 3 + 1] = Math.cos(phi) * speed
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
      },
      vertexShader: BURST_VERT,
      fragmentShader: BURST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { burstGeo: geo, burstMat: mat }
  }, [])

  useEffect(() => {
    return () => {
      starGeo.dispose()
      starMat.dispose()
      driftGeo.dispose()
      driftMat.dispose()
      burstGeo.dispose()
      burstMat.dispose()
    }
  }, [starGeo, starMat, driftGeo, driftMat, burstGeo, burstMat])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()

    starMat.uniforms.uTime.value = t
    starMat.uniforms.uTwinkleEnabled.value = starlightEnabled ? 1.0 : 0.0
    driftMat.uniforms.uTime.value = t
    driftMat.uniforms.uTwinkleEnabled.value = starlightEnabled ? 1.0 : 0.0

    // Slow gentle celestial rotation of starfield
    if (starPointsRef.current && starlightEnabled) {
      starPointsRef.current.rotation.y = t * 0.012
    }

    // Rising stardust motes from the underwater reef
    if (driftPointsRef.current && starlightEnabled) {
      const posAttr = driftGeo.attributes.position as THREE.BufferAttribute
      const arr = posAttr.array as Float32Array
      for (let i = 0; i < 90; i++) {
        const bx = driftBasePos[i * 3]
        const by = driftBasePos[i * 3 + 1]
        const bz = driftBasePos[i * 3 + 2]
        const y = ((by + 5.0 + t * (0.38 + (i % 5) * 0.07)) % 13.0) - 5.0
        arr[i * 3] = bx + Math.sin(t * 0.8 + i) * 0.35
        arr[i * 3 + 1] = y
        arr[i * 3 + 2] = bz + Math.cos(t * 0.7 + i * 1.3) * 0.35
      }
      posAttr.needsUpdate = true
    }

    // Advance click / breach starburst
    if (burstRef.current.age >= 0) {
      burstRef.current.age += dt
      burstMat.uniforms.uAge.value = burstRef.current.age
      burstMat.uniforms.uOrigin.value.copy(burstRef.current.origin)
      if (burstRef.current.age > 2.4) {
        burstRef.current.age = -1
        burstMat.uniforms.uAge.value = 99
      }
    }
  })

  return (
    <group>
      <points ref={starPointsRef} geometry={starGeo} material={starMat} />
      <points ref={driftPointsRef} geometry={driftGeo} material={driftMat} />
      <points geometry={burstGeo} material={burstMat} frustumCulled={false} />
    </group>
  )
}
