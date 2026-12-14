import * as THREE from 'three'

// Galactic orbital geometry constants (Milky Way SBbc barred spiral scale)
// Real Sun galactocentric distance: 26,670 ly (8.178 kpc) -> 27.5 scene units (~970 ly / unit)
export const GALACTIC_ORBIT_RADIUS = 27.5
// Real Sun oscillates vertically across the galactic midplane ~3.6–4 times per ~230 Myr galactic year
export const GALACTIC_WAVE_CYCLES = 4
export const GALACTIC_WAVE_AMP = 4.2
export const GALACTIC_WAVE_PHASE = 0.65
// Sun angular velocity around Sagittarius A* (rad / sim-second)
export const GALACTIC_ANGULAR_SPEED = 0.072
// Real Solar System ecliptic tilt relative to the Milky Way galactic plane (60.19°)
export const ECLIPTIC_TILT_RAD = THREE.MathUtils.degToRad(60.2)
// Real North Ecliptic Pole galactic longitude offset from pure forward apex (l ≈ 96.38° vs 90°)
export const ECLIPTIC_APEX_OFFSET_RAD = THREE.MathUtils.degToRad(6.38)

export type CameraPresetId =
  | 'cinema'
  | 'hero'
  | 'vortex'
  | 'blackhole'
  | 'helix'
  | 'top'

export type QualityTier = 'ultra' | 'high'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  description: string
  position: [number, number, number]
  target: [number, number, number]
  followSun?: boolean
  cinemaTour?: boolean
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  cinema: {
    id: 'cinema',
    label: 'Cinema Film',
    description: 'Automated 10-act documentary camera gliding across Milky Way, planets & Sgr A*',
    position: [-14, 21, 52],
    target: [-3, -1.2, 4],
    cinemaTour: true,
  },
  hero: {
    id: 'hero',
    label: 'Galactic Hero',
    description: 'Iconic vista framing Sagittarius A*, Fermi bubbles, dust lanes & Solar Helix',
    position: [-14, 21, 52],
    target: [-3, -1.2, 4],
  },
  vortex: {
    id: 'vortex',
    label: 'Solar Vortex',
    description: 'Chase camera gliding alongside the Sun, Asteroid Belt & corkscrewing planets',
    position: [0, 0, 0],
    target: [0, 0, 0],
    followSun: true,
  },
  blackhole: {
    id: 'blackhole',
    label: 'Sagittarius A*',
    description: 'Relativistic close-up of raymarched Sgr A* gravitational lensing & Fermi lobes',
    position: [4.2, 4.4, 21.5],
    target: [0, 0.2, 0],
  },
  helix: {
    id: 'helix',
    label: 'Wave Edge',
    description: 'Side elevation revealing the vertical galactic oscillation & 60.2° helical coils',
    position: [-38, 5.5, 32],
    target: [-8, -0.8, 10],
  },
  top: {
    id: 'top',
    label: 'Milky Way Top',
    description: 'Overhead view of the barred spiral arms, Orion Spur & full 360° galactic orbit',
    position: [0, 68, 16],
    target: [0, 0, 0],
  },
}

export interface MoonConfig {
  id: string
  name: string
  radius: number
  orbitRadius: number
  angularSpeed: number
  initialPhase: number
  inclinationRad: number
  color: string
  emissive?: string
  hasHaze?: boolean
  hazeColor?: string
}

export interface PlanetConfig {
  id: string
  name: string
  jpName: string
  radius: number
  orbitRadius: number
  angularSpeed: number // compressed Keplerian angular velocity (rad / sim-second)
  initialPhase: number
  eccentricity: number // real orbital eccentricity
  inclinationDeg: number // real orbital inclination relative to ecliptic (deg)
  ascendingNodeRad: number // longitude of ascending node (rad)
  axialTiltDeg: number // real planetary obliquity (deg)
  oblateness: number // real polar flattening (0 = sphere, 0.098 = Saturn)
  rotationSpeed: number // rad/sec (negative = retrograde, e.g. Venus & Uranus)
  color: string
  secondaryColor: string
  atmosphereColor?: string
  sunsetColor?: string
  atmosphereScale?: number
  atmosphereStrength?: number
  trailColor: string
  hasRings?: boolean
  ringInner?: number
  ringOuter?: number
  ringColor?: string
  moons?: MoonConfig[]
  distanceAU: string
  orbitalPeriod: string
  realEccentricity: string
  realAxialTilt: string
  fact: string
}

