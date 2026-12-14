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
    vNormal = normalize(mat3(modelMatrix) * normal);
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
  uniform float uHasClouds;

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

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec3(3.1, -2.4, 1.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(vec3(0.58, 0.72, 0.55));
    vec3 halfDir = normalize(lightDir + viewDir);

    float ndlRaw = dot(n, lightDir);
    float dayMask = smoothstep(-0.22, 0.55, ndlRaw);
    float terminator = exp(-pow((ndlRaw + 0.04) * 4.5, 2.0));
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.8);
    float spec = pow(max(dot(n, halfDir), 0.0), 28.0);

    // Multi-octave swirling planetary bands & storms
    float swirl = fbm(vLocalPos * 3.6 + vec3(uTime * 0.035, 0.0, 0.0));
    float detail = fbm(vLocalPos * 8.2 - vec3(uTime * 0.02, 0.0, 0.0));
    float bands = sin(vLocalPos.y * uBandFreq + swirl * 3.8) * 0.5 + 0.5;

    vec3 baseCol = mix(uColorDark, uColorMid, smoothstep(0.14, 0.72, bands));
    baseCol = mix(baseCol, uColorLight, smoothstep(0.58, 0.94, bands * 0.7 + detail * 0.3) * 0.72);

    if (uHasClouds > 0.5) {
      float clouds = fbm(vLocalPos * 4.8 + vec3(uTime * 0.05, swirl * 0.8, 0.0));
      float cloudMask = smoothstep(0.54, 0.78, clouds);
      baseCol = mix(baseCol, vec3(0.92, 0.97, 1.0), cloudMask * 0.55);
      // Ocean specular glint on clear water patches
      baseCol += vec3(0.65, 0.92, 1.0) * spec * (1.0 - cloudMask) * dayMask * 0.38;
    }

    if (uHasCraters > 0.5) {
      float c1 = fbm(vLocalPos * 6.8);
      float c2 = noise(vLocalPos * 15.0);
      float crater = smoothstep(0.60, 0.78, c1) * 0.42 + smoothstep(0.72, 0.88, c2) * 0.18;
      baseCol = mix(baseCol, uColorDark * 0.78, crater);
    }

    // Realistic soft-terminator planetary shading with faint ambient nebula fill on night side
    vec3 nightAmbient = baseCol * vec3(0.24, 0.22, 0.38);
    vec3 col = mix(nightAmbient, baseCol * 1.12, dayMask);
    // Warm/cool Rayleigh atmospheric limb glow on sunlit crescent
    col += uRimColor * rim * (0.18 + 0.78 * dayMask + 0.25 * terminator);

    // Subtle cosmic atmospheric perspective (distant planets sit naturally inside the astral mist)
    float dist = length(cameraPosition - vWorldPos);
    float haze = smoothstep(22.0, 68.0, dist) * 0.28;
    col = mix(col, vec3(0.16, 0.17, 0.36), haze);

    gl_FragColor = vec4(col, 1.0);
  }
`

const ATMOS_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const ATMOS_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(vec3(0.58, 0.72, 0.55));
    float dayMask = smoothstep(-0.25, 0.55, dot(n, lightDir));
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.4);
    float alpha = rim * (0.22 + 0.68 * dayMask) * 0.62;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor * (1.1 + rim * 0.4), alpha);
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
    if (r < 0.54 || r > 0.99) discard;
    float angle = atan(centered.y, centered.x);

    // Multi-ringlet icy structure with crisp Cassini-like division
    float outerBand = smoothstep(0.99, 0.94, r) * smoothstep(0.79, 0.83, r);
    float innerBand = smoothstep(0.75, 0.72, r) * smoothstep(0.55, 0.60, r);
    float ringlets = 0.72 + 0.28 * sin(r * 140.0) * (0.75 + 0.25 * cos(r * 65.0));
    float sparkle = pow(sin(angle * 18.0 - uTime * 0.8) * 0.5 + 0.5, 8.0);

    float alpha = (outerBand * 0.85 + innerBand * 0.65) * ringlets * uOpacity * (0.8 + 0.35 * sparkle);
    if (alpha < 0.02) discard;

    vec3 col = uColor * (0.85 + 0.25 * ringlets) + vec3(0.24, 0.32, 0.42) * sparkle;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`

function buildCrescentMoonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const outerR = 3.2
  const innerR = 2.55
  const cx = -0.96
  const cy = -0.52

  const d = Math.hypot(cx, cy)
  const aDist = (outerR * outerR - innerR * innerR + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0.0001, outerR * outerR - aDist * aDist))
  const mx = (aDist / d) * cx
  const my = (aDist / d) * cy

  const ix1 = mx + (h * -cy) / d
  const iy1 = my + (h * cx) / d
  const ix2 = mx - (h * -cy) / d
  const iy2 = my - (h * cx) / d

  let outerStart = Math.atan2(iy2, ix2)
  let outerEnd = Math.atan2(iy1, ix1)
  if (outerEnd <= outerStart) outerEnd += Math.PI * 2
  if (outerEnd - outerStart < Math.PI) {
    const tmp = outerStart
    outerStart = outerEnd
    outerEnd = tmp + Math.PI * 2
  }

  const segs = 56
  for (let i = 0; i <= segs; i++) {
    const a = THREE.MathUtils.lerp(outerStart, outerEnd, i / segs)
    const x = Math.cos(a) * outerR
    const y = Math.sin(a) * outerR
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }

  const endX = Math.cos(outerEnd) * outerR
  const endY = Math.sin(outerEnd) * outerR
  const startX = Math.cos(outerStart) * outerR
  const startY = Math.sin(outerStart) * outerR

  let inStart = Math.atan2(endY - cy, endX - cx)
  let inEnd = Math.atan2(startY - cy, startX - cx)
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
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.28,
    bevelSize: 0.22,
    bevelSegments: 5,
    curveSegments: 28,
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
  hasClouds?: boolean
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
      uHasClouds: { value: opts.hasClouds ? 1.0 : 0.0 },
    },
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
  })
}

