import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { REEF_LAYOUT } from './palette'

/**
 * Deterministic sculpted realistic seabed heightfield (gentle sand dunes, tidal hollows,
 * and low rocky reef terraces sitting cleanly beneath the whale & fish swimming band).
 */
export function getGroundHeight(x: number, z: number): number {
  const rolling =
    Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.10 - 0.3) * 0.95 +
    Math.sin(x * 0.26 + z * 0.21) * 0.36 +
    Math.cos(x * 0.06 - z * 0.08) * 0.55

  // Subtle central sandy valley directly beneath the hero whale swimming channel
  const distCenter = Math.hypot(x, z)
  const channelDip = (1.0 - THREE.MathUtils.smoothstep(distCenter, 3.0, 14.0)) * 0.85

  return REEF_LAYOUT.groundBaseY + rolling - channelDip
}

// ---------------------------------------------------------------------------
// 1. REALISTIC SANDY & ROCKY SEABED WITH WAVE RIPPLES & UNDERWATER CAUSTICS
// ---------------------------------------------------------------------------
const GROUND_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const GROUND_FRAG = /* glsl */ `
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormal;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(5.2, -3.7);
      a *= 0.5;
    }
    return v;
  }

  // Crisp realistic underwater sunlight caustic interference network
  float waterCaustics(vec2 uv, float t) {
    vec2 p1 = uv * 0.62 + vec2(t * 0.24, -t * 0.18);
    vec2 p2 = uv * 0.84 + vec2(-t * 0.19, t * 0.22);
    float n1 = noise(p1 * 2.2);
    float n2 = noise(p2 * 2.6 + n1 * 1.4);
    float w1 = abs(sin((uv.x * 0.95 + n1 * 2.6) + t * 1.15) + cos((uv.y * 0.88 - n2 * 2.4) - t * 0.95));
    float w2 = abs(sin((uv.x * 1.4 - uv.y * 0.7 + n2 * 2.2) - t * 1.35));
    float net1 = pow(clamp(1.0 - w1 * 0.52, 0.0, 1.0), 4.2);
    float net2 = pow(clamp(1.0 - w2 * 0.62, 0.0, 1.0), 3.6);
    return clamp(net1 * 0.78 + net2 * 0.45, 0.0, 1.2);
  }

  void main() {
    vec2 xz = vWorldPos.xz;
    float macro = fbm(xz * 0.14);
    float detail = fbm(xz * 0.55);
    float grain = noise(xz * 4.8);

    // Sculpted wave-carved ocean sand ripples (perturb shading normal cleanly!)
    float rippleWave = sin(xz.x * 2.3 + xz.y * 0.9 + macro * 5.2);
    float rippleSlope = cos(xz.x * 2.3 + xz.y * 0.9 + macro * 5.2) * 0.16;
    vec3 n = normalize(vNormal + vec3(rippleSlope, 0.0, rippleSlope * 0.4));

    vec3 lightDir = normalize(vec3(0.32, 0.92, 0.36));
    float ndl = dot(n, lightDir) * 0.5 + 0.5;

    // Realistic ocean seabed palette: sunlit turquoise-ochre sand, lush seagrass turf, dark slate reef
    vec3 deepSand   = vec3(0.06, 0.17, 0.24);
    vec3 litSand    = vec3(0.14, 0.34, 0.38);
    vec3 meadowMoss = vec3(0.06, 0.25, 0.20);
    vec3 darkBasalt = vec3(0.09, 0.13, 0.22);

    float flatMask = smoothstep(0.62, 0.94, vNormal.y);
    float ridgeMask = smoothstep(-10.8, -8.8, vWorldPos.y);

    vec3 col = mix(deepSand, litSand, smoothstep(0.25, 0.78, macro) * 0.7 + (rippleWave * 0.5 + 0.5) * 0.22);
    col = mix(col, meadowMoss, flatMask * smoothstep(0.36, 0.72, detail) * 0.65);
    col = mix(col, darkBasalt, (1.0 - flatMask) * 0.75 + ridgeMask * smoothstep(0.58, 0.85, macro) * 0.42);
    col *= 0.92 + grain * 0.16;

    // Animated underwater caustic web shimmering vividly across the sandy floor
    float caust = waterCaustics(xz, uTime);
    col += vec3(0.18, 0.56, 0.66) * caust * (0.42 + 0.42 * flatMask);

    // Directional underwater lighting
    col *= 0.58 + 0.56 * smoothstep(0.12, 0.92, ndl);

    // Deep oceanic atmospheric perspective fog blending seamlessly into the cosmic abyss (zero square rim at 3x zoom!)
    float radial = length(xz);
    float horizonFade = smoothstep(38.0, 78.0, radial);
    vec3 oceanDepthFog = vec3(0.05, 0.09, 0.20);
    col = mix(col, oceanDepthFog, horizonFade);

    float edgeAlpha = 1.0 - smoothstep(66.0, 102.0, radial);
    if (edgeAlpha < 0.008) discard;

    gl_FragColor = vec4(col, edgeAlpha);
  }
`