export const PLANETS: PlanetConfig[] = [
  {
    id: 'mercury',
    name: 'Mercury',
    jpName: '水星',
    radius: 0.16,
    orbitRadius: 1.5,
    angularSpeed: 5.4,
    initialPhase: 0.4,
    eccentricity: 0.2056,
    inclinationDeg: 7.0,
    ascendingNodeRad: 0.84,
    axialTiltDeg: 0.03,
    oblateness: 0.0,
    rotationSpeed: 0.18,
    color: '#9c958c',
    secondaryColor: '#5e5852',
    trailColor: '#ffe3a3',
    distanceAU: '0.39 AU',
    orbitalPeriod: '87.97 d',
    realEccentricity: '0.2056',
    realAxialTilt: '0.03°',
    fact: 'Traces the tightest, most eccentric Keplerian corkscrew coil (e = 0.206, 7° inclination) right inside the solar corona.',
  },
  {
    id: 'venus',
    name: 'Venus',
    jpName: '金星',
    radius: 0.25,
    orbitRadius: 2.1,
    angularSpeed: 3.7,
    initialPhase: 2.1,
    eccentricity: 0.0067,
    inclinationDeg: 3.39,
    ascendingNodeRad: 1.34,
    axialTiltDeg: 177.36,
    oblateness: 0.0,
    rotationSpeed: -0.14, // Retrograde rotation
    color: '#e8cb92',
    secondaryColor: '#be8b48',
    atmosphereColor: '#ffe2aa',
    sunsetColor: '#ff9b42',
    atmosphereScale: 1.075,
    atmosphereStrength: 1.15,
    trailColor: '#ffcb74',
    distanceAU: '0.72 AU',
    orbitalPeriod: '224.7 d',
    realEccentricity: '0.0067',
    realAxialTilt: '177.4° (Retro)',
    fact: 'Spins backward under super-rotating Y-chevron sulfuric acid clouds along a near-circular inner helix.',
  },
  {
    id: 'earth',
    name: 'Earth',
    jpName: '地球',
    radius: 0.29,
    orbitRadius: 2.82,
    angularSpeed: 2.95,
    initialPhase: 4.3,
    eccentricity: 0.0167,
    inclinationDeg: 0.0,
    ascendingNodeRad: 0.0,
    axialTiltDeg: 23.44,
    oblateness: 0.0034,
    rotationSpeed: 1.15,
    color: '#2e86ff',
    secondaryColor: '#36b56d',
    atmosphereColor: '#5ec4ff',
    sunsetColor: '#ff7038',
    atmosphereScale: 1.075,
    atmosphereStrength: 1.45,
    trailColor: '#ffdf88',
    moons: [
      {
        id: 'moon',
        name: 'Moon',
        radius: 0.08,
        orbitRadius: 0.6,
        angularSpeed: 4.8,
        initialPhase: 1.2,
        inclinationRad: THREE.MathUtils.degToRad(5.14),
        color: '#b8b4ac',
      },
    ],
    distanceAU: '1.00 AU',
    orbitalPeriod: '365.25 d',
    realEccentricity: '0.0167',
    realAxialTilt: '23.44°',
    fact: 'Hurtles at ~232 km/s (~835,000 km/h) around Sagittarius A* on an ecliptic plane tilted 60.2° to the Milky Way disk.',
  },
  {
    id: 'mars',
    name: 'Mars',
    jpName: '火星',
    radius: 0.22,
    orbitRadius: 3.55,
    angularSpeed: 2.2,
    initialPhase: 1.2,
    eccentricity: 0.0934,
    inclinationDeg: 1.85,
    ascendingNodeRad: 0.86,
    axialTiltDeg: 25.19,
    oblateness: 0.0059,
    rotationSpeed: 1.08,
    color: '#d45a34',
    secondaryColor: '#7c2f1a',
    atmosphereColor: '#ff9d70',
    sunsetColor: '#7aa6d8', // Real Mars has subtle blue-tinted sunsets!
    atmosphereScale: 1.055,
    atmosphereStrength: 0.72,
    trailColor: '#ff9d5c',
    distanceAU: '1.52 AU',
    orbitalPeriod: '687.0 d',
    realEccentricity: '0.0934',
    realAxialTilt: '25.19°',
    fact: 'Rides the outer edge of the rocky inner helix just inside the Main Asteroid Belt, scarred by Valles Marineris.',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    jpName: '木星',
    radius: 0.65,
    orbitRadius: 5.15,
    angularSpeed: 1.38,
    initialPhase: 3.4,
    eccentricity: 0.0489,
    inclinationDeg: 1.3,
    ascendingNodeRad: 1.75,
    axialTiltDeg: 3.13,
    oblateness: 0.0649,
    rotationSpeed: 2.15, // Fastest planetary rotation (~9.9h)
    color: '#d9ae82',
    secondaryColor: '#a65c36',
    atmosphereColor: '#f5cfa0',
    sunsetColor: '#d97a46',
    atmosphereScale: 1.045,
    atmosphereStrength: 0.68,
    trailColor: '#ffba66',
    moons: [
      {
        id: 'io',
        name: 'Io',
        radius: 0.052,
        orbitRadius: 0.92,
        angularSpeed: 5.6,
        initialPhase: 0.4,
        inclinationRad: 0.01,
        color: '#ebd367',
      },
      {
        id: 'europa',
        name: 'Europa',
        radius: 0.046,
        orbitRadius: 1.12,
        angularSpeed: 4.1,
        initialPhase: 2.2,
        inclinationRad: 0.015,
        color: '#dfd8cc',
      },
      {
        id: 'ganymede',
        name: 'Ganymede',
        radius: 0.068,
        orbitRadius: 1.36,
        angularSpeed: 2.9,
        initialPhase: 4.1,
        inclinationRad: 0.012,
        color: '#a89f92',
      },
      {
        id: 'callisto',
        name: 'Callisto',
        radius: 0.06,
        orbitRadius: 1.62,
        angularSpeed: 1.95,
        initialPhase: 5.4,
        inclinationRad: 0.02,
        color: '#786e64',
      },
    ],
    distanceAU: '5.20 AU',
    orbitalPeriod: '11.86 yrs',
    realEccentricity: '0.0489',
    realAxialTilt: '3.13°',
    fact: 'Visibly oblate gas giant spinning in 9.9 hours, accompanied by the 4 Galilean moons and the Great Red Spot.',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    jpName: '土星',
    radius: 0.55,
    orbitRadius: 6.75,
    angularSpeed: 0.98,
    initialPhase: 5.5,
    eccentricity: 0.0565,
    inclinationDeg: 2.49,
    ascendingNodeRad: 1.98,
    axialTiltDeg: 26.73,
    oblateness: 0.098,
    rotationSpeed: 1.95,
    color: '#e5cc99',
    secondaryColor: '#b39562',
    atmosphereColor: '#f5dfa6',
    sunsetColor: '#d48d4a',
    atmosphereScale: 1.045,
    atmosphereStrength: 0.65,
    trailColor: '#ffd485',
    hasRings: true,
    ringInner: 0.72,
    ringOuter: 1.44,
    ringColor: '#e5cfa4',
    moons: [
      {
        id: 'enceladus',
        name: 'Enceladus',
        radius: 0.036,
        orbitRadius: 1.62,
        angularSpeed: 3.9,
        initialPhase: 1.1,
        inclinationRad: 0.01,
        color: '#eef6ff',
      },
      {
        id: 'titan',
        name: 'Titan',
        radius: 0.072,
        orbitRadius: 1.98,
        angularSpeed: 2.2,
        initialPhase: 3.7,
        inclinationRad: 0.02,
        color: '#d99e4e',
        hasHaze: true,
        hazeColor: '#f2b85c',
      },
    ],
    distanceAU: '9.58 AU',
    orbitalPeriod: '29.45 yrs',
    realEccentricity: '0.0565',
    realAxialTilt: '26.73°',
    fact: 'Crowned by a hexagonal north-polar jet stream and Cassini-divided icy rings casting crisp shadows across its golden clouds.',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    jpName: '天王星',
    radius: 0.37,
    orbitRadius: 8.15,
    angularSpeed: 0.68,
    initialPhase: 0.9,
    eccentricity: 0.0457,
    inclinationDeg: 0.77,
    ascendingNodeRad: 1.29,
    axialTiltDeg: 97.77,
    oblateness: 0.0229,
    rotationSpeed: -1.35, // Retrograde sideways roll
    color: '#8ce4ec',
    secondaryColor: '#56b5c8',
    atmosphereColor: '#b2f4ff',
    sunsetColor: '#74d6e8',
    atmosphereScale: 1.06,
    atmosphereStrength: 0.78,
    trailColor: '#a8e4dc',
    hasRings: true,
    ringInner: 0.54,
    ringOuter: 0.74,
    ringColor: '#8ecad8',
    distanceAU: '19.22 AU',
    orbitalPeriod: '84.02 yrs',
    realEccentricity: '0.0457',
    realAxialTilt: '97.77° (Side)',
    fact: 'Tilted 97.8° on its side with dark icy epsilon rings, rolling along the cold outer heliosphere.',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    jpName: '海王星',
    radius: 0.36,
    orbitRadius: 9.4,
    angularSpeed: 0.52,
    initialPhase: 2.8,
    eccentricity: 0.0113,
    inclinationDeg: 1.77,
    ascendingNodeRad: 2.3,
    axialTiltDeg: 28.32,
    oblateness: 0.0171,
    rotationSpeed: 1.45,
    color: '#3c6ef2',
    secondaryColor: '#1f3da8',
    atmosphereColor: '#6ea2ff',
    sunsetColor: '#4e62d4',
    atmosphereScale: 1.065,
    atmosphereStrength: 0.88,
    trailColor: '#b8c8ff',
    distanceAU: '30.07 AU',
    orbitalPeriod: '164.8 yrs',
    realEccentricity: '0.0113',
    realAxialTilt: '28.32°',
    fact: 'Sweeps the outermost planetary helix inside the Kuiper Belt with 2,100 km/h supersonic methane cirrus winds.',
  },
]

