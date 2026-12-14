import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { QualityTier } from './galacticMath'

interface GalacticCoreProps {
  showFermiBubbles: boolean
  timeScale: number
  quality: QualityTier
  onSelectCore: () => void
}

// ---------------------------------------------------------------------------
// 1. TRUE 3D RELATIVISTIC RAYMARCHED SCHWARZSCHILD/KERR BLACK HOLE SHADER
//    Integrates bent null geodesics: d²p/dλ² = -1.5 * r_s * |p × v|² * p / |p|^5
//    Renders accurate 3D gravitational lensing of the accretion disk over & under
//    the shadow from EVERY viewing angle, primary & secondary photon rings,
//    relativistic Doppler beaming, gravitational redshift, and MRI plasma turbulence.
// ---------------------------------------------------------------------------
const BH_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const BH_FRAG = /* glsl */ `
  uniform float uTime;
  uniform int uMaxSteps;
  varying vec3 vWorldPos;

  const float R_BOUND = 9.4;
  const float RS = 0.68;          // Schwarzschild radius -> shadow impact radius ~1.77
  const float DISK_INNER = 1.62;  // ISCO inner luminous plasma edge
  const float DISK_OUTER = 8.95;  // Outer fading accretion disk radius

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
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.08 + vec2(17.3, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  // Physically-inspired blackbody temperature ramp (K -> linear HDR RGB)
  vec3 blackbodyPlasma(float temp) {
    // temp in 0..1.5: 0 = deep crimson-orange, 0.5 = molten amber-gold, 1.0 = incandescent white, 1.3 = blue-white Doppler hot
    vec3 cCold = vec3(0.65, 0.11, 0.02);
    vec3 cWarm = vec3(1.22, 0.44, 0.08);
    vec3 cGold = vec3(1.55, 1.02, 0.36);
    vec3 cHot  = vec3(1.85, 1.68, 1.35);
    vec3 cBlue = vec3(1.65, 1.82, 2.25);

    vec3 col = mix(cCold, cWarm, smoothstep(0.0, 0.32, temp));
    col = mix(col, cGold, smoothstep(0.28, 0.68, temp));
    col = mix(col, cHot,  smoothstep(0.65, 1.05, temp));
    col = mix(col, cBlue, smoothstep(1.05, 1.45, temp));
    return col;
  }

  // Evaluate equatorial accretion plasma emission & optical opacity at hit position pHit
  void sampleDisk(vec3 pHit, vec3 rayDir, out vec3 emitCol, out float alphaOut) {
    float r = length(pHit.xz);
    float t = clamp((r - DISK_INNER) / (DISK_OUTER - DISK_INNER), 0.0, 1.0);
    if (r < DISK_INNER || r > DISK_OUTER) {
      emitCol = vec3(0.0);
      alphaOut = 0.0;
      return;
    }

    float angle = atan(pHit.z, pHit.x);

    // Keplerian differential orbital shear (omega ~ r^-1.5)
    float omega = 1.65 / pow(max(0.25, t + 0.22), 0.72);
    float shear = angle + 5.8 / (0.34 + t) - uTime * omega * 0.48;

    // Multi-scale turbulent magneto-rotational instability (MRI) filaments
    vec2 swirlUv1 = vec2(cos(shear) * (1.8 + t * 2.2), sin(shear) * (1.8 + t * 2.2)) + vec2(t * 5.2, -t * 3.1);
    float f1 = fbm(swirlUv1);
    float f2 = fbm(vec2(angle * 3.0 + t * 11.5 - uTime * 0.75, r * 1.35));
    float spiralStreak = sin(angle * 2.0 + 9.5 * log(r * 0.65 + 0.5) - uTime * 1.15) * 0.5 + 0.5;
    float fineRings = sin(r * 9.5 - uTime * 1.9 + f1 * 2.4) * 0.5 + 0.5;

    float filament = smoothstep(0.14, 0.88, f1 * 0.56 + f2 * 0.28 + spiralStreak * 0.16);
    float radialEnv = smoothstep(0.0, 0.055, t) * pow(1.0 - t, 1.55);

    // Relativistic Doppler beaming & gravitational redshift
    // Disk orbits counter-clockwise around +Y: tangent = (-z, 0, x) / r
    vec3 velDir = normalize(vec3(-pHit.z, 0.0, pHit.x));
    float beta = clamp(0.54 * sqrt(DISK_INNER / r), 0.08, 0.54);
    float cosAlpha = dot(velDir, -normalize(rayDir));
    float gammaInv = sqrt(max(0.05, 1.0 - beta * beta));
    float doppler = gammaInv / max(0.25, 1.0 - beta * cosAlpha);
    float gravRedshift = sqrt(clamp(1.0 - RS / max(RS * 1.05, r), 0.25, 1.0));
    float freqShift = doppler * gravRedshift;

    // Intensity boost from relativistic beaming (gently tempered for cinematic dynamic range)
    float beaming = pow(freqShift, 2.15);

    // Inner ISCO white-hot rim + turbulent filaments
    float innerFlare = exp(-t * 11.5) * 1.25;
    float density = (0.34 + 0.92 * filament + 0.22 * fineRings) * radialEnv + innerFlare * (0.65 + 0.35 * f2);

    // Temperature driven by radial profile + Doppler shift
    float baseTemp = (1.12 - t * 0.96) * (0.76 + 0.34 * filament);
    float shiftedTemp = baseTemp * clamp(freqShift, 0.55, 1.48);

    vec3 col = blackbodyPlasma(shiftedTemp);
    float lum = density * beaming * 1.48;

    alphaOut = clamp(density * (0.68 + 0.28 * beaming), 0.0, 0.94);
    emitCol = col * lum;
  }

  void main() {
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vWorldPos - cameraPosition);

    // Ray-sphere intersection with bounding sphere of radius R_BOUND centered at (0,0,0)
    float b = dot(ro, rd);
    float c = dot(ro, ro) - R_BOUND * R_BOUND;
    float disc = b * b - c;
    if (disc < 0.0) discard;

    float sqrtDisc = sqrt(disc);
    float tStart = max(0.0, -b - sqrtDisc);
    float tEnd = -b + sqrtDisc;
    if (tEnd <= 0.0) discard;

    vec3 p = ro + rd * tStart;
    vec3 v = rd; // unit ray direction

    // Conserved specific angular momentum h = |p x v|
    vec3 hVec = cross(p, v);
    float h2 = dot(hVec, hVec);

    vec3 accumCol = vec3(0.0);
    float transmittance = 1.0;
    bool captured = false;
    float minR = 1e6;

    // Relativistic null geodesic integration (velocity-Verlet / midpoint style)
    for (int i = 0; i < 124; i++) {
      if (i >= uMaxSteps) break;

      float r2 = dot(p, p);
      float r = sqrt(r2);
      minR = min(minR, r);

      // Absorbed by the Event Horizon
      if (r < RS * 1.02) {
        captured = true;
        break;
      }

      // Escaped outer bounding sphere
      if (i > 4 && r > R_BOUND + 0.15) {
        break;
      }

      // Adaptive step size: tiny near photon sphere (1.5*RS), larger in outer disk
      float stepSize = clamp((r - RS * 0.88) * 0.165, 0.042, 0.56);

      // Exact Schwarzschild photon geodesic bending: a = -1.5 * RS * h² * p / r⁵
      float r5 = r2 * r2 * r;
      vec3 accel = -1.5 * RS * h2 * p / max(r5, 1e-4);

      vec3 vMid = normalize(v + accel * (stepSize * 0.5));
      vec3 pNext = p + vMid * stepSize;

      // Check equatorial accretion disk plane crossing (y = 0)
      if ((p.y > 0.0 && pNext.y <= 0.0) || (p.y < 0.0 && pNext.y >= 0.0)) {
        float frac = abs(p.y) / (abs(p.y) + abs(pNext.y) + 1e-5);
        vec3 pHit = mix(p, pNext, frac);

        vec3 diskEmit;
        float diskAlpha;
        sampleDisk(pHit, vMid, diskEmit, diskAlpha);

        if (diskAlpha > 0.002) {
          accumCol += transmittance * diskEmit * (0.42 + 0.58 * diskAlpha);
          transmittance *= (1.0 - diskAlpha * 0.84);
          if (transmittance < 0.015) {
            transmittance = 0.0;
            break;
          }
        }
      }

      // Subtle optically-thin hot coronal plasma glow near the photon sphere & inner disk
      if (r < 3.6 && abs(p.y) < 1.25) {
        float corona = exp(-abs(p.y) * 2.8) * exp(-(r - RS * 1.5) * 1.65) * stepSize * 0.13;
        accumCol += transmittance * vec3(1.35, 0.72, 0.24) * corona;
      }

      // Update direction & position
      v = normalize(v + accel * stepSize);
      p = pNext;
    }

    // Crisp relativistic photon-sphere glow for rays grazing r_ph = 1.5 * RS
    float photonDist = abs(minR - RS * 1.52);
    float photonRing = exp(-photonDist * photonDist * 68.0) * 1.35;
    if (!captured) {
      accumCol += transmittance * vec3(1.75, 1.42, 0.92) * photonRing * 0.62;
    } else {
      // Soft inner edge anti-aliasing on event horizon silhouette
      accumCol += transmittance * vec3(1.65, 1.18, 0.58) * photonRing * 0.35;
    }

    // Premultiplied alpha output:
    // - Captured rays have finalAlpha = 1.0 -> pure pitch-black shadow blocking background stars!
    // - Escaped rays have finalAlpha proportional to optical opacity -> smooth glow over Milky Way!
    float opacity = captured
      ? 1.0
      : clamp((1.0 - transmittance) + min(0.85, length(accumCol) * 0.42), 0.0, 1.0);

    if (opacity < 0.004 && !captured) discard;

    gl_FragColor = vec4(accumCol, opacity);
  }
`

