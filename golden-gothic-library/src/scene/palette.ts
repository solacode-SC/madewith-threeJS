export type RenderStyleMode = 'cinema' | 'crisp' | 'pixel'
export type MoodPresetId = 'golden-sunset' | 'amber-dusk' | 'moonlit-study'
export type CameraPresetId = 'hero' | 'reader' | 'mezzanine' | 'lookback' | 'arch' | 'walk'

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
  shadowWood: string
  shadowStone: string
  rimGold: string
  sunCore: string
  floorShadow: string
  floorLit: string
  skyCenter: string
  skyGlow: string
  foliageDark: string
  foliageLit: string
  ambientColor: string
  ambientIntensity: number
  sunDirColor: string
  sunDirIntensity: number
  tintRgb: [number, number, number]
}

export const HALL = {
  width: 19.6,
  halfWidth: 9.8,
  depth: 20.0,
  halfDepth: 10.0,
  height: 17.5,
  mezzanineY: 6.8,
  windowCenterX: -1.45,
  windowWidth: 4.8,
  windowBaseY: 1.55,
  windowTopY: 14.8,
} as const

export const PIXEL_HEIGHT_BY_MODE: Record<RenderStyleMode, number> = {
  cinema: 0,
  crisp: 460,
  pixel: 280,
}

export const MOOD_THEMES: Record<MoodPresetId, MoodTheme> = {
  'golden-sunset': {
    id: 'golden-sunset',
    label: 'Golden Sunset',
    bgHex: '#251e38',
    fogHex: '#2f2442',
    fogNear: 12,
    fogFar: 38,
    shadowWood: '#382947',
    shadowStone: '#453352',
    rimGold: '#f5983b',
    sunCore: '#fff7d4',
    floorShadow: '#3f375c',
    floorLit: '#ffeeb0',
    skyCenter: '#d8f4ff',
    skyGlow: '#ffad45',
    foliageDark: '#cf6d28',
    foliageLit: '#ffdf78',
    ambientColor: '#6d558a',
    ambientIntensity: 0.95,
    sunDirColor: '#ffbe63',
    sunDirIntensity: 2.35,
    tintRgb: [1.04, 0.99, 0.96],
  },
  'amber-dusk': {
    id: 'amber-dusk',
    label: 'Amber Dusk',
    bgHex: '#1f162c',
    fogHex: '#2b1b36',
    fogNear: 11,
    fogFar: 35,
    shadowWood: '#312038',
    shadowStone: '#3d2842',
    rimGold: '#ea7528',
    sunCore: '#ffe6a8',
    floorShadow: '#322544',
    floorLit: '#ffd485',
    skyCenter: '#ffd6b0',
    skyGlow: '#e86f2c',
    foliageDark: '#a84422',
    foliageLit: '#ffaa47',
    ambientColor: '#64426e',
    ambientIntensity: 0.85,
    sunDirColor: '#ff9642',
    sunDirIntensity: 2.1,
    tintRgb: [1.08, 0.95, 0.92],
  },
  'moonlit-study': {
    id: 'moonlit-study',
    label: 'Moonlit Study',
    bgHex: '#12152a',
    fogHex: '#181e3b',
    fogNear: 12,
    fogFar: 38,
    shadowWood: '#222645',
    shadowStone: '#2c3257',
    rimGold: '#7cb8ff',
    sunCore: '#e2f2ff',
    floorShadow: '#23294d',
    floorLit: '#b6dcff',
    skyCenter: '#1b2c59',
    skyGlow: '#7bb6ff',
    foliageDark: '#26446b',
    foliageLit: '#8ac7ff',
    ambientColor: '#4a5c96',
    ambientIntensity: 0.9,
    sunDirColor: '#a2ceff',
    sunDirIntensity: 1.85,
    tintRgb: [0.94, 0.98, 1.08],
  },
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: 'Grand Window',
    position: [0.45, 3.25, 7.2],
    target: [-0.45, 5.0, -10.0],
    fov: 54,
  },
  reader: {
    id: 'reader',
    label: "Reader's Desk",
    position: [2.65, 2.35, -1.65],
    target: [-1.15, 1.72, -5.8],
    fov: 46,
  },
  mezzanine: {
    id: 'mezzanine',
    label: 'Mezzanine',
    position: [6.8, 8.6, 5.2],
    target: [-1.2, 3.6, -7.8],
    fov: 54,
  },
  lookback: {
    id: 'lookback',
    label: 'Look Back',
    position: [0.0, 2.85, -3.5],
    target: [0.0, 3.8, 10.0],
    fov: 54,
  },
  arch: {
    id: 'arch',
    label: 'Gothic Arch',
    position: [-0.4, 2.2, 1.8],
    target: [-1.45, 9.8, -10.0],
    fov: 56,
  },
  walk: {
    id: 'walk',
    label: 'Sunlit Orbit',
    position: [3.2, 3.1, 5.5],
    target: [-0.6, 3.8, -6.5],
    fov: 50,
  },
}
