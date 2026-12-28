import * as THREE from 'three'
import layoutData from './data/layout.json'

export type LightMood = 'day' | 'evening' | 'night'
export type CameraViewId = 'photo' | 'room' | 'stove' | 'sink' | 'upper' | 'undersink' | 'drawers' | 'artwork'
export type QualityTier = 'high' | 'low'

export interface SavedItemState {
  id: string
  kind: string
  zoneId: string
  x: number
  y: number
  z: number
  rotY: number
  fillLevel?: number
  wetSoil?: number
  removed?: boolean
}

export interface KitchenState {
  lightMood: LightMood
  pendantLight: boolean
  underCabinetLight: boolean
  burnerLeft: boolean
  burnerRight: boolean
  tapFlow: number // 0..1
  waterTemp: number // 0 (cold) .. 1 (hot)
  stopperIn: boolean
  coldValveOpen: boolean
  hotValveOpen: boolean
  soundVolume: number // 0..1
  quality: QualityTier
  cameraView: CameraViewId
  openAmounts: Record<string, number> // 0..1 per door/drawer id
  items: SavedItemState[]
}

export const LAYOUT = layoutData

export const PALETTE = {
  wall: '#ABC5C4',
  blue: '#99BFBF',
  pink: '#D3A19A',
  basePink: '#D8A296',
  mustard: '#E0A94F',
  paleYellow: '#ECC385',
  butterYellow: '#F0D58C',
  chalkWhite: '#E9E4DA',
  creamGround: '#EFE9DD',
  stone: '#A59485',
  wood: '#D28E4C',
  board: '#C98F63',
  terracotta: '#A3664A',
  floor: '#4C382D',
  brass: '#9A7440',
} as const

/**
 * Perspective projection correction from layout.json reference plane (z = 0.55)
 * to any plane at depth z so the home camera aligns seamlessly with the reference photo.
 */
export function projectCoordToDepth(xRef: number, yRef: number, targetZ: number): [number, number] {
  const D = LAYOUT.camera.position[2] // 5.3
  const camY = LAYOUT.camera.position[1] // 1.25
  const s = (D - targetZ) / (D - LAYOUT.referencePlaneZ)
  return [xRef * s, camY + (yRef - camY) * s]
}

const STORAGE_KEY = 'painted-floral-kitchen-v2'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getDefaultOpenAmounts(): Record<string, number> {
  const map: Record<string, number> = {}
  for (const el of LAYOUT.elements) {
    map[el.id] = 0
  }
  return map
}

export function getDefaultState(): KitchenState {
  const isPhone = typeof window !== 'undefined' && window.innerWidth <= 560
  return {
    lightMood: 'day',
    pendantLight: false,
    underCabinetLight: false,
    burnerLeft: false,
    burnerRight: false,
    tapFlow: 0,
    waterTemp: 0.35,
    stopperIn: false,
    coldValveOpen: true,
    hotValveOpen: true,
    soundVolume: 0.7,
    quality: isPhone ? 'low' : 'high',
    cameraView: 'photo',
    openAmounts: getDefaultOpenAmounts(),
    items: [],
  }
}

export function loadSavedState(): KitchenState {
  const d = getDefaultState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return d
    const p = JSON.parse(raw) as Partial<KitchenState>
    const validViews: CameraViewId[] = ['photo', 'room', 'stove', 'sink', 'upper', 'undersink', 'drawers', 'artwork']
    const openAmounts = getDefaultOpenAmounts()
    if (p.openAmounts && typeof p.openAmounts === 'object') {
      for (const k of Object.keys(openAmounts)) {
        const v = (p.openAmounts as Record<string, unknown>)[k]
        if (typeof v === 'number' && Number.isFinite(v)) {
          openAmounts[k] = THREE.MathUtils.clamp(v, 0, 1)
        }
      }
    }
    return {
      lightMood: p.lightMood === 'evening' || p.lightMood === 'night' ? p.lightMood : 'day',
      pendantLight: typeof p.pendantLight === 'boolean' ? p.pendantLight : d.pendantLight,
      underCabinetLight: typeof p.underCabinetLight === 'boolean' ? p.underCabinetLight : d.underCabinetLight,
      burnerLeft: typeof p.burnerLeft === 'boolean' ? p.burnerLeft : d.burnerLeft,
      burnerRight: typeof p.burnerRight === 'boolean' ? p.burnerRight : d.burnerRight,
      tapFlow: typeof p.tapFlow === 'number' && Number.isFinite(p.tapFlow) ? THREE.MathUtils.clamp(p.tapFlow, 0, 1) : 0,
      waterTemp:
        typeof p.waterTemp === 'number' && Number.isFinite(p.waterTemp)
          ? THREE.MathUtils.clamp(p.waterTemp, 0, 1)
          : d.waterTemp,
      stopperIn: typeof p.stopperIn === 'boolean' ? p.stopperIn : false,
      coldValveOpen: typeof p.coldValveOpen === 'boolean' ? p.coldValveOpen : true,
      hotValveOpen: typeof p.hotValveOpen === 'boolean' ? p.hotValveOpen : true,
      soundVolume:
        typeof p.soundVolume === 'number' && Number.isFinite(p.soundVolume)
          ? THREE.MathUtils.clamp(p.soundVolume, 0, 1)
          : d.soundVolume,
      quality: p.quality === 'low' || p.quality === 'high' ? p.quality : d.quality,
      cameraView:
        typeof p.cameraView === 'string' && validViews.includes(p.cameraView as CameraViewId)
          ? (p.cameraView as CameraViewId)
          : 'photo',
      openAmounts,
      items: Array.isArray(p.items) ? (p.items as SavedItemState[]) : [],
    }
  } catch {
    return d
  }
}

export function persistState(state: KitchenState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore private-mode / quota errors
  }
}

type Listener = (s: Readonly<KitchenState>, changed?: keyof KitchenState) => void

export class KitchenStore {
  private state: KitchenState
  private listeners = new Set<Listener>()
  private saveTimer = 0

  constructor() {
    this.state = loadSavedState()
  }

  get(): Readonly<KitchenState> {
    return this.state
  }

  set<K extends keyof KitchenState>(key: K, value: KitchenState[K]): void {
    if (this.state[key] === value) return
    this.state = { ...this.state, [key]: value }
    this.scheduleSave()
    for (const fn of this.listeners) fn(this.state, key)
  }

  setOpenAmount(id: string, amount: number): void {
    const clamped = THREE.MathUtils.clamp(amount, 0, 1)
    if (Math.abs((this.state.openAmounts[id] ?? 0) - clamped) < 1e-4) return
    this.state = {
      ...this.state,
      openAmounts: { ...this.state.openAmounts, [id]: clamped },
    }
    this.scheduleSave()
    for (const fn of this.listeners) fn(this.state, 'openAmounts')
  }

  setItems(items: SavedItemState[]): void {
    this.state = { ...this.state, items }
    this.scheduleSave()
    for (const fn of this.listeners) fn(this.state, 'items')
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