// ---------------------------------------------------------------------------
// 2. REALISTIC MULTI-BLADE OCEAN SEAGRASS MEADOW SHADER (Travelling Swell Waves + SSS)
// ---------------------------------------------------------------------------
const SEAGRASS_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uCurrentEnabled;

  attribute float aBladeH; // 0 at sandy root -> 1 at slender leaf tip

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vBladeH;
  varying float vSeed;

  void main() {
    vec3 pos = position;
    vBladeH = aBladeH;

    vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    vSeed = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);

    // Synchronized travelling ocean current wave sweeping across the seagrass meadow!
    float swellPhase = instOrigin.x * 0.22 + instOrigin.z * 0.16 - uTime * 1.85;
    float gustPhase  = instOrigin.x * 0.55 - instOrigin.z * 0.42 + uTime * 2.65;
    float flex = aBladeH * aBladeH * uCurrentEnabled;

    float swayX = (sin(swellPhase + aBladeH * 1.45) * 0.48 + sin(gustPhase) * 0.14) * flex;
    float swayZ = (cos(swellPhase * 0.85 + vSeed * 6.28) * 0.26 + cos(gustPhase * 1.1) * 0.10) * flex;
    // Slight realistic vertical dip as the blade bends sideways
    float bendDrop = (swayX * swayX + swayZ * swayZ) * 0.22;

    pos.x += swayX;
    pos.z += swayZ;
    pos.y -= bendDrop;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SEAGRASS_FRAG = /* glsl */ `
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vBladeH;
  varying float vSeed;

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;

    vec3 lightDir = normalize(vec3(0.32, 0.92, 0.36));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndl = dot(n, lightDir) * 0.5 + 0.5;
    // Subsurface translucent leaf glow when sunlight filters through thin seagrass tips
    float sss = pow(clamp(dot(viewDir, -lightDir) * 0.5 + 0.5, 0.0, 1.0), 2.4) * vBladeH;

    // Realistic ocean Posidonia / eelgrass palette with natural species variation
    vec3 rootDark  = vec3(0.03, 0.15, 0.11);
    vec3 midEmerald = mix(vec3(0.07, 0.34, 0.23), vec3(0.10, 0.40, 0.22), vSeed);
    vec3 tipSunlit  = mix(vec3(0.24, 0.66, 0.42), vec3(0.40, 0.76, 0.44), vSeed);

    vec3 col = mix(rootDark, midEmerald, smoothstep(0.05, 0.58, vBladeH));
    col = mix(col, tipSunlit, smoothstep(0.52, 0.98, vBladeH));

    // Underwater caustic glints catching the swaying blade tips
    float caust = pow(
      clamp(sin(vWorldPos.x * 1.15 + uTime * 1.5) * cos(vWorldPos.z * 1.05 - uTime * 1.2) * 0.5 + 0.5, 0.0, 1.0),
      3.5
    );
    col += vec3(0.14, 0.48, 0.42) * caust * vBladeH * 0.45;
    col += vec3(0.22, 0.68, 0.46) * sss * 0.38;

    col *= 0.56 + 0.58 * ndl;

    // Seamless ocean depth fog fade at outer meadow edges
    float radial = length(vWorldPos.xz);
    float fog = smoothstep(32.0, 60.0, radial);
    col = mix(col, vec3(0.05, 0.09, 0.20), fog);

    gl_FragColor = vec4(col, 1.0);
  }
`

