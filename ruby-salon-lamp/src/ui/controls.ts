import { CameraViewId, SalonState, SalonStore } from '../state'

export interface SalonControlsCallbacks {
  onSelectView: (v: CameraViewId) => void
  onSavePng: () => void
  onReset: () => void
}

export interface SalonControlsHandle {
  sync: (s: Readonly<SalonState>) => void
  dismissHint: () => void
  dispose: () => void
}

const VIEWS: Array<{ id: CameraViewId; label: string }> = [
  { id: 'lamp', label: 'Hero Lamp' },
  { id: 'salon', label: 'Whole Salon' },
  { id: 'fireplace', label: 'Fireplace' },
  { id: 'window', label: 'Paris View' },
  { id: 'embroidery', label: 'Embroidery' },
  { id: 'ruby', label: 'Ruby Glass' },
  { id: 'ceiling', label: 'Chandelier' },
  { id: 'socket', label: 'Wall Socket' },
]

export function createSalonControls(
  mount: HTMLElement,
  store: SalonStore,
  cb: SalonControlsCallbacks
): SalonControlsHandle {
  const isClean =
    typeof window !== 'undefined' &&
    (window.location.search.includes('clean=1') || window.location.search.includes('record=1'))

  const hint = document.createElement('button')
  hint.type = 'button'
  hint.className = isClean ? 'hint-pill is-hidden' : 'hint-pill'
  hint.textContent = 'Drag to orbit 360° · WASD/Arrows walk · Click lamp (L), fireplace (F), chandelier (C) or plug (P)'
  mount.appendChild(hint)
  const dismissHint = () => hint.classList.add('is-hidden')
  hint.addEventListener('click', dismissHint)

  const shell = document.createElement('aside')
  shell.className = 'panel-shell is-collapsed'
  if (isClean) shell.style.display = 'none'
  shell.setAttribute('aria-label', 'Ruby Lamp European Salon controls')

  shell.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">Ruby Salon Lamp</h1>
        <div class="panel-sub">Parisian Haussmann Drawing Room</div>
      </div>
      <button type="button" class="panel-toggle" data-r="toggle" aria-expanded="false">Controls</button>
    </div>

    <div class="panel-body">
      <div>
        <div class="sec-label"><span>Ruby Glass Lamp</span><span class="readout" data-r="dim-val">100%</span></div>
        <div class="row-2" style="margin-bottom:6px;">
          <button type="button" class="btn" data-r="lamp-btn">Lamp On (L)</button>
          <button type="button" class="btn" data-r="plug-btn">Plugged In (P)</button>
        </div>
        <input type="range" min="0" max="100" step="1" data-r="dim" aria-label="Lamp dimmer" />
        <div class="sec-label" style="margin-top:4px;"><span>Turn Lamp on Table</span><span class="readout" data-r="yaw-val">0°</span></div>
        <input type="range" min="-180" max="180" step="1" data-r="yaw" aria-label="Rotate lamp" />
      </div>

      <div>
        <div class="sec-label"><span>Paris Daylight</span><span class="readout" data-r="day-val">46%</span></div>
        <input type="range" min="0" max="100" step="1" data-r="day" aria-label="Room daylight" />
        <div class="row-3" style="margin-bottom:6px;">
          <button type="button" class="btn" data-r="mood-night">Midnight</button>
          <button type="button" class="btn" data-r="mood-eve">Evening</button>
          <button type="button" class="btn" data-r="mood-day">Morning</button>
        </div>
        <div class="row-2">
          <button type="button" class="btn" data-r="fire-btn">Fireplace (F)</button>
          <button type="button" class="btn" data-r="chand-btn">Chandelier (C)</button>
        </div>
      </div>

      <div>
        <div class="sec-label"><span>Salon Camera Views</span></div>
        <div class="row-3" data-r="views"></div>
      </div>

      <div>
        <div class="sec-label"><span>Sound &amp; Studio</span><span class="readout" data-r="vol-val">65%</span></div>
        <input type="range" min="0" max="100" step="1" data-r="vol" aria-label="Sound volume" />
        <div class="row-3">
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
  const lampBtn = q<HTMLButtonElement>('lamp-btn')
  const plugBtn = q<HTMLButtonElement>('plug-btn')
  const dimInput = q<HTMLInputElement>('dim')
  const dimVal = q<HTMLElement>('dim-val')
  const yawInput = q<HTMLInputElement>('yaw')
  const yawVal = q<HTMLElement>('yaw-val')
  const dayInput = q<HTMLInputElement>('day')
  const dayVal = q<HTMLElement>('day-val')
  const fireBtn = q<HTMLButtonElement>('fire-btn')
  const chandBtn = q<HTMLButtonElement>('chand-btn')
  const viewsWrap = q<HTMLElement>('views')
  const volInput = q<HTMLInputElement>('vol')
  const volVal = q<HTMLElement>('vol-val')
  const qualityBtn = q<HTMLButtonElement>('quality')

  toggleBtn.addEventListener('click', () => {
    const collapsed = shell.classList.toggle('is-collapsed')
    toggleBtn.setAttribute('aria-expanded', String(!collapsed))
    toggleBtn.textContent = collapsed ? 'Controls' : 'Hide'
  })

  lampBtn.addEventListener('click', () => {
    dismissHint()
    store.set('lampOn', !store.get().lampOn)
  })
  plugBtn.addEventListener('click', () => {
    dismissHint()
    store.set('pluggedIn', !store.get().pluggedIn)
  })
  dimInput.addEventListener('input', () => store.set('dimmer', Number(dimInput.value) / 100))
  yawInput.addEventListener('input', () => store.set('lampYaw', (Number(yawInput.value) * Math.PI) / 180))
  dayInput.addEventListener('input', () => store.set('daylight', Number(dayInput.value) / 100))

  q('mood-night').addEventListener('click', () => store.set('daylight', 0.0))
  q('mood-eve').addEventListener('click', () => store.set('daylight', 0.28))
  q('mood-day').addEventListener('click', () => store.set('daylight', 0.88))

  fireBtn.addEventListener('click', () => store.set('fireplaceOn', !store.get().fireplaceOn))
  chandBtn.addEventListener('click', () => store.set('chandelierOn', !store.get().chandelierOn))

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

  volInput.addEventListener('input', () => store.set('soundVolume', Number(volInput.value) / 100))
  qualityBtn.addEventListener('click', () => store.set('quality', store.get().quality === 'high' ? 'low' : 'high'))
  q('save').addEventListener('click', () => cb.onSavePng())
  q('reset').addEventListener('click', () => cb.onReset())

  return {
    sync: (s) => {
      const powered = s.lampOn && s.pluggedIn
      lampBtn.classList.toggle('is-active', powered)
      lampBtn.textContent = powered ? 'Lamp On (L)' : s.pluggedIn ? 'Lamp Off (L)' : 'Unplugged'
      plugBtn.classList.toggle('is-active', s.pluggedIn)
      plugBtn.textContent = s.pluggedIn ? 'Unplug (P)' : 'Plug In (P)'

      dimInput.value = String(Math.round(s.dimmer * 100))
      dimVal.textContent = `${Math.round(s.dimmer * 100)}%`

      const deg = Math.round((s.lampYaw * 180) / Math.PI)
      yawInput.value = String(deg)
      yawVal.textContent = `${deg}°`

      dayInput.value = String(Math.round(s.daylight * 100))
      dayVal.textContent = `${Math.round(s.daylight * 100)}%`

      fireBtn.classList.toggle('is-active', s.fireplaceOn)
      fireBtn.textContent = s.fireplaceOn ? 'Fire: ON (F)' : 'Fire: Off (F)'
      chandBtn.classList.toggle('is-active', s.chandelierOn)
      chandBtn.textContent = s.chandelierOn ? 'Chandelier ON' : 'Chandelier (C)'

      for (const [id, b] of viewBtns) {
        b.classList.toggle('is-active', s.cameraView === id)
      }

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