export interface BodyTelemetry {
  id: string
  name: string
  jpName: string
  subtitle: string
  accent: string
  stats: [string, string][]
  fact: string
}

export const SPECIAL_BODIES: Record<'sgrA' | 'sun', BodyTelemetry> = {
  sgrA: {
    id: 'sgrA',
    name: 'Sagittarius A*',
    jpName: 'いて座A*',
    subtitle: 'Supermassive Kerr Black Hole · Galactic Center',
    accent: '#ff7238',
    stats: [
      ['Mass', '4.297 × 10⁶ M☉'],
      ['Shadow Ø', '~52 μas (EHT)'],
      ['Fermi Lobes', '50,000 ly span'],
    ],
    fact: 'Bends light via strong-field general relativity into a photon ring with Doppler-beamed accretion plasma and twin 25,000-ly Fermi/eROSITA bubbles.',
  },
  sun: {
    id: 'sun',
    name: 'Helios (The Sun)',
    jpName: '太陽',
    subtitle: 'G2V Main-Sequence Star · Orion-Cygnus Spur',
    accent: '#ffcf54',
    stats: [
      ['Galactic Speed', '232 km/s'],
      ['Galactic Year', '230 Myr'],
      ['Midplane Cross', '~32 Myr'],
    ],
    fact: 'Travels along the inner edge of the Orion-Cygnus Spur, bobbing vertically through the Milky Way midplane while driving a protective heliosphere.',
  },
}

