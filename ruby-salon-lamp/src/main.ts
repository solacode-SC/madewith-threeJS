import './ui/styles.css'
import * as THREE from 'three'
import { SalonAudio } from './audio'
import { createRubyGlassLamp } from './lamp/rubyLamp'
import { createEuropeanRoom } from './scene/europeanRoom'
import { CONSOLE_TOP_Y, CONSOLE_Z, createSalonFurniture } from './scene/furniture'
import { createSalonScene } from './scene/salonScene'
import { SalonStore, prefersReducedMotion } from './state'
import { generateSalonTextures } from './textures/salonTextures'
import { createSalonControls } from './ui/controls'

function hasWebGL2(): boolean {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app')!
  if (!hasWebGL2()) {
    app.innerHTML = `<div class="loading-screen"><div class="loading-title">WebGL2 Required</div><div class="loading-step">Please enable WebGL2 to view the Parisian Ruby Glass Lamp Salon.</div></div>`
    return
  }

  const loading = document.createElement('div')
  loading.className = 'loading-screen'
  loading.innerHTML = `
    <div class="loading-title">Ruby Glass Lamp — Parisian Salon</div>
    <div class="loading-step">Crafting swirled ruby glass, embroidered sage silk &amp; Haussmann boiserie…</div>
  `
  app.appendChild(loading)

  const viewport = document.createElement('div')
  viewport.id = 'viewport'
  app.appendChild(viewport)

  await new Promise<void>((r) => requestAnimationFrame(() => r()))

  const t0 = performance.now()
  const store = new SalonStore()
  const audio = new SalonAudio()
  audio.setVolume(store.get().soundVolume)

  const salonTex = generateSalonTextures()
  const urlParams = new URLSearchParams(window.location.search)
  const isRecordMode = urlParams.has('record')
  const urlView = urlParams.get('view')
  const validViews = new Set(['lamp', 'salon', 'fireplace', 'window', 'embroidery', 'ruby', 'ceiling', 'socket'])
  if (urlView && validViews.has(urlView)) {
    store.set('cameraView', urlView as 'lamp')
  }
  if (isRecordMode) {
    store.reset()
    store.set('quality', 'high')
    store.set('soundVolume', 0)
  }
  const salonScene = createSalonScene(viewport, store.get().quality, store.get().cameraView)
  ;(window as unknown as { __setSalonView?: (v: string) => void; __setCamera?: (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => void }).__setSalonView = (v: string) => {
    if (validViews.has(v)) {
      store.set('cameraView', v as 'lamp')
      salonScene.goToView(v as 'lamp', true)
      salonScene.update(0)
      salonScene.render()
    }
  }
  ;(window as unknown as { __setCamera?: (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => void }).__setCamera = (px, py, pz, tx, ty, tz) => {
    salonScene.cancelGlide()
    salonScene.camera.position.set(px, py, pz)
    salonScene.controls.target.set(tx, ty, tz)
    salonScene.controls.update()
    salonScene.render()
  }

  // Hero Ruby Glass Table Lamp positioned center-stage on the Louis XVI marble console table!
  const rubyLamp = createRubyGlassLamp(
    CONSOLE_TOP_Y,
    0,
    CONSOLE_Z,
    salonScene.renderer.capabilities.getMaxAnisotropy()
  )
  salonScene.scene.add(rubyLamp.group)

  // Grand Parisian Haussmann Salon (chevron parquet, Aubusson rug, French balcony windows, fireplace, Reflector mirror, chandelier)
  const room = createEuropeanRoom(salonTex, store.get().quality, rubyLamp.glowUniform)
  salonScene.scene.add(room.group)

  // Curated European Furniture & Salon Tabletop Styling
  const furniture = createSalonFurniture(salonTex)
  salonScene.scene.add(furniture.group)

  const controlsUI = createSalonControls(app, store, {
    onSelectView: (v) => {
      store.set('cameraView', v)
      salonScene.goToView(v)
    },
    onSavePng: () => {
      const a = document.createElement('a')
      a.href = salonScene.capturePng()
      a.download = `ruby-salon-lamp-${Date.now()}.png`
      a.click()
    },
    onReset: () => {
      store.reset()
      salonScene.goToView('lamp')
    },
  })

  // Apply initial persisted states
  const applyStaticState = (s = store.get()) => {
    audio.setVolume(s.soundVolume)
    rubyLamp.group.rotation.y = s.lampYaw
    room.setDaylight(s.daylight)
    room.setChandelier(s.chandelierOn)
    room.setPluggedIn(s.pluggedIn)
    const anyInterior = (s.lampOn && s.pluggedIn && s.dimmer > 0.02) || s.fireplaceOn || s.chandelierOn
    salonScene.setDaylight(s.daylight, anyInterior)
    controlsUI.sync(s)
  }
  applyStaticState()

  const unsub = store.subscribe((s, changed) => {
    if (changed === 'lampOn') audio.playBrassSwitch(s.lampOn)
    if (changed === 'chandelierOn') audio.playBrassSwitch(s.chandelierOn)
    if (changed === 'pluggedIn') audio.playPlugSnap(s.pluggedIn)
    if (changed === 'quality') salonScene.setQuality(s.quality)
    if (changed === 'lampYaw') salonScene.invalidateShadows()
    applyStaticState(s)
  })

  // --- DIRECT 3D CLICKING (Lamp, Fireplace, Chandelier, Wall Plug) + 360° WASD/ARROW WALKING ---
  const dom = salonScene.renderer.domElement
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let downX = 0
  let downY = 0

  const setNdc = (ev: PointerEvent) => {
    const r = dom.getBoundingClientRect()
    ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1
    ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1
  }

  const interactiveHits = [rubyLamp.lampHit, room.fireplaceHit, room.chandelierHit, room.plugHit, room.socketHit, room.inlineSwitchHit]

  const onPointerDown = (ev: PointerEvent) => {
    salonScene.cancelGlide()
    downX = ev.clientX
    downY = ev.clientY
  }

  const onPointerUp = (ev: PointerEvent) => {
    if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return
    setNdc(ev)
    raycaster.setFromCamera(ndc, salonScene.camera)
    const hits = raycaster.intersectObjects(interactiveHits, false)
    if (hits.length === 0) return
    const target = hits[0].object
    controlsUI.dismissHint()
    if (target === rubyLamp.lampHit || target === room.inlineSwitchHit) store.set('lampOn', !store.get().lampOn)
    else if (target === room.fireplaceHit) store.set('fireplaceOn', !store.get().fireplaceOn)
    else if (target === room.chandelierHit) store.set('chandelierOn', !store.get().chandelierOn)
    else if (target === room.plugHit || target === room.socketHit) store.set('pluggedIn', !store.get().pluggedIn)
  }

  const onPointerMove = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return
    setNdc(ev)
    raycaster.setFromCamera(ndc, salonScene.camera)
    dom.style.cursor = raycaster.intersectObjects(interactiveHits, false).length > 0 ? 'pointer' : ''
  }

  const pressedKeys = new Set<string>()
  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.target instanceof HTMLInputElement) return
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const k = ev.key
    const low = k.toLowerCase()
    if (low === 'l') {
      store.set('lampOn', !store.get().lampOn)
      return
    }
    if (low === 'f') {
      store.set('fireplaceOn', !store.get().fireplaceOn)
      return
    }
    if (low === 'c') {
      store.set('chandelierOn', !store.get().chandelierOn)
      return
    }
    if (low === 'p') {
      store.set('pluggedIn', !store.get().pluggedIn)
      return
    }
    const viewHotkeys: Array<'lamp' | 'salon' | 'fireplace' | 'window' | 'embroidery' | 'ruby' | 'ceiling' | 'socket'> = [
      'lamp',
      'salon',
      'fireplace',
      'window',
      'embroidery',
      'ruby',
      'ceiling',
      'socket',
    ]
    const numIdx = Number(k) - 1
    if (k.length === 1 && numIdx >= 0 && numIdx < viewHotkeys.length) {
      const vid = viewHotkeys[numIdx]
      store.set('cameraView', vid)
      salonScene.goToView(vid)
      return
    }
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      ev.preventDefault()
      pressedKeys.add(k)
      return
    }
    if (low === 'w' || low === 'a' || low === 's' || low === 'd' || low === 'q' || low === 'e' || k === 'Shift') {
      pressedKeys.add(low)
    }
  }
  const onKeyUp = (ev: KeyboardEvent) => {
    pressedKeys.delete(ev.key)
    pressedKeys.delete(ev.key.toLowerCase())
  }
  const onBlur = () => pressedKeys.clear()

  dom.addEventListener('pointerdown', onPointerDown)
  dom.addEventListener('pointerup', onPointerUp)
  dom.addEventListener('pointermove', onPointerMove)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('resize', salonScene.resize)

  let paused = document.hidden
  const onVis = () => {
    paused = document.hidden
    lastMs = performance.now()
  }
  document.addEventListener('visibilitychange', onVis)

  // Initial warm filament & first-frame render before fading loading screen
  let litCurrent = store.get().lampOn && store.get().pluggedIn ? store.get().dimmer : 0
  rubyLamp.setState(litCurrent, store.get().daylight)
  room.update(0.016, 0, store.get().fireplaceOn, litCurrent, store.get().lampYaw, store.get().lampOn)
  salonScene.update(0)
  salonScene.render()
  console.info(`[RubySalonLamp] Boot ${(performance.now() - t0).toFixed(0)}ms`)

  loading.classList.add('is-hidden')
  window.setTimeout(() => loading.remove(), 260)

  let rafId = 0
  let lastMs = performance.now()
  let elapsed = 0
  let prevSeated = true

  const stepSimulation = (dt: number) => {
    elapsed += dt
    const s = store.get()
    const firePow = room.update(dt, elapsed, s.fireplaceOn, litCurrent, s.lampYaw, s.lampOn)
    // True electrical pin-contact logic: lamp receives power ONLY when twin brass pins are physically seated!
    const seated = room.isElectricallySeated()
    if (seated !== prevSeated) {
      prevSeated = seated
      const anyInterior = (s.lampOn && seated && s.dimmer > 0.02) || s.fireplaceOn || s.chandelierOn
      salonScene.setDaylight(s.daylight, anyInterior)
    }
    const targetLit = s.lampOn && seated ? s.dimmer : 0
    if (prefersReducedMotion()) {
      litCurrent = targetLit
    } else {
      const rate = targetLit > litCurrent ? 10.5 : 7.5
      litCurrent += (targetLit - litCurrent) * (1 - Math.exp(-dt * rate))
      if (Math.abs(targetLit - litCurrent) < 0.002) litCurrent = targetLit
    }
    rubyLamp.setState(litCurrent, s.daylight)
    audio.updateFireplace(firePow)

    const fwd = (pressedKeys.has('ArrowUp') || pressedKeys.has('w') ? 1 : 0) - (pressedKeys.has('ArrowDown') || pressedKeys.has('s') ? 1 : 0)
    const strafe = (pressedKeys.has('ArrowRight') || pressedKeys.has('d') ? 1 : 0) - (pressedKeys.has('ArrowLeft') || pressedKeys.has('a') ? 1 : 0)
    const yaw = (pressedKeys.has('q') ? 1 : 0) - (pressedKeys.has('e') ? 1 : 0)
    if (fwd !== 0 || strafe !== 0 || yaw !== 0) {
      salonScene.walkBy(fwd, strafe, yaw, pressedKeys.has('shift'), dt)
    }

    salonScene.update(dt)
    salonScene.render()
  }

  // Deterministic native-2K studio recorder hook (activated only with ?record=1!)
  if (isRecordMode) {
    ;(window as unknown as { __studioRecorder?: unknown }).__studioRecorder = {
      ready: true,
      canvas: salonScene.renderer.domElement,
      setCamera: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov?: number) => {
        salonScene.cancelGlide()
        salonScene.camera.position.set(px, py, pz)
        salonScene.controls.target.set(tx, ty, tz)
        if (typeof fov === 'number' && Math.abs(salonScene.camera.fov - fov) > 0.01) {
          salonScene.camera.fov = fov
          salonScene.camera.updateProjectionMatrix()
        }
        salonScene.controls.update()
      },
      setState: (partial: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(partial)) {
          store.set(k as keyof ReturnType<typeof store.get>, v as never)
        }
      },
      step: (dt: number) => {
        stepSimulation(dt)
      },
    }
  } else {
    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick)
      if (paused) return
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000))
      lastMs = nowMs
      stepSimulation(dt)
    }
    rafId = requestAnimationFrame(tick)
  }

  window.addEventListener(
    'beforeunload',
    () => {
      cancelAnimationFrame(rafId)
      unsub()
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('resize', salonScene.resize)
      document.removeEventListener('visibilitychange', onVis)

      controlsUI.dispose()
      furniture.dispose()
      room.dispose()
      rubyLamp.dispose()
      salonTex.dispose()
      audio.dispose()
      salonScene.dispose()
    },
    { once: true }
  )
}

void bootstrap()
