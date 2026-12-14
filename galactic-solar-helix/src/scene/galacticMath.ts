import * as THREE from 'three'

// Galactic orbital geometry constants
export const GALACTIC_ORBIT_RADIUS = 27.5
export const GALACTIC_WAVE_CYCLES = 5
export const GALACTIC_WAVE_AMP = 5.2
export const GALACTIC_WAVE_PHASE = 0.65
// Sun angular velocity around Sagittarius A* (rad / sim-second)
export const GALACTIC_ANGULAR_SPEED = 0.085
// Real Solar System ecliptic tilt relative to the Milky Way plane (~60.2 deg)
export const ECLIPTIC_TILT_RAD = THREE.MathUtils.degToRad(60.2)

export type CameraPresetId =
  | 'cinema'
  | 'hero'
  | 'vortex'
  | 'blackhole'
  | 'helix'
  | 'top'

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
    description: 'Automated 5-shot documentary camera gliding across galaxy, planets & Sgr A*',
    position: [-14, 21, 52],
    target: [-3, -1.5, 4],
    cinemaTour: true,
  },
  hero: {
    id: 'hero',
    label: 'Galactic Hero',
    description: 'Iconic vista framing Sagittarius A*, Fermi bubbles, and the Solar Helix',
    position: [-14, 21, 52],
    target: [-3, -1.5, 4],
  },
  vortex: {
    id: 'vortex',
    label: 'Solar Vortex',
    description: 'Chase camera gliding alongside the Sun & corkscrewing planets',
    position: [0, 0, 0],
    target: [0, 0, 0],
    followSun: true,
  },
  blackhole: {
    id: 'blackhole',
    label: 'Sagittarius A*',
    description: 'Relativistic close-up of the central black hole & crimson Fermi lobes',
    position: [4.5, 5.2, 23.5],
    target: [0, 0.2, 0],
  },
  helix: {
    id: 'helix',
    label: 'Wave Edge',
    description: 'Side elevation revealing the vertical galactic wave & helical coils',
    position: [-38, 6, 32],
    target: [-8, -1, 10],
  },
  top: {
    id: 'top',
    label: 'Milky Way Top',
    description: 'Overhead view of the spiral arms and full 360° galactic orbit',
    position: [0, 68, 16],
    target: [0, 0, 0],
  },
}

export interface PlanetConfig {
  id: string
  name: string
  jpName: string
  radius: number
  orbitRadius: number
  angularSpeed: number // rad per sim-second
  initialPhase: number
  inclination: number // subtle individual orbital inclination
  color: string
  secondaryColor: string
  atmosphereColor?: string
  trailColor: string
  hasRings?: boolean
  ringInner?: number
  ringOuter?: number
  ringColor?: string
  hasMoon?: boolean
  distanceAU: string
  orbitalPeriod: string
  fact: string
}

