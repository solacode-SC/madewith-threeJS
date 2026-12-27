import * as THREE from 'three'

export type RoomMode = 'night' | 'evening' | 'daylight'
export type CameraViewId = 'room' | 'lamp' | 'shade' | 'socket' | 'mirror' | 'ceiling'
export type QualityTier = 'high' | 'low'

export interface SceneSettings {
  isOn: boolean
  isPluggedIn: boolean
  dimmer: number // 0..100
  kelvin: number // 2200..4000
  roomMode: RoomMode
  cameraView: CameraViewId
  quality: QualityTier
  soundEnabled: boolean
}

const STORAGE_KEY = 'crane-and-plum-room-v1'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getDefaultSettings(): SceneSettings {
  const isSmallPhone = typeof window !== 'undefined' && window.innerWidth <= 560
  return {
    isOn: true,
    isPluggedIn: true,
    dimmer: 88,
    kelvin: 2700,
    roomMode: 'evening',
    cameraView: 'lamp',
    quality: isSmallPhone ? 'low' : 'high',
    soundEnabled: true,
  }
}

export function loadSavedSettings(): SceneSettings {
  const d = getDefaultSettings()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return d
    const p = JSON.parse(raw) as Partial<SceneSettings>
    const validView: CameraViewId[] = ['room', 'lamp', 'shade', 'socket', 'mirror', 'ceiling']
    return {
      isOn: typeof p.isOn === 'boolean' ? p.isOn : d.isOn,
      isPluggedIn: typeof p.isPluggedIn === 'boolean' ? p.isPluggedIn : d.isPluggedIn,
      dimmer:
        typeof p.dimmer === 'number' && Number.isFinite(p.dimmer)
          ? THREE.MathUtils.clamp(p.dimmer, 0, 100)
          : d.dimmer,
      kelvin:
        typeof p.kelvin === 'number' && Number.isFinite(p.kelvin)
          ? THREE.MathUtils.clamp(p.kelvin, 2200, 4000)
          : d.kelvin,
      roomMode:
        p.roomMode === 'daylight' || p.roomMode === 'night' || p.roomMode === 'evening'
          ? p.roomMode
          : 'evening',
      cameraView:
        typeof p.cameraView === 'string' && validView.includes(p.cameraView as CameraViewId)
          ? (p.cameraView as CameraViewId)
          : d.cameraView,
      quality: p.quality === 'low' || p.quality === 'high' ? p.quality : d.quality,
      soundEnabled: typeof p.soundEnabled === 'boolean' ? p.soundEnabled : d.soundEnabled,
    }
  } catch {
    return d
  }
}

function saveSettings(settings: SceneSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore private-mode / quota errors
  }
}

type Listener = (s: Readonly<SceneSettings>, changed?: keyof SceneSettings) => void

export class SceneStore {
  private state: SceneSettings
  private listeners = new Set<Listener>()

  constructor() {
    this.state = loadSavedSettings()
  }

  get(): Readonly<SceneSettings> {
    return this.state
  }

  set<K extends keyof SceneSettings>(key: K, value: SceneSettings[K]): void {
    if (this.state[key] === value) return
    this.state = { ...this.state, [key]: value }
    saveSettings(this.state)
    for (const fn of this.listeners) fn(this.state, key)
  }

  toggleLamp(): boolean {
    const next = !this.state.isOn
    this.set('isOn', next)
    return next
  }

  reset(): void {
    this.state = getDefaultSettings()
    saveSettings(this.state)
    for (const fn of this.listeners) fn(this.state)
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
}

/**
 * Physical blackbody approximation (2200 K – 4000 K) into linear THREE.Color.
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