function createAtmosMaterial(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: ATMOS_VERT,
    fragmentShader: ATMOS_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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

export function CelestialBodies({ speedMultiplier = 1 }: { speedMultiplier?: number }) {
  const oceanPlanetRef = useRef<THREE.Group | null>(null)
  const terracottaRef = useRef<THREE.Group | null>(null)
  const lowerCoralRef = useRef<THREE.Group | null>(null)
  const crescentGroupRef = useRef<THREE.Group | null>(null)
  const companionOrbRef = useRef<THREE.Mesh | null>(null)
  const farPlanetRef = useRef<THREE.Group | null>(null)
  const simTimeRef = useRef(0)

  const crescentGeo = useMemo(() => buildCrescentMoonGeometry(), [])

  const mats = useMemo(
    () => ({
      ocean: createPlanetMaterial({
        dark: '#0a223b',
        mid: '#1b557c',
        light: '#56bbd8',
        rim: '#8eeeff',
        bandFreq: 8.5,
        hasClouds: true,
      }),
      oceanAtmos: createAtmosMaterial('#70d8ff'),
      oceanRingA: createRingMaterial('#a6efff', 0.78),
      terracotta: createPlanetMaterial({
        dark: '#7c333d',
        mid: '#c8665a',
        light: '#e8a07e',
        rim: '#ffbe9c',
        bandFreq: 10.5,
        hasCraters: true,
      }),
      terracottaAtmos: createAtmosMaterial('#ff9f84'),
      terracottaHalo: createRingMaterial('#f2b6a8', 0.56),
      lowerCoral: createPlanetMaterial({
        dark: '#6e324a',
        mid: '#c87262',
        light: '#f0b08a',
        rim: '#ffcda6',
        bandFreq: 9.5,
      }),
      lowerAtmos: createAtmosMaterial('#f6a6c8'),
      lowerRing: createRingMaterial('#e2a6dc', 0.54),
      moon: createPlanetMaterial({
        dark: '#b09158',
        mid: '#f0da82',
        light: '#fff9cc',
        rim: '#fffee6',
        bandFreq: 4.2,
        hasCraters: true,
      }),
      companion: createPlanetMaterial({
        dark: '#8872a8',
        mid: '#dfc888',
        light: '#fff5bc',
        rim: '#fff9dc',
        bandFreq: 3.5,
        hasCraters: true,
      }),
      farGas: createPlanetMaterial({
        dark: '#322064',
        mid: '#6c4db0',
        light: '#c988d4',
        rim: '#9ad8ff',
        bandFreq: 12.5,
      }),
      farAtmos: createAtmosMaterial('#8ec2ff'),
      farRing: createRingMaterial('#b0d0ff', 0.55),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      crescentGeo.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    }
  }, [crescentGeo, mats])

  useFrame((_, delta) => {
    simTimeRef.current += Math.min(delta, 0.05) * (0.5 + 0.5 * speedMultiplier)
    const t = simTimeRef.current

    for (const m of Object.values(mats)) {
      if ('uTime' in m.uniforms) {
        m.uniforms.uTime.value = t
      }
    }

    if (oceanPlanetRef.current) {
      oceanPlanetRef.current.rotation.y = t * 0.04
    }
    if (terracottaRef.current) {
      terracottaRef.current.rotation.y = t * 0.055
      terracottaRef.current.position.y =
        CELESTIAL_LAYOUT.terracottaPlanet.center[1] + Math.sin(t * 0.35) * 0.22
    }
    if (lowerCoralRef.current) {
      lowerCoralRef.current.rotation.y = -t * 0.05
      lowerCoralRef.current.position.y =
        CELESTIAL_LAYOUT.lowerCoralPlanet.center[1] + Math.cos(t * 0.4) * 0.2
    }
    if (crescentGroupRef.current) {
      crescentGroupRef.current.position.y =
        CELESTIAL_LAYOUT.crescentMoon.center[1] + Math.sin(t * 0.32 + 1.0) * 0.24
      crescentGroupRef.current.rotation.z = -0.18 + Math.sin(t * 0.24) * 0.025
      crescentGroupRef.current.rotation.y = -0.14 + Math.cos(t * 0.2) * 0.04
    }
    if (companionOrbRef.current) {
      companionOrbRef.current.position.set(
        -2.95 + Math.cos(t * 0.4) * 0.2,
        -0.65 + Math.sin(t * 0.4) * 0.22,
        0.5 + Math.sin(t * 0.4) * 0.16,
      )
    }
    if (farPlanetRef.current) {
      farPlanetRef.current.rotation.y = t * 0.03
    }
  })

  return (
    <group name="distant-celestial-bodies">
      {/* 1. Distant Monumental Deep-Ocean Ringed Planet (far left-back horizon) */}
      <group ref={oceanPlanetRef} position={CELESTIAL_LAYOUT.oceanPlanet.center}>
        <mesh material={mats.ocean}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.oceanPlanet.radius, 64, 48]} />
        </mesh>
        <mesh material={mats.oceanAtmos}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.oceanPlanet.radius * 1.075, 48, 36]} />
        </mesh>
        <mesh material={mats.oceanRingA} rotation={[1.22, 0.28, -0.38]}>
          <planeGeometry args={[17.2, 17.2]} />
        </mesh>
      </group>

      {/* 2. Distant Terracotta Desert Planet (high far-left) */}
      <group ref={terracottaRef} position={CELESTIAL_LAYOUT.terracottaPlanet.center}>
        <mesh material={mats.terracotta}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.terracottaPlanet.radius, 48, 36]} />
        </mesh>
        <mesh material={mats.terracottaAtmos}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.terracottaPlanet.radius * 1.08, 36, 28]} />
        </mesh>
        <mesh material={mats.terracottaHalo} rotation={[0.42, 0.22, 0.18]}>
          <planeGeometry args={[10.4, 10.4]} />
        </mesh>
      </group>

      {/* 3. Distant Golden Crescent Moon & Companion Orb (high far-right) */}
      <group ref={crescentGroupRef} position={CELESTIAL_LAYOUT.crescentMoon.center} scale={1.25}>
        <mesh geometry={crescentGeo} material={mats.moon} />
        <mesh ref={companionOrbRef} material={mats.companion} position={[-2.95, -0.65, 0.5]}>
          <sphereGeometry args={[1.05, 36, 28]} />
        </mesh>
      </group>

      {/* 4. Distant Warm Coral Ringed Planet (far lower-right) */}
      <group ref={lowerCoralRef} position={CELESTIAL_LAYOUT.lowerCoralPlanet.center}>
        <mesh material={mats.lowerCoral}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.lowerCoralPlanet.radius, 48, 36]} />
        </mesh>
        <mesh material={mats.lowerAtmos}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.lowerCoralPlanet.radius * 1.08, 36, 28]} />
        </mesh>
        <mesh material={mats.lowerRing} rotation={[1.26, -0.32, 0.24]}>
          <planeGeometry args={[10.0, 10.0]} />
        </mesh>
      </group>

      {/* 5. Far 360° Lavender Gas Giant (behind camera when orbiting) */}
      <group ref={farPlanetRef} position={CELESTIAL_LAYOUT.farGasGiant.center}>
        <mesh material={mats.farGas}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.farGasGiant.radius, 48, 36]} />
        </mesh>
        <mesh material={mats.farAtmos}>
          <sphereGeometry args={[CELESTIAL_LAYOUT.farGasGiant.radius * 1.08, 36, 28]} />
        </mesh>
        <mesh material={mats.farRing} rotation={[1.32, 0.26, -0.18]}>
          <planeGeometry args={[18.5, 18.5]} />
        </mesh>
      </group>
    </group>
  )
}
