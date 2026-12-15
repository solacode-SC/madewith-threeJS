export type RenderStyleMode = 'pixel' | 'crisp' | 'smooth'
export type MoodPresetId = 'sunset-rose' | 'golden-hour' | 'twilight-plum'
export type CameraPresetId = 'hero' | 'drift' | 'outside' | 'lookback' | 'meadow' | 'window' | 'doorway'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  position: [number, number, number]
  target: [number, number, number]
  fov: number
}

export interface MoodTheme {
  id: MoodPresetId
  label: string
  bgHex: string
  fogHex: string
  fogNear: number
  fogFar: number
  wallColor: string
  floorColor: string
  trimColor: string
  grassBright: string
  grassMid: string
  grassEdge: string
  sunColor: string
  beamColor: string
  ambientColor: string
  ambientIntensity: number
  dirColor: string
  dirIntensity: number
  tintRgb: [number, number, number]
}

export const HALLWAY = {
  width: 5.4,
  halfWidth: 2.7,
  height: 4.6,
  startZ: 9.0,
  endZ: -64.0,
  bayCount: 10,
  baySpacing: 6.7,
  firstBayZ: 0.6,
} as const

export const BAY_Z_POSITIONS: number[] = Array.from(
  { length: HALLWAY.bayCount },
  (_, i) => HALLWAY.firstBayZ - i * HALLWAY.baySpacing,
)

// Slightly staggered oval patch centers matching the organic rhythm in the artwork
export const MEADOW_PATCHES = BAY_Z_POSITIONS.map((z, i) => ({
  index: i,
  x: i % 2 === 0 ? -0.46 : 0.04,
  z: z + (i === 0 ? 1.45 : 0.2),
  rx: i === 0 ? 1.85 : 1.62 + ((i * 17) % 4) * 0.05,
  rz: i === 0 ? 1.92 : 1.42 + ((i * 13) % 4) * 0.06,
}))

export const PIXEL_HEIGHT_BY_MODE: Record<RenderStyleMode, number> = {
  pixel: 280,
  crisp: 460,
  smooth: 0, // 0 = native full resolution
}

export const MOOD_THEMES: Record<MoodPresetId, MoodTheme> = {
  'sunset-rose': {
    id: 'sunset-rose',
    label: 'Sunset Rose',
    bgHex: '#9c5a6d',
    fogHex: '#a36071',
    fogNear: 18,
    fogFar: 74,
    wallColor: '#9b596d',
    floorColor: '#8d4d61',
    trimColor: '#3d1d2e',
    grassBright: '#c6eb4c',
    grassMid: '#9cd135',
    grassEdge: '#65852f',
    sunColor: '#fff6de',
    beamColor: '#f6ca6e',
    ambientColor: '#d98fa0',
    ambientIntensity: 1.25,
    dirColor: '#ffe7b3',
    dirIntensity: 1.4,
    tintRgb: [1.02, 0.97, 0.99],
  },
  'golden-hour': {
    id: 'golden-hour',
    label: 'Golden Hour',
    bgHex: '#a6685c',
    fogHex: '#b47560',
    fogNear: 18,
    fogFar: 74,
    wallColor: '#a8695f',
    floorColor: '#94564e',
    trimColor: '#3f2023',
    grassBright: '#d6f052',
    grassMid: '#a7d638',
    grassEdge: '#6f8b30',
    sunColor: '#fff8d6',
    beamColor: '#ffd166',
    ambientColor: '#e8a88a',
    ambientIntensity: 1.35,
    dirColor: '#ffdf99',
    dirIntensity: 1.65,
    tintRgb: [1.06, 1.0, 0.92],
  },
  'twilight-plum': {
    id: 'twilight-plum',
    label: 'Twilight Plum',
    bgHex: '#6c3e5a',
    fogHex: '#764663',
    fogNear: 16,
    fogFar: 70,
    wallColor: '#764561',
    floorColor: '#663854',
    trimColor: '#291224',
    grassBright: '#a9df4b',
    grassMid: '#7fbb36',
    grassEdge: '#4b6e2d',
    sunColor: '#ffe9d6',
    beamColor: '#e6a56e',
    ambientColor: '#b379a3',
    ambientIntensity: 1.1,
    dirColor: '#ffd2a8',
    dirIntensity: 1.15,
    tintRgb: [0.96, 0.92, 1.05],
  },
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: 'Corridor',
    position: [0.0, 2.08, 5.2],
    target: [0.0, 1.72, -32.0],
    fov: 50,
  },
  drift: {
    id: 'drift',
    label: 'Memory Walk',
    position: [0.0, 1.85, 4.6],
    target: [0.0, 1.65, -36.0],
    fov: 48,
  },
  outside: {
    id: 'outside',
    label: 'Window View',
    position: [-0.85, 2.28, 1.4],
    target: [14.0, 2.85, -3.5],
    fov: 50,
  },
  lookback: {
    id: 'lookback',
    label: 'Look Back',
    position: [0.0, 1.95, -4.5],
    target: [0.0, 1.75, 9.0],
    fov: 50,
  },
  meadow: {
    id: 'meadow',
    label: 'Sunlit Grass',
    position: [0.85, 0.68, -2.2],
    target: [-0.35, 0.72, -11.5],
    fov: 46,
  },
  window: {
    id: 'window',
    label: 'Classroom & Crow',
    position: [1.45, 1.82, 1.2],
    target: [-2.4, 1.85, -5.8],
    fov: 48,
  },
  doorway: {
    id: 'doorway',
    label: 'Distant Door',
    position: [0.0, 1.55, -24.0],
    target: [0.0, 1.85, -64.0],
    fov: 44,
  },
}

export const MEMORY_QUOTES: string[] = [
  'you can easily return to the past,\nbut no one is there anymore.',
  'the afternoon bell rang years ago,\nyet the sunlight still waits on the floor.',
  'wildflowers remember every footstep\nthat once hurried down this hall.',
  'a crow watches the empty doorway,\nkeeping the warmth of an endless summer.',
  'chalk dust drifts through golden windows,\nsoftly illuminating forgotten names.',
]