// ---------------------------------------------------------------------------
// 2. VOLUMETRIC 3D TURBULENT FERMI GAMMA-RAY & OUTER eROSITA X-RAY BUBBLES
// ---------------------------------------------------------------------------
const FERMI_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScaleY;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  varying float vHeight;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vHeight = clamp(abs(position.y) / uScaleY, 0.0, 1.0);

    // Organic buoyant plasma convection undulation along shock front
    float breath = sin(vHeight * 14.0 - uTime * 1.2 + position.x * 0.7) * 0.09 * sin(vHeight * 3.14159);
    vec3 displaced = position + normal * breath;
    vLocalPos = displaced;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const FERMI_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uLayer; // 0 = inner Fermi core, 1 = outer Fermi shock shell, 2 = eROSITA X-ray envelope
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  varying float vHeight;
  varying vec2 vUv;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(3.1, -5.7, 2.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, uLayer > 1.5 ? 2.8 : uLayer > 0.5 ? 2.2 : 1.25);

    // Rising turbulent magneto-hydrodynamic (MHD) plasma filaments
    vec3 flowP = vec3(vLocalPos.x * 0.55, abs(vLocalPos.y) * 0.38 - uTime * 0.42, vLocalPos.z * 0.55);
    float n1 = fbm3(flowP);
    float n2 = fbm3(flowP * 2.1 + vec3(0.0, -uTime * 0.35, 0.0));
    float filaments = smoothstep(0.22, 0.86, n1 * 0.65 + n2 * 0.35);

    // Subtle acoustic shock-front ripples rising from Sgr A*
    float shockWave = sin(vHeight * 20.0 - uTime * 1.85 + n1 * 3.8) * 0.5 + 0.5;
    float structure = mix(0.45, 1.28, filaments) * (0.82 + 0.28 * pow(shockWave, 2.0));

    float baseFade = smoothstep(0.03, 0.18, vHeight);
    float tipFade = smoothstep(1.0, 0.84, vHeight);
    float envelope = baseFade * tipFade;

    vec3 col;
    float alpha;

    if (uLayer > 1.5) {
      // Outer eROSITA X-ray bubble shell (delicate warm violet-rose / high-energy soft X-ray glow)
      vec3 eBase = vec3(0.95, 0.42, 0.32);
      vec3 eBody = vec3(0.58, 0.16, 0.46);
      vec3 eRim  = vec3(0.32, 0.14, 0.58);
      col = mix(eBase, eBody, smoothstep(0.05, 0.42, vHeight));
      col = mix(col, eRim, smoothstep(0.55, 1.0, vHeight));
      float intensity = (0.08 + 0.92 * fresnel) * (0.55 + 0.55 * filaments) * envelope;
      alpha = clamp(intensity * 0.24, 0.0, 0.34);
    } else {
      // Inner / Outer Fermi Gamma-Ray Bubbles: molten gold-orange nuclear base -> scarlet crimson -> deep ruby
      vec3 baseHot  = vec3(1.55, 0.72, 0.20);
      vec3 crimson  = vec3(1.14, 0.13, 0.08);
      vec3 deepRuby = vec3(0.68, 0.04, 0.12);

      col = mix(baseHot, crimson, smoothstep(0.04, 0.34, vHeight));
      col = mix(col, deepRuby, smoothstep(0.65, 1.0, vHeight));
      // Incandescent filament crests
      col += vec3(0.52, 0.18, 0.04) * pow(filaments, 2.8) * (1.0 - vHeight * 0.42);

      float edgeWeight = uLayer > 0.5 ? (0.16 + 1.08 * fresnel) : (0.38 + 0.48 * fresnel);
      float intensity = edgeWeight * structure * envelope;
      alpha = clamp(intensity * (uLayer > 0.5 ? 0.44 : 0.28), 0.0, 0.82);
    }

    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col * (1.0 + fresnel * 0.32) * alpha, alpha);
  }
