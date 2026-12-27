import * as THREE from 'three'

export type RoomMode = 'night' | 'evening' | 'daylight'
export type CameraPreset = 'whole' | 'room' | 'fringe' | 'embroidery' | 'top' | 'socket' | 'mirror'
export type QualityLevel = 'high' | 'low'

export interface LampSettings {
  isOn: boolean
  isPluggedIn: boolean
  dimmer: number // 0..100
  kelvin: number // 2200..4000
  breeze: number // 0..1
  roomMode: RoomMode
  cameraPreset: CameraPreset
  exploded: boolean
  quality: QualityLevel
  soundEnabled: boolean
}

const STORAGE_KEY = 'night-garden-lamp-settings-v1'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getDefaultSettings(): LampSettings {
  const reduced = prefersReducedMotion()
  const isSmallMobile = typeof window !== 'undefined' && window.innerWidth <= 560
  return {
    isOn: true,
    isPluggedIn: true,
    dimmer: 88,
    kelvin: 2700,
    breeze: reduced ? 0 : 0.22,
    roomMode: 'evening',
    cameraPreset: 'whole',
    exploded: false,
    quality: isSmallMobile ? 'low' : 'high',
    soundEnabled: true,
  }
}

export function loadSavedSettings(): LampSettings {
  const defaults = getDefaultSettings()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<LampSettings>
    return {
      isOn: typeof parsed.isOn === 'boolean' ? parsed.isOn : defaults.isOn,
      isPluggedIn: typeof parsed.isPluggedIn === 'boolean' ? parsed.isPluggedIn : defaults.isPluggedIn,
      dimmer:
        typeof parsed.dimmer === 'number' && Number.isFinite(parsed.dimmer)
          ? THREE.MathUtils.clamp(parsed.dimmer, 0, 100)
          : defaults.dimmer,
      kelvin:
        typeof parsed.kelvin === 'number' && Number.isFinite(parsed.kelvin)
          ? THREE.MathUtils.clamp(parsed.kelvin, 2200, 4000)
          : defaults.kelvin,
      breeze:
        typeof parsed.breeze === 'number' && Number.isFinite(parsed.breeze)
          ? THREE.MathUtils.clamp(parsed.breeze, 0, 1)
          : defaults.breeze,
      roomMode:
        parsed.roomMode === 'daylight' || parsed.roomMode === 'night' || parsed.roomMode === 'evening'
          ? parsed.roomMode
          : 'evening',
      cameraPreset:
        parsed.cameraPreset === 'room' ||
        parsed.cameraPreset === 'fringe' ||
        parsed.cameraPreset === 'embroidery' ||
        parsed.cameraPreset === 'top' ||
        parsed.cameraPreset === 'socket' ||
        parsed.cameraPreset === 'mirror'
          ? parsed.cameraPreset
          : 'whole',
      exploded: typeof parsed.exploded === 'boolean' ? parsed.exploded : defaults.exploded,
      quality: parsed.quality === 'low' || parsed.quality === 'high' ? parsed.quality : defaults.quality,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled,
    }
  } catch {
    return defaults
  }
}

export function saveSettings(settings: LampSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

type Listener = (settings: LampSettings, changedKey?: keyof LampSettings) => void

export class LampStore {
  private settings: LampSettings
  private listeners = new Set<Listener>()

  constructor() {
    this.settings = loadSavedSettings()
  }

  get(): Readonly<LampSettings> {
    return this.settings
  }

  set<K extends keyof LampSettings>(key: K, value: LampSettings[K]): void {
    if (this.settings[key] === value) return
    this.settings = { ...this.settings, [key]: value }
    saveSettings(this.settings)
    for (const listener of this.listeners) {
      listener(this.settings, key)
    }
  }

  toggleLamp(): boolean {
    const next = !this.settings.isOn
    this.set('isOn', next)
    return next
  }

  reset(): void {
    this.settings = getDefaultSettings()
    saveSettings(this.settings)
    for (const listener of this.listeners) {
      listener(this.settings)
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

/**
 * Tanner Helland approximation of blackbody colour temperature (2200 K .. 4000 K)
 * outputting linear sRGB colour into target THREE.Color.
 */
export function kelvinToColor(kelvin: number, target = new THREE.Color()): THREE.Color {
  const temp = THREE.MathUtils.clamp(kelvin, 1800, 6500) / 100
  let r: number
  let g: number
  let b: number

  if (temp <= 66) {
    r = 255
    g = 99.4708025861 * Math.log(temp) - 161.1195681661
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592)
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492)
    b = 255
  }

  target.setRGB(
    THREE.MathUtils.clamp(r / 255, 0, 1),
    THREE.MathUtils.clamp(g / 255, 0, 1),
    THREE.MathUtils.clamp(b / 255, 0, 1),
    THREE.SRGBColorSpace
  )
  return target
}
