import { CameraViewId, KitchenState, KitchenStore } from '../state'

export interface KitchenControlsCallbacks {
  onOpenAll: () => void
  onCloseAll: () => void
  onToggleWater: () => void
  onSelectView: (v: CameraViewId) => void
  onAddExtraItem: (kind: string) => void
  onRemoveSelected: () => void
  onRotateSelected: (dir: number) => void
  onPourSelected: () => void
  onUndo: () => void
  onRedo: () => void
  onSavePng: () => void
  onReset: () => void
}

export interface KitchenControlsHandle {
  sync: (
    s: Readonly<KitchenState>,
    selectedLabel: string | null,
    canUndo: boolean,
    canRedo: boolean,
    canPour?: boolean,
    stoveReadout?: string
  ) => void
  dismissHint: () => void
  dispose: () => void
}

const VIEWS: Array<{ id: CameraViewId; label: string }> = [
  { id: 'photo', label: 'Hero' },
  { id: 'room', label: 'Room' },
  { id: 'stove', label: 'Stove' },
  { id: 'sink', label: 'Sink' },
  { id: 'upper', label: 'Upper' },
  { id: 'undersink', label: 'Under Sink' },
  { id: 'drawers', label: 'Drawers' },
  { id: 'artwork', label: 'Artwork' },
]

const EXTRA_ITEMS: Array<{ kind: string; label: string }> = [
  { kind: 'copperSaucepan', label: '+ Saucepan' },
  { kind: 'cookingPot', label: '+ Stockpot' },
  { kind: 'littleDish', label: '+ Little Dish' },
  { kind: 'woodenSpoon', label: '+ Wood Spoon' },
  { kind: 'plate', label: '+ Plate' },
  { kind: 'mug', label: '+ Mug' },
]

