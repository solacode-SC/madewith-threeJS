import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { QualityTier } from './galacticMath'

interface MilkyWayGalaxyProps {
  timeScale: number
  quality: QualityTier
  showDustAndNebulae: boolean
}

// Seeded deterministic PRNG for reproducible Milky Way structure
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------
// 1. MULTI-SPECTRAL STAR SHADER (pinpoint Airy disk + optional diffraction glint)
// ---------------------------------------------------------------------------
const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSparkle;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vSparkle;

  void main() {
    vColor = aColor;
    vSparkle = aSparkle;
    vTwinkle = 0.84 + 0.16 * sin(uTime * 1.9 + aPhase);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(1.5, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist), 1.15, 28.0);
  }
`

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vSparkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp Airy-like pinpoint stellar core + soft optical scatter halo
    float core = exp(-d * d * 42.0);
    float halo = exp(-d * 6.4) * 0.42;

    // Subtle 4-point diffraction cross only on rare supergiant beacons
    float spike = 0.0;
    if (vSparkle > 0.5) {
      float sx = exp(-abs(uv.y) * 44.0) * exp(-abs(uv.x) * 8.5);
      float sy = exp(-abs(uv.x) * 44.0) * exp(-abs(uv.y) * 8.5);
      spike = (sx + sy) * 0.48 * vSparkle;
    }

    float intensity = (core * 1.25 + halo + spike) * vTwinkle;
    vec3 col = vColor * (0.95 + core * 0.72);
    // Shift hottest core slightly toward white like a true saturated sensor response
    col = mix(col, vec3(1.15, 1.12, 1.08), clamp(core * 0.48, 0.0, 0.55));

    gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
  }
`

// ---------------------------------------------------------------------------
// 2. VOLUMETRIC H-II EMISSION NEBULAE & STAR-FORMING CLOUDS SHADER
// ---------------------------------------------------------------------------
const NEBULA_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aRot;
  attribute vec3 aColor;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vRot = aRot;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(3.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / dist), 2.0, 92.0);
  }
`

const NEBULA_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;

    float c = cos(vRot);
    float s = sin(vRot);
    vec2 rp = mat2(c, -s, s, c) * p;

    float n1 = noise(rp * 6.5 + vec2(vRot * 3.1, vRot * 1.7));
    float n2 = noise(rp * 13.0 - vec2(vRot * 2.3, vRot * 4.1));
    float cloud = smoothstep(0.18, 0.85, n1 * 0.65 + n2 * 0.35);

    float falloff = pow(smoothstep(0.5, 0.0, r), 1.85);
    float alpha = falloff * (0.45 + 0.55 * cloud) * vAlpha;
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(vColor * (0.85 + 0.45 * cloud), alpha);
  }
`

// ---------------------------------------------------------------------------
// 3. VOLUMETRIC DARK INTERSTELLAR DUST LANES SHADER (NormalBlending occlusion)
// ---------------------------------------------------------------------------
const DUST_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aRot;

  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vRot;

  void main() {
    vAlpha = aAlpha;
    vRot = aRot;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(4.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (270.0 / dist), 2.5, 96.0);
  }
`

const DUST_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vRot;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;

    float c = cos(vRot);
    float s = sin(vRot);
    vec2 rp = mat2(c, -s, s, c) * p;

    float wisp = noise(rp * 5.2 + vRot) * 0.65 + noise(rp * 11.5 - vRot * 1.4) * 0.35;
    float falloff = pow(smoothstep(0.5, 0.02, r), 1.9);
    float alpha = falloff * smoothstep(0.22, 0.85, wisp) * vAlpha;
    if (alpha < 0.004) discard;

    // Warm dark molecular dust (deep obsidian-sepia, subtly backlit on wispy edges)
    vec3 dustCol = mix(vec3(0.015, 0.010, 0.008), vec3(0.075, 0.036, 0.018), wisp * 0.6);
    gl_FragColor = vec4(dustCol, alpha);
  }
`

