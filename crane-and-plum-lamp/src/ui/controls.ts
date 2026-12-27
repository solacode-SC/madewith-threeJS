import { CameraViewId, SceneSettings, SceneStore } from '../state'

export interface ControlsCallbacks {
  onToggleSwitch: () => void
  onTogglePlug: () => void
  onSelectView: (view: CameraViewId) => void
  onSavePng: () => void
  onReset: () => void
}

export interface ControlsHandle {
  dismissPlugHint: () => void
  sync: (s: Readonly<SceneSettings>) => void
  dispose: () => void
}

const VIEW_LABELS: Array<{ id: CameraViewId; label: string }> = [
  { id: 'room', label: 'Whole Room' },
  { id: 'lamp', label: 'Lamp' },
  { id: 'shade', label: 'Shade Art' },
  { id: 'socket', label: 'Socket' },
  { id: 'mirror', label: 'Mirror' },
  { id: 'ceiling', label: 'Ceiling' },
]

export function createControlsPanel(
  mountRoot: HTMLElement,
  store: SceneStore,
  cb: ControlsCallbacks
): ControlsHandle {
  // First-load subtle hint ("Drag the plug to unplug")
  const hint = document.createElement('button')
  hint.type = 'button'
  hint.className = 'plug-hint'
  hint.innerHTML = `<span class="plug-hint-dot" aria-hidden="true"></span><span>Drag plug to unplug · Arrow keys / WASD to walk room · L to switch</span>`
  mountRoot.appendChild(hint)

  const dismissPlugHint = () => {
    hint.classList.add('is-hidden')
  }
  hint.addEventListener('click', dismissPlugHint)

  // Collapsible studio panel (starts collapsed on narrow phones so the lamp stays the focus)
  const shell = document.createElement('aside')
  shell.className = 'panel-shell'
  shell.setAttribute('aria-label', 'Lamp and room controls')
  if (window.innerWidth <= 640) {
    shell.classList.add('is-collapsed')
  }

  shell.innerHTML = `
    <div class="panel-header">
      <div class="panel-brand">
        <h1 class="panel-title">Crane &amp; Plum</h1>
        <span class="panel-status">
          <span class="status-dot" data-role="status-dot"></span>
          <span data-role="status-text">Lit</span>
        </span>
      </div>
      <button type="button" class="panel-toggle-btn" data-role="collapse" aria-expanded="${
        window.innerWidth > 640 ? 'true' : 'false'
      }">
        ${window.innerWidth > 640 ? 'Hide' : 'Controls'}
      </button>
    </div>

    <div class="panel-body">
      <div class="control-row">
        <button type="button" class="btn" data-role="switch">
          <span data-role="switch-label">Turn Off</span>
          <span class="kbd">L</span>
        </button>
        <button type="button" class="btn" data-role="plug">
          <span data-role="plug-label">Unplug</span>
          <span class="kbd">P</span>
        </button>
      </div>

      <div class="slider-group">
        <label class="section-label" for="cp-dimmer">
          <span>Dimmer</span>
          <span class="value-readout" data-role="dimmer-val">88%</span>
        </label>
        <input id="cp-dimmer" type="range" min="0" max="100" step="1" data-role="dimmer" />
      </div>

      <div class="slider-group">
        <label class="section-label" for="cp-warmth">
          <span>Warmth</span>
          <span class="value-readout" data-role="warmth-val">2700 K</span>
        </label>
        <input id="cp-warmth" type="range" min="2200" max="4000" step="50" data-role="warmth" />
      </div>

      <div>
        <div class="section-label"><span>Room Light</span></div>
        <div class="control-grid-3">
          <button type="button" class="btn btn-compact" data-role="mode-night">Night</button>
          <button type="button" class="btn btn-compact" data-role="mode-evening">Evening</button>
          <button type="button" class="btn btn-compact" data-role="mode-daylight">Daylight</button>
        </div>
      </div>

      <div>
        <div class="section-label"><span>Camera Views</span></div>
        <div class="control-grid-3" data-role="views"></div>
      </div>

      <div>
        <div class="section-label"><span>Display &amp; Actions</span></div>
        <div class="control-row" style="margin-bottom: 8px;">
          <button type="button" class="btn" data-role="quality">Quality: High</button>
          <button type="button" class="btn" data-role="sound">Sound: On</button>
        </div>
        <div class="control-row">
          <button type="button" class="btn" data-role="save-png">Save PNG</button>
          <button type="button" class="btn" data-role="reset">Reset</button>
        </div>
      </div>
    </div>
  `
  mountRoot.appendChild(shell)

  const q = <T extends HTMLElement>(sel: string) => shell.querySelector(sel) as T
  const collapseBtn = q<HTMLButtonElement>('[data-role="collapse"]')
  const statusDot = q<HTMLElement>('[data-role="status-dot"]')
  const statusText = q<HTMLElement>('[data-role="status-text"]')
  const switchBtn = q<HTMLButtonElement>('[data-role="switch"]')
  const switchLabel = q<HTMLElement>('[data-role="switch-label"]')
  const plugBtn = q<HTMLButtonElement>('[data-role="plug"]')
  const plugLabel = q<HTMLElement>('[data-role="plug-label"]')
  const dimmerInput = q<HTMLInputElement>('[data-role="dimmer"]')
  const dimmerVal = q<HTMLElement>('[data-role="dimmer-val"]')
  const warmthInput = q<HTMLInputElement>('[data-role="warmth"]')
  const warmthVal = q<HTMLElement>('[data-role="warmth-val"]')
  const nightBtn = q<HTMLButtonElement>('[data-role="mode-night"]')
  const eveningBtn = q<HTMLButtonElement>('[data-role="mode-evening"]')
  const daylightBtn = q<HTMLButtonElement>('[data-role="mode-daylight"]')
  const viewsWrap = q<HTMLElement>('[data-role="views"]')
  const qualityBtn = q<HTMLButtonElement>('[data-role="quality"]')
  const soundBtn = q<HTMLButtonElement>('[data-role="sound"]')
  const saveBtn = q<HTMLButtonElement>('[data-role="save-png"]')
  const resetBtn = q<HTMLButtonElement>('[data-role="reset"]')

  const viewButtons = new Map<CameraViewId, HTMLButtonElement>()
  for (const v of VIEW_LABELS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'btn btn-compact'
    b.textContent = v.label
    b.addEventListener('click', () => cb.onSelectView(v.id))
    viewsWrap.appendChild(b)
    viewButtons.set(v.id, b)
  }

  collapseBtn.addEventListener('click', () => {
    const collapsed = shell.classList.toggle('is-collapsed')
    collapseBtn.setAttribute('aria-expanded', String(!collapsed))
    collapseBtn.textContent = collapsed ? 'Controls' : 'Hide'
  })

  switchBtn.addEventListener('click', () => cb.onToggleSwitch())
  plugBtn.addEventListener('click', () => {
    dismissPlugHint()
    cb.onTogglePlug()
  })
  dimmerInput.addEventListener('input', () => {
    store.set('dimmer', Number(dimmerInput.value))
  })
  warmthInput.addEventListener('input', () => {
    store.set('kelvin', Number(warmthInput.value))
  })
  nightBtn.addEventListener('click', () => store.set('roomMode', 'night'))
  eveningBtn.addEventListener('click', () => store.set('roomMode', 'evening'))
  daylightBtn.addEventListener('click', () => store.set('roomMode', 'daylight'))
  qualityBtn.addEventListener('click', () => {
    store.set('quality', store.get().quality === 'high' ? 'low' : 'high')
  })
  soundBtn.addEventListener('click', () => {
    store.set('soundEnabled', !store.get().soundEnabled)
  })
  saveBtn.addEventListener('click', () => cb.onSavePng())
  resetBtn.addEventListener('click', () => cb.onReset())

  const sync = (s: Readonly<SceneSettings>) => {
    const lit = s.isOn && s.isPluggedIn && s.dimmer > 0
    statusDot.className = 'status-dot' + (!s.isPluggedIn ? ' unplugged' : lit ? ' lit' : '')
    statusText.textContent = !s.isPluggedIn ? 'Unplugged' : lit ? 'Lit' : 'Switched Off'

    switchLabel.textContent = s.isOn ? 'Turn Off' : 'Turn On'
    switchBtn.classList.toggle('is-active', s.isOn && s.isPluggedIn)

    plugLabel.textContent = s.isPluggedIn ? 'Unplug' : 'Plug In'
    plugBtn.classList.toggle('is-active', s.isPluggedIn)

    dimmerInput.value = String(Math.round(s.dimmer))
    dimmerVal.textContent = `${Math.round(s.dimmer)}%`

    warmthInput.value = String(Math.round(s.kelvin))
    warmthVal.textContent = `${Math.round(s.kelvin)} K`

    nightBtn.classList.toggle('is-active', s.roomMode === 'night')
    eveningBtn.classList.toggle('is-active', s.roomMode === 'evening')
    daylightBtn.classList.toggle('is-active', s.roomMode === 'daylight')

    for (const [id, btn] of viewButtons) {
      btn.classList.toggle('is-active', s.cameraView === id)
    }

    qualityBtn.textContent = `Quality: ${s.quality === 'high' ? 'High' : 'Low'}`
    soundBtn.textContent = `Sound: ${s.soundEnabled ? 'On' : 'Off'}`
  }

  sync(store.get())

  return {
    dismissPlugHint,
    sync,
    dispose: () => {
      hint.remove()
      shell.remove()
    },
  }
}