export function createKitchenControls(
  mount: HTMLElement,
  store: KitchenStore,
  cb: KitchenControlsCallbacks
): KitchenControlsHandle {
  const isCleanCapture =
    typeof window !== 'undefined' &&
    (window.location.search.includes('clean=1') || window.location.search.includes('record=1'))
  const hint = document.createElement('button')
  hint.type = 'button'
  hint.className = isCleanCapture ? 'hint-pill is-hidden' : 'hint-pill'
  hint.textContent = 'Drag to look 360° · WASD/Arrows walk · Q/E turn · Click stove (1/2) to boil · T tap · L lamp'
  mount.appendChild(hint)
  const dismissHint = () => hint.classList.add('is-hidden')
  hint.addEventListener('click', dismissHint)

  const shell = document.createElement('aside')
  shell.className = 'panel-shell is-collapsed'
  if (isCleanCapture) shell.style.display = 'none'
  shell.setAttribute('aria-label', 'Painted floral kitchen controls')

  shell.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">Painted Floral Kitchen</h1>
        <div class="panel-sub" data-r="sel">Click any door, tap or prop</div>
      </div>
      <button type="button" class="panel-toggle" data-r="toggle" aria-expanded="false">
        Controls
      </button>
    </div>

    <div class="panel-body">
      <div>
        <div class="sec-label"><span>Doors &amp; Drawers</span></div>
        <div class="row-2">
          <button type="button" class="btn" data-r="open-all">Open All</button>
          <button type="button" class="btn" data-r="close-all">Close All</button>
        </div>
      </div>

      <div>
        <div class="sec-label"><span>Cooking Stove &amp; Fire</span><span class="readout" data-r="stove-val">Off · 20°C</span></div>
        <div class="row-2">
          <button type="button" class="btn" data-r="burner-l">Left Fire (1)</button>
          <button type="button" class="btn" data-r="burner-r">Right Fire (2)</button>
        </div>
      </div>

      <div>
        <div class="sec-label"><span>Tap &amp; Sink Water</span><span class="readout" data-r="flow-val">0%</span></div>
        <input type="range" min="0" max="100" step="1" data-r="flow" aria-label="Tap water flow" />
        <div class="sec-label" style="margin-top:4px;"><span>Cold ↔ Hot</span><span class="readout" data-r="temp-val">Cool</span></div>
        <input type="range" min="0" max="100" step="1" data-r="temp" aria-label="Water temperature" />
        <div class="row-3" style="margin-top:4px;">
          <button type="button" class="btn" data-r="water-toggle">Water (T)</button>
          <button type="button" class="btn" data-r="stopper">Stopper</button>
          <button type="button" class="btn" data-r="valves">Valves</button>
        </div>
      </div>

      <div>
        <div class="sec-label"><span>Move &amp; Add Items</span></div>
        <div class="row-3" style="margin-bottom:6px;">
          <button type="button" class="btn" data-r="rot-l">Rot Q</button>
          <button type="button" class="btn" data-r="rot-r">Rot E</button>
          <button type="button" class="btn" data-r="pour">Pour F</button>
        </div>
        <div class="row-3" style="margin-bottom:6px;">
          <button type="button" class="btn" data-r="undo">Undo</button>
          <button type="button" class="btn" data-r="redo">Redo</button>
          <button type="button" class="btn btn-danger" data-r="remove">Bin</button>
        </div>
        <div class="row-3" data-r="extras"></div>
      </div>

      <div>
        <div class="sec-label"><span>Camera Views</span></div>
        <div class="row-3" data-r="views"></div>
      </div>

      <div>
        <div class="sec-label"><span>Lighting &amp; Studio</span></div>
        <div class="row-3" style="margin-bottom:6px;">
          <button type="button" class="btn" data-r="day">Day</button>
          <button type="button" class="btn" data-r="evening">Evening</button>
          <button type="button" class="btn" data-r="night">Night</button>
        </div>
        <div class="row-2" style="margin-bottom:6px;">
          <button type="button" class="btn" data-r="pendant">Pendant (L)</button>
          <button type="button" class="btn" data-r="underlight">Under Bar (U)</button>
        </div>
        <div class="sec-label"><span>Sound Volume</span><span class="readout" data-r="vol-val">70%</span></div>
        <input type="range" min="0" max="100" step="1" data-r="vol" aria-label="Sound volume" />
        <div class="row-3" style="margin-top:4px;">
          <button type="button" class="btn" data-r="quality">High</button>
          <button type="button" class="btn" data-r="save">Save PNG</button>
          <button type="button" class="btn" data-r="reset">Reset</button>
        </div>
      </div>
    </div>
  `
  mount.appendChild(shell)

  const q = <T extends HTMLElement>(r: string) => shell.querySelector(`[data-r="${r}"]`) as T
  const toggleBtn = q<HTMLButtonElement>('toggle')
  const selEl = q<HTMLElement>('sel')
  const stoveVal = q<HTMLElement>('stove-val')
  const burnerLBtn = q<HTMLButtonElement>('burner-l')
  const burnerRBtn = q<HTMLButtonElement>('burner-r')
  const flowInput = q<HTMLInputElement>('flow')
  const flowVal = q<HTMLElement>('flow-val')
  const tempInput = q<HTMLInputElement>('temp')
  const tempVal = q<HTMLElement>('temp-val')
  const waterToggleBtn = q<HTMLButtonElement>('water-toggle')
  const stopperBtn = q<HTMLButtonElement>('stopper')
  const valvesBtn = q<HTMLButtonElement>('valves')
  const rotLBtn = q<HTMLButtonElement>('rot-l')
  const rotRBtn = q<HTMLButtonElement>('rot-r')
  const pourBtn = q<HTMLButtonElement>('pour')
  const removeBtn = q<HTMLButtonElement>('remove')
  const undoBtn = q<HTMLButtonElement>('undo')
  const redoBtn = q<HTMLButtonElement>('redo')
  const extrasWrap = q<HTMLElement>('extras')
  const viewsWrap = q<HTMLElement>('views')
  const dayBtn = q<HTMLButtonElement>('day')
  const eveBtn = q<HTMLButtonElement>('evening')
  const nightBtn = q<HTMLButtonElement>('night')
  const pendantBtn = q<HTMLButtonElement>('pendant')
  const underBtn = q<HTMLButtonElement>('underlight')
  const volInput = q<HTMLInputElement>('vol')
  const volVal = q<HTMLElement>('vol-val')
  const qualityBtn = q<HTMLButtonElement>('quality')

  toggleBtn.addEventListener('click', () => {
    const collapsed = shell.classList.toggle('is-collapsed')
    toggleBtn.setAttribute('aria-expanded', String(!collapsed))
    toggleBtn.textContent = collapsed ? 'Controls' : 'Hide'
  })

  q('open-all').addEventListener('click', () => {
    dismissHint()
    cb.onOpenAll()
  })
  q('close-all').addEventListener('click', () => cb.onCloseAll())

  burnerLBtn.addEventListener('click', () => {
    dismissHint()
    store.set('burnerLeft', !store.get().burnerLeft)
  })
  burnerRBtn.addEventListener('click', () => {
    dismissHint()
    store.set('burnerRight', !store.get().burnerRight)
  })

  flowInput.addEventListener('input', () => {
    dismissHint()
    store.set('tapFlow', Number(flowInput.value) / 100)
  })
  tempInput.addEventListener('input', () => {
    store.set('waterTemp', Number(tempInput.value) / 100)
  })
  waterToggleBtn.addEventListener('click', () => {
    dismissHint()
    cb.onToggleWater()
  })
  stopperBtn.addEventListener('click', () => store.set('stopperIn', !store.get().stopperIn))
  valvesBtn.addEventListener('click', () => {
    const open = !(store.get().coldValveOpen && store.get().hotValveOpen)
    store.set('coldValveOpen', open)
    store.set('hotValveOpen', open)
  })

  rotLBtn.addEventListener('click', () => cb.onRotateSelected(-Math.PI / 8))
  rotRBtn.addEventListener('click', () => cb.onRotateSelected(Math.PI / 8))
  pourBtn.addEventListener('click', () => cb.onPourSelected())
  removeBtn.addEventListener('click', () => cb.onRemoveSelected())
  undoBtn.addEventListener('click', () => cb.onUndo())
  redoBtn.addEventListener('click', () => cb.onRedo())

  for (const ex of EXTRA_ITEMS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'btn'
    b.textContent = ex.label
    b.addEventListener('click', () => {
      dismissHint()
      cb.onAddExtraItem(ex.kind)
    })
    extrasWrap.appendChild(b)
  }

  const viewBtns = new Map<CameraViewId, HTMLButtonElement>()
  for (const v of VIEWS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'btn'
    b.textContent = v.label
    b.addEventListener('click', () => cb.onSelectView(v.id))
    viewsWrap.appendChild(b)
    viewBtns.set(v.id, b)
  }

  dayBtn.addEventListener('click', () => {
    store.set('lightMood', 'day')
    store.set('pendantLight', false)
    store.set('underCabinetLight', false)
  })
  eveBtn.addEventListener('click', () => {
    store.set('lightMood', 'evening')
    store.set('pendantLight', true)
    store.set('underCabinetLight', true)
  })
  nightBtn.addEventListener('click', () => {
    store.set('lightMood', 'night')
    store.set('pendantLight', true)
    store.set('underCabinetLight', true)
  })
  pendantBtn.addEventListener('click', () => store.set('pendantLight', !store.get().pendantLight))
  underBtn.addEventListener('click', () => store.set('underCabinetLight', !store.get().underCabinetLight))
  volInput.addEventListener('input', () => store.set('soundVolume', Number(volInput.value) / 100))
  qualityBtn.addEventListener('click', () => {
    store.set('quality', store.get().quality === 'high' ? 'low' : 'high')
  })
  q('save').addEventListener('click', () => cb.onSavePng())
  q('reset').addEventListener('click', () => cb.onReset())

  return {
    sync: (s, selectedLabel, canUndo, canRedo, canPour = false, stoveReadout = 'Off · 20°C') => {
      selEl.textContent = selectedLabel ? `Selected: ${selectedLabel}` : 'Click any door, stove, tap or prop'
      burnerLBtn.classList.toggle('is-active', s.burnerLeft)
      burnerRBtn.classList.toggle('is-active', s.burnerRight)
      burnerLBtn.textContent = s.burnerLeft ? 'Left Fire: ON' : 'Left Fire (1)'
      burnerRBtn.textContent = s.burnerRight ? 'Right Fire: ON' : 'Right Fire (2)'
      stoveVal.textContent = stoveReadout
      flowInput.value = String(Math.round(s.tapFlow * 100))
      const noCold = !s.coldValveOpen && s.waterTemp < 0.05
      const noHot = !s.hotValveOpen && s.waterTemp > 0.95
      const bothClosed = !s.coldValveOpen && !s.hotValveOpen
      flowVal.textContent = bothClosed
        ? 'Valves Off'
        : noHot
          ? 'Hot Shut'
          : noCold
            ? 'Cold Shut'
            : `${Math.round(s.tapFlow * 100)}%`
      tempInput.value = String(Math.round(s.waterTemp * 100))
      tempVal.textContent = s.waterTemp > 0.6 ? 'Hot' : s.waterTemp > 0.35 ? 'Warm' : 'Cold'

      waterToggleBtn.classList.toggle('is-active', s.tapFlow > 0.01)
      stopperBtn.classList.toggle('is-active', s.stopperIn)
      stopperBtn.textContent = s.stopperIn ? 'Stopper In' : 'Stopper Out'

      const valvesOpen = s.coldValveOpen || s.hotValveOpen
      valvesBtn.classList.toggle('is-active', valvesOpen)
      valvesBtn.textContent = valvesOpen ? 'Valves On' : 'Valves Off'

      const hasSel = selectedLabel !== null
      rotLBtn.disabled = !hasSel
      rotRBtn.disabled = !hasSel
      pourBtn.disabled = !canPour
      removeBtn.disabled = !hasSel
      undoBtn.disabled = !canUndo
      redoBtn.disabled = !canRedo

      for (const [id, b] of viewBtns) {
        b.classList.toggle('is-active', s.cameraView === id)
      }
      dayBtn.classList.toggle('is-active', s.lightMood === 'day')
      eveBtn.classList.toggle('is-active', s.lightMood === 'evening')
      nightBtn.classList.toggle('is-active', s.lightMood === 'night')
      pendantBtn.classList.toggle('is-active', s.pendantLight)
      underBtn.classList.toggle('is-active', s.underCabinetLight)

      volInput.value = String(Math.round(s.soundVolume * 100))
      volVal.textContent = `${Math.round(s.soundVolume * 100)}%`
      qualityBtn.textContent = s.quality === 'high' ? 'High' : 'Low'
    },
    dismissHint,
    dispose: () => {
      hint.remove()
      shell.remove()
    },
  }
}
