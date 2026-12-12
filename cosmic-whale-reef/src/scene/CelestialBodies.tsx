import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT } from './palette'

const PLANET_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = normalize(position);
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const PLANET_FRAG = /* glsl */ `
  uniform vec3 uColorDark;
  uniform vec3 uColorMid;
  uniform vec3 uColorLight;
  uniform vec3 uRimColor;
  uniform float uTime;
  uniform float uBandFreq;
  uniform float uHasCraters;

  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(vec3(0.55, 0.72, 0.65));

    float ndl = dot(n, lightDir) * 0.5 + 0.5;
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5);

    // Swirling planetary bands
    float swirl = noise(vLocalPos * 4.0 + vec3(uTime * 0.06, 0.0, 0.0));
    float bands = sin(vLocalPos.y * uBandFreq + swirl * 3.2) * 0.5 + 0.5;

    vec3 baseCol = mix(uColorDark, uColorMid, smoothstep(0.18, 0.72, bands));
    baseCol = mix(baseCol, uColorLight, smoothstep(0.62, 0.92, bands) * 0.65);

    if (uHasCraters > 0.5) {
      float c1 = noise(vLocalPos * 6.5);
      float crater = smoothstep(0.62, 0.76, c1);
      baseCol = mix(baseCol, uColorDark, crater * 0.35);
    }

    // Crisp cel/pixel lighting
    float lit = smoothstep(0.15, 0.85, ndl);
    vec3 col = mix(baseCol * 0.58, baseCol * 1.12, lit);
    col += uRimColor * rim * 0.45;

    gl_FragColor = vec4(col, 1.0);
  }
`