// ---------------------------------------------------------------------------
// 4. CONTINUOUS VOLUMETRIC BARRED-SPIRAL DIFFUSE GALACTIC DISK SHADER
// ---------------------------------------------------------------------------
const DISK_GLOW_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const DISK_GLOW_FRAG = /* glsl */ `
  varying vec3 vLocalPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(13.7, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // planeGeometry lies in local XY; rotated -PI/2 around X maps (x, y, 0) -> (x, 0, -y)
    vec2 xz = vec2(vLocalPos.x, -vLocalPos.y);
    float r = length(xz);
    float maxR = 49.0;
    if (r > maxR || r < 2.2) discard;

    float rn = r / maxR;
    float angle = atan(xz.y, xz.x);

    // 1. Central Galactic Bar rotated ~27° (0.47 rad)
    float barAngle = 0.47;
    float cb = cos(barAngle);
    float sb = sin(barAngle);
    vec2 barP = vec2(xz.x * cb + xz.y * sb, -xz.x * sb + xz.y * cb);
    float barDist = length(vec2(barP.x / 11.5, barP.y / 3.8));
    float barGlow = exp(-barDist * barDist * 1.45) * 0.42;

    // Spherical core bulge
    float bulgeGlow = exp(-r * r / 68.0) * 0.52;

    // 2. 4 Logarithmic Spiral Arms (2 major: Scutum-Centaurus & Perseus; 2 minor)
    float wind = log(r * 0.24 + 1.0) * 3.95;
    float phase2 = (angle - wind) * 2.0;
    float phase4 = (angle - wind) * 4.0;

    float majorArms = pow(0.5 + 0.5 * cos(phase2 - barAngle * 2.0), 2.4);
    float minorArms = pow(0.5 + 0.5 * cos(phase4 - barAngle * 4.0 + 1.57), 3.2) * 0.52;

    // Orion-Cygnus local spur near r ≈ 27.5
    float orionMask = exp(-pow((r - 27.5) / 5.2, 2.0)) * pow(0.5 + 0.5 * cos(angle - wind - 0.72), 4.0);

    // Turbulent interstellar clouds & dark dust rifts on concave inner arm edge
    float turb = fbm(xz * 0.14);
    float dustRift = pow(0.5 + 0.5 * cos(phase2 - barAngle * 2.0 + 0.52), 5.0);
    float dustCarve = 1.0 - dustRift * (0.45 + 0.35 * turb) * smoothstep(0.08, 0.25, rn) * smoothstep(0.88, 0.35, rn);

    float armDensity = (majorArms + minorArms + orionMask * 0.42) * smoothstep(0.06, 0.20, rn) * pow(1.0 - rn, 1.35);
    armDensity *= (0.62 + 0.58 * turb) * dustCarve;

    // Realistic galactic color grading: warm Pop-II cream-gold core/bar -> blue-silver young spiral ridges -> faint indigo-copper rim
    vec3 coreCol = vec3(1.18, 0.86, 0.50);
    vec3 armWarm = vec3(0.82, 0.58, 0.34);
    vec3 armBlue = vec3(0.42, 0.64, 1.05);
    vec3 outerCol = vec3(0.32, 0.38, 0.62);

    vec3 diskCol = mix(armWarm, armBlue, smoothstep(0.18, 0.62, rn) * (0.45 + 0.55 * majorArms));
    diskCol = mix(diskCol, outerCol, smoothstep(0.62, 0.96, rn));

    vec3 totalCol = coreCol * (bulgeGlow + barGlow) + diskCol * armDensity * 0.44;
    // Cavity fade right around Sgr A* event horizon
    float innerFade = smoothstep(2.2, 5.2, r);
    float outerFade = smoothstep(1.0, 0.78, rn);

    float alpha = clamp((bulgeGlow + barGlow + armDensity * 0.58) * innerFade * outerFade * 0.62, 0.0, 0.72);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(totalCol * innerFade * outerFade, alpha);
  }
`

const BAR_ANGLE = 0.47 // ~27° Milky Way galactic bar orientation

