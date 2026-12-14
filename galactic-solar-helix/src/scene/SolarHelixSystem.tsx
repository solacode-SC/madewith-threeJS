import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  GALACTIC_ANGULAR_SPEED,
  PLANETS,
  type QualityTier,
  getEclipticBasis,
  getPlanetWorldPosition,
  getSunGalacticPosition,
  getSunGalacticTangent,
} from './galacticMath'
import { buildAllPlanetTextures, buildMoonTexture } from './planetTextures'

interface SolarHelixSystemProps {
  timeScale: number
  quality: QualityTier
  showHeliosphere: boolean
  showTrails: boolean
  showAsteroidBelt: boolean
  showLabels: boolean
  selectedBodyId: string | null
  onSelectBody: (id: string) => void
  sunPosRef: React.RefObject<THREE.Vector3>
  sunTangentRef: React.RefObject<THREE.Vector3>
  sunThetaRef: React.RefObject<number>
  planetPositionsRef: React.RefObject<Record<string, THREE.Vector3>>
}

const TRAIL_SAMPLES = 240
const TRAIL_HISTORY_SECONDS = 21.0

// ---------------------------------------------------------------------------
// 1. PHOTOREALISTIC SOLAR PHOTOSPHERE (Granulation + Sunspots + Eddington Limb Darkening)
// ---------------------------------------------------------------------------
const SUN_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;
  void main() {
    vPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SUN_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;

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
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec3(4.3, -2.7, 1.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vPos);
    // Differential solar rotation (equator spins faster than poles)
    float lat = abs(dir.y);
    float rotSpeed = 0.22 * (1.0 - lat * 0.28);
    float ca = cos(uTime * rotSpeed);
    float sa = sin(uTime * rotSpeed);
    vec3 rotDir = vec3(dir.x * ca - dir.z * sa, dir.y, dir.x * sa + dir.z * ca);

    // Multi-scale convection granulation cells
    float superGran = fbm(rotDir * 4.5 + vec3(uTime * 0.14, -uTime * 0.09, uTime * 0.11));
    float granFine  = fbm(rotDir * 14.0 - vec3(uTime * 0.28, uTime * 0.22, -uTime * 0.18));
    // Ridged bright convective cell centers & darker intergranular lanes
    float cell = 1.0 - abs(granFine * 2.0 - 1.0);
    float plasma = superGran * 0.56 + cell * 0.44;

    // Authentic active-latitude sunspot groups (concentrated between 8° and 35° latitude)
    float activeBelt = smoothstep(0.06, 0.18, lat) * smoothstep(0.62, 0.38, lat);
    float spotField = fbm(rotDir * 3.4 + vec3(2.1, 0.0, -1.7));
    float sunspot = smoothstep(0.74, 0.86, spotField) * activeBelt;
    float faculae = smoothstep(0.64, 0.74, spotField) * (1.0 - sunspot) * activeBelt;

    // Physically accurate Eddington Limb Darkening: center (mu=1) is blinding white-yellow,
    // limb (mu->0) cools to fiery burnt orange-red with a razor-thin chromospheric spicule rim
    float mu = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float limbDark = 0.36 + 0.64 * pow(mu, 0.58);
    float chromoRim = pow(1.0 - mu, 5.5) * 0.95;

    vec3 umbra      = vec3(0.32, 0.06, 0.01);
    vec3 limbRed    = vec3(1.38, 0.36, 0.04);
    vec3 photGold   = vec3(1.72, 1.16, 0.32);
    vec3 whiteCore  = vec3(2.15, 2.02, 1.62);

    vec3 col = mix(limbRed, photGold, smoothstep(0.18, 0.65, plasma));
    col = mix(col, whiteCore, smoothstep(0.62, 0.95, plasma));
    // Bright magnetic faculae
    col += vec3(0.45, 0.38, 0.22) * faculae;
    // Dark sunspot umbra/penumbra
    col = mix(col, umbra, sunspot * 0.85);
    // Apply limb darkening + warm chromospheric glow at the extreme edge
    col *= limbDark;
    col = mix(col, vec3(1.55, 0.42, 0.06), (1.0 - limbDark) * 0.48);
    col += vec3(1.65, 0.34, 0.08) * chromoRim;

    gl_FragColor = vec4(col, 1.0);
  }
`

// Solar Prominence Arches Shader
const PROMINENCE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const PROMINENCE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    float flow = sin(vUv.x * 18.0 - uTime * 3.2 + uSeed) * 0.5 + 0.5;
    float arch = sin(vUv.x * 3.14159);
    float core = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float alpha = pow(max(0.0, arch), 0.7) * pow(max(0.0, core), 1.4) * (0.45 + 0.55 * flow) * 0.65;
    if (alpha < 0.01) discard;
    vec3 col = mix(vec3(1.4, 0.24, 0.05), vec3(1.85, 0.78, 0.22), flow * core);
    gl_FragColor = vec4(col, alpha);
  }
`

