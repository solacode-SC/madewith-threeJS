import * as THREE from 'three'

export type PixelStyleMode = 'smooth' | 'crisp' | 'pixel'

export interface WhaleFeedingState {
  mouthPos: THREE.Vector3
  mouthForward: THREE.Vector3
  mouthOpen: number
  hasPreyTarget: boolean
  preyTargetPos: THREE.Vector3
  preyDensity: number
  eatenCount: number
  lastEatAge: number
  lastEatPos: THREE.Vector3
}

export type CameraPresetId = 'artwork' | 'follow' | 'feeding' | 'reef' | 'orbit'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  position: [number, number, number]
  target: [number, number, number]
  autoOrbit?: boolean
  followWhale?: boolean
  feedingCam?: boolean
}

export const PIXEL_HEIGHT_BY_MODE: Record<PixelStyleMode, number> = {
  smooth: 0,
  crisp: 420,
  pixel: 260,
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  artwork: {
    id: 'artwork',
    label: 'Cosmic Vista',
    position: [0.0, 2.2, 26.5],
    target: [0.0, -0.6, -12.0],
  },
  follow: {
    id: 'follow',
    label: 'Follow Whale',
    position: [8.0, 3.6, 14.0],
    target: [0.0, 0.8, 0.0],
    followWhale: true,
  },
  feeding: {
    id: 'feeding',
    label: 'Feeding Cam',
    position: [5.0, 2.2, 10.0],
    target: [0.0, 0.5, 0.0],
    feedingCam: true,
  },
  reef: {
    id: 'reef',
    label: 'Seagrass Floor',
    position: [2.4, -6.2, 16.5],
    target: [-0.5, -3.5, -2.5],
  },
  orbit: {
    id: 'orbit',
    label: 'Cosmic Orbit',
    position: [52.0, 18.0, 48.0],
    target: [0.0, 2.5, -18.0],
    autoOrbit: true,
  },
}

/**
 * Vertical bands keeping the lush seagrass seabed cleanly below the whale & fish zone.
 */
export const REEF_LAYOUT = {
  groundBaseY: -10.2,
  reefCeilingY: -5.8,
  floatFloorY: -4.8,
  cameraMinY: -8.8,
} as const

/**
 * Celestial bodies pushed further into deep cosmic distance so they feel monumental
 * and never crowd the foreground whale, fish shoals, or seagrass meadow.
 */
export const CELESTIAL_LAYOUT = {
  oceanPlanet: {
    center: [-14.5, 2.4, -30.0] as [number, number, number],
    radius: 5.2,
    ringOuterRadius: 8.6,
  },
  terracottaPlanet: {
    center: [-26.0, 16.0, -44.0] as [number, number, number],
    radius: 3.3,
    haloOuterRadius: 5.2,
  },
  crescentMoon: {
    center: [18.0, 12.2, -34.0] as [number, number, number],
    radius: 4.4,
  },
  lowerCoralPlanet: {
    center: [24.0, -1.2, -32.0] as [number, number, number],
    radius: 3.1,
    ringOuterRadius: 5.0,
  },
  farGasGiant: {
    center: [12.0, 9.5, 48.0] as [number, number, number],
    radius: 5.8,
  },
} as const