/**
 * Compute the Sun's 3D position along its undulating galactic orbit at galactic angle `theta`.
 */
export function getSunGalacticPosition(theta: number, out = new THREE.Vector3()): THREE.Vector3 {
  const x = Math.cos(theta) * GALACTIC_ORBIT_RADIUS
  const z = Math.sin(theta) * GALACTIC_ORBIT_RADIUS
  const y = Math.sin(theta * GALACTIC_WAVE_CYCLES + GALACTIC_WAVE_PHASE) * GALACTIC_WAVE_AMP
  return out.set(x, y, z)
}

/**
 * Compute the unit forward tangent vector along the Sun's undulating galactic orbit.
 */
export function getSunGalacticTangent(theta: number, out = new THREE.Vector3()): THREE.Vector3 {
  const dx = -Math.sin(theta) * GALACTIC_ORBIT_RADIUS
  const dz = Math.cos(theta) * GALACTIC_ORBIT_RADIUS
  const dy =
    Math.cos(theta * GALACTIC_WAVE_CYCLES + GALACTIC_WAVE_PHASE) *
    GALACTIC_WAVE_AMP *
    GALACTIC_WAVE_CYCLES
  return out.set(dx, dy, dz).normalize()
}

const _galUp = new THREE.Vector3(0, 1, 0)
const _galTan = new THREE.Vector3()
const _galRad = new THREE.Vector3()

