export type PixelStyleMode = 'pixel' | 'crisp' | 'smooth'

export type CameraPresetId = 'artwork' | 'follow' | 'moon' | 'reef' | 'orbit'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  position: [number, number, number]
  target: [number, number, number]
  autoOrbit?: boolean
  followWhale?: boolean
}

export const PIXEL_HEIGHT_BY_MODE: Record<PixelStyleMode, number> = {
  pixel: 256,
  crisp: 380,
  smooth: 0,
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  artwork: {
    id: 'artwork',
    label: 'Artwork',
    position: [0.0, 0.6, 23.0],
    target: [0.0, -1.6, 0.0],
  },
  follow: {
    id: 'follow',
    label: 'Follow Whale',
    position: [6.0, 3.2, 13.0],
    target: [0.0, 1.0, 0.0],
    followWhale: true,
  },
  moon: {
    id: 'moon',
    label: 'Crescent',
    position: [-2.0, 4.8, 17.5],
    target: [5.2, 4.2, -9.5],
  },
  reef: {
    id: 'reef',
    label: 'Reef Up',
    position: [1.8, -4.4, 15.0],
    target: [-0.8, 1.2, -1.5],
  },
  orbit: {
    id: 'orbit',
    label: 'Cosmic Orbit',
    position: [16.0, 5.5, 19.0],
    target: [-1.5, 0.2, -1.5],
    autoOrbit: true,
  },
}

/**
 * Vertical bands that keep the reef and the floating world apart:
 * - nothing on the seabed (kelp, coral, rocks, anemones) rises above reefCeilingY
 * - nothing floating (fish, ribbons, planets, whale) dips below floatFloorY
 * leaving a clean empty gap between the ground and everything above it.
 */
export const REEF_LAYOUT = {
  groundBaseY: -10.4,
  reefCeilingY: -7.4,
  floatFloorY: -5.9,
  cameraMinY: -8.6,
} as const

/**
 * Single source of truth for all celestial body positions & bounding radii
 * so the whale, fish streams, ribbons, and reef NEVER intersect any sphere.
 */
export const CELESTIAL_LAYOUT = {
  oceanPlanet: {
    center: [-3.1, -2.5, -2.0] as [number, number, number],
    radius: 3.35,
    ringOuterRadius: 4.55,
  },
  terracottaPlanet: {
    center: [-8.6, 6.4, -10.5] as [number, number, number],
    radius: 1.75,
    haloOuterRadius: 2.6,
  },
  crescentMoon: {
    center: [6.6, 4.9, -11.2] as [number, number, number],
    radius: 3.2,
  },
  lowerCoralPlanet: {
    center: [8.4, -3.2, -8.4] as [number, number, number],
    radius: 1.75,
    ringOuterRadius: 2.55,
  },
  farGasGiant: {
    center: [5.5, 3.5, 28.0] as [number, number, number],
    radius: 3.5,
  },
} as const
