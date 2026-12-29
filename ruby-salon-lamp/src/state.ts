import * as THREE from 'three'

export type CameraViewId = 'lamp' | 'salon' | 'fireplace' | 'window' | 'embroidery' | 'ruby' | 'ceiling' | 'socket'
export type QualityTier = 'high' | 'low'

export interface SalonState {
  lampOn: boolean
  dimmer: number // 0..1
  daylight: number // 0 (midnight) .. 1 (bright Parisian morning)
  fireplaceOn: boolean
  chandelierOn: boolean
  pluggedIn: boolean
  lampYaw: number // radians (turntable spin of the ruby lamp on the marble console)
  soundVolume: number // 0..1
  quality: QualityTier
  cameraView: CameraViewId
}

const STORAGE_KEY = 'ruby-salon-lamp-v1'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getDefaultState(): SalonState {
  const isPhone = typeof window !== 'undefined' && window.innerWidth <= 560
  return {
    lampOn: true,
    dimmer: 1.0,
    daylight: 0.38,
    fireplaceOn: true,
    chandelierOn: true,
    pluggedIn: true,
    lampYaw: 0,
    soundVolume: 0.65,
    quality: isPhone ? 'low' : 'high',
    cameraView: 'lamp',
  }
}

export function loadSavedState(): SalonState {
  const d = getDefaultState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return d
    const p = JSON.parse(raw) as Partial<SalonState>
    const validViews: CameraViewId[] = ['lamp', 'salon', 'fireplace', 'window', 'embroidery', 'ruby', 'ceiling', 'socket']
    return {
      lampOn: typeof p.lampOn === 'boolean' ? p.lampOn : d.lampOn,
      dimmer: typeof p.dimmer === 'number' && Number.isFinite(p.dimmer) ? THREE.MathUtils.clamp(p.dimmer, 0, 1) : d.dimmer,
      daylight:
        typeof p.daylight === 'number' && Number.isFinite(p.daylight)
          ? THREE.MathUtils.clamp(p.daylight, 0, 1)
          : d.daylight,
      fireplaceOn: typeof p.fireplaceOn === 'boolean' ? p.fireplaceOn : d.fireplaceOn,
      chandelierOn: typeof p.chandelierOn === 'boolean' ? p.chandelierOn : d.chandelierOn,
      pluggedIn: typeof p.pluggedIn === 'boolean' ? p.pluggedIn : d.pluggedIn,
      lampYaw: typeof p.lampYaw === 'number' && Number.isFinite(p.lampYaw) ? p.lampYaw : 0,
      soundVolume:
        typeof p.soundVolume === 'number' && Number.isFinite(p.soundVolume)
          ? THREE.MathUtils.clamp(p.soundVolume, 0, 1)
          : d.soundVolume,
      quality: p.quality === 'low' || p.quality === 'high' ? p.quality : d.quality,
      cameraView:
        typeof p.cameraView === 'string' && validViews.includes(p.cameraView as CameraViewId)
          ? (p.cameraView as CameraViewId)
          : d.cameraView,
    }
  } catch {
    return d
  }
}

export function persistState(state: SalonState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota / private mode
  }
}

type Listener = (s: Readonly<SalonState>, changed?: keyof SalonState) => void

export class SalonStore {
  private state: SalonState
  private listeners = new Set<Listener>()
  private saveTimer = 0

  constructor() {
    this.state = loadSavedState()
  }

  get(): Readonly<SalonState> {
    return this.state
  }

  set<K extends keyof SalonState>(key: K, value: SalonState[K]): void {
    if (this.state[key] === value) return
    this.state = { ...this.state, [key]: value }
    this.scheduleSave()
    for (const fn of this.listeners) fn(this.state, key)
  }

  reset(): void {
    this.state = getDefaultState()
    persistState(this.state)
    for (const fn of this.listeners) fn(this.state)
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private scheduleSave(): void {
    if (typeof window === 'undefined') return
    window.clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => persistState(this.state), 180)
  }
}