export function MilkyWayGalaxy({
  timeScale,
  quality,
  showDustAndNebulae,
}: MilkyWayGalaxyProps) {
  const groupRef = useRef<THREE.Group>(null)

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    }),
    []
  )

  const cloudUniforms = useMemo(
    () => ({
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    }),
    []
  )

  // 1. Multi-spectral Milky Way Stars + Bar + Bulge + Orion Spur + Halo Globular Clusters + Magellanic Clouds
  const starGeometry = useMemo(() => {
    const rand = mulberry32(20260401)
    const count = quality === 'ultra' ? 86000 : 48000
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const sparkles = new Float32Array(count)

    // Authentic stellar spectral palette (Planck blackbody approximations)
    const cOBlue = new THREE.Color('#8ec2ff')
    const cBBlueWhite = new THREE.Color('#c8e2ff')
    const cAWhite = new THREE.Color('#f4f7ff')
    const cFCream = new THREE.Color('#fff1d6')
    const cGGold = new THREE.Color('#ffd38c')
    const cKAmber = new THREE.Color('#f09d4e')
    const cMRed = new THREE.Color('#c96838')
    const cBulgeHot = new THREE.Color('#fff4d8')
    const cBulgeWarm = new THREE.Color('#ffb962')
    const tmp = new THREE.Color()

    const maxRadius = 47.0
    const numArms = 4

    // Pre-generate 42 halo globular cluster centers
    const globularCount = 42
    const globularCenters: { x: number; y: number; z: number; r: number }[] = []
    for (let g = 0; g < globularCount; g++) {
      const dist = 10 + Math.pow(rand(), 0.85) * 34
      const th = rand() * Math.PI * 2
      const ph = Math.acos(2 * rand() - 1)
      globularCenters.push({
        x: dist * Math.sin(ph) * Math.cos(th),
        y: dist * Math.cos(ph) * 0.78,
        z: dist * Math.sin(ph) * Math.sin(th),
        r: 0.45 + rand() * 0.55,
      })
    }

    const barEnd = Math.floor(count * 0.17)
    const armEnd = Math.floor(count * 0.82)
    const orionEnd = Math.floor(count * 0.87)
    const haloEnd = Math.floor(count * 0.94)
    const globEnd = Math.floor(count * 0.975)

    const cosB = Math.cos(BAR_ANGLE)
    const sinB = Math.sin(BAR_ANGLE)

    for (let i = 0; i < count; i++) {
      let x = 0
      let y = 0
      let z = 0
      let size = 0.75
      let sparkle = 0.0

      if (i < barEnd) {
        // --- CENTRAL GALACTIC BAR & TRIAXIAL NUCLEAR BULGE ---
        const isBar = rand() < 0.62
        if (isBar) {
          // Elongated bar along BAR_ANGLE
          const u = (rand() + rand() + rand() - 1.5) * 0.9
          const v = (rand() + rand() + rand() - 1.5) * 0.85
          const w = (rand() + rand() + rand() - 1.5) * 0.75
          const bx = u * 11.2
          const bz = v * 3.1
          y = w * 1.95 * (1.0 - Math.min(0.6, Math.abs(u) * 0.45))
          x = bx * cosB - bz * sinB
          z = bx * sinB + bz * cosB
          const r2 = Math.sqrt(x * x + z * z)
          if (r2 < 3.0) {
            const push = 3.0 / Math.max(0.2, r2)
            x *= push
            z *= push
          }
        } else {
          // Spheroidal central bulge
          const r = 3.1 + Math.pow(rand(), 1.65) * 9.5
          const th = rand() * Math.PI * 2
          const ph = Math.acos(2 * rand() - 1)
          x = r * Math.sin(ph) * Math.cos(th)
          y = r * Math.cos(ph) * 0.48
          z = r * Math.sin(ph) * Math.sin(th)
        }

        const rDist = Math.sqrt(x * x + z * z)
        const tCore = Math.min(1, rDist / 12.5)
        tmp.copy(cBulgeHot).lerp(cBulgeWarm, tCore)
        const boost = 0.92 + (1 - tCore) * 0.45
        tmp.multiplyScalar(boost)
        size = 0.62 + Math.pow(rand(), 2.2) * 1.35
      } else if (i < armEnd) {
        // --- 4 LOGARITHMIC SPIRAL ARMS (2 Major + 2 Minor) ---
        const armIndex = i % numArms
        const isMajor = armIndex % 2 === 0
        // Major arms emerge cleanly from the two ends of the Galactic Bar!
        const armBaseAngle =
          BAR_ANGLE + (armIndex / numArms) * Math.PI * 2 + (isMajor ? 0 : 0.14)

        const u = rand()
        const r = 6.2 + Math.pow(u, isMajor ? 1.24 : 1.15) * (maxRadius - 6.2)
        const rn = (r - 6.0) / (maxRadius - 6.0)
        const spiralTwist = Math.log(r * 0.24 + 1.0) * 3.95

        // Gaussian-like angular scatter around arm ridge
        const gauss = (rand() + rand() + rand() - 1.5) * 0.68
        const scatter = (isMajor ? 0.17 : 0.27) + rn * 0.34
        const angle = armBaseAngle + spiralTwist + gauss * scatter

        // Realistic thin/thick galactic disk vertical scale height
        const thinScale = 0.26 + Math.exp(-rn * 3.8) * 1.15 + rn * 0.58
        const isThickDisk = rand() < 0.16
        const vSpread = isThickDisk ? thinScale * 2.5 : thinScale
        y = (rand() + rand() + rand() - 1.5) * vSpread

        x = Math.cos(angle) * r
        z = Math.sin(angle) * r

        // Spectral population depends on proximity to spiral shock ridge & radius
        const ridgeCloseness = Math.exp(-gauss * gauss * 4.8)
        const specRoll = rand()
        if (ridgeCloseness > 0.58 && specRoll < (isMajor ? 0.32 : 0.18) && rn > 0.12) {
          // Young hot O/B blue-white supergiants along the spiral crest!
          tmp.copy(specRoll < 0.1 ? cOBlue : cBBlueWhite)
          if (rand() < 0.055) {
            size = 1.9 + rand() * 1.6
            sparkle = 1.0
          } else {
            size = 0.85 + rand() * 0.95
          }
        } else if (specRoll < 0.48) {
          tmp.copy(cAWhite).lerp(cFCream, rand())
          size = 0.58 + rand() * 0.82
        } else if (specRoll < 0.84) {
          tmp.copy(cGGold).lerp(cKAmber, rn * 0.85 + rand() * 0.2)
          size = 0.54 + rand() * 0.78
        } else {
          tmp.copy(cKAmber).lerp(cMRed, rn)
          size = 0.48 + rand() * 0.65
        }

        const ridgeBoost = 0.76 + ridgeCloseness * (isMajor ? 0.52 : 0.34)
        const outerDim = 1.0 - Math.pow(rn, 2.2) * 0.38
        tmp.multiplyScalar(ridgeBoost * outerDim)
      } else if (i < orionEnd) {
        // --- ORION-CYGNUS LOCAL SPUR (Sun's actual neighborhood at r ≈ 27.5) ---
        const tSpur = rand() // 0..1 arc segment
        const r = 21.5 + tSpur * 11.5 + (rand() - 0.5) * 2.4
        const spiralTwist = Math.log(r * 0.24 + 1.0) * 3.95
        const gauss = (rand() + rand() - 1.0) * 0.24
        const angle = BAR_ANGLE + 0.72 + spiralTwist + gauss
        x = Math.cos(angle) * r
        z = Math.sin(angle) * r
        y = (rand() + rand() - 1.0) * 0.65

        const roll = rand()
        if (roll < 0.28) {
          tmp.copy(cBBlueWhite)
          size = 0.9 + rand() * 0.95
          if (rand() < 0.05) sparkle = 0.85
        } else if (roll < 0.68) {
          tmp.copy(cFCream)
          size = 0.6 + rand() * 0.75
        } else {
          tmp.copy(cGGold)
          size = 0.55 + rand() * 0.7
        }
      } else if (i < haloEnd) {
        // --- INTER-ARM FIELD DISK & SPHERICAL GALACTIC HALO ---
        const isHalo = rand() < 0.45
        if (isHalo) {
          const r = 8 + Math.pow(rand(), 0.75) * 44
          const th = rand() * Math.PI * 2
          const ph = Math.acos(2 * rand() - 1)
          x = r * Math.sin(ph) * Math.cos(th)
          y = r * Math.cos(ph) * 0.72
          z = r * Math.sin(ph) * Math.sin(th)
          tmp.copy(cFCream).lerp(cKAmber, rand()).multiplyScalar(0.55)
          size = 0.45 + rand() * 0.55
        } else {
          const r = 5 + Math.pow(rand(), 0.9) * (maxRadius * 1.05)
          const th = rand() * Math.PI * 2
          x = Math.cos(th) * r
          z = Math.sin(th) * r
          y = (rand() + rand() - 1.0) * 1.35
          tmp.copy(cGGold).lerp(cMRed, rand() * 0.7).multiplyScalar(0.65)
          size = 0.48 + rand() * 0.62
        }
      } else if (i < globEnd) {
        // --- 42 HALO GLOBULAR CLUSTERS (Plummer-like dense cores) ---
        const cluster = globularCenters[i % globularCount]
        const u = Math.pow(rand(), 1.9) * cluster.r
        const th = rand() * Math.PI * 2
        const ph = Math.acos(2 * rand() - 1)
        x = cluster.x + u * Math.sin(ph) * Math.cos(th)
        y = cluster.y + u * Math.cos(ph)
        z = cluster.z + u * Math.sin(ph) * Math.sin(th)
        tmp.copy(cFCream).lerp(cGGold, rand() * 0.6).multiplyScalar(0.95)
        size = 0.52 + (1 - u / cluster.r) * 0.65
      } else {
        // --- LARGE & SMALL MAGELLANIC CLOUDS (Satellite Dwarf Galaxies) ---
        const isLMC = i % 3 !== 0
        const cx = isLMC ? -54 : -41
        const cy = isLMC ? -29 : -35
        const cz = isLMC ? -42 : -51
        const spread = isLMC ? 5.6 : 3.2
        const gx = (rand() + rand() + rand() - 1.5) * spread
        const gy = (rand() + rand() + rand() - 1.5) * spread * 0.42
        const gz = (rand() + rand() + rand() - 1.5) * spread * 0.78
        x = cx + gx
        y = cy + gy
        z = cz + gz
        tmp.copy(rand() < 0.42 ? cBBlueWhite : cFCream).multiplyScalar(0.72)
        size = 0.55 + rand() * 0.72
      }

      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z

      colors[i * 3] = tmp.r
      colors[i * 3 + 1] = tmp.g
      colors[i * 3 + 2] = tmp.b

      sizes[i] = size
      phases[i] = rand() * Math.PI * 2
      sparkles[i] = sparkle
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aSparkle', new THREE.BufferAttribute(sparkles, 1))
    return geo
  }, [quality])

  // 2. H-II Star-Forming Emission Nebulae (Rose-Pink Hydrogen-Alpha + Blue Reflection Clouds)
  const nebulaGeometry = useMemo(() => {
    const rand = mulberry32(77123)
    const count = quality === 'ultra' ? 2200 : 1200
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const alphas = new Float32Array(count)
    const rots = new Float32Array(count)

    const cHAlpha = new THREE.Color('#ff4d82')
    const cHAlphaSoft = new THREE.Color('#e86a9c')
    const cReflectBlue = new THREE.Color('#4a86f0')
    const cBarGlow = new THREE.Color('#ffaa52')
    const tmp = new THREE.Color()

    const maxRadius = 44.5
    const numArms = 4

    for (let i = 0; i < count; i++) {
      const armIndex = i % numArms
      const isMajor = armIndex % 2 === 0
      const armBaseAngle = BAR_ANGLE + (armIndex / numArms) * Math.PI * 2 + (isMajor ? 0 : 0.14)

      const isBarKnot = i < count * 0.12
      let x = 0
      let y = 0
      let z = 0

      if (isBarKnot) {
        const u = (rand() - 0.5) * 16.0
        const v = (rand() - 0.5) * 4.5
        const cb = Math.cos(BAR_ANGLE)
        const sb = Math.sin(BAR_ANGLE)
        x = u * cb - v * sb
        z = u * sb + v * cb
        y = (rand() - 0.5) * 1.4
        tmp.copy(cBarGlow)
        sizes[i] = 2.6 + rand() * 3.0
        alphas[i] = 0.07 + rand() * 0.06
      } else {
        const r = 7.5 + Math.pow(rand(), 1.15) * (maxRadius - 7.5)
        const rn = (r - 7.5) / (maxRadius - 7.5)
        const spiralTwist = Math.log(r * 0.24 + 1.0) * 3.95
        const spread = (rand() + rand() - 1.0) * (isMajor ? 0.16 : 0.24)
        const angle = armBaseAngle + spiralTwist + spread

        x = Math.cos(angle) * r
        z = Math.sin(angle) * r
        y = (rand() - 0.5) * (0.45 + rn * 0.45)

        const isHII = rand() < 0.46
        if (isHII) {
          tmp.copy(cHAlpha).lerp(cHAlphaSoft, rand())
          sizes[i] = 1.2 + rand() * 2.2
          alphas[i] = (0.14 + rand() * 0.14) * (1.0 - rn * 0.35)
        } else {
          tmp.copy(cReflectBlue)
          sizes[i] = 2.2 + rand() * 3.4
          alphas[i] = (0.08 + rand() * 0.08) * (1.0 - rn * 0.3)
        }
      }

      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z

      colors[i * 3] = tmp.r
      colors[i * 3 + 1] = tmp.g
      colors[i * 3 + 2] = tmp.b
      rots[i] = rand() * Math.PI * 2
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1))
    geo.setAttribute('aRot', new THREE.BufferAttribute(rots, 1))
    return geo
  }, [quality])

  // 3. Dark Interstellar Dust Lanes tracing the inner concave shock-front of spiral arms
  const dustGeometry = useMemo(() => {
    const rand = mulberry32(99104)
    const count = quality === 'ultra' ? 4600 : 2400
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const alphas = new Float32Array(count)
    const rots = new Float32Array(count)

    const maxRadius = 42.0
    const numArms = 4

    for (let i = 0; i < count; i++) {
      const armIndex = i % numArms
      const isMajor = armIndex % 2 === 0
      // Offset angularly slightly inward onto the concave shock edge of each arm
      const armBaseAngle = BAR_ANGLE + (armIndex / numArms) * Math.PI * 2 - 0.16
      const r = 6.5 + Math.pow(rand(), 1.18) * (maxRadius - 6.5)
      const rn = (r - 6.5) / (maxRadius - 6.5)
      const spiralTwist = Math.log(r * 0.24 + 1.0) * 3.95
      const scatter = (rand() + rand() - 1.0) * (isMajor ? 0.12 : 0.18)
      const angle = armBaseAngle + spiralTwist + scatter

      positions[i * 3] = Math.cos(angle) * r
      positions[i * 3 + 1] = (rand() - 0.5) * 0.38
      positions[i * 3 + 2] = Math.sin(angle) * r

      sizes[i] = (1.8 + rand() * 2.8) * (0.75 + rn * 0.65)
      alphas[i] = (isMajor ? 0.34 : 0.22) * (1.0 - rn * 0.55)
      rots[i] = rand() * Math.PI * 2
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1))
    geo.setAttribute('aRot', new THREE.BufferAttribute(rots, 1))
    return geo
  }, [quality])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05) * timeScale
    starUniforms.uTime.value += dt
    if (groupRef.current) {
      // Steady Lin-Shu density-wave galactic pattern rotation
      groupRef.current.rotation.y += dt * 0.013
    }
  })

  return (
    <group ref={groupRef} name="milky-way-galaxy">
      {/* Continuous Volumetric Barred-Spiral Diffuse Starlight Sheet */}
      {showDustAndNebulae && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={0}>
          <planeGeometry args={[100, 100, 1, 1]} />
          <shaderMaterial
            vertexShader={DISK_GLOW_VERT}
            fragmentShader={DISK_GLOW_FRAG}
            transparent
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}

      {/* Dark Absorbing Molecular Dust Lanes along Spiral Arm Shock Edges */}
      {showDustAndNebulae && (
        <points geometry={dustGeometry} renderOrder={1}>
          <shaderMaterial
            vertexShader={DUST_VERT}
            fragmentShader={DUST_FRAG}
            uniforms={cloudUniforms}
            transparent
            depthWrite={false}
            blending={THREE.NormalBlending}
          />
        </points>
      )}

      {/* Luminous H-II Hydrogen-Alpha & Blue Reflection Nebulae */}
      {showDustAndNebulae && (
        <points geometry={nebulaGeometry} renderOrder={1}>
          <shaderMaterial
            vertexShader={NEBULA_VERT}
            fragmentShader={NEBULA_FRAG}
            uniforms={cloudUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}

      {/* 86,000 Multi-Spectral Stars, Central Bar, Bulge, Orion Spur & Globular Clusters */}
      <points geometry={starGeometry} renderOrder={2}>
        <shaderMaterial
          vertexShader={STAR_VERT}
          fragmentShader={STAR_FRAG}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