`

// Soft circular glowing jet-ember shader
const JET_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float dist = max(2.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (170.0 / dist), 1.5, 16.0);
  }
`

const JET_FRAG = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = exp(-d * d * 24.0) + exp(-d * 5.5) * 0.35;
    gl_FragColor = vec4(vColor * glow, clamp(glow, 0.0, 1.0));
  }
`

function buildFermiLobeGeometry(
  scaleRadius: number,
  height: number,
  baseY = 1.45,
  pinchStrength = 0.24
): THREE.LatheGeometry {
  const points: THREE.Vector2[] = []
  const steps = 64
  for (let i = 0; i <= steps; i++) {
    const t = i / steps // 0 at base -> 1 at tip
    const y = baseY + t * height
    // Authentic hourglass-pinched Fermi-LAT bubble profile
    const bulb = Math.sin(Math.pow(t, 0.68) * Math.PI)
    const pinch = pinchStrength + (1.0 - pinchStrength) * Math.sin(t * Math.PI * 0.9 + 0.1)
    const r = Math.max(0.03, bulb * pinch * scaleRadius)
    points.push(new THREE.Vector2(r, y))
  }
  return new THREE.LatheGeometry(points, 64)
}

export function GalacticCore({
  showFermiBubbles,
  timeScale,
  quality,
  onSelectCore,
}: GalacticCoreProps) {
  const simTimeRef = useRef(0)
  const jetsRef = useRef<THREE.Points>(null)

  const bhUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMaxSteps: { value: quality === 'ultra' ? 120 : 92 },
    }),
    []
  )
  bhUniforms.uMaxSteps.value = quality === 'ultra' ? 120 : 92

  const fermiOuterUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLayer: { value: 1.0 }, uScaleY: { value: 15.2 } }),
    []
  )
  const fermiInnerUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLayer: { value: 0.0 }, uScaleY: { value: 14.0 } }),
    []
  )
  const erositaUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLayer: { value: 2.0 }, uScaleY: { value: 20.8 } }),
    []
  )
  const jetUniforms = useMemo(
    () => ({ uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } }),
    []
  )

  const { outerLobeGeo, innerLobeGeo, erositaLobeGeo } = useMemo(
    () => ({
      outerLobeGeo: buildFermiLobeGeometry(4.15, 13.6, 1.5, 0.22),
      innerLobeGeo: buildFermiLobeGeometry(2.65, 12.4, 1.5, 0.25),
      erositaLobeGeo: buildFermiLobeGeometry(6.35, 19.2, 1.6, 0.28),
    }),
    []
  )

  // Helical magnetic-outflow plasma embers inside the Fermi bubbles
  const { jetGeometry, jetSpeeds, jetAngles, jetRadii } = useMemo(() => {
    const count = 650
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const speeds = new Float32Array(count)
    const angles = new Float32Array(count)
    const radii = new Float32Array(count)

    const cHot = new THREE.Color('#ffd080')
    const cRed = new THREE.Color('#ff2e1a')
    const cViolet = new THREE.Color('#b84498')
    const tmp = new THREE.Color()

    for (let i = 0; i < count; i++) {
      const sign = i % 2 === 0 ? 1 : -1
      const h = 1.7 + Math.random() * 13.2
      const t = (h - 1.7) / 13.2
      const maxR = Math.sin(Math.pow(t, 0.68) * Math.PI) * 3.1
      const rFrac = Math.pow(Math.random(), 0.65)
      const r = rFrac * maxR
      const a = Math.random() * Math.PI * 2

      positions[i * 3] = Math.cos(a) * r
      positions[i * 3 + 1] = sign * h
      positions[i * 3 + 2] = Math.sin(a) * r

      tmp.copy(cHot).lerp(cRed, Math.min(1, t * 1.15))
      if (t > 0.65) tmp.lerp(cViolet, (t - 0.65) * 0.9)
      colors[i * 3] = tmp.r
      colors[i * 3 + 1] = tmp.g
      colors[i * 3 + 2] = tmp.b

      sizes[i] = 0.24 + Math.random() * 0.42
      speeds[i] = (0.95 + Math.random() * 1.65) * sign
      angles[i] = a
      radii[i] = rFrac
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    return { jetGeometry: geo, jetSpeeds: speeds, jetAngles: angles, jetRadii: radii }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05) * Math.max(timeScale, 0.14)
    simTimeRef.current += dt

    bhUniforms.uTime.value = simTimeRef.current
    fermiOuterUniforms.uTime.value = simTimeRef.current
    fermiInnerUniforms.uTime.value = simTimeRef.current
    erositaUniforms.uTime.value = simTimeRef.current

    if (jetsRef.current && showFermiBubbles) {
      const posAttr = jetsRef.current.geometry.attributes.position as THREE.BufferAttribute
      const arr = posAttr.array as Float32Array
      for (let i = 0; i < jetSpeeds.length; i++) {
        const sign = jetSpeeds[i] >= 0 ? 1 : -1
        let y = arr[i * 3 + 1] + jetSpeeds[i] * dt
        if (Math.abs(y) > 14.9) {
          y = sign * (1.7 + Math.random() * 1.1)
        }
        const t = Math.max(0, Math.min(1, (Math.abs(y) - 1.7) / 13.2))
        const envR = Math.sin(Math.pow(t, 0.68) * Math.PI) * 3.1 * jetRadii[i]
        jetAngles[i] += dt * (0.45 - t * 0.25) * sign
        arr[i * 3] = Math.cos(jetAngles[i]) * envR
        arr[i * 3 + 1] = y
        arr[i * 3 + 2] = Math.sin(jetAngles[i]) * envR
      }
      posAttr.needsUpdate = true
    }
  })

  return (
    <group name="sagittarius-a-star">
      {/* Invisible clickable picker sphere around the Event Horizon */}
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onSelectCore()
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto'
        }}
      >
        <sphereGeometry args={[2.1, 24, 24]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* True 3D Raymarched Relativistic Black Hole & Gravitationally Lensed Accretion Disk */}
      <mesh renderOrder={4}>
        <sphereGeometry args={[9.4, 48, 48]} />
        <shaderMaterial
          vertexShader={BH_VERT}
          fragmentShader={BH_FRAG}
          uniforms={bhUniforms}
          transparent
          side={THREE.BackSide}
          depthWrite={false}
          blending={THREE.CustomBlending}
          blendSrc={THREE.OneFactor}
          blendDst={THREE.OneMinusSrcAlphaFactor}
        />
      </mesh>

      {/* Twin Vertical Fermi Gamma-Ray Bubbles + Outer eROSITA X-Ray Shells */}
      {showFermiBubbles && (
        <group name="fermi-bubbles">
          {/* North Lobe (+Y) */}
          <mesh geometry={innerLobeGeo} renderOrder={5}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiInnerUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh geometry={outerLobeGeo} renderOrder={6}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiOuterUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh geometry={erositaLobeGeo} renderOrder={5}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={erositaUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>

          {/* South Lobe (-Y) */}
          <mesh geometry={innerLobeGeo} scale={[1, -1, 1]} renderOrder={5}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiInnerUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh geometry={outerLobeGeo} scale={[1, -1, 1]} renderOrder={6}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiOuterUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh geometry={erositaLobeGeo} scale={[1, -1, 1]} renderOrder={5}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={erositaUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>

          {/* Helical Relativistic Outflow Plasma Embers */}
          <points ref={jetsRef} geometry={jetGeometry} renderOrder={7}>
            <shaderMaterial
              vertexShader={JET_VERT}
              fragmentShader={JET_FRAG}
              uniforms={jetUniforms}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </points>
        </group>
      )}
    </group>
  )
}
