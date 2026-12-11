export const PALETTE = {
  bgHex: '#232A3D',
  fgHex: '#EEF2E3',
  bgRgb: [35 / 255, 42 / 255, 61 / 255] as [number, number, number],
  fgRgb: [238 / 255, 242 / 255, 227 / 255] as [number, number, number],
}

export type PixelResolutionMode = 'authentic' | 'crisp' | 'ultra'

export const PIXEL_HEIGHT_BY_MODE: Record<PixelResolutionMode, number> = {
  authentic: 156,
  crisp: 240,
  ultra: 360,
}

export type CameraPresetId = 'hero' | 'islands' | 'mountain' | 'shore' | 'canopy' | 'overhead'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  position: [number, number, number]
  target: [number, number, number]
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: 'Hero',
    position: [0.05, 1.65, 11.8],
    target: [0.05, 1.45, 0],
  },
  islands: {
    id: 'islands',
    label: 'Islands',
    position: [0.4, 3.8, 17.5],
    target: [0.0, 1.1, -2.2],
  },
  mountain: {
    id: 'mountain',
    label: 'Mountain',
    position: [1.5, 11.2, 36.5],
    target: [0.5, 10.6, -18.0],
  },
  shore: {
    id: 'shore',
    label: 'Shore',
    position: [-4.6, 0.9, 8.6],
    target: [0.15, 1.55, 0],
  },
  canopy: {
    id: 'canopy',
    label: 'Orbit',
    position: [6.4, 2.8, 7.2],
    target: [0.1, 1.9, 0],
  },
  overhead: {
    id: 'overhead',
    label: 'Lake',
    position: [0.6, 6.2, 12.2],
    target: [0.0, 0.4, -1.8],
  },
}