/**
 * Computes the steady, astrophysically accurate 60.2°-tilted Solar System ecliptic orthonormal basis
 * (e1, e2 spanning the ecliptic plane; normal pointing toward the North Ecliptic Pole at b ≈ +29.8°, l ≈ 96.4°).
 * Unlike tilting against the oscillating vertical tangent, this preserves a physically steady 60.2° inclination
 * to the Milky Way galactic plane while producing the iconic asymmetric helical solar vortex.
 */
export function getEclipticBasis(
  theta: number,
  outE1: THREE.Vector3,
  outE2: THREE.Vector3,
  outNormal: THREE.Vector3
): void {
  // Horizontal galactic orbital forward & radial directions
  _galTan.set(-Math.sin(theta), 0, Math.cos(theta))
  _galRad.set(Math.cos(theta), 0, Math.sin(theta))

  const cosTilt = Math.cos(ECLIPTIC_TILT_RAD) // ~0.497 (vertical component along Galactic North)
  const sinTilt = Math.sin(ECLIPTIC_TILT_RAD) // ~0.868 (projected onto Galactic Plane)

  // Slight 6.38° offset toward galactic anticenter (true NEP is at l = 96.38°)
  const cosApex = Math.cos(ECLIPTIC_APEX_OFFSET_RAD)
  const sinApex = Math.sin(ECLIPTIC_APEX_OFFSET_RAD)

  outNormal
    .set(0, cosTilt, 0)
    .addScaledVector(_galTan, sinTilt * cosApex)
    .addScaledVector(_galRad, sinTilt * sinApex)
    .normalize()

  // Line of nodes in the galactic plane perpendicular to ecliptic normal
  outE1.crossVectors(_galUp, outNormal).normalize()
  // Second ecliptic plane axis tilted 60.2° out of the galactic plane
  outE2.crossVectors(outNormal, outE1).normalize()
}

const _basisE1 = new THREE.Vector3()
const _basisE2 = new THREE.Vector3()
const _basisN = new THREE.Vector3()

/**
 * Solves Kepler's equation M = E - e * sin(E) via 2 Newton-Raphson iterations
 * (accurate to < 1e-7 rad for all Solar System eccentricities e <= 0.21).
 */
function solveKepler(M: number, e: number): number {
  let E = M + e * Math.sin(M)
  for (let iter = 0; iter < 2; iter++) {
    const f = E - e * Math.sin(E) - M
    const fp = 1 - e * Math.cos(E)
    E -= f / fp
  }
  return E
}

/**
 * Computes a planet's world position at simulation time `simTime` and galactic angle `theta`
 * using true Keplerian elliptical orbits, individual orbital inclinations, and the steady 60.2° ecliptic basis.
 */
export function getPlanetWorldPosition(
  planet: PlanetConfig,
  simTime: number,
  theta: number,
  sunPos: THREE.Vector3,
  out = new THREE.Vector3()
): THREE.Vector3 {
  getEclipticBasis(theta, _basisE1, _basisE2, _basisN)

  const meanAnomaly = planet.initialPhase + simTime * planet.angularSpeed
  const e = planet.eccentricity
  const E = solveKepler(meanAnomaly, e)

  // Position in the planet's own orbital plane (semi-major axis a = planet.orbitRadius)
  const a = planet.orbitRadius
  const b = a * Math.sqrt(1 - e * e)
  const xOrb = a * (Math.cos(E) - e)
  const yOrb = b * Math.sin(E)

  // Apply real individual orbital inclination (1st-harmonic rotation around line of nodes)
  const inc = THREE.MathUtils.degToRad(planet.inclinationDeg)
  const cosInc = Math.cos(inc)
  const sinInc = Math.sin(inc)
  const cosOm = Math.cos(planet.ascendingNodeRad)
  const sinOm = Math.sin(planet.ascendingNodeRad)

  // Rotate (xOrb, yOrb, 0) by inclination around ascending node into ecliptic coordinates
  const eclX = xOrb * cosOm - yOrb * cosInc * sinOm
  const eclY = xOrb * sinOm + yOrb * cosInc * cosOm
  const eclZ = yOrb * sinInc

  out
    .copy(sunPos)
    .addScaledVector(_basisE1, eclX)
    .addScaledVector(_basisE2, eclY)
    .addScaledVector(_basisN, eclZ)

  return out
}