// ---------------------------------------------------------------------------
// 3. GIANT KELP, CORAL & REEF ROCK SHADER
// ---------------------------------------------------------------------------
const REEF_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uCurrentEnabled;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vHeight;
  varying float vColorVar;

  void main() {
    vec3 pos = position;
    float h = clamp(pos.y / 3.1, 0.0, 1.0);
    vHeight = h;

    vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float phase = instOrigin.x * 0.32 + instOrigin.z * 0.26;
    vColorVar = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);

    float swayAmp = uCurrentEnabled * h * h;
    pos.x += sin(uTime * 1.9 + phase + h * 2.2) * 0.48 * swayAmp;
    pos.z += cos(uTime * 1.55 + phase * 1.2 + h * 1.8) * 0.30 * swayAmp;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const REEF_FRAG = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uMidColor;
  uniform vec3 uTipColor;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vHeight;
  varying float vColorVar;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 lightDir = normalize(vec3(0.32, 0.92, 0.36));
    float ndl = dot(n, lightDir) * 0.5 + 0.5;

    vec3 col = mix(uBaseColor, uMidColor, smoothstep(0.08, 0.62, vHeight));
    col = mix(col, uTipColor, smoothstep(0.52, 0.98, vHeight) * (0.65 + 0.35 * vColorVar));
    col *= 0.58 + 0.54 * ndl;

    float radial = length(vWorldPos.xz);
    float fog = smoothstep(28.0, 54.0, radial);
    col = mix(col, vec3(0.05, 0.09, 0.20), fog);

    gl_FragColor = vec4(col, 1.0);
  }
`

const ANEMONE_VERT = /* glsl */ `
  uniform float uTime;
  varying float vPulse;
  varying float vColorSeed;
  varying vec3 vNormal;

  void main() {
    vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float seed = fract(sin(dot(instOrigin.xz, vec2(41.2, 93.7))) * 15432.1);
    vColorSeed = seed;
    vPulse = 0.68 + 0.32 * sin(uTime * (2.0 + seed * 2.0) + seed * 20.0);

    vec3 pos = position;
    float h = clamp(pos.y / 0.9, 0.0, 1.0);
    pos.x += sin(uTime * 1.8 + seed * 15.0) * 0.09 * h;
    pos.z += cos(uTime * 1.6 + seed * 12.0) * 0.09 * h;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const ANEMONE_FRAG = /* glsl */ `
  varying float vPulse;
  varying float vColorSeed;
  varying vec3 vNormal;

  void main() {
    vec3 cCyan = vec3(0.36, 0.94, 1.0);
    vec3 cMint = vec3(0.42, 0.98, 0.72);
    vec3 cCoral = vec3(1.0, 0.58, 0.72);

    vec3 glow = vColorSeed < 0.45 ? cCyan : (vColorSeed < 0.78 ? cMint : cCoral);
    float top = smoothstep(-0.2, 0.85, vNormal.y);
    vec3 col = mix(glow * 0.45, glow * 1.15, top) * vPulse;
    gl_FragColor = vec4(col, 1.0);
  }
`

function buildGroundGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(212, 212, 148, 148)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, getGroundHeight(x, z))
  }
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a realistic multi-blade ocean seagrass tuft (4 curved, tapered eelgrass/Posidonia blades
 * fanning naturally from one sandy root cluster, 5 vertical segments each for silky wave bending).
 */