export const PLANETS: PlanetConfig[] = [
  {
    id: 'mercury',
    name: 'Mercury',
    jpName: '水星',
    radius: 0.16,
    orbitRadius: 1.45,
    angularSpeed: 5.4,
    initialPhase: 0.4,
    inclination: 0.12,
    color: '#c4b8a8',
    secondaryColor: '#7a7066',
    trailColor: '#ffe3a3',
    distanceAU: '0.39 AU',
    orbitalPeriod: '88 days',
    fact: 'Traces the tightest, fastest golden corkscrew coil immediately around the Sun.',
  },
  {
    id: 'venus',
    name: 'Venus',
    jpName: '金星',
    radius: 0.25,
    orbitRadius: 2.05,
    angularSpeed: 3.9,
    initialPhase: 2.1,
    inclination: 0.06,
    color: '#f3cf8a',
    secondaryColor: '#c9883b',
    atmosphereColor: '#ffdca0',
    trailColor: '#ffcb74',
    distanceAU: '0.72 AU',
    orbitalPeriod: '225 days',
    fact: 'Shrouded in golden sulfuric clouds, spiraling through the inner solar wind.',
  },
  {
    id: 'earth',
    name: 'Earth',
    jpName: '地球',
    radius: 0.28,
    orbitRadius: 2.75,
    angularSpeed: 3.1,
    initialPhase: 4.3,
    inclination: 0.0,
    color: '#2e86ff',
    secondaryColor: '#36b56d',
    atmosphereColor: '#6bd0ff',
    trailColor: '#ffdf88',
    hasMoon: true,
    distanceAU: '1.00 AU',
    orbitalPeriod: '365.25 days',
    fact: 'Travels ~828,000 km/h around the Milky Way while carving a 60°-tilted helix.',
  },
  {
    id: 'mars',
    name: 'Mars',
    jpName: '火星',
    radius: 0.22,
    orbitRadius: 3.45,
    angularSpeed: 2.45,
    initialPhase: 1.2,
    inclination: 0.04,
    color: '#e05a33',
    secondaryColor: '#8c2c16',
    atmosphereColor: '#ff9066',
    trailColor: '#ff9d5c',
    distanceAU: '1.52 AU',
    orbitalPeriod: '687 days',
    fact: 'The Red Planet rides the outer edge of the inner rocky helical bundle.',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    jpName: '木星',
    radius: 0.62,
    orbitRadius: 4.75,
    angularSpeed: 1.55,
    initialPhase: 3.4,
    inclination: 0.03,
    color: '#e4b37c',
    secondaryColor: '#b05b32',
    atmosphereColor: '#f7d29c',
    trailColor: '#ffba66',
    distanceAU: '5.20 AU',
    orbitalPeriod: '11.86 yrs',
    fact: 'A banded gas giant whose massive magnetosphere sweeps wide amber spirals.',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    jpName: '土星',
    radius: 0.52,
    orbitRadius: 6.15,
    angularSpeed: 1.12,
    initialPhase: 5.5,
    inclination: 0.05,
    color: '#ebd098',
    secondaryColor: '#b59256',
    atmosphereColor: '#f5dfa6',
    trailColor: '#ffd485',
    hasRings: true,
    ringInner: 0.72,
    ringOuter: 1.32,
    ringColor: '#e8cfa0',
    distanceAU: '9.58 AU',
    orbitalPeriod: '29.45 yrs',
    fact: 'Its icy Cassini-divided rings glide along a grand, sweeping outer helix.',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    jpName: '天王星',
    radius: 0.36,
    orbitRadius: 7.45,
    angularSpeed: 0.78,
    initialPhase: 0.9,
    inclination: 0.02,
    color: '#7fe6f0',
    secondaryColor: '#43a9c2',
    atmosphereColor: '#a6f4ff',
    trailColor: '#b8e8d8',
    hasRings: true,
    ringInner: 0.5,
    ringOuter: 0.68,
    ringColor: '#9be7f2',
    distanceAU: '19.2 AU',
    orbitalPeriod: '84 yrs',
    fact: 'Tilted 98° on its side, rolling gracefully near the heliospheric frontier.',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    jpName: '海王星',
    radius: 0.35,
    orbitRadius: 8.65,
    angularSpeed: 0.58,
    initialPhase: 2.8,
    inclination: 0.04,
    color: '#3a66ff',
    secondaryColor: '#1d3299',
    atmosphereColor: '#75a3ff',
    trailColor: '#d9c27e',
    distanceAU: '30.1 AU',
    orbitalPeriod: '164.8 yrs',
    fact: 'Outermost ice giant tracing the widest luminous ribbon inside the heliopause.',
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
    subtitle: 'Supermassive Galactic Black Hole',
    accent: '#ff6a33',
    stats: [
      ['Mass', '4.3 Million M☉'],
      ['Fermi Bubbles', '50,000 ly span'],
      ['Distance', '26,670 ly'],
    ],
    fact: 'Anchors the Milky Way with relativistic accretion plasma and twin gamma-ray Fermi bubbles.',
  },
  sun: {
    id: 'sun',
    name: 'Helios (The Sun)',
    jpName: '太陽',
    subtitle: 'G2V Main-Sequence Star',
    accent: '#ffcf54',
    stats: [
      ['Galactic Speed', '~230 km/s'],
      ['Galactic Year', '230 Million yrs'],
      ['Vertical Wave', '±200 ly / 32 Myr'],
    ],
    fact: 'Oscillates above and below the Milky Way midplane as it leads the entire Solar System forward.',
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

const _tmpForward = new THREE.Vector3()
const _tmpWorldUp = new THREE.Vector3(0, 1, 0)
const _tmpSide = new THREE.Vector3()
const _tmpBinormal = new THREE.Vector3()
const _tmpTiltAxis1 = new THREE.Vector3()
const _tmpTiltAxis2 = new THREE.Vector3()

/**
 * Computes a planet's world position at a given simulation time `simTime` and galactic angle `theta`.
 * Uses a 60.2° tilted orbital plane relative to the Sun's forward velocity so the planets
 * naturally carve crisp 3D corkscrew helices as the Sun glides through the Milky Way.
 */
export function getPlanetWorldPosition(
  planet: PlanetConfig,
  simTime: number,
  theta: number,
  sunPos: THREE.Vector3,
  out = new THREE.Vector3()
): THREE.Vector3 {
  getSunGalacticTangent(theta, _tmpForward)
  _tmpSide.crossVectors(_tmpWorldUp, _tmpForward).normalize()
  _tmpBinormal.crossVectors(_tmpForward, _tmpSide).normalize()

  // Tilt the orbital plane relative to the Sun's forward motion (real ecliptic ~60° inclination)
  const cosTilt = Math.cos(ECLIPTIC_TILT_RAD - Math.PI / 2) // ~sin(60°) in perpendicular plane
  const sinTilt = Math.sin(ECLIPTIC_TILT_RAD - Math.PI / 2)

  // First orbital basis vector lies mostly perpendicular (side), slightly pitched by planet inclination
  _tmpTiltAxis1.copy(_tmpSide)
  // Second orbital basis vector mixes binormal and forward according to ecliptic tilt
  _tmpTiltAxis2
    .copy(_tmpBinormal)
    .multiplyScalar(cosTilt)
    .addScaledVector(_tmpForward, sinTilt)
    .normalize()

  const orbAngle = planet.initialPhase + simTime * planet.angularSpeed
  const c = Math.cos(orbAngle) * planet.orbitRadius
  const s = Math.sin(orbAngle) * planet.orbitRadius
  const incOffset = Math.sin(orbAngle * 2.0 + planet.initialPhase) * planet.orbitRadius * planet.inclination

  out
    .copy(sunPos)
    .addScaledVector(_tmpTiltAxis1, c)
    .addScaledVector(_tmpTiltAxis2, s)
    .addScaledVector(_tmpForward, incOffset)

  return out
}