// K-Corona & Coronal Streamer Halo
const CORONA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvCenter.xy += position.xy;
    gl_Position = projectionMatrix * mvCenter;
  }
`

const CORONA_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float a = atan(p.y, p.x);

    // Helmet streamers + polar plumes
    float streamer1 = 0.82 + 0.18 * sin(a * 6.0 + uTime * 0.45) * cos(a * 3.0 - uTime * 0.3);
    float streamer2 = 0.90 + 0.10 * sin(a * 19.0 - uTime * 0.9);
    float rays = streamer1 * streamer2;

    float inner = exp(-r * 4.4) * 1.45;
    float outer = exp(-r * 1.85) * 0.32 * rays;
    float alpha = (inner + outer) * smoothstep(1.0, 0.16, r);
    if (alpha < 0.004) discard;

    vec3 col = mix(vec3(1.85, 1.56, 0.96), vec3(1.15, 0.52, 0.12), clamp(r * 1.25, 0.0, 1.0));
    gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
  }
`

// ---------------------------------------------------------------------------
// 2. SUN-DIRECTIONAL RAYLEIGH & MIE ATMOSPHERIC SCATTERING SHADER
// ---------------------------------------------------------------------------
const ATMOS_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const ATMOS_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSunsetColor;
  uniform vec3 uSunPos;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    vec3 L = normalize(uSunPos - vWorldPos);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float sunDot = dot(N, L);

    // Day-side illumination envelope + sunset terminator scattering
    float dayMask = smoothstep(-0.28, 0.42, sunDot);
    float sunsetBand = exp(-pow((sunDot + 0.04) * 4.2, 2.0));
    // Forward Mie scatter glow when viewing limb back-lit by the Sun
    float forwardScatter = pow(max(0.0, dot(-V, L)), 5.0) * 0.45;

    float rim = pow(1.0 - ndotv, 3.05) * uStrength;
    vec3 col = mix(uColor, uSunsetColor, sunsetBand * 0.72);
    float intensity = rim * (dayMask + sunsetBand * 0.35 + forwardScatter * 0.45);

    if (intensity < 0.004) discard;
    gl_FragColor = vec4(col * (1.2 + intensity * 0.55), clamp(intensity, 0.0, 0.88));
  }
`

// ---------------------------------------------------------------------------
// 3. EARTH NIGHT-SIDE CITY LIGHTS SHADER (illuminates ONLY on dark hemisphere)
// ---------------------------------------------------------------------------
const NIGHT_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const NIGHT_FRAG = /* glsl */ `
  uniform sampler2D uNightMap;
  uniform vec3 uSunPos;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunPos - vWorldPos);
    float sunDot = dot(N, L);
    // Fade in smoothly across the twilight terminator into the dark night side
    float nightMask = smoothstep(0.14, -0.24, sunDot);
    if (nightMask < 0.005) discard;

    vec3 lights = texture2D(uNightMap, vUv).rgb;
    float lum = max(lights.r, max(lights.g, lights.b));
    if (lum < 0.01) discard;

    gl_FragColor = vec4(lights * nightMask * 1.45, nightMask * lum);
  }
`

// ---------------------------------------------------------------------------
// 4. ANALYTIC PLANETARY RING SHADER WITH CRISP PLANET-ON-RING ECLIPSE SHADOW
// ---------------------------------------------------------------------------
const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const RING_FRAG = /* glsl */ `
  uniform sampler2D uRingMap;
  uniform vec3 uSunPos;
  uniform vec3 uPlanetPos;
  uniform float uPlanetRadius;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec4 tex = texture2D(uRingMap, vec2(vUv.x, 0.5));
    float alpha = tex.a * uOpacity;
    if (alpha < 0.01) discard;

    // Analytic ray-sphere eclipse shadow test from ring point toward the Sun
    vec3 toSun = normalize(uSunPos - vWorldPos);
    vec3 rel = vWorldPos - uPlanetPos;
    float proj = dot(rel, toSun);
    float shadow = 1.0;
    if (proj < 0.0) {
      // Ring point is behind the planet relative to the Sun
      vec3 perp = rel - toSun * proj;
      float distFromAxis = length(perp);
      // Soft penumbra across the planet's limb
      shadow = smoothstep(uPlanetRadius * 0.94, uPlanetRadius * 1.04, distFromAxis);
    }

    // Subtle icy Mie phase scattering (rings gleam slightly brighter toward/away from Sun)
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float phase = 0.82 + 0.28 * pow(abs(dot(viewDir, toSun)), 2.0);
    // Keep night-side shadowed ring faintly visible via subtle planetshine
    float lit = mix(0.08, 1.15 * phase, shadow);

    gl_FragColor = vec4(tex.rgb * lit, alpha);
  }
