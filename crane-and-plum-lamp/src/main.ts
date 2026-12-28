import './ui/styles.css'
import * as THREE from 'three'
import { createMirrorCloudCarving } from './art/carving'
import { createCofferedCeiling } from './art/ceiling'
import { createShanShuiLandscape } from './art/landscape'
import { createIceCrackLatticeWindow } from './art/lattice'
import { createHangingScrolls } from './art/scrolls'
import { RoomAudio } from './audio'
import { createPorcelainBaseAndSocket } from './lamp/base'
import { createBulbAssembly } from './lamp/bulb'
import { createPullChain } from './lamp/chain'
import { createShadeAndFinialAssembly } from './lamp/shade'
import { createRosewoodStand } from './lamp/stand'
import { createShadeTrimAssembly } from './lamp/trim'
import { createPowerCord } from './power/cord'
import { createPowerPlug } from './power/plug'
import { createWallSocket } from './power/socket'
import { TABLE_CENTER_Z, TABLE_TOP_Y, createAltarTable } from './scene/furniture'
import { MIRROR_CENTER_Y, MIRROR_RADIUS, MIRROR_WALL_Z, createRoundMirror } from './scene/mirror'
import { createChineseRoom } from './scene/room'
import { createRoomScene } from './scene/scene'
import { CameraViewId, SceneStore, kelvinToColor } from './state'
import { generateLampTextures } from './textures/lampTextures'
import { generateRoomTextures } from './textures/roomTextures'
import { createControlsPanel } from './ui/controls'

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
        <p>The Crane and Plum lamp room requires a browser with WebGL2 enabled to render real-time reflections, shadows, and procedural silk embroidery.</p>
      </div>
    `
    return
  }

  // Loading progress overlay
  const loading = document.createElement('div')
  loading.className = 'loading-screen'
  loading.innerHTML = `
    <div class="loading-title">Crane &amp; Plum</div>
    <div class="loading-step" data-role="step">Preparing procedural materials…</div>
    <div class="loading-bar-track"><div class="loading-bar-fill" data-role="bar"></div></div>
  `
  app.appendChild(loading)

  const stepEl = loading.querySelector('[data-role="step"]') as HTMLElement
  const barEl = loading.querySelector('[data-role="bar"]') as HTMLElement
  const setProgress = async (pct: number, text: string) => {
    barEl.style.width = `${pct}%`
    stepEl.textContent = text
    await nextFrame()
  }

  const viewport = document.createElement('div')
  viewport.id = 'viewport'
  app.appendChild(viewport)

  const store = new SceneStore()
  const isRecordMode = new URLSearchParams(window.location.search).get('record') === '1'
  if (isRecordMode) {
    store.set('quality', 'high')
    store.set('soundEnabled', false)
    store.set('isOn', true)
    store.set('isPluggedIn', true)
    store.set('dimmer', 88)
    store.set('kelvin', 2700)
    store.set('roomMode', 'evening')
    store.set('cameraView', 'lamp')
  }
  const audio = new RoomAudio()
  audio.setEnabled(store.get().soundEnabled)

  const initialQuality = store.get().quality
  const shadeTexRes = initialQuality === 'high' ? 2048 : 1024
  const roomTexRes = initialQuality === 'high' ? 1024 : 512

  await setProgress(14, 'Weaving embroidered silk & underglaze porcelain…')
  const lampTex = generateLampTextures(shadeTexRes, roomTexRes)

  await setProgress(40, 'Planing timber floor, wool rug & mineral plaster…')
  const roomTex = generateRoomTextures(roomTexRes)

  await setProgress(58, 'Assembling room architecture & Chinese artwork…')
  const roomScene = createRoomScene(viewport, initialQuality, store.get().cameraView)

  // --- SHARED PROCEDURAL PBR MATERIALS ---
  const rosewoodMat = new THREE.MeshPhysicalMaterial({
    map: lampTex.rosewoodColorMap,
    normalMap: lampTex.rosewoodNormalMap,
    roughnessMap: lampTex.rosewoodRoughnessMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 1.0,
    metalness: 0.04,
    clearcoat: 0.45,
    clearcoatRoughness: 0.34,
  })

  const porcelainMat = new THREE.MeshPhysicalMaterial({
    map: lampTex.porcelainColorMap,
    normalMap: lampTex.porcelainNormalMap,
    roughnessMap: lampTex.porcelainRoughnessMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  })

  const brassMat = new THREE.MeshStandardMaterial({
    map: lampTex.brassColorMap,
    roughnessMap: lampTex.brassRoughnessMap,
    metalness: 1.0,
    roughness: 0.85,
    envMapIntensity: 1.2,
  })

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: '#7f6948',
    roughnessMap: lampTex.brassRoughnessMap,
    metalness: 1.0,
    roughness: 0.92,
    envMapIntensity: 1.05,
  })

  const wireMat = new THREE.MeshStandardMaterial({
    color: '#8f7948',
    metalness: 0.95,
    roughness: 0.42,
  })

  const silkShadeMat = new THREE.MeshPhysicalMaterial({
    map: lampTex.shadeColorMap,
    normalMap: lampTex.shadeNormalMap,
    roughnessMap: lampTex.shadeRoughnessMap,
    emissiveMap: lampTex.shadeEmissiveMap,
    emissive: kelvinToColor(store.get().kelvin),
    emissiveIntensity: 0.72,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.95,
    sheenRoughness: 0.46,
    sheenColor: new THREE.Color('#f7e8d2'),
    side: THREE.DoubleSide,
  })

  const celadonBraidMat = new THREE.MeshPhysicalMaterial({
    map: lampTex.celadonBraidColorMap,
    normalMap: lampTex.celadonBraidNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.8,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#d2dfd2'),
  })

  const goldKeyFretMat = new THREE.MeshStandardMaterial({
    map: lampTex.keyFretColorMap,
    normalMap: lampTex.keyFretNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    metalness: 0.88,
    roughness: 0.36,
  })

  const jadeMat = new THREE.MeshPhysicalMaterial({
    map: lampTex.jadeColorMap,
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
    sheen: 0.25,
    sheenColor: new THREE.Color('#b6d6c2'),
  })

  const indigoKnotMat = new THREE.MeshPhysicalMaterial({
    color: '#203152',
    roughness: 0.74,
    metalness: 0.0,
    sheen: 0.9,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#5a74a3'),
  })

  const redSilkMat = new THREE.MeshPhysicalMaterial({
    color: '#9e2128',
    roughness: 0.68,
    metalness: 0.0,
    sheen: 0.95,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#df686e'),
  })

  const bulbGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#fff6e4',
    emissive: kelvinToColor(store.get().kelvin),
    emissiveIntensity: 1.1,
    roughness: 0.12,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
  })

  const filamentMat = new THREE.MeshStandardMaterial({
    color: '#4a433d',
    emissive: kelvinToColor(store.get().kelvin),
    emissiveIntensity: 4.5,
    roughness: 0.35,
    metalness: 0.8,
  })

  const cordMat = new THREE.MeshPhysicalMaterial({
    map: lampTex.cordColorMap,
    normalMap: lampTex.cordNormalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.82,
    metalness: 0.12,
    sheen: 0.55,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#dfc078'),
  })

  const sharedMats: THREE.Material[] = [
    rosewoodMat,
    porcelainMat,
    brassMat,
    bronzeMat,
    wireMat,
    silkShadeMat,
    celadonBraidMat,
    goldKeyFretMat,
    jadeMat,
    indigoKnotMat,
    redSilkMat,
    bulbGlassMat,
    filamentMat,
    cordMat,
  ]

  // --- BUILD ROOM, FURNITURE & ARTWORK ---
  const room = createChineseRoom(roomTex, rosewoodMat)
  roomScene.scene.add(room.group)

  const table = createAltarTable(rosewoodMat, brassMat)
  roomScene.scene.add(table.group)

  const ceiling = createCofferedCeiling(roomTexRes, rosewoodMat, brassMat)
  roomScene.scene.add(ceiling.group)

  const lattice = createIceCrackLatticeWindow(rosewoodMat, brassMat)
  roomScene.scene.add(lattice.group)

  await setProgress(74, 'Painting ink scrolls & Shan Shui landscape…')
  const scrolls = createHangingScrolls(roomTexRes, rosewoodMat, brassMat)
  roomScene.scene.add(scrolls.group)

  const landscape = createShanShuiLandscape(roomTexRes, rosewoodMat)
  roomScene.scene.add(landscape.group)

  const mirror = createRoundMirror(bronzeMat, initialQuality)
  roomScene.scene.add(mirror.group)

  const mirrorCarving = createMirrorCloudCarving(bronzeMat, MIRROR_CENTER_Y, MIRROR_RADIUS, MIRROR_WALL_Z)
  roomScene.scene.add(mirrorCarving.group)

  // --- BUILD CRANE AND PLUM LAMP (standing on altar tabletop y = 0.75 m, z = -1.475 m) ---
  await setProgress(88, 'Turning double-gourd porcelain & rigging Verlet cord…')
  const lampOrigin = new THREE.Vector3(0, TABLE_TOP_Y, TABLE_CENTER_Z)
  const lampGroup = new THREE.Group()
  lampGroup.name = 'crane-and-plum-lamp'
  lampGroup.position.copy(lampOrigin)

  const stand = createRosewoodStand(rosewoodMat, brassMat)
  const baseSocket = createPorcelainBaseAndSocket(porcelainMat, brassMat)
  const bulb = createBulbAssembly(bulbGlassMat, filamentMat, wireMat)
  const shadeFinial = createShadeAndFinialAssembly(silkShadeMat, wireMat, brassMat, jadeMat, indigoKnotMat)
  const trim = createShadeTrimAssembly(celadonBraidMat, goldKeyFretMat)
  lampGroup.add(stand.group, baseSocket.group, bulb.group, shadeFinial.group, trim.group)
  roomScene.scene.add(lampGroup)

  const pullChain = createPullChain(lampOrigin, brassMat, redSilkMat)
  roomScene.scene.add(pullChain.group)

  // --- BUILD WALL SOCKET, CERAMIC PLUG & 64-SEG VERLET POWER CORD ---
  const wallSocket = createWallSocket(brassMat)
  roomScene.scene.add(wallSocket.group)

  const powerPlug = createPowerPlug(brassMat)
  roomScene.scene.add(powerPlug.group)

  const grommetWorld = new THREE.Vector3(lampOrigin.x, lampOrigin.y + 0.014, lampOrigin.z - 0.095)
  const powerCord = createPowerCord(grommetWorld, powerPlug, cordMat, {
    onPluggedChange: (plugged) => {
      store.set('isPluggedIn', plugged)
    },
    onPlugClickSound: (inserted) => {
      audio.playPlugClick(inserted)
    },
  })
  roomScene.scene.add(powerCord.mesh)

  // Restore saved unplugged state if user previously left it unplugged
  if (!store.get().isPluggedIn) {
    powerCord.setPluggedTarget(false, true)
  }

  // --- THERMAL FILAMENT & 3-MODE ROOM LIGHTING STATE ---
  let filamentHeat = store.get().isOn && store.get().isPluggedIn && store.get().dimmer > 0 ? 1 : 0
  let nightWeight = store.get().roomMode === 'night' ? 1 : 0
  let eveningWeight = store.get().roomMode === 'evening' ? 1 : 0
  let daylightWeight = store.get().roomMode === 'daylight' ? 1 : 0
  const emissiveColor = kelvinToColor(store.get().kelvin)

  const applyLightingFrame = (heat: number, dimmerPct: number, kelvin: number) => {
    const thermal = heat * heat * (3 - 2 * heat)
    const dimNorm = dimmerPct / 100
    const luminousFlux = Math.pow(dimNorm, 1.42) * thermal
    const silkGlow = Math.pow(dimNorm, 0.88) * thermal

    // Physical incandescent blackbody shift toward warm ember (1780 K) as filament dims or cools
    const effectiveKelvin = THREE.MathUtils.lerp(1780, kelvin, 0.28 + 0.72 * Math.pow(Math.max(0, luminousFlux), 0.55))
    kelvinToColor(effectiveKelvin, emissiveColor)

    silkShadeMat.emissive.copy(emissiveColor)
    silkShadeMat.emissiveIntensity = 0.76 * silkGlow

    bulbGlassMat.emissive.copy(emissiveColor)
    bulbGlassMat.emissiveIntensity = 1.15 * silkGlow

    filamentMat.emissive.copy(emissiveColor)
    filamentMat.emissiveIntensity = 4.8 * thermal * (0.25 + 0.75 * dimNorm)

    roomScene.setLampEmission(luminousFlux, silkGlow, effectiveKelvin, nightWeight)
    roomScene.setRoomLighting(nightWeight, eveningWeight, daylightWeight, luminousFlux)
    lattice.setRoomLighting(nightWeight, eveningWeight, daylightWeight)
  }

  applyLightingFrame(filamentHeat, store.get().dimmer, store.get().kelvin)

  // --- UI CONTROLS PANEL ---
  const controlsUi = createControlsPanel(app, store, {
    onToggleSwitch: () => {
      const next = store.toggleLamp()
      audio.playSwitchClick(next)
      pullChain.impulseTassel((Math.random() - 0.5) * 0.14, -0.35, 0.08)
    },
    onTogglePlug: () => {
      const next = !store.get().isPluggedIn
      powerCord.setPluggedTarget(next)
    },
    onSelectView: (view) => {
      store.set('cameraView', view)
      roomScene.goToView(view)
    },
    onSavePng: () => {
      const url = roomScene.capturePngDataUrl()
      const a = document.createElement('a')
      a.href = url
      a.download = `crane-and-plum-lamp-${Date.now()}.png`
      a.click()
    },
    onReset: () => {
      store.reset()
      powerCord.resetPlugged()
      roomScene.goToView(store.get().cameraView)
    },
  })

  const unsubStore = store.subscribe((s, changed) => {
    controlsUi.sync(s)
    audio.setEnabled(s.soundEnabled)
    if (changed === 'quality' || !changed) {
      roomScene.setQuality(s.quality)
      mirror.setQuality(s.quality)
    }
  })

  // --- POINTER INTERACTION (Pull chain, tassel brushing, plug dragging) ---
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()
  const dragPlane = new THREE.Plane()
  const camDir = new THREE.Vector3()
  const planeHit = new THREE.Vector3()
  const prevWorldHover = new THREE.Vector3()
  let hasPrevHover = false

  type DragMode = 'none' | 'chain' | 'plug'
  let dragMode: DragMode = 'none'
  let activePointerId: number | null = null
  let chainPullTriggered = false
  let chainDownTime = 0
  let maxChainPull = 0

  const setPointerNdc = (ev: PointerEvent) => {
    const rect = roomScene.renderer.domElement.getBoundingClientRect()
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
  }

  const dom = roomScene.renderer.domElement

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return
    roomScene.cancelCameraGlide()
    setPointerNdc(ev)
    raycaster.setFromCamera(pointerNdc, roomScene.camera)

    // 1. Check ivory ceramic plug first
    const plugHits = raycaster.intersectObject(powerPlug.hitTarget, false)
    if (plugHits.length > 0) {
      dragMode = 'plug'
      activePointerId = ev.pointerId
      dom.setPointerCapture(ev.pointerId)
      roomScene.controls.enabled = false
      controlsUi.dismissPlugHint()

      // Build an intuitive camera-facing drag plane passing through the plug body
      roomScene.camera.getWorldDirection(camDir).negate()
      dragPlane.setFromNormalAndCoplanarPoint(camDir, powerPlug.group.position)
      if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
        powerCord.beginPlugDrag(planeHit)
      }
      dom.style.cursor = 'grabbing'
      return
    }

    // 2. Check brass ball pull chain & red Chinese knot tassel
    const chainHits = raycaster.intersectObject(pullChain.hitTarget, false)
    if (chainHits.length > 0) {
      dragMode = 'chain'
      activePointerId = ev.pointerId
      dom.setPointerCapture(ev.pointerId)
      roomScene.controls.enabled = false
      chainPullTriggered = false
      chainDownTime = performance.now()
      maxChainPull = 0

      roomScene.camera.getWorldDirection(camDir).negate()
      dragPlane.setFromNormalAndCoplanarPoint(camDir, chainHits[0].point)
      pullChain.beginDrag(chainHits[0].point)
      dom.style.cursor = 'grabbing'
    }
  }

  const onPointerMove = (ev: PointerEvent) => {
    setPointerNdc(ev)
    raycaster.setFromCamera(pointerNdc, roomScene.camera)

    if (dragMode === 'plug' && ev.pointerId === activePointerId) {
      if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
        powerCord.updatePlugDrag(planeHit)
      }
      return
    }

    if (dragMode === 'chain' && ev.pointerId === activePointerId) {
      if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
        const pullDist = pullChain.updateDrag(planeHit)
        if (pullDist > maxChainPull) maxChainPull = pullDist
        if (!chainPullTriggered && pullDist > 0.022) {
          chainPullTriggered = true
          const next = store.toggleLamp()
          audio.playSwitchClick(next)
        }
      }
      return
    }

    // Hover feedback & gentle tassel brushing when moving pointer across the silk tassel
    const hoverHits = raycaster.intersectObjects([powerPlug.hitTarget, pullChain.hitTarget], false)
    dom.style.cursor = hoverHits.length > 0 ? 'grab' : ''

    // Brush tassel on quick pointer motion nearby
    roomScene.camera.getWorldDirection(camDir).negate()
    dragPlane.setFromNormalAndCoplanarPoint(camDir, lampOrigin)
    if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
      if (hasPrevHover) {
        const vx = (planeHit.x - prevWorldHover.x) * 45
        const vz = (planeHit.z - prevWorldHover.z) * 45
        const brushIntensity = pullChain.brushTassel(raycaster.ray, vx, vz)
        if (brushIntensity > 0.14) {
          audio.playTasselBrush(brushIntensity)
        }
      }
      prevWorldHover.copy(planeHit)
      hasPrevHover = true
    }
  }

  const onPointerUp = (ev: PointerEvent) => {
    if (ev.pointerId !== activePointerId) return
    if (dom.hasPointerCapture(ev.pointerId)) {
      dom.releasePointerCapture(ev.pointerId)
    }

    if (dragMode === 'plug') {
      powerCord.endPlugDrag()
    } else if (dragMode === 'chain') {
      const tapClick = !chainPullTriggered && performance.now() - chainDownTime < 340 && maxChainPull < 0.022
      if (tapClick) {
        const next = store.toggleLamp()
        audio.playSwitchClick(next)
      }
      pullChain.endDrag(chainPullTriggered || tapClick)
    }

    dragMode = 'none'
    activePointerId = null
    roomScene.controls.enabled = true
    dom.style.cursor = ''
  }

  // Smooth keyboard room walking (Arrow keys + WASD + Q/E yaw)
  const pressedKeys = new Set<string>()

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const k = ev.key
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      ev.preventDefault()
      pressedKeys.add(k)
      roomScene.cancelCameraGlide()
      return
    }
    const key = k.toLowerCase()
    if (key === 'w' || key === 'a' || key === 's' || key === 'd' || key === 'q' || key === 'e' || k === 'Shift') {
      pressedKeys.add(key)
      roomScene.cancelCameraGlide()
      return
    }
    if (key === 'l') {
      ev.preventDefault()
      const next = store.toggleLamp()
      audio.playSwitchClick(next)
      pullChain.impulseTassel((Math.random() - 0.5) * 0.14, -0.32, 0.08)
    } else if (key === 'p') {
      ev.preventDefault()
      controlsUi.dismissPlugHint()
      powerCord.setPluggedTarget(!store.get().isPluggedIn)
    }
  }

  const onKeyUp = (ev: KeyboardEvent) => {
    pressedKeys.delete(ev.key)
    pressedKeys.delete(ev.key.toLowerCase())
  }

  const onWindowBlur = () => {
    pressedKeys.clear()
  }

  dom.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onWindowBlur)
  window.addEventListener('resize', roomScene.resize)

  // Pause rendering when tab is hidden
  let paused = document.hidden
  const onVisibility = () => {
    paused = document.hidden
    lastTime = performance.now()
  }
  document.addEventListener('visibilitychange', onVisibility)

  // --- MAIN RENDER LOOP (ZERO PER-FRAME ALLOCATIONS + AUTO LOW-QUALITY FALLBACK) ---
  await setProgress(100, 'Ready')
  loading.classList.add('is-hidden')
  if (isRecordMode) {
    loading.remove()
    document.querySelectorAll('.panel-shell, .plug-hint').forEach((el) => {
      ;(el as HTMLElement).style.display = 'none'
    })
    roomScene.controls.enabled = false
    roomScene.controls.enableDamping = false
    roomScene.renderer.setPixelRatio(1)
    roomScene.resize()
  } else {
    window.setTimeout(() => loading.remove(), 500)
  }

  let rafId = 0
  let lastTime = performance.now()
  let slowFrameTimeAccum = 0
  let slowFrameCount = 0
  let autoDowngraded = isRecordMode

  const stepFrame = (dt: number) => {
    // Automatic Low-quality fallback if sustained frame time exceeds 42 ms (< 24 fps)
    if (!autoDowngraded && store.get().quality === 'high') {
      if (dt > 0.042) {
        slowFrameTimeAccum += dt
        slowFrameCount++
        if (slowFrameCount >= 45 && slowFrameTimeAccum > 2.2) {
          autoDowngraded = true
          store.set('quality', 'low')
        }
      } else {
        slowFrameCount = Math.max(0, slowFrameCount - 1)
      }
    }

    const s = store.get()
    const targetHeat = s.isOn && s.isPluggedIn && s.dimmer > 0 ? 1 : 0
    // Authentic tungsten filament warm-up (~150 ms) and cool-down (~250 ms)
    const rate = targetHeat > filamentHeat ? 1 / 0.15 : 1 / 0.25
    if (filamentHeat < targetHeat) {
      filamentHeat = Math.min(targetHeat, filamentHeat + dt * rate)
    } else if (filamentHeat > targetHeat) {
      filamentHeat = Math.max(targetHeat, filamentHeat - dt * rate)
    }

    // Smooth 3-way room mode cross-fade (Night = pitch black | Evening = moonlit | Daylight)
    const roomStep = 1 - Math.exp(-5.0 * dt)
    const tNight = s.roomMode === 'night' ? 1 : 0
    const tEvening = s.roomMode === 'evening' ? 1 : 0
    const tDay = s.roomMode === 'daylight' ? 1 : 0
    nightWeight += (tNight - nightWeight) * roomStep
    eveningWeight += (tEvening - eveningWeight) * roomStep
    daylightWeight += (tDay - daylightWeight) * roomStep

    // Snap tiny residuals to exact 0 so true Night blackout emits zero light
    if (tNight === 1 && nightWeight > 0.996) {
      nightWeight = 1
      eveningWeight = 0
      daylightWeight = 0
    } else if (tEvening === 1 && eveningWeight > 0.996) {
      nightWeight = 0
      eveningWeight = 1
      daylightWeight = 0
    } else if (tDay === 1 && daylightWeight > 0.996) {
      nightWeight = 0
      eveningWeight = 0
      daylightWeight = 1
    }

    applyLightingFrame(filamentHeat, s.dimmer, s.kelvin)

    // Arrow keys & WASD smooth room walking
    const fwd =
      (pressedKeys.has('ArrowUp') || pressedKeys.has('w') ? 1 : 0) -
      (pressedKeys.has('ArrowDown') || pressedKeys.has('s') ? 1 : 0)
    const strafe =
      (pressedKeys.has('ArrowRight') || pressedKeys.has('d') ? 1 : 0) -
      (pressedKeys.has('ArrowLeft') || pressedKeys.has('a') ? 1 : 0)
    const yaw = (pressedKeys.has('q') ? 1 : 0) - (pressedKeys.has('e') ? 1 : 0)
    if (fwd !== 0 || strafe !== 0 || yaw !== 0) {
      roomScene.walkBy(fwd, strafe, yaw, pressedKeys.has('shift'), dt)
    }

    // Physics & visual updates
    pullChain.update(dt)
    powerCord.update(dt)
    wallSocket.setDragHighlight(powerCord.isDragging(), powerCord.isNearSnap())
    if (!isRecordMode) {
      roomScene.update(dt)
    }
    roomScene.render()
  }

  // Lightweight inspection & deterministic studio recorder hook
  ;(window as unknown as Record<string, unknown>).__cranePlumDebug = {
    getDrawCalls: () => roomScene.renderer.info.render.calls,
    getState: () => store.get(),
    goToView: (v: CameraViewId) => roomScene.goToView(v, true),
    togglePlug: () => powerCord.setPluggedTarget(!store.get().isPluggedIn),
  }
  ;(window as unknown as Record<string, unknown>).__studioRecorder = {
    ready: true,
    canvas: roomScene.renderer.domElement,
    setCamera: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov?: number) => {
      roomScene.cancelCameraGlide()
      roomScene.camera.position.set(px, py, pz)
      roomScene.controls.target.set(tx, ty, tz)
      if (typeof fov === 'number' && Math.abs(roomScene.camera.fov - fov) > 1e-4) {
        roomScene.camera.fov = fov
        roomScene.camera.updateProjectionMatrix()
      }
      roomScene.camera.lookAt(tx, ty, tz)
    },
    setState: (patch: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(patch)) {
        store.set(k as keyof ReturnType<typeof store.get>, v as never)
      }
    },
    setPlugged: (plugged: boolean) => {
      powerCord.setPluggedTarget(plugged)
    },
    tugChain: () => {
      store.toggleLamp()
      pullChain.impulseTassel(0.08, -0.38, 0.06)
    },
    impulseTassel: (vx: number, vy: number, vz: number) => {
      pullChain.impulseTassel(vx, vy, vz)
    },
    step: (dt: number) => stepFrame(dt),
  }

  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick)
    if (paused) return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
    lastTime = now
    stepFrame(dt)
  }

  if (!isRecordMode) {
    rafId = requestAnimationFrame(tick)
  } else {
    stepFrame(1 / 60)
  }

  // Clean GPU resource disposal on teardown
  const teardown = () => {
    cancelAnimationFrame(rafId)
    unsubStore()
    dom.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', onWindowBlur)
    window.removeEventListener('resize', roomScene.resize)
    document.removeEventListener('visibilitychange', onVisibility)

    controlsUi.dispose()
    powerCord.dispose()
    powerPlug.dispose()
    wallSocket.dispose()
    pullChain.dispose()
    trim.dispose()
    shadeFinial.dispose()
    bulb.dispose()
    baseSocket.dispose()
    stand.dispose()
    mirrorCarving.dispose()
    mirror.dispose()
    landscape.dispose()
    scrolls.dispose()
    lattice.dispose()
    ceiling.dispose()
    table.dispose()
    room.dispose()
    for (const m of sharedMats) m.dispose()
    roomTex.dispose()
    lampTex.dispose()
    roomScene.dispose()
  }

  window.addEventListener('beforeunload', teardown, { once: true })
}

void bootstrap()