function buildSeagrassTuftGeometry(): THREE.BufferGeometry {
  const bladeCount = 4
  const segs = 5
  const positions: number[] = []
  const bladeHs: number[] = []
  const indices: number[] = []

  const bladeSpecs = [
    { angle: 0.2, height: 1.55, width: 0.11, curve: 0.26, offsetR: 0.05 },
    { angle: 1.85, height: 1.95, width: 0.12, curve: 0.34, offsetR: 0.07 },
    { angle: 3.45, height: 1.32, width: 0.095, curve: 0.22, offsetR: 0.06 },
    { angle: 5.05, height: 1.72, width: 0.105, curve: 0.30, offsetR: 0.08 },
  ]

  for (let b = 0; b < bladeCount; b++) {
    const spec = bladeSpecs[b]
    const ca = Math.cos(spec.angle)
    const sa = Math.sin(spec.angle)
    const ox = ca * spec.offsetR
    const oz = sa * spec.offsetR
    // Perpendicular width axis
    const wx = -sa
    const wz = ca

    const baseV = positions.length / 3

    for (let s = 0; s <= segs; s++) {
      const h = s / segs
      const y = h * spec.height
      // Graceful outward natural arch
      const arch = h * h * spec.curve
      const cx = ox + ca * arch
      const cz = oz + sa * arch
      // Taper cleanly to a pointed seagrass leaf tip
      const halfW = spec.width * 0.5 * (1.0 - Math.pow(h, 1.45))

      if (s === segs) {
        positions.push(cx, y, cz)
        bladeHs.push(1.0)
      } else {
        positions.push(cx - wx * halfW, y, cz - wz * halfW)
        bladeHs.push(h)
        positions.push(cx + wx * halfW, y, cz + wz * halfW)
        bladeHs.push(h)
      }
    }

    for (let s = 0; s < segs; s++) {
      if (s === segs - 1) {
        const i0 = baseV + s * 2
        const i1 = i0 + 1
        const tip = baseV + segs * 2
        indices.push(i0, i1, tip)
      } else {
        const i0 = baseV + s * 2
        const i1 = i0 + 1
        const i2 = i0 + 2
        const i3 = i0 + 3
        indices.push(i0, i1, i2, i1, i3, i2)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('aBladeH', new THREE.Float32BufferAttribute(bladeHs, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildKelpGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.15, 0)
  shape.bezierCurveTo(-0.34, 0.72, -0.10, 1.45, -0.30, 2.25)
  shape.bezierCurveTo(-0.22, 2.85, -0.05, 3.25, 0.04, 3.35)
  shape.bezierCurveTo(0.26, 3.05, 0.34, 2.35, 0.16, 1.65)
  shape.bezierCurveTo(0.36, 0.98, 0.26, 0.36, 0.16, 0)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
    curveSegments: 12,
  })
  geo.translate(0, 0, -0.035)
  geo.computeVertexNormals()
  return geo
}

function buildCoralGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.16, 0)
  shape.lineTo(-0.2, 0.55)
  shape.lineTo(-0.68, 0.95)
  shape.lineTo(-0.78, 1.38)
  shape.lineTo(-0.6, 1.44)
  shape.lineTo(-0.48, 1.1)
  shape.lineTo(-0.22, 0.88)
  shape.lineTo(-0.52, 1.68)
  shape.lineTo(-0.38, 2.12)
  shape.lineTo(-0.2, 2.06)
  shape.lineTo(-0.26, 1.62)
  shape.lineTo(-0.08, 1.35)
  shape.lineTo(-0.06, 2.38)
  shape.lineTo(0.12, 2.42)
  shape.lineTo(0.14, 1.45)
  shape.lineTo(0.45, 1.98)
  shape.lineTo(0.62, 1.88)
  shape.lineTo(0.32, 1.28)
  shape.lineTo(0.75, 1.15)
  shape.lineTo(0.84, 0.95)
  shape.lineTo(0.36, 0.72)
  shape.lineTo(0.22, 0.45)
  shape.lineTo(0.18, 0)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 1,
  })
  geo.translate(0, 0, -0.07)
  geo.computeVertexNormals()
  return geo
}

function buildReefRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1.15, 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const scaleY = y < 0 ? 0.52 : 0.74
    const bump = 1.0 + Math.sin(x * 2.5 + z * 2.1) * 0.16 + Math.cos(y * 3.1 - x * 1.8) * 0.08
    pos.setXYZ(i, x * bump, y * scaleY * bump + 0.34, z * bump)
  }
  geo.computeVertexNormals()
  return geo
}

function buildAnemoneGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.36, 12, 10)
  geo.scale(1.0, 0.7, 1.0)
  geo.translate(0, 0.34, 0)
  geo.computeVertexNormals()
  return geo
}

function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface CosmicReefProps {
  currentEnabled: boolean
  speedMultiplier?: number
}

export function CosmicReef({ currentEnabled, speedMultiplier = 1 }: CosmicReefProps) {
  const seagrassRef = useRef<THREE.InstancedMesh | null>(null)
  const kelpRef = useRef<THREE.InstancedMesh | null>(null)
  const coralRef = useRef<THREE.InstancedMesh | null>(null)
  const rockRef = useRef<THREE.InstancedMesh | null>(null)
  const anemoneRef = useRef<THREE.InstancedMesh | null>(null)
  const simTimeRef = useRef(0)

  const groundGeo = useMemo(() => buildGroundGeometry(), [])
  const seagrassGeo = useMemo(() => buildSeagrassTuftGeometry(), [])
  const kelpGeo = useMemo(() => buildKelpGeometry(), [])
  const coralGeo = useMemo(() => buildCoralGeometry(), [])
  const rockGeo = useMemo(() => buildReefRockGeometry(), [])
  const anemoneGeo = useMemo(() => buildAnemoneGeometry(), [])

  const groundMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: GROUND_VERT,
        fragmentShader: GROUND_FRAG,
        transparent: true,
        depthWrite: true,
      }),
    [],
  )

  const seagrassMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 1 },
        },
        vertexShader: SEAGRASS_VERT,
        fragmentShader: SEAGRASS_FRAG,
        side: THREE.DoubleSide,
      }),
    [],
  )

  const kelpMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 1 },
          uBaseColor: { value: new THREE.Color('#0a2820') },
          uMidColor: { value: new THREE.Color('#195840') },
          uTipColor: { value: new THREE.Color('#3ca46c') },
        },
        vertexShader: REEF_VERT,
        fragmentShader: REEF_FRAG,
      }),
    [],
  )

  const coralMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 0.24 },
          uBaseColor: { value: new THREE.Color('#421a2d') },
          uMidColor: { value: new THREE.Color('#86354e') },
          uTipColor: { value: new THREE.Color('#d26a74') },
        },
        vertexShader: REEF_VERT,
        fragmentShader: REEF_FRAG,
      }),
    [],
  )

  const rockMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 0.0 },
          uBaseColor: { value: new THREE.Color('#121a2c') },
          uMidColor: { value: new THREE.Color('#1f2f44') },
          uTipColor: { value: new THREE.Color('#1c4c42') },
        },
        vertexShader: REEF_VERT,
        fragmentShader: REEF_FRAG,
      }),
    [],
  )

  const anemoneMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: ANEMONE_VERT,
        fragmentShader: ANEMONE_FRAG,
      }),
    [],
  )

  // 3,600 multi-blade seagrass tufts = ~14,400 individual ocean grass blades across the seabed!
  const seagrassCount = 3600
  const kelpCount = 220
  const coralCount = 155
  const rockCount = 96
  const anemoneCount = 78

  useEffect(() => {
    const rng = seededRandom(7711)
    const dummy = new THREE.Object3D()
    const ceiling = REEF_LAYOUT.reefCeilingY

    const capScale = (baseY: number, height: number, desired: number) =>
      Math.max(0.25, Math.min(desired, (ceiling - baseY) / height))

    // 1. Lush realistic ocean seagrass meadow blanketing the seabed in organic clustered beds
    if (seagrassRef.current) {
      for (let i = 0; i < seagrassCount; i++) {
        // Organic patch clustering using polar + slight clumping around sandy meadow beds
        const angle = rng() * Math.PI * 2
        const radius = Math.pow(rng(), 0.62) * 39.0
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius
        const y = getGroundHeight(x, z)

        // Subtle organic patchiness so open sunlit rippled-sand paths remain visible between meadows!
        const patch = Math.sin(x * 0.24 + 0.7) * Math.cos(z * 0.22 - 0.5) + Math.sin((x + z) * 0.14) * 0.5
        const isSparseSandPath = patch < -0.58 && rng() < 0.72
        const scaleBase = isSparseSandPath ? 0.42 + rng() * 0.35 : 0.78 + rng() * 0.95
        const sy = capScale(y - 0.08, 2.0, scaleBase * (0.85 + rng() * 0.55))

        dummy.position.set(x, y - 0.08, z)
        dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16)
        dummy.scale.set(scaleBase * (0.85 + rng() * 0.35), sy, scaleBase * (0.85 + rng() * 0.35))
        dummy.updateMatrix()
        seagrassRef.current.setMatrixAt(i, dummy.matrix)
      }
      seagrassRef.current.instanceMatrix.needsUpdate = true
    }

    const sampleReefPos = (isForeground: boolean, frac: number) => {
      let x = 0
      let z = 0
      if (isForeground) {
        x = THREE.MathUtils.lerp(-18.5, 18.5, frac) + (rng() - 0.5) * 1.8
        z = 8.5 + (rng() - 0.5) * 6.5
      } else {
        const angle = rng() * Math.PI * 2
        const radius = 6.5 + rng() * 21.5
        x = Math.cos(angle) * radius
        z = Math.sin(angle) * radius
      }
      return { x, y: getGroundHeight(x, z), z }
    }

    // 2. Sculpted seafloor rocks & basalt outcrops
    if (rockRef.current) {
      for (let i = 0; i < rockCount; i++) {
        const { x, y, z } = sampleReefPos(i < 26, i / 25)
        const baseY = y - 0.35
        const sx = 0.8 + rng() * 1.65
        const sz = 0.8 + rng() * 1.65
        const sy = capScale(baseY, 1.5, 0.6 + rng() * 0.95)
        dummy.position.set(x, baseY, z)
        dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25)
        dummy.scale.set(sx, sy, sz)
        dummy.updateMatrix()
        rockRef.current.setMatrixAt(i, dummy.matrix)
      }
      rockRef.current.instanceMatrix.needsUpdate = true
    }

    // 3. Tall undulating Giant Kelp stalks framing the reef perimeter & outcrops
    if (kelpRef.current) {
      for (let i = 0; i < kelpCount; i++) {
        const { x, y, z } = sampleReefPos(i < 66, i / 65)
        const baseY = y - 0.22
        const s = 0.78 + rng() * 0.82
        const sy = capScale(baseY, 3.45, s * (0.95 + rng() * 0.45))
        dummy.position.set(x, baseY, z)
        dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14)
        dummy.scale.set(s * (0.85 + rng() * 0.35), sy, s)
        dummy.updateMatrix()
        kelpRef.current.setMatrixAt(i, dummy.matrix)
      }
      kelpRef.current.instanceMatrix.needsUpdate = true
    }

    // 4. Branching reef corals
    if (coralRef.current) {
      for (let i = 0; i < coralCount; i++) {
        const { x, y, z } = sampleReefPos(i < 48, i / 47)
        const baseY = y - 0.18
        const s = 0.68 + rng() * 0.82
        const sy = capScale(baseY, 2.5, s * (0.85 + rng() * 0.35))
        dummy.position.set(x, baseY, z)
        dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.16)
        dummy.scale.set(s, sy, s)
        dummy.updateMatrix()
        coralRef.current.setMatrixAt(i, dummy.matrix)
      }
      coralRef.current.instanceMatrix.needsUpdate = true
    }

    // 5. Bioluminescent sea anemones nestled among the seagrass & rocks
    if (anemoneRef.current) {
      for (let i = 0; i < anemoneCount; i++) {
        const { x, y, z } = sampleReefPos(i < 24, i / 23)
        dummy.position.set(x, y - 0.04, z)
        dummy.rotation.set(0, rng() * Math.PI * 2, 0)
        dummy.scale.setScalar(0.72 + rng() * 0.92)
        dummy.updateMatrix()
        anemoneRef.current.setMatrixAt(i, dummy.matrix)
      }
      anemoneRef.current.instanceMatrix.needsUpdate = true
    }

    return () => {
      groundGeo.dispose()
      seagrassGeo.dispose()
      kelpGeo.dispose()
      coralGeo.dispose()
      rockGeo.dispose()
      anemoneGeo.dispose()
      groundMat.dispose()
      seagrassMat.dispose()
      kelpMat.dispose()
      coralMat.dispose()
      rockMat.dispose()
      anemoneMat.dispose()
    }
  }, [
    groundGeo,
    seagrassGeo,
    kelpGeo,
    coralGeo,
    rockGeo,
    anemoneGeo,
    groundMat,
    seagrassMat,
    kelpMat,
    coralMat,
    rockMat,
    anemoneMat,
  ])

  useFrame((_, delta) => {
    const rawDt = Math.min(delta, 0.05)
    simTimeRef.current += rawDt * (0.45 + 0.55 * speedMultiplier)
    const t = simTimeRef.current
    groundMat.uniforms.uTime.value = t
    seagrassMat.uniforms.uTime.value = t
    seagrassMat.uniforms.uCurrentEnabled.value = currentEnabled ? 1.0 : 0.0
    kelpMat.uniforms.uTime.value = t
    kelpMat.uniforms.uCurrentEnabled.value = currentEnabled ? 1.0 : 0.0
    coralMat.uniforms.uTime.value = t
    coralMat.uniforms.uCurrentEnabled.value = currentEnabled ? 0.24 : 0.0
    anemoneMat.uniforms.uTime.value = t
  })

  return (
    <group name="realistic-ocean-reef">
      {/* Sculpted rippled-sand & rocky seabed with animated underwater sun caustics */}
      <mesh geometry={groundGeo} material={groundMat} renderOrder={-5} />

      {/* 3,600 multi-blade ocean seagrass tufts (~14,400 blades) swaying in ocean swells */}
      <instancedMesh
        ref={seagrassRef}
        args={[seagrassGeo, seagrassMat, seagrassCount]}
        frustumCulled={false}
      />

      {/* Grounded basalt reef boulders & mossy ledges */}
      <instancedMesh
        ref={rockRef}
        args={[rockGeo, rockMat, rockCount]}
        frustumCulled={false}
      />

      {/* Tall undulating giant kelp fronds */}
      <instancedMesh
        ref={kelpRef}
        args={[kelpGeo, kelpMat, kelpCount]}
        frustumCulled={false}
      />

      {/* Branching reef corals */}
      <instancedMesh
        ref={coralRef}
        args={[coralGeo, coralMat, coralCount]}
        frustumCulled={false}
      />

      {/* Bioluminescent sea anemones */}
      <instancedMesh
        ref={anemoneRef}
        args={[anemoneGeo, anemoneMat, anemoneCount]}
        frustumCulled={false}
      />
    </group>
  )
}
