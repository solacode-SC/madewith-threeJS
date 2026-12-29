import './ui/styles.css'
import * as THREE from 'three'
import { KitchenAudio } from './audio'
import { createKitchenCabinetry } from './kitchen/cabinetry'
import { createItemPlacementSystem } from './kitchen/placement'
import { createKitchenPropsAndPlants } from './kitchen/propsAndPlants'
import { createKitchenStove } from './kitchen/stove'
import { createKitchenWaterSystem } from './kitchen/water'
import { createKitchenScene } from './scene/scene'
import { CameraViewId, KitchenStore } from './state'
import { generateKitchenSurfaceTextures } from './textures/surfaces'
import { createKitchenControls } from './ui/controls'

function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2'))
  } catch {
    return false
  }
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app')!

  if (!hasWebGL2()) {
    app.innerHTML = `
      <div class="webgl-fallback" role="alert">
        <h1>WebGL2 Required</h1>
        <p>The interactive Painted Floral Kitchen requires WebGL2 to render distressed joinery, hand-painted botanical doors, and flowing water.</p>
      </div>
    `
    return
  }

  const loading = document.createElement('div')
  loading.className = 'loading-screen'
  loading.innerHTML = `
    <div class="loading-title">Painted Floral Kitchen</div>
    <div class="loading-step" data-r="step">Preparing distressed wood &amp; plaster…</div>
    <div class="loading-track"><div class="loading-fill" data-r="bar"></div></div>
  `
  app.appendChild(loading)
  const stepEl = loading.querySelector('[data-r="step"]') as HTMLElement
  const barEl = loading.querySelector('[data-r="bar"]') as HTMLElement
  const setProgress = async (pct: number, text: string) => {
    barEl.style.width = `${pct}%`
    stepEl.textContent = text
    await nextFrame()
  }

  const viewport = document.createElement('div')
  viewport.id = 'viewport'
  app.appendChild(viewport)

  const isRecordMode = new URLSearchParams(window.location.search).has('record')
  const store = new KitchenStore()
  if (isRecordMode) {
    store.reset()
    store.set('quality', 'high')
    store.set('soundVolume', 0)
  }
  const audio = new KitchenAudio()
  audio.setVolume(store.get().soundVolume)

  const highQuality = store.get().quality === 'high'
  const surfSize = highQuality ? 384 : 256
  const t0 = performance.now()

  // Yield one frame so the loading overlay paints cleanly, then construct everything straight through
  await setProgress(25, 'Painting botanical doors & cottage room…')
  const surf = generateKitchenSurfaceTextures(surfSize)
  const tSurf = performance.now()

  const kitchenScene = createKitchenScene(viewport, surf, store.get().quality, store.get().cameraView)
  const tScene = performance.now()
  const cabinetry = createKitchenCabinetry(surf, highQuality, audio, store.get().openAmounts)
  kitchenScene.scene.add(cabinetry.group)
  const stove = createKitchenStove(surf)
  kitchenScene.scene.add(stove.group)
  const tCab = performance.now()

  const waterSys = createKitchenWaterSystem(
    cabinetry.spoutTipWorld,
    cabinetry.basinBounds,
    surf,
    audio,
    highQuality
  )
  kitchenScene.scene.add(waterSys.group)

  const propsLib = createKitchenPropsAndPlants(surf, highQuality, cabinetry.upperCabinetBounds)
  kitchenScene.scene.add(propsLib.effectsGroup)
  const tProps = performance.now()
  const placement = createItemPlacementSystem(
    kitchenScene.scene,
    cabinetry,
    propsLib,
    waterSys,
    audio,
    (serialized) => store.setItems(serialized),
    (worldPos) => stove.triggerSizzle(worldPos, audio)
  )

  if (store.get().items.length > 0) {
    placement.restoreItems(store.get().items)
  }

  // Apply initial persisted states
  cabinetry.setTapLeverAngle(store.get().tapFlow)
  cabinetry.setStopperIn(store.get().stopperIn)
  cabinetry.setValves(store.get().coldValveOpen, store.get().hotValveOpen)
  cabinetry.setUnderCabinetLight(store.get().underCabinetLight)
  stove.setBurners(store.get().burnerLeft, store.get().burnerRight)
  kitchenScene.cottageRoom.setPendantLight(store.get().pendantLight)
  kitchenScene.cottageRoom.setWallSwitchVisual(store.get().underCabinetLight)
  kitchenScene.setLightMood(store.get().lightMood, 10, store.get().pendantLight, store.get().underCabinetLight)

  let latestStoveReadout = 'Off · 20°C'
  const refreshUI = () => {
    const sel = placement.getSelectedItem()
    const canPour = Boolean(sel && sel.fillable && sel.fillLevel > 0.03)
    const tempSuffix =
      sel && sel.fillable && sel.fillLevel > 0.03 && (sel.waterTempC ?? 20) >= 45
        ? ` · ${Math.round(sel.waterTempC ?? 20)}°C${(sel.waterTempC ?? 20) >= 92 ? ' Boiling!' : ' Hot'}`
        : ''
    const label = sel
      ? sel.fillable && sel.fillLevel > 0.03
        ? `${sel.label} (${Math.round(sel.fillLevel * 100)}% water${tempSuffix})`
        : sel.isPlant
          ? `${sel.label} (${sel.bloomLevel >= 0.96 ? 'Full Bloom ✿' : `${Math.round(sel.bloomLevel * 100)}% bloom`})`
          : sel.label
      : null
    controlsUI.sync(store.get(), label, placement.canUndo(), placement.canRedo(), canPour, latestStoveReadout)
  }

  const controlsUI = createKitchenControls(app, store, {
    onOpenAll: () => cabinetry.setAllOpen(true),
    onCloseAll: () => cabinetry.setAllOpen(false),
    onToggleWater: () => {
      const next = store.get().tapFlow > 0.05 ? 0 : 0.72
      store.set('tapFlow', next)
    },
    onSelectView: (v) => {
      store.set('cameraView', v)
      kitchenScene.goToView(v)
    },
    onAddExtraItem: (kind) => {
      placement.addExtraItem(kind)
      refreshUI()
    },
    onRemoveSelected: () => {
      placement.removeSelectedItem()
      refreshUI()
    },
    onRotateSelected: (dir) => {
      placement.rotateDragging(dir)
    },
    onPourSelected: () => {
      placement.pourSelected()
      refreshUI()
    },
    onUndo: () => {
      placement.undo()
      refreshUI()
    },
    onRedo: () => {
      placement.redo()
      refreshUI()
    },
    onSavePng: () => {
      const url = kitchenScene.capturePng()
      const a = document.createElement('a')
      a.href = url
      a.download = `painted-floral-kitchen-${Date.now()}.png`
      a.click()
    },
    onReset: () => {
      store.reset()
      cabinetry.setAllOpen(false)
      placement.resetAllItems()
      kitchenScene.goToView('photo')
      refreshUI()
    },
  })

  const unsubStore = store.subscribe((s, changed) => {
    audio.setVolume(s.soundVolume)
    cabinetry.setTapLeverAngle(s.tapFlow)
    cabinetry.setStopperIn(s.stopperIn)
    cabinetry.setValves(s.coldValveOpen, s.hotValveOpen)
    cabinetry.setUnderCabinetLight(s.underCabinetLight)
    stove.setBurners(s.burnerLeft, s.burnerRight)
    if (changed === 'burnerLeft') audio.playGasIgnite(s.burnerLeft)
    if (changed === 'burnerRight') audio.playGasIgnite(s.burnerRight)
    kitchenScene.cottageRoom.setPendantLight(s.pendantLight)
    kitchenScene.cottageRoom.setWallSwitchVisual(s.underCabinetLight)
    if (changed === 'quality') {
      kitchenScene.setQuality(s.quality)
    }
    refreshUI()
  })

  refreshUI()

  // --- POINTER INTERACTIONS (Doors/Drawers, Tap Lever, Stopper, Valves, Drag-Drop Props) ---
  const dom = kitchenScene.renderer.domElement
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  type Mode = 'none' | 'articulated' | 'tap' | 'prop'
  let mode: Mode = 'none'
  let activePointerId: number | null = null
  let activeArtId = ''
  let pointerDownX = 0
  let pointerDownY = 0
  let lastPointerX = 0
  let lastPointerY = 0
  let movedFar = false
  let pendingPropId: string | null = null
  const pendingGrabPoint = new THREE.Vector3()

  const setNdc = (ev: PointerEvent) => {
    const r = dom.getBoundingClientRect()
    ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1
    ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1
  }

  const getAllPropMeshes = (): THREE.Object3D[] => {
    const out: THREE.Object3D[] = []
    for (const it of propsLib.items) {
      if (!it.removed) out.push(it.group)
    }
    return out
  }

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return
    kitchenScene.cancelGlide()
    setNdc(ev)
    raycaster.setFromCamera(ndc, kitchenScene.camera)

    pointerDownX = lastPointerX = ev.clientX
    pointerDownY = lastPointerY = ev.clientY
    movedFar = false

    // 1. Tap Lever (click or drag to set flow 0..100%)
    if (raycaster.intersectObject(cabinetry.tapLeverHit, false).length > 0) {
      mode = 'tap'
      activePointerId = ev.pointerId
      dom.setPointerCapture(ev.pointerId)
      kitchenScene.controls.enabled = false
      controlsUI.dismissHint()
      dom.style.cursor = 'grabbing'
      return
    }

    // 2. Basin Stopper, Under-sink Shut-off Valves, Pendant Lamp & Wall Switch (direct 3D clicks!)
    if (raycaster.intersectObject(cabinetry.stopperMesh, false).length > 0) {
      store.set('stopperIn', !store.get().stopperIn)
      audio.playValveClick()
      return
    }
    if (raycaster.intersectObject(cabinetry.coldValveHit, false).length > 0) {
      store.set('coldValveOpen', !store.get().coldValveOpen)
      audio.playValveClick()
      return
    }
    if (raycaster.intersectObject(cabinetry.hotValveHit, false).length > 0) {
      store.set('hotValveOpen', !store.get().hotValveOpen)
      audio.playValveClick()
      return
    }
    if (raycaster.intersectObject(kitchenScene.cottageRoom.pendantHit, false).length > 0) {
      store.set('pendantLight', !store.get().pendantLight)
      audio.playValveClick()
      return
    }
    if (raycaster.intersectObject(kitchenScene.cottageRoom.wallSwitchHit, false).length > 0) {
      store.set('underCabinetLight', !store.get().underCabinetLight)
      audio.playValveClick()
      return
    }
    // Stove brass control knobs (always clickable even when a pot sits on the burner!)
    if (raycaster.intersectObject(stove.burnerLeftHit[0], false).length > 0) {
      controlsUI.dismissHint()
      store.set('burnerLeft', !store.get().burnerLeft)
      return
    }
    if (raycaster.intersectObject(stove.burnerRightHit[0], false).length > 0) {
      controlsUI.dismissHint()
      store.set('burnerRight', !store.get().burnerRight)
      return
    }

    // 3. Movable Props (checked together with doors/drawers by closest ray distance!)
    const propHits = raycaster.intersectObjects(getAllPropMeshes(), true)
    const doorHits = raycaster.intersectObjects(cabinetry.doorHitMeshes, false)
    const pDist = propHits.length > 0 ? propHits[0].distance : Infinity
    const dDist = doorHits.length > 0 ? doorHits[0].distance : Infinity

    if (pDist < dDist && propHits.length > 0) {
      const pid = propHits[0].object.userData.propId as string | undefined
      if (pid) {
        mode = 'prop'
        pendingPropId = pid
        pendingGrabPoint.copy(propHits[0].point)
        activePointerId = ev.pointerId
        dom.setPointerCapture(ev.pointerId)
        kitchenScene.controls.enabled = false
        controlsUI.dismissHint()
        placement.selectItem(pid)
        refreshUI()
        dom.style.cursor = 'grabbing'
        return
      }
    }

    if (doorHits.length > 0) {
      const aid = doorHits[0].object.userData.articulatedId as string | undefined
      if (aid) {
        mode = 'articulated'
        activeArtId = aid
        activePointerId = ev.pointerId
        dom.setPointerCapture(ev.pointerId)
        kitchenScene.controls.enabled = false
        controlsUI.dismissHint()
        dom.style.cursor = 'grabbing'
        return
      }
    }

    // Empty gas burner rings are also directly clickable to ignite/extinguish fire!
    if (raycaster.intersectObject(stove.burnerLeftHit[1], false).length > 0) {
      controlsUI.dismissHint()
      store.set('burnerLeft', !store.get().burnerLeft)
      return
    }
    if (raycaster.intersectObject(stove.burnerRightHit[1], false).length > 0) {
      controlsUI.dismissHint()
      store.set('burnerRight', !store.get().burnerRight)
      return
    }
  }

  const onPointerMove = (ev: PointerEvent) => {
    setNdc(ev)
    raycaster.setFromCamera(ndc, kitchenScene.camera)

    if (activePointerId !== null && ev.pointerId === activePointerId) {
      const dx = ev.clientX - lastPointerX
      const dy = ev.clientY - lastPointerY
      lastPointerX = ev.clientX
      lastPointerY = ev.clientY
      if (Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY) > 4) {
        movedFar = true
      }

      if (mode === 'tap') {
        if (movedFar) {
          const next = THREE.MathUtils.clamp(store.get().tapFlow + (dy - dx * 0.4) * 0.008, 0, 1)
          store.set('tapFlow', next)
        }
        return
      }

      if (mode === 'articulated') {
        const el = cabinetry.articulated.get(activeArtId)
        if (el && movedFar) {
          let delta = 0
          if (el.kind === 'drawer') {
            delta = (dy - dx * 0.25) * 0.0045
          } else {
            // Left-hinged doors open pulling left/forward; right-hinged doors open pulling right/forward
            const sign = el.hingeSide === 'left' ? -1 : 1
            delta = (dx * sign + dy * 0.35) * 0.0045
          }
          cabinetry.dragElementDelta(activeArtId, delta)
        }
        return
      }

      if (mode === 'prop') {
        if (movedFar && !placement.isDragging() && pendingPropId) {
          const item = propsLib.items.find((x) => x.id === pendingPropId && !x.removed)
          if (item) placement.beginDrag(item, pendingGrabPoint)
        }
        if (placement.isDragging()) {
          placement.updateDragRay(raycaster.ray)
        }
        return
      }
    }

    // Hover cursor feedback + gentle live leaf rustling when brushing mouse over flowers/grass!
    if (ev.pointerType === 'mouse' && mode === 'none') {
      const propHover = raycaster.intersectObjects(getAllPropMeshes(), true)
      if (propHover.length > 0) {
        const pid = propHover[0].object.userData.propId as string | undefined
        if (pid) {
          const hoveredItem = propsLib.items.find((x) => x.id === pid && x.isPlant && !x.removed)
          if (hoveredItem) {
            propsLib.disturbPlantsNear(propHover[0].point, 0.035, (ev.movementX || 0) * 0.06, (ev.movementY || 0) * 0.04)
          }
        }
        dom.style.cursor = 'pointer'
        return
      }
      const hoverInteractive =
        raycaster.intersectObjects(
          [
            cabinetry.tapLeverHit,
            cabinetry.stopperMesh,
            cabinetry.coldValveHit,
            cabinetry.hotValveHit,
            kitchenScene.cottageRoom.pendantHit,
            kitchenScene.cottageRoom.wallSwitchHit,
            ...stove.burnerLeftHit,
            ...stove.burnerRightHit,
            ...cabinetry.doorHitMeshes,
          ],
          false
        ).length > 0
      dom.style.cursor = hoverInteractive ? 'pointer' : ''
    }
  }

  const onPointerUp = (ev: PointerEvent) => {
    if (ev.pointerId !== activePointerId) return
    if (dom.hasPointerCapture(ev.pointerId)) dom.releasePointerCapture(ev.pointerId)

    if (mode === 'tap' && !movedFar) {
      const next = store.get().tapFlow > 0.05 ? 0 : 0.72
      store.set('tapFlow', next)
    } else if (mode === 'articulated' && !movedFar) {
      cabinetry.toggleElement(activeArtId)
    } else if (mode === 'prop' && placement.isDragging()) {
      placement.endDrag()
      refreshUI()
    } else if (mode === 'prop' && !movedFar && pendingPropId) {
      // Short click on any flower or grass pot rustles it, blooms it fuller & releases floating petals!
      const clickedItem = propsLib.items.find((x) => x.id === pendingPropId && x.isPlant && !x.removed)
      if (clickedItem && propsLib.triggerPlantInteract(clickedItem, pendingGrabPoint)) {
        audio.playLeafRustle(true)
        refreshUI()
      }
    }

    mode = 'none'
    activePointerId = null
    pendingPropId = null
    kitchenScene.controls.enabled = true
    dom.style.cursor = ''
  }

  // Scroll wheel rotates held item while dragging!
  const onWheel = (ev: WheelEvent) => {
    if (placement.isDragging()) {
      ev.preventDefault()
      placement.rotateDragging((ev.deltaY > 0 ? 1 : -1) * 0.22)
    }
  }

  // Full keyboard accessibility + smooth WASD / Arrow room walking
  const articulatedOrder = Array.from(cabinetry.articulated.keys())
  let focusArtIdx = -1
  const pressedKeys = new Set<string>()

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const k = ev.key

    if (k === 'Escape') {
      placement.cancelDrag()
      placement.selectItem(null)
      refreshUI()
      return
    }
    if (k === 'Tab') {
      ev.preventDefault()
      placement.cycleSelection(ev.shiftKey ? -1 : 1)
      refreshUI()
      return
    }
    if (k === '1') {
      ev.preventDefault()
      store.set('burnerLeft', !store.get().burnerLeft)
      return
    }
    if (k === '2') {
      ev.preventDefault()
      store.set('burnerRight', !store.get().burnerRight)
      return
    }
    const low = k.toLowerCase()
    if (low === 'b') {
      ev.preventDefault()
      const anyOn = store.get().burnerLeft || store.get().burnerRight
      store.set('burnerLeft', !anyOn)
      store.set('burnerRight', !anyOn)
      return
    }
    if (low === 'l') {
      ev.preventDefault()
      store.set('pendantLight', !store.get().pendantLight)
      audio.playValveClick()
      return
    }
    if (low === 'u') {
      ev.preventDefault()
      store.set('underCabinetLight', !store.get().underCabinetLight)
      audio.playValveClick()
      return
    }
    if (low === 't') {
      ev.preventDefault()
      store.set('tapFlow', store.get().tapFlow > 0.05 ? 0 : 0.72)
      return
    }
    if (low === 'f') {
      if (placement.pourSelected()) refreshUI()
      return
    }
    if (low === 'o') {
      ev.preventDefault()
      const anyOpen = Array.from(cabinetry.articulated.values()).some((e) => e.openAmount > 0.3)
      cabinetry.setAllOpen(!anyOpen)
      return
    }
    if (low === 'q') {
      if (placement.getSelectedItem()) placement.rotateDragging(-Math.PI / 8)
      else pressedKeys.add('q')
      return
    }
    if (low === 'e') {
      if (placement.getSelectedItem()) placement.rotateDragging(Math.PI / 8)
      else pressedKeys.add('e')
      return
    }
    if (k === 'Enter') {
      const sel = placement.getSelectedItem()
      if (sel) {
        placement.nudgeSelected(0, 0.02)
      } else {
        focusArtIdx = (focusArtIdx + 1) % articulatedOrder.length
        cabinetry.toggleElement(articulatedOrder[focusArtIdx])
      }
      return
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      const sel = placement.getSelectedItem()
      if (sel) {
        ev.preventDefault()
        const step = 0.025
        if (k === 'ArrowLeft') placement.nudgeSelected(-step, 0)
        if (k === 'ArrowRight') placement.nudgeSelected(step, 0)
        if (k === 'ArrowUp') placement.nudgeSelected(0, -step)
        if (k === 'ArrowDown') placement.nudgeSelected(0, step)
      } else {
        ev.preventDefault()
        pressedKeys.add(k)
      }
      return
    }
    if (low === 'w' || low === 'a' || low === 's' || low === 'd' || k === 'Shift') {
      pressedKeys.add(low)
    }
  }

  const onKeyUp = (ev: KeyboardEvent) => {
    pressedKeys.delete(ev.key)
    pressedKeys.delete(ev.key.toLowerCase())
  }
  const onBlur = () => pressedKeys.clear()

  dom.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  dom.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('resize', kitchenScene.resize)

  let paused = document.hidden
  const onVis = () => {
    paused = document.hidden
    lastMs = performance.now()
  }
  document.addEventListener('visibilitychange', onVis)

  // Render the very first frame immediately before revealing the viewport!
  kitchenScene.update(0)
  kitchenScene.render()
  const tDone = performance.now()
  console.info(
    `[PaintedFloralKitchen] Boot ${(tDone - t0).toFixed(0)}ms ` +
      `(surf=${(tSurf - t0).toFixed(0)}ms, scene=${(tScene - tSurf).toFixed(0)}ms, ` +
      `cab=${(tCab - tScene).toFixed(0)}ms, props=${(tProps - tCab).toFixed(0)}ms, ` +
      `firstFrame=${(tDone - tProps).toFixed(0)}ms)`
  )

  barEl.style.width = '100%'
  stepEl.textContent = 'Ready'
  loading.classList.add('is-hidden')
  window.setTimeout(() => loading.remove(), 220)

  let rafId = 0
  let lastMs = performance.now()
  let elapsed = 0
  let slowFrames = 0
  let autoFallbacked = false
  let uiThermalTimer = 0

  const stepSimulation = (dt: number) => {
    elapsed += dt

    if (!isRecordMode && !autoFallbacked && store.get().quality === 'high') {
      if (dt > 0.044) {
        slowFrames++
        if (slowFrames > 45) {
          autoFallbacked = true
          store.set('quality', 'low')
        }
      } else {
        slowFrames = Math.max(0, slowFrames - 1)
      }
    }

    const s = store.get()
    kitchenScene.setLightMood(s.lightMood, dt, s.pendantLight, s.underCabinetLight)
    cabinetry.update(dt, (id, val) => store.setOpenAmount(id, val))
    propsLib.updatePlants(elapsed, dt, cabinetry.getUpperOpenFactor())
    const stoveStatus = stove.update(dt, elapsed, propsLib.items, audio)
    placement.update(dt)

    uiThermalTimer += dt
    if (!isRecordMode && uiThermalTimer >= 0.35) {
      uiThermalTimer = 0
      const tRound = Math.round(stoveStatus.maxWaterTemp)
      const nextReadout =
        stoveStatus.boilingCount > 0
          ? `Fire ON · ${tRound}°C Boiling!`
          : stoveStatus.maxWaterTemp >= 48
            ? `${stoveStatus.anyLit ? 'Fire ON' : 'Cooling'} · ${tRound}°C Simmer`
            : stoveStatus.anyLit
              ? `Fire ON · ${tRound}°C`
              : `Off · ${tRound}°C`
      if (nextReadout !== latestStoveReadout) {
        latestStoveReadout = nextReadout
        refreshUI()
      }
    }

    // Smooth 360° room walking with WASD / Arrow keys + Q/E turning + Shift sprint!
    const fwd = (pressedKeys.has('ArrowUp') || pressedKeys.has('w') ? 1 : 0) - (pressedKeys.has('ArrowDown') || pressedKeys.has('s') ? 1 : 0)
    const strafe = (pressedKeys.has('ArrowRight') || pressedKeys.has('d') ? 1 : 0) - (pressedKeys.has('ArrowLeft') || pressedKeys.has('a') ? 1 : 0)
    const yaw = (pressedKeys.has('q') ? 1 : 0) - (pressedKeys.has('e') ? 1 : 0)
    if (fwd !== 0 || strafe !== 0 || yaw !== 0) {
      kitchenScene.walkBy(fwd, strafe, yaw, pressedKeys.has('shift'), dt)
    }

    const underVessel = placement.getVesselUnderSpout(cabinetry.spoutTipWorld)
    waterSys.update({
      dt,
      requestedFlow: s.tapFlow,
      waterTemp: s.waterTemp,
      stopperIn: s.stopperIn,
      coldValveOpen: s.coldValveOpen,
      hotValveOpen: s.hotValveOpen,
      underSpoutVessel: underVessel,
    })

    kitchenScene.update(dt)
    kitchenScene.render()
  }

  if (isRecordMode) {
    ;(window as unknown as { __studioRecorder?: unknown }).__studioRecorder = {
      ready: true,
      canvas: kitchenScene.renderer.domElement,
      setCamera: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov?: number) => {
        kitchenScene.cancelGlide()
        kitchenScene.camera.position.set(px, py, pz)
        kitchenScene.controls.target.set(tx, ty, tz)
        if (typeof fov === 'number' && Math.abs(kitchenScene.camera.fov - fov) > 0.01) {
          kitchenScene.camera.fov = fov
          kitchenScene.camera.updateProjectionMatrix()
        }
        kitchenScene.controls.update()
      },
      setState: (partial: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(partial)) {
          store.set(k as keyof ReturnType<typeof store.get>, v as never)
        }
      },
      setOpenAll: (open: boolean) => cabinetry.setAllOpen(open),
      setOpenTarget: (id: string, amount: number) => cabinetry.setOpenTarget(id, amount),
      interactPlant: (itemId: string) => {
        const it = propsLib.items.find((x) => x.id === itemId && !x.removed)
        if (it) propsLib.triggerPlantInteract(it)
      },
      waterPlant: (itemId: string, amount: number) => {
        const it = propsLib.items.find((x) => x.id === itemId && !x.removed)
        if (it) propsLib.waterPlant(it, amount)
      },
      placeItem: (itemId: string, zoneId: string, x: number, y: number, z: number, rotY?: number) => {
        const it = propsLib.items.find((p) => p.id === itemId && !p.removed)
        if (!it) return
        const zone = placement.zones.find((zn) => zn.id === zoneId)
        if (zone && it.group.parent !== zone.parentGroup) zone.parentGroup.add(it.group)
        it.zoneId = zoneId
        it.group.position.set(x, y, z)
        if (typeof rotY === 'number') it.group.rotation.y = rotY
      },
      setItemFill: (itemId: string, fillLevel: number, tempC?: number) => {
        const it = propsLib.items.find((p) => p.id === itemId && !p.removed)
        if (!it) return
        it.fillLevel = THREE.MathUtils.clamp(fillLevel, 0, 1)
        if (it.waterMesh && it.waterMinY !== undefined && it.waterMaxY !== undefined) {
          it.waterMesh.visible = it.fillLevel > 0.02
          it.waterMesh.position.y = THREE.MathUtils.lerp(it.waterMinY, it.waterMaxY, it.fillLevel)
        }
        if (typeof tempC === 'number') it.waterTempC = tempC
      },
      pourItem: (itemId: string) => {
        placement.selectItem(itemId)
        placement.pourSelected()
        placement.selectItem(null)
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
      unsubStore()
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('resize', kitchenScene.resize)
      document.removeEventListener('visibilitychange', onVis)

      controlsUI.dispose()
      placement.dispose()
      propsLib.dispose()
      waterSys.dispose()
      stove.dispose()
      cabinetry.dispose()
      surf.dispose()
      audio.dispose()
      kitchenScene.dispose()
    },
    { once: true }
  )
}

void bootstrap()