const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RING_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 centered = vUv - 0.5;
    float r = length(centered) * 2.0;
    float angle = atan(centered.y, centered.x);

    // Delicate glowing concentric pixel-art ring bands + sparkle beads
    float band1 = exp(-pow((r - 0.84) * 22.0, 2.0));
    float band2 = exp(-pow((r - 0.68) * 28.0, 2.0)) * 0.55;
    float sparkle = pow(sin(angle * 16.0 - uTime * 1.4) * 0.5 + 0.5, 6.0);

    float alpha = (band1 + band2) * uOpacity * (0.72 + 0.45 * sparkle);
    if (alpha < 0.06) discard;

    vec3 col = uColor + vec3(0.28, 0.35, 0.4) * sparkle;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`

/**
 * Builds a lush 3D extruded crescent moon shape so it looks sculptural from all 360° angles.
 */
function buildCrescentMoonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const outerR = 2.75
  const innerR = 2.18
  // Offset inner cutout circle toward lower-left so the golden crescent arcs over top-right
  const cx = -0.82
  const cy = -0.45

  // Compute exact intersection points of outer circle (0,0,outerR) and inner circle (cx,cy,innerR)
  const d = Math.hypot(cx, cy)
  const aDist = (outerR * outerR - innerR * innerR + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0.0001, outerR * outerR - aDist * aDist))
  const mx = (aDist / d) * cx
  const my = (aDist / d) * cy

  // Two intersection points
  const ix1 = mx + (h * -cy) / d
  const iy1 = my + (h * cx) / d
  const ix2 = mx - (h * -cy) / d
  const iy2 = my - (h * cx) / d

  // Outer arc goes counter-clockwise from p2 to p1 (the big golden outer rim on top-right)
  let outerStart = Math.atan2(iy2, ix2)
  let outerEnd = Math.atan2(iy1, ix1)
  if (outerEnd <= outerStart) outerEnd += Math.PI * 2
  // Ensure we take the LONG outer arc (> PI)
  if (outerEnd - outerStart < Math.PI) {
    const tmp = outerStart
    outerStart = outerEnd
    outerEnd = tmp + Math.PI * 2
  }

  const segs = 44
  for (let i = 0; i <= segs; i++) {
    const a = THREE.MathUtils.lerp(outerStart, outerEnd, i / segs)
    const x = Math.cos(a) * outerR
    const y = Math.sin(a) * outerR
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }

  // Inner cutout arc goes clockwise from the end point back to the start point along inner circle
  const endX = Math.cos(outerEnd) * outerR
  const endY = Math.sin(outerEnd) * outerR
  const startX = Math.cos(outerStart) * outerR
  const startY = Math.sin(outerStart) * outerR

  let inStart = Math.atan2(endY - cy, endX - cx)
  let inEnd = Math.atan2(startY - cy, startX - cx)
  // Pick the shorter clockwise sweep inside the outer circle
  while (inEnd > inStart) inEnd -= Math.PI * 2
  if (inStart - inEnd > Math.PI * 1.4) {
    inEnd += Math.PI * 2
  }

  for (let i = 1; i < segs; i++) {
    const a = THREE.MathUtils.lerp(inStart, inEnd, i / segs)
    const x = cx + Math.cos(a) * innerR
    const y = cy + Math.sin(a) * innerR
    shape.lineTo(x, y)
  }
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.55,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.18,
    bevelSegments: 4,
    curveSegments: 24,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
}

function createPlanetMaterial(opts: {
  dark: string
  mid: string
  light: string
  rim: string
  bandFreq: number
  hasCraters?: boolean
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColorDark: { value: new THREE.Color(opts.dark) },
      uColorMid: { value: new THREE.Color(opts.mid) },
      uColorLight: { value: new THREE.Color(opts.light) },
      uRimColor: { value: new THREE.Color(opts.rim) },
      uTime: { value: 0 },
      uBandFreq: { value: opts.bandFreq },
      uHasCraters: { value: opts.hasCraters ? 1.0 : 0.0 },
    },
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
  })
}

function createRingMaterial(color: string, opacity: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
}

export function CelestialBodies() {
  const oceanPlanetRef = useRef<THREE.Group | null>(null)
  const terracottaRef = useRef<THREE.Group | null>(null)
  const lowerCoralRef = useRef<THREE.Group | null>(null)
  const crescentGroupRef = useRef<THREE.Group | null>(null)
  const companionOrbRef = useRef<THREE.Mesh | null>(null)
  const farPlanetRef = useRef<THREE.Group | null>(null)

  const crescentGeo = useMemo(() => buildCrescentMoonGeometry(), [])

  const mats = useMemo(
    () => ({
      ocean: createPlanetMaterial({
        dark: '#112c46',
        mid: '#266182',
        light: '#64c2da',
        rim: '#9ef0ff',
        bandFreq: 9.5,
      }),
      oceanRingA: createRingMaterial('#a6f2ff', 0.92),
      oceanRingB: createRingMaterial('#76d4f4', 0.72),
      terracotta: createPlanetMaterial({
        dark: '#a1434c',
        mid: '#df7267',
        light: '#f4a282',
        rim: '#ffc3a0',
        bandFreq: 11.0,
        hasCraters: true,
      }),
      terracottaHalo: createRingMaterial('#f8b6b0', 0.78),
      lowerCoral: createPlanetMaterial({
        dark: '#8e3d52',
        mid: '#e07d68',
        light: '#f8b288',
        rim: '#ffd0a6',
        bandFreq: 10.0,
      }),
      lowerRing: createRingMaterial('#e8a4e0', 0.68),
      moon: createPlanetMaterial({
        dark: '#c8a66a',
        mid: '#f6e180',
        light: '#fff9be',
        rim: '#fffde6',
        bandFreq: 4.8,
        hasCraters: true,
      }),
      companion: createPlanetMaterial({
        dark: '#b38cc8',
        mid: '#ebd082',
        light: '#fff6b4',
        rim: '#fff9d8',
        bandFreq: 3.5,
      }),
      farGas: createPlanetMaterial({
        dark: '#462d7c',
        mid: '#8558c8',
        light: '#e08cd8',
        rim: '#a6e4ff',
        bandFreq: 12.0,
      }),
      farRing: createRingMaterial('#b8d8ff', 0.65),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      crescentGeo.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    }
  }, [crescentGeo, mats])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    for (const m of Object.values(mats)) {
      m.uniforms.uTime.value = t
    }

    if (oceanPlanetRef.current) {
      oceanPlanetRef.current.rotation.y = t * 0.08
    }
    if (terracottaRef.current) {
      terracottaRef.current.rotation.y = t * 0.12
      terracottaRef.current.position.y =
        CELESTIAL_LAYOUT.terracottaPlanet.center[1] + Math.sin(t * 0.55) * 0.18
    }
    if (lowerCoralRef.current) {
      lowerCoralRef.current.rotation.y = -t * 0.1
      lowerCoralRef.current.position.y =
        CELESTIAL_LAYOUT.lowerCoralPlanet.center[1] + Math.cos(t * 0.62) * 0.16
    }
    if (crescentGroupRef.current) {
      crescentGroupRef.current.position.y =
        CELESTIAL_LAYOUT.crescentMoon.center[1] + Math.sin(t * 0.48 + 1.0) * 0.2
      crescentGroupRef.current.rotation.z = -0.18 + Math.sin(t * 0.35) * 0.035
      crescentGroupRef.current.rotation.y = -0.12 + Math.cos(t * 0.28) * 0.06
    }
    if (companionOrbRef.current) {
      // Companion orb sits clearly inside the crescent's lower-left embrace
      companionOrbRef.current.position.set(
        -2.55 + Math.cos(t * 0.55) * 0.18,
        -0.55 + Math.sin(t * 0.55) * 0.2,
        0.45 + Math.sin(t * 0.55) * 0.16,
      )
    }
    if (farPlanetRef.current) {
      farPlanetRef.current.rotation.y = t * 0.05
    }
  })

  return (
    <group>
      {/* 1. Large Deep-Ocean Ringed Planet (Lower-Left Core Sphere) */}
      <group ref={oceanPlanetRef} position={CELESTIAL_LAYOUT.oceanPlanet.center}>
        <mesh material={mats.ocean}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.oceanPlanet.radius, 36, 28]} />
        </mesh>
        {/* Glowing tilted cyan-white orbital rings wrapping cleanly around the ocean planet */}
        <mesh material={mats.oceanRingA} rotation={[1.18, 0.32, -0.45]}>
          <planeGeometry args={[9.2, 9.2]} />
        </mesh>
        <mesh material={mats.oceanRingB} rotation={[1.48, -0.22, 0.18]}>
          <planeGeometry args={[8.5, 8.5]} />
        </mesh>
      </group>

      {/* 2. Terracotta / Coral Ringed Planet (Upper-Left, cleanly separated in depth) */}
      <group ref={terracottaRef} position={CELESTIAL_LAYOUT.terracottaPlanet.center}>
        <mesh material={mats.terracotta}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.terracottaPlanet.radius, 28, 22]} />
        </mesh>
        <mesh material={mats.terracottaHalo} rotation={[0.32, 0.22, 0.15]}>
          <planeGeometry args={[5.1, 5.1]} />
        </mesh>
      </group>

      {/* 3. Large Pale-Gold Crescent Moon + Companion Orb (Upper-Right) */}
      <group ref={crescentGroupRef} position={CELESTIAL_LAYOUT.crescentMoon.center} scale={1.18}>
        <mesh geometry={crescentGeo} material={mats.moon} />
        <mesh ref={companionOrbRef} material={mats.companion} position={[-2.55, -0.55, 0.45]}>
          <sphereGeometry args={[0.92, 24, 18]} />
        </mesh>
      </group>

      {/* 4. Lower-Right Warm Amber-Coral Planet */}
      <group ref={lowerCoralRef} position={CELESTIAL_LAYOUT.lowerCoralPlanet.center}>
        <mesh material={mats.lowerCoral}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.lowerCoralPlanet.radius, 28, 22]} />
        </mesh>
        <mesh material={mats.lowerRing} rotation={[1.22, -0.35, 0.25]}>
          <planeGeometry args={[5.1, 5.1]} />
        </mesh>
      </group>

      {/* 5. Far 360-Degree Lavender Gas Giant (visible when orbiting behind the whale!) */}
      <group ref={farPlanetRef} position={CELESTIAL_LAYOUT.farGasGiant.center}>
        <mesh material={mats.farGas}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.farGasGiant.radius, 28, 22]} />
        </mesh>
        <mesh material={mats.farRing} rotation={[1.35, 0.28, -0.2]}>
          <planeGeometry args={[10.5, 10.5]} />
        </mesh>
      </group>
    </group>
  )
}