`

// ---------------------------------------------------------------------------
// 5. DUAL-SHELL HELIOSPHERE (Termination Shock + Heliopause Bow Wave & Heliotail)
// ---------------------------------------------------------------------------
const HELIOSPHERE_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const HELIOSPHERE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uShell; // 0 = inner termination shock, 1 = outer heliopause
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, uShell > 0.5 ? 2.55 : 3.2);

    float noseFactor = smoothstep(-0.75, 0.95, vLocalPos.z / 11.5);
    float tailFade = smoothstep(-16.2, -3.2, vLocalPos.z);

    // Flowing interstellar bow-wave & magnetic streamline striations
    float az = atan(vLocalPos.y, vLocalPos.x);
    float streamlines = 0.8 + 0.2 * sin(az * 14.0 + vLocalPos.z * 0.45 - uTime * 1.4);
    float bowWave = sin(vLocalPos.z * 1.45 + uTime * 2.4) * 0.5 + 0.5;

    vec3 col;
    float alpha;
    if (uShell > 0.5) {
      vec3 emerald = vec3(0.09, 0.52, 0.36);
      vec3 bowCyan = vec3(0.36, 0.86, 0.66);
      col = mix(emerald, bowCyan, noseFactor * 0.65 + bowWave * 0.18);
      float intensity = (0.08 + fresnel * 0.94) * (0.62 + 0.38 * noseFactor) * tailFade * streamlines;
      alpha = clamp(intensity * (0.22 + 0.08 * bowWave), 0.0, 0.36);
    } else {
      vec3 shockCol = vec3(0.26, 0.72, 0.88);
      col = shockCol;
      float intensity = fresnel * (0.55 + 0.45 * noseFactor) * tailFade;
      alpha = clamp(intensity * 0.18, 0.0, 0.24);
    }

    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col * (1.0 + fresnel * 0.32), alpha);
  }
`

// ---------------------------------------------------------------------------
// 6. SMOOTH ANTI-ALIASED 3D HELICAL PLASMA RIBBON SHADER
// ---------------------------------------------------------------------------
const RIBBON_TRAIL_VERT = /* glsl */ `
  attribute vec3 aColor;
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RIBBON_TRAIL_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float core = pow(max(0.0, edge), 1.85);
    float lengthFade = pow(1.0 - vUv.x, 1.45);
    float alpha = core * lengthFade * 0.88;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor * (1.05 + core * 0.62), alpha);
  }
`

// ---------------------------------------------------------------------------
// 7. MAIN ASTEROID BELT & KUIPER BELT SHADER (tilted with 60.2° ecliptic)
// ---------------------------------------------------------------------------
const BELT_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float dist = max(1.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (115.0 / dist), 1.0, 7.5);
  }
`

const BELT_FRAG = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.14, d);
    gl_FragColor = vec4(vColor, alpha * 0.82);
  }
`

function createPlanetaryRingGeometry(innerR: number, outerR: number): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, 160, 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const r = Math.sqrt(x * x + y * y)
    const t = Math.max(0, Math.min(1, (r - innerR) / (outerR - innerR)))
    uv.setXY(i, t, 0.5)
  }
  uv.needsUpdate = true
  return geo
}

function createHeliosphereGeometry(scale = 1.0): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 64, 40)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    // Authentic IBEX/Voyager bullet-nose bow shock + elongated swept heliotail
    const zScaled = (z > 0 ? z * 11.4 : z * 16.5) * scale
    const radialScale = (z > 0 ? 10.6 : 10.6 * (1.0 - Math.abs(z) * 0.2)) * scale
    pos.setXYZ(i, x * radialScale, y * radialScale, zScaled)
  }
  geo.computeVertexNormals()
  return geo
}

