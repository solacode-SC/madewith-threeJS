import type { CameraPreset, LampSettings, LampStore, QualityLevel, RoomMode } from '../state'

export interface ControlsCallbacks {
  onToggleSwitch: () => void
  onTogglePlug: () => void
  onSelectPreset: (preset: CameraPreset) => void
  onSavePng: () => void
  onReset: () => void
}

export interface ControlsHandle {
  showToast: (message: string) => void
  dispose: () => void
}

export function createControlsUI(
  root: HTMLElement,
  store: LampStore,
  callbacks: ControlsCallbacks
): ControlsHandle {
  const shell = document.createElement('aside')
  shell.className = 'controls-shell'
  shell.setAttribute('aria-label', 'Lamp controls')

  // Start collapsed on small mobile screens so the lamp fills the frame immediately
  let collapsed = window.innerWidth <= 720
  if (collapsed) shell.classList.add('is-collapsed')

  const toggleBtn = document.createElement('button')
  toggleBtn.type = 'button'
  toggleBtn.className = 'controls-toggle-btn'
  toggleBtn.setAttribute('aria-expanded', String(!collapsed))
  toggleBtn.textContent = collapsed ? 'Controls' : 'Hide Controls'
  toggleBtn.addEventListener('click', () => {
    collapsed = !collapsed
    shell.classList.toggle('is-collapsed', collapsed)
    toggleBtn.setAttribute('aria-expanded', String(!collapsed))
    toggleBtn.textContent = collapsed ? 'Controls' : 'Hide Controls'
  })

  const panel = document.createElement('div')
  panel.className = 'controls-panel'

  // --- SECTION 1: LIGHT ---
  const lightSec = document.createElement('div')
  lightSec.className = 'control-section'
  lightSec.innerHTML = `<div class="section-heading">Lamp Light</div>`

  const powerRow = document.createElement('div')
  powerRow.className = 'btn-grid'

  const powerBtn = document.createElement('button')
  powerBtn.type = 'button'
  powerBtn.className = 'ctrl-btn'
  powerBtn.setAttribute('aria-keyshortcuts', 'L')
  powerBtn.addEventListener('click', () => callbacks.onToggleSwitch())

  const plugBtn = document.createElement('button')
  plugBtn.type = 'button'
  plugBtn.className = 'ctrl-btn'
  plugBtn.setAttribute('aria-keyshortcuts', 'P')
  plugBtn.addEventListener('click', () => callbacks.onTogglePlug())

  powerRow.append(powerBtn, plugBtn)
  lightSec.appendChild(powerRow)

  // Dimmer 0..100%
  const dimmerWrap = document.createElement('div')
  const dimmerLabel = document.createElement('label')
  dimmerLabel.className = 'slider-label'
  dimmerLabel.htmlFor = 'ctrl-dimmer'
  const dimmerVal = document.createElement('span')
  dimmerVal.className = 'slider-val'
  dimmerLabel.innerHTML = '<span>Dimmer</span>'
  dimmerLabel.appendChild(dimmerVal)
  const dimmerInput = document.createElement('input')
  dimmerInput.id = 'ctrl-dimmer'
  dimmerInput.type = 'range'
  dimmerInput.min = '0'
  dimmerInput.max = '100'
  dimmerInput.step = '1'
  dimmerInput.addEventListener('input', () => {
    store.set('dimmer', Number(dimmerInput.value))
  })
  dimmerWrap.append(dimmerLabel, dimmerInput)
  lightSec.appendChild(dimmerWrap)

  // Warmth 2200..4000 K
  const kelvinWrap = document.createElement('div')
  const kelvinLabel = document.createElement('label')
  kelvinLabel.className = 'slider-label'
  kelvinLabel.htmlFor = 'ctrl-kelvin'
  const kelvinVal = document.createElement('span')
  kelvinVal.className = 'slider-val'
  kelvinLabel.innerHTML = '<span>Warmth</span>'
  kelvinLabel.appendChild(kelvinVal)
  const kelvinInput = document.createElement('input')
  kelvinInput.id = 'ctrl-kelvin'
  kelvinInput.type = 'range'
  kelvinInput.min = '2200'
  kelvinInput.max = '4000'
  kelvinInput.step = '50'
  kelvinInput.addEventListener('input', () => {
    store.set('kelvin', Number(kelvinInput.value))
  })
  kelvinWrap.append(kelvinLabel, kelvinInput)
  lightSec.appendChild(kelvinWrap)

  // --- SECTION 2: ATMOSPHERE ---
  const atmoSec = document.createElement('div')
  atmoSec.className = 'control-section'
  atmoSec.innerHTML = `<div class="section-heading">Room &amp; Breeze</div>`

  const roomGrid = document.createElement('div')
  roomGrid.className = 'btn-grid'
  roomGrid.style.gridTemplateColumns = 'repeat(3, 1fr)'
  const roomBtns: Record<RoomMode, HTMLButtonElement> = {
    night: document.createElement('button'),
    evening: document.createElement('button'),
    daylight: document.createElement('button'),
  }
  for (const [mode, label] of [
    ['night', 'Night'],
    ['evening', 'Evening'],
    ['daylight', 'Daylight'],
  ] as const) {
    const btn = roomBtns[mode]
    btn.type = 'button'
    btn.className = 'ctrl-btn'
    btn.textContent = label
    btn.addEventListener('click', () => store.set('roomMode', mode))
    roomGrid.appendChild(btn)
  }
  atmoSec.appendChild(roomGrid)

  const breezeWrap = document.createElement('div')
  const breezeLabel = document.createElement('label')
  breezeLabel.className = 'slider-label'
  breezeLabel.htmlFor = 'ctrl-breeze'
  const breezeVal = document.createElement('span')
  breezeVal.className = 'slider-val'
  breezeLabel.innerHTML = '<span>Breeze</span>'
  breezeLabel.appendChild(breezeVal)
  const breezeInput = document.createElement('input')
  breezeInput.id = 'ctrl-breeze'
  breezeInput.type = 'range'
  breezeInput.min = '0'
  breezeInput.max = '100'
  breezeInput.step = '1'
  breezeInput.addEventListener('input', () => {
    store.set('breeze', Number(breezeInput.value) / 100)
  })
  breezeWrap.append(breezeLabel, breezeInput)
  atmoSec.appendChild(breezeWrap)

  // --- SECTION 3: CAMERA PRESETS ---
  const camSec = document.createElement('div')
  camSec.className = 'control-section'
  camSec.innerHTML = `<div class="section-heading">Camera View</div>`

  const camGrid = document.createElement('div')
  camGrid.className = 'btn-grid'
  const presetDefs: Array<[CameraPreset, string]> = [
    ['whole', 'Whole Lamp'],
    ['room', 'Whole Room'],
    ['fringe', 'Fringe'],
    ['embroidery', 'Embroidery'],
    ['top', 'Top View'],
    ['socket', 'Wall Socket'],
    ['mirror', 'Wall Mirror'],
  ]
  const camBtns = {} as Record<CameraPreset, HTMLButtonElement>
  for (const [id, label] of presetDefs) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'ctrl-btn'
    if (id === 'mirror') btn.style.gridColumn = 'span 2'
    btn.textContent = label
    btn.addEventListener('click', () => {
      store.set('cameraPreset', id)
      callbacks.onSelectPreset(id)
    })
    camBtns[id] = btn
    camGrid.appendChild(btn)
  }
  camSec.appendChild(camGrid)

  // --- SECTION 4: INSPECT & TOOLS ---
  const toolSec = document.createElement('div')
  toolSec.className = 'control-section'
  toolSec.innerHTML = `<div class="section-heading">Inspect &amp; Studio</div>`

  const toolGrid = document.createElement('div')
  toolGrid.className = 'btn-grid'

  const explodeBtn = document.createElement('button')
  explodeBtn.type = 'button'
  explodeBtn.className = 'ctrl-btn'
  explodeBtn.textContent = 'Exploded View'
  explodeBtn.addEventListener('click', () => {
    store.set('exploded', !store.get().exploded)
  })

  const qualityBtn = document.createElement('button')
  qualityBtn.type = 'button'
  qualityBtn.className = 'ctrl-btn'
  qualityBtn.addEventListener('click', () => {
    const next: QualityLevel = store.get().quality === 'high' ? 'low' : 'high'
    store.set('quality', next)
  })

  const soundBtn = document.createElement('button')
  soundBtn.type = 'button'
  soundBtn.className = 'ctrl-btn'
  soundBtn.addEventListener('click', () => {
    store.set('soundEnabled', !store.get().soundEnabled)
  })

  const savePngBtn = document.createElement('button')
  savePngBtn.type = 'button'
  savePngBtn.className = 'ctrl-btn'
  savePngBtn.textContent = 'Save Image'
  savePngBtn.addEventListener('click', () => callbacks.onSavePng())

  const resetBtn = document.createElement('button')
  resetBtn.type = 'button'
  resetBtn.className = 'ctrl-btn'
  resetBtn.style.gridColumn = 'span 2'
  resetBtn.textContent = 'Reset Lamp & View'
  resetBtn.addEventListener('click', () => callbacks.onReset())

  toolGrid.append(explodeBtn, qualityBtn, soundBtn, savePngBtn, resetBtn)
  toolSec.appendChild(toolGrid)

  panel.append(lightSec, atmoSec, camSec, toolSec)
  shell.append(toggleBtn, panel)
  root.appendChild(shell)

  // Toast feedback element
  const toast = document.createElement('div')
  toast.className = 'status-toast'
  toast.setAttribute('role', 'status')
  toast.setAttribute('aria-live', 'polite')
  root.appendChild(toast)

  let toastTimer = 0
  const showToast = (message: string) => {
    toast.textContent = message
    toast.classList.add('visible')
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('visible')
    }, 2800)
  }

  const syncUI = (s: Readonly<LampSettings>) => {
    const lit = s.isOn && s.isPluggedIn
    powerBtn.className = `ctrl-btn ${lit ? 'power-on' : 'power-off'}`
    powerBtn.innerHTML = `<span class="power-dot"></span><span>${s.isOn ? 'On (L)' : 'Off (L)'}</span>`

    plugBtn.className = `ctrl-btn ${s.isPluggedIn ? 'active' : ''}`
    plugBtn.textContent = s.isPluggedIn ? 'Unplug (P)' : 'Plug in (P)'

    dimmerInput.value = String(Math.round(s.dimmer))
    dimmerVal.textContent = `${Math.round(s.dimmer)}%`

    kelvinInput.value = String(Math.round(s.kelvin))
    kelvinVal.textContent = `${Math.round(s.kelvin)} K`

    breezeInput.value = String(Math.round(s.breeze * 100))
    breezeVal.textContent = `${Math.round(s.breeze * 100)}%`

    roomBtns.night.classList.toggle('active', s.roomMode === 'night')
    roomBtns.evening.classList.toggle('active', s.roomMode === 'evening')
    roomBtns.daylight.classList.toggle('active', s.roomMode === 'daylight')

    for (const [id] of presetDefs) {
      camBtns[id].classList.toggle('active', s.cameraPreset === id)
    }

    explodeBtn.classList.toggle('active', s.exploded)
    explodeBtn.textContent = s.exploded ? 'Reassemble' : 'Exploded View'

    qualityBtn.classList.toggle('active', s.quality === 'high')
    qualityBtn.textContent = s.quality === 'high' ? 'Quality: High' : 'Quality: Low'

    soundBtn.classList.toggle('active', s.soundEnabled)
    soundBtn.textContent = s.soundEnabled ? 'Sound: On' : 'Sound: Off'
  }

  syncUI(store.get())
  const unsub = store.subscribe((s) => syncUI(s))

  return {
    showToast,
    dispose: () => {
      unsub()
      window.clearTimeout(toastTimer)
      shell.remove()
      toast.remove()
    },
  }
}