function buildRibbonMesh(colorHex: string, width: number): {
  mesh: THREE.Mesh
  positions: Float32Array
  width: number
} {
  const positions = new Float32Array(TRAIL_SAMPLES * 2 * 3)
  const uvs = new Float32Array(TRAIL_SAMPLES * 2 * 2)
  const colors = new Float32Array(TRAIL_SAMPLES * 2 * 3)
  const indices: number[] = []

  const headCol = new THREE.Color('#fff8e0')
  const midCol = new THREE.Color(colorHex)
  const tailCol = new THREE.Color('#7a3e10')
  const tmp = new THREE.Color()

  for (let i = 0; i < TRAIL_SAMPLES; i++) {
    const frac = i / (TRAIL_SAMPLES - 1)
    if (frac < 0.2) {
      tmp.copy(headCol).lerp(midCol, frac / 0.2)
    } else {
      tmp.copy(midCol).lerp(tailCol, (frac - 0.2) / 0.8)
    }

    for (let side = 0; side < 2; side++) {
      const vIdx = i * 2 + side
      uvs[vIdx * 2] = frac
      uvs[vIdx * 2 + 1] = side
      colors[vIdx * 3] = tmp.r
      colors[vIdx * 3 + 1] = tmp.g
      colors[vIdx * 3 + 2] = tmp.b
    }

    if (i < TRAIL_SAMPLES - 1) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  geo.setIndex(indices)

  const mat = new THREE.ShaderMaterial({
    vertexShader: RIBBON_TRAIL_VERT,
    fragmentShader: RIBBON_TRAIL_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return { mesh, positions, width }
}

const PROMINENCE_CONFIGS = [
  { rot: [0.35, 0.2, 0.4] as [number, number, number], scale: 1.0, seed: 1.2 },
  { rot: [-0.42, 1.8, -0.3] as [number, number, number], scale: 0.86, seed: 3.7 },
  { rot: [0.22, 3.3, 0.55] as [number, number, number], scale: 0.92, seed: 6.1 },
  { rot: [-0.28, 4.9, -0.48] as [number, number, number], scale: 0.8, seed: 8.4 },
]

export function SolarHelixSystem({
  timeScale,
  quality,
  showHeliosphere,
  showTrails,
  showAsteroidBelt,
  showLabels,
  selectedBodyId,
  onSelectBody,
  sunPosRef,
  sunTangentRef,
  sunThetaRef,
  planetPositionsRef,
}: SolarHelixSystemProps) {
  const simTimeRef = useRef(26.0)
  const sunGroupRef = useRef<THREE.Group>(null)
  const heliosphereGroupRef = useRef<THREE.Group>(null)
  const beltsGroupRef = useRef<THREE.Group>(null)
  const asteroidBeltRef = useRef<THREE.Points>(null)
  const kuiperBeltRef = useRef<THREE.Points>(null)

  const planetGroupRefs = useRef<(THREE.Group | null)[]>([])
  const planetMeshRefs = useRef<(THREE.Mesh | null)[]>([])
  const earthCloudsRef = useRef<THREE.Mesh>(null)
  const earthNightRef = useRef<THREE.Mesh>(null)
  const moonMeshRefs = useRef<Record<string, THREE.Group | null>>({})

  const sunUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const coronaUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const prominenceUniforms = useMemo(
    () => PROMINENCE_CONFIGS.map((c) => ({ uTime: { value: 0 }, uSeed: { value: c.seed } })),
    []
  )
  const helioOuterUniforms = useMemo(() => ({ uTime: { value: 0 }, uShell: { value: 1.0 } }), [])
  const helioInnerUniforms = useMemo(() => ({ uTime: { value: 0 }, uShell: { value: 0.0 } }), [])
  const beltUniforms = useMemo(
    () => ({ uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } }),
    []
  )

  const helioOuterGeo = useMemo(() => createHeliosphereGeometry(1.0), [])
  const helioInnerGeo = useMemo(() => createHeliosphereGeometry(0.68), [])
  const planetTextures = useMemo(() => buildAllPlanetTextures(), [])
  const moonTextures = useMemo(() => buildMoonTexture(), [])

  const ringGeometries = useMemo(() => {
    const map: Record<string, THREE.RingGeometry> = {}
    for (const p of PLANETS) {
      if (p.hasRings && p.ringInner && p.ringOuter) {
        map[p.id] = createPlanetaryRingGeometry(p.ringInner, p.ringOuter)
      }
    }
    return map
  }, [])

  // Per-planet Sun-aware atmospheric scattering uniforms
  const atmosUniforms = useMemo(
    () =>
      PLANETS.map((p) => ({
        uColor: { value: new THREE.Color(p.atmosphereColor ?? p.color) },
        uSunsetColor: { value: new THREE.Color(p.sunsetColor ?? '#ff8844') },
        uSunPos: { value: new THREE.Vector3() },
        uStrength: { value: p.atmosphereStrength ?? 0.85 },
      })),
    []
  )

  // Earth night-side city lights uniforms
  const earthNightUniforms = useMemo(
    () => ({
      uNightMap: { value: planetTextures.earth.nightMap ?? null },
      uSunPos: { value: new THREE.Vector3() },
    }),
    [planetTextures]
  )

  // Analytic shadow-receiving planetary ring uniforms (Saturn & Uranus)
  const ringUniforms = useMemo(() => {
    const map: Record<
      string,
      {
        uRingMap: { value: THREE.Texture | null }
        uSunPos: { value: THREE.Vector3 }
        uPlanetPos: { value: THREE.Vector3 }
        uPlanetRadius: { value: number }
        uOpacity: { value: number }
      }
    > = {}
    for (const p of PLANETS) {
      if (p.hasRings) {
        map[p.id] = {
          uRingMap: { value: planetTextures[p.id].ringMap ?? null },
          uSunPos: { value: new THREE.Vector3() },
          uPlanetPos: { value: new THREE.Vector3() },
          uPlanetRadius: { value: p.radius },
          uOpacity: { value: p.id === 'saturn' ? 0.96 : 0.68 },
        }
      }
    }
    return map
  }, [planetTextures])

  // Main Asteroid Belt (between Mars 3.55 and Jupiter 5.15) & Kuiper Belt (beyond Neptune 9.4)
  const { asteroidGeo, kuiperGeo } = useMemo(() => {
    const buildBelt = (
      count: number,
      rMin: number,
      rMax: number,
      vThick: number,
      c1: string,
      c2: string
    ) => {
      const positions = new Float32Array(count * 3)
      const colors = new Float32Array(count * 3)
      const sizes = new Float32Array(count)
      const colA = new THREE.Color(c1)
      const colB = new THREE.Color(c2)
      const tmp = new THREE.Color()

      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2
        // Concentrated near center of belt with Gaussian spread
        const g = (Math.random() + Math.random() + Math.random()) / 3
        const r = rMin + g * (rMax - rMin)
        const y = (Math.random() + Math.random() - 1.0) * vThick

        positions[i * 3] = Math.cos(ang) * r
        positions[i * 3 + 1] = y
        positions[i * 3 + 2] = Math.sin(ang) * r

        tmp.copy(colA).lerp(colB, Math.random())
        const dim = 0.55 + Math.random() * 0.6
        colors[i * 3] = tmp.r * dim
        colors[i * 3 + 1] = tmp.g * dim
        colors[i * 3 + 2] = tmp.b * dim

        sizes[i] = 0.45 + Math.pow(Math.random(), 2.2) * 1.1
      }

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
      return geo
    }

    const astCount = quality === 'ultra' ? 2000 : 1100
    const kuiCount = quality === 'ultra' ? 1100 : 600
    return {
      asteroidGeo: buildBelt(astCount, 3.92, 4.65, 0.24, '#b8a892', '#7a6c5c'),
      kuiperGeo: buildBelt(kuiCount, 10.0, 12.1, 0.52, '#86a4c8', '#526888'),
    }
  }, [quality])

  // Smooth 3D ribbon trails for all 8 planets + Sun core wake
  const planetRibbons = useMemo(
    () =>
      PLANETS.map((planet, idx) =>
        buildRibbonMesh(planet.trailColor, idx < 4 ? 0.075 : 0.105)
      ),
    []
  )
  const sunRibbon = useMemo(() => buildRibbonMesh('#ffdf88', 0.13), [])

  const sunCenterPts = useMemo(
    () => Array.from({ length: TRAIL_SAMPLES }, () => new THREE.Vector3()),
    []
  )
  const planetCenterPts = useMemo(
    () =>
      PLANETS.map(() =>
        Array.from({ length: TRAIL_SAMPLES }, () => new THREE.Vector3())
      ),
    []
  )

  const tmpSunPos = useMemo(() => new THREE.Vector3(), [])
  const tmpTangent = useMemo(() => new THREE.Vector3(), [])
  const tmpLookTarget = useMemo(() => new THREE.Vector3(), [])
  const tmpE1 = useMemo(() => new THREE.Vector3(), [])
  const tmpE2 = useMemo(() => new THREE.Vector3(), [])
  const tmpENorm = useMemo(() => new THREE.Vector3(), [])
  const tmpBasisMat = useMemo(() => new THREE.Matrix4(), [])
  const tmpSegDir = useMemo(() => new THREE.Vector3(), [])
  const tmpCamDir = useMemo(() => new THREE.Vector3(), [])
  const tmpSideVec = useMemo(() => new THREE.Vector3(), [])

  const writeRibbonFromPoints = (
    ribbon: { mesh: THREE.Mesh; positions: Float32Array; width: number },
    pts: THREE.Vector3[],
    camPos: THREE.Vector3
  ) => {
    const arr = ribbon.positions
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      const p = pts[i]
      const prev = pts[Math.max(0, i - 1)]
      const next = pts[Math.min(TRAIL_SAMPLES - 1, i + 1)]
      tmpSegDir.subVectors(next, prev).normalize()
      tmpCamDir.subVectors(camPos, p).normalize()
      tmpSideVec.crossVectors(tmpSegDir, tmpCamDir).normalize()

      const frac = i / (TRAIL_SAMPLES - 1)
      const halfW = ribbon.width * (1.0 - frac * 0.74)

      const vA = i * 2 * 3
      const vB = (i * 2 + 1) * 3
      arr[vA] = p.x + tmpSideVec.x * halfW
      arr[vA + 1] = p.y + tmpSideVec.y * halfW
      arr[vA + 2] = p.z + tmpSideVec.z * halfW

      arr[vB] = p.x - tmpSideVec.x * halfW
      arr[vB + 1] = p.y - tmpSideVec.y * halfW
      arr[vB + 2] = p.z - tmpSideVec.z * halfW
    }
    ;(ribbon.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
  }

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05) * timeScale
    simTimeRef.current += dt

    const simTime = simTimeRef.current
    const theta = simTime * GALACTIC_ANGULAR_SPEED

    sunUniforms.uTime.value = simTime
    coronaUniforms.uTime.value = simTime
    for (let i = 0; i < prominenceUniforms.length; i++) {
      prominenceUniforms[i].uTime.value = simTime
    }
    helioOuterUniforms.uTime.value = simTime
    helioInnerUniforms.uTime.value = simTime

    // 1. Update Sun world position & galactic tangent
    getSunGalacticPosition(theta, tmpSunPos)
    getSunGalacticTangent(theta, tmpTangent)

    sunPosRef.current.copy(tmpSunPos)
    sunTangentRef.current.copy(tmpTangent)
    sunThetaRef.current = theta

    if (sunGroupRef.current) {
      sunGroupRef.current.position.copy(tmpSunPos)
    }

    if (heliosphereGroupRef.current) {
      heliosphereGroupRef.current.position.copy(tmpSunPos)
      tmpLookTarget.copy(tmpSunPos).add(tmpTangent)
      heliosphereGroupRef.current.lookAt(tmpLookTarget)
    }

    // Align Asteroid Belt & Kuiper Belt with the exact 60.2°-tilted ecliptic plane
    if (beltsGroupRef.current) {
      getEclipticBasis(theta, tmpE1, tmpE2, tmpENorm)
      beltsGroupRef.current.position.copy(tmpSunPos)
      // Belt geometry lies in local XZ plane (normal = +Y); use (e1, normal, -e2) for det = +1 right-handed basis
      tmpLookTarget.copy(tmpE2).negate()
      tmpBasisMat.makeBasis(tmpE1, tmpENorm, tmpLookTarget)
      beltsGroupRef.current.quaternion.setFromRotationMatrix(tmpBasisMat)
      if (asteroidBeltRef.current) {
        asteroidBeltRef.current.rotation.y += dt * 0.42
      }
      if (kuiperBeltRef.current) {
        kuiperBeltRef.current.rotation.y += dt * 0.14
      }
    }

    // Update Sun position uniform for Earth night lights
    earthNightUniforms.uSunPos.value.copy(tmpSunPos)

    // 2. Update all 8 realistic Keplerian planets + moons + shadows + atmospheres
    for (let pIdx = 0; pIdx < PLANETS.length; pIdx++) {
      const planet = PLANETS[pIdx]
      const targetPos = planetPositionsRef.current[planet.id] ?? new THREE.Vector3()
      getPlanetWorldPosition(planet, simTime, theta, tmpSunPos, targetPos)
      planetPositionsRef.current[planet.id] = targetPos

      const grp = planetGroupRefs.current[pIdx]
      if (grp) {
        grp.position.copy(targetPos)
      }

      // Update Sun-directional atmospheric scattering
      atmosUniforms[pIdx].uSunPos.value.copy(tmpSunPos)

      // Update analytic planet-on-ring eclipse shadow uniforms
      if (planet.hasRings && ringUniforms[planet.id]) {
        ringUniforms[planet.id].uSunPos.value.copy(tmpSunPos)
        ringUniforms[planet.id].uPlanetPos.value.copy(targetPos)
      }

      const mesh = planetMeshRefs.current[pIdx]
      if (mesh) {
        mesh.rotation.y += dt * planet.rotationSpeed
      }

      if (planet.id === 'earth') {
        if (earthNightRef.current && mesh) {
          earthNightRef.current.rotation.y = mesh.rotation.y
        }
        if (earthCloudsRef.current) {
          earthCloudsRef.current.rotation.y += dt * (planet.rotationSpeed * 1.18)
        }
      }

      // Orbit planetary moons accurately (Earth's Moon, Jupiter's 4 Galileans, Saturn's Enceladus & Titan)
      if (planet.moons) {
        for (let mIdx = 0; mIdx < planet.moons.length; mIdx++) {
          const moon = planet.moons[mIdx]
          const mGrp = moonMeshRefs.current[`${planet.id}-${moon.id}`]
          if (mGrp) {
            const mAng = moon.initialPhase + simTime * moon.angularSpeed
            const mx = Math.cos(mAng) * moon.orbitRadius
            const mz = Math.sin(mAng) * moon.orbitRadius
            const my = Math.sin(mAng) * Math.sin(moon.inclinationRad) * moon.orbitRadius
            mGrp.position.set(mx, my, mz)
            mGrp.rotation.y = -mAng
          }
        }
      }
    }

    // 3. Update smooth camera-aligned 3D helical plasma ribbons
    if (showTrails) {
      for (let i = 0; i < TRAIL_SAMPLES; i++) {
        const frac = i / (TRAIL_SAMPLES - 1)
        const histT = simTime - frac * TRAIL_HISTORY_SECONDS
        const histTheta = histT * GALACTIC_ANGULAR_SPEED
        getSunGalacticPosition(histTheta, sunCenterPts[i])

        for (let pIdx = 0; pIdx < PLANETS.length; pIdx++) {
          getPlanetWorldPosition(
            PLANETS[pIdx],
            histT,
            histTheta,
            sunCenterPts[i],
            planetCenterPts[pIdx][i]
          )
        }
      }

      writeRibbonFromPoints(sunRibbon, sunCenterPts, camera.position)
      for (let pIdx = 0; pIdx < PLANETS.length; pIdx++) {
        writeRibbonFromPoints(planetRibbons[pIdx], planetCenterPts[pIdx], camera.position)
      }
    }
  })

  return (
    <group name="solar-helix-system">
      {/* The Sun (Helios) + Granulation Photosphere + Prominences + K-Corona */}
      <group ref={sunGroupRef}>
        <pointLight color="#fff4df" intensity={195} distance={48} decay={1.25} />

        <mesh
          onClick={(e) => {
            e.stopPropagation()
            onSelectBody('sun')
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
          }}
        >
          <sphereGeometry args={[0.98, 72, 72]} />
          <shaderMaterial
            vertexShader={SUN_VERT}
            fragmentShader={SUN_FRAG}
            uniforms={sunUniforms}
          />
        </mesh>

        {/* 3D Erupting Solar Prominence Plasma Loops */}
        {PROMINENCE_CONFIGS.map((cfg, i) => (
          <mesh
            key={i}
            rotation={cfg.rot}
            scale={[cfg.scale, cfg.scale, cfg.scale]}
            renderOrder={4}
          >
            <torusGeometry args={[0.96, 0.032, 12, 40, Math.PI * 0.42]} />
            <shaderMaterial
              vertexShader={PROMINENCE_VERT}
              fragmentShader={PROMINENCE_FRAG}
              uniforms={prominenceUniforms[i]}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}

        {/* Camera-facing K-Corona & Streamer Halo */}
        <mesh renderOrder={6}>
          <planeGeometry args={[6.4, 6.4]} />
          <shaderMaterial
            vertexShader={CORONA_VERT}
            fragmentShader={CORONA_FRAG}
            uniforms={coronaUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {showLabels && (
          <Html position={[0, 1.5, 0]} center distanceFactor={34} zIndexRange={[10, 0]}>
            <div className={`planet-tag ${selectedBodyId === 'sun' ? 'selected' : ''}`}>
              SUN · HELIOS
            </div>
          </Html>
        )}
      </group>

      {/* Main Asteroid Belt (Mars-Jupiter) & Outer Kuiper Belt tilted at 60.2° */}
      <group ref={beltsGroupRef} visible={showAsteroidBelt} name="solar-belts">
        <points ref={asteroidBeltRef} geometry={asteroidGeo} renderOrder={3}>
          <shaderMaterial
            vertexShader={BELT_VERT}
            fragmentShader={BELT_FRAG}
            uniforms={beltUniforms}
            transparent
            depthWrite={false}
          />
        </points>
        <points ref={kuiperBeltRef} geometry={kuiperGeo} renderOrder={3}>
          <shaderMaterial
            vertexShader={BELT_VERT}
            fragmentShader={BELT_FRAG}
            uniforms={beltUniforms}
            transparent
            depthWrite={false}
          />
        </points>
      </group>

      {/* Dual-Shell Realistic Heliosphere (Inner Termination Shock + Outer Heliopause & Heliotail) */}
      <group ref={heliosphereGroupRef} visible={showHeliosphere} name="heliosphere">
        <mesh geometry={helioInnerGeo} renderOrder={6}>
          <shaderMaterial
            vertexShader={HELIOSPHERE_VERT}
            fragmentShader={HELIOSPHERE_FRAG}
            uniforms={helioInnerUniforms}
            transparent
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh geometry={helioOuterGeo} renderOrder={7}>
          <shaderMaterial
            vertexShader={HELIOSPHERE_VERT}
            fragmentShader={HELIOSPHERE_FRAG}
            uniforms={helioOuterUniforms}
            transparent
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* 8 Ultra-High-Detail Realistic PBR Planets + Moons + Shadows */}
      {PLANETS.map((planet, idx) => {
        const isSelected = selectedBodyId === planet.id
        const texSet = planetTextures[planet.id]
        const axialTiltRad = THREE.MathUtils.degToRad(planet.axialTiltDeg)
        const oblateY = 1.0 - planet.oblateness

        return (
          <group
            key={planet.id}
            ref={(el) => {
              planetGroupRefs.current[idx] = el
            }}
          >
            {/* Planetary Axial Obliquity Group */}
            <group rotation={[0, 0, axialTiltRad]}>
              {/* Main Oblate PBR Planet Body */}
              <mesh
                ref={(el) => {
                  planetMeshRefs.current[idx] = el
                }}
                scale={[1, oblateY, 1]}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectBody(planet.id)
                }}
                onPointerOver={() => {
                  document.body.style.cursor = 'pointer'
                }}
                onPointerOut={() => {
                  document.body.style.cursor = 'auto'
                }}
              >
                <sphereGeometry args={[planet.radius, 72, 72]} />
                <meshStandardMaterial
                  map={texSet.map}
                  bumpMap={texSet.bumpMap}
                  bumpScale={
                    planet.id === 'mercury' || planet.id === 'mars'
                      ? 0.036
                      : planet.id === 'earth'
                        ? 0.022
                        : 0.012
                  }
                  roughnessMap={texSet.roughnessMap}
                  roughness={planet.id === 'earth' ? 0.92 : planet.id === 'mercury' ? 0.94 : 0.78}
                  metalness={planet.id === 'earth' ? 0.1 : 0.02}
                  emissive={planet.color}
                  emissiveIntensity={isSelected ? 0.24 : 0.012}
                />
              </mesh>

              {/* Earth Night-Side Golden Metropolitan City Lights */}
              {planet.id === 'earth' && texSet.nightMap && (
                <mesh ref={earthNightRef} scale={[1, oblateY, 1]} renderOrder={4}>
                  <sphereGeometry args={[planet.radius * 1.004, 64, 64]} />
                  <shaderMaterial
                    vertexShader={NIGHT_VERT}
                    fragmentShader={NIGHT_FRAG}
                    uniforms={earthNightUniforms}
                    transparent
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
              )}

              {/* Earth Separate Rotating Multi-Cyclone Volumetric Cloud Layer */}
              {texSet.cloudsMap && (
                <mesh ref={earthCloudsRef} scale={[1, oblateY, 1]}>
                  <sphereGeometry args={[planet.radius * 1.018, 64, 64]} />
                  <meshStandardMaterial
                    map={texSet.cloudsMap}
                    transparent
                    opacity={0.88}
                    roughness={0.92}
                    depthWrite={false}
                  />
                </mesh>
              )}

              {/* Sun-Directional Rayleigh / Mie Atmosphere Scattering Halo */}
              {planet.atmosphereColor && (
                <mesh scale={[1, oblateY, 1]} renderOrder={6}>
                  <sphereGeometry
                    args={[planet.radius * (planet.atmosphereScale ?? 1.07), 48, 48]}
                  />
                  <shaderMaterial
                    vertexShader={ATMOS_VERT}
                    fragmentShader={ATMOS_FRAG}
                    uniforms={atmosUniforms[idx]}
                    transparent
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
              )}

              {/* High-Resolution Planetary Rings with Analytic Planet-on-Ring Eclipse Shadow */}
              {planet.hasRings && ringGeometries[planet.id] && ringUniforms[planet.id] && (
                <mesh
                  geometry={ringGeometries[planet.id]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  renderOrder={5}
                >
                  <shaderMaterial
                    vertexShader={RING_VERT}
                    fragmentShader={RING_FRAG}
                    uniforms={ringUniforms[planet.id]}
                    transparent
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
              )}
            </group>

            {/* Planetary Moons (Earth's Moon, Jupiter's 4 Galilean Moons, Saturn's Enceladus & Titan) */}
            {planet.moons?.map((moon) => (
              <group
                key={moon.id}
                ref={(el) => {
                  moonMeshRefs.current[`${planet.id}-${moon.id}`] = el
                }}
              >
                <mesh>
                  <sphereGeometry args={[moon.radius, 32, 32]} />
                  {moon.id === 'moon' ? (
                    <meshStandardMaterial
                      map={moonTextures.map}
                      bumpMap={moonTextures.bumpMap}
                      bumpScale={0.018}
                      roughness={0.95}
                      metalness={0.01}
                    />
                  ) : (
                    <meshStandardMaterial
                      color={moon.color}
                      roughness={moon.id === 'europa' || moon.id === 'enceladus' ? 0.35 : 0.88}
                      metalness={0.04}
                    />
                  )}
                </mesh>
                {moon.hasHaze && (
                  <mesh>
                    <sphereGeometry args={[moon.radius * 1.12, 20, 20]} />
                    <meshBasicMaterial
                      color={moon.hazeColor ?? '#f2b85c'}
                      transparent
                      opacity={0.22}
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                )}
              </group>
            ))}

            {/* Selection Reticle Ring */}
            {isSelected && (
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[planet.radius * 1.65, planet.radius * 1.88, 64]} />
                <meshBasicMaterial
                  color="#ffe496"
                  transparent
                  opacity={0.95}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            )}

            {showLabels && (
              <Html
                position={[0, planet.radius + 0.48, 0]}
                center
                distanceFactor={34}
                zIndexRange={[10, 0]}
              >
                <div className={`planet-tag ${isSelected ? 'selected' : ''}`}>
                  {planet.name}
                </div>
              </Html>
            )}
          </group>
        )
      })}

      {/* Smooth 3D Helical Plasma Ribbons */}
      {showTrails && (
        <group name="helical-trails">
          <primitive object={sunRibbon.mesh} renderOrder={4} />
          {planetRibbons.map((ribbon, i) => (
            <primitive key={PLANETS[i].id} object={ribbon.mesh} renderOrder={5} />
          ))}
        </group>
      )}
    </group>
  )
}
