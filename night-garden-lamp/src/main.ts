import './ui/styles.css'
import * as THREE from 'three'
import { LampAudio } from './audio'
import { createBaseAssembly } from './lamp/base'
import { createBulbAssembly } from './lamp/bulb'
import { createPullChainAssembly } from './lamp/chain'
import { createFinialAssembly } from './lamp/finial'
import { createFringeAssembly } from './lamp/fringe'
import { createWallSocketAndPlugAssembly } from './lamp/plug'
import { createShadeAssembly } from './lamp/shade'
import { createStemAndSocketAssembly } from './lamp/stem'
import { createTrimAssembly } from './lamp/trim'
import { createLampMaterialSuite } from './materials/materials'
import { FringePendulumSim } from './physics/pendulum'
import { CEILING_Y, FRONT_WALL_Z, SIDE_WALL_X, WALL_Z } from './scene/persianWall'
import { CAMERA_PRESET_POSES, createStudioScene } from './scene/scene'
import {
  kelvinToColor,
  LampStore,
  prefersReducedMotion,
  type CameraPreset,
} from './state'
import { generateShadeTextures } from './textures/embroidery'
import { generateLaceTextures } from './textures/lace'
import { generateMarbleTextures } from './textures/marble'
import { generatePatinaAndBraidTextures } from './textures/patina'
import { generatePersianRoomTextures } from './textures/persianRoom'
import { generatePersianWallTextures } from './textures/persianWall'
import { generateWoodAndWallTextures } from './textures/wood'
import { createControlsUI } from './ui/controls'

function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(window.WebGL2RenderingContext && canvas.getContext('webgl2'))
  } catch {
    return false
  }
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()))
}

interface ExplodePart {
  label: string
  object: THREE.Object3D
  baseY: number
  offsetY: number
  anchorLocal: THREE.Vector3
  el: HTMLDivElement
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app')
  if (!app) return

  // WebGL2 availability guard
  if (!hasWebGL2()) {
    app.innerHTML = `
      <div class="overlay-screen">
        <h2>WebGL2 Required</h2>
        <p>
          Night Garden uses WebGL2 physical shaders, real-time shadows and post-processing.
          Please enable hardware acceleration or open this page in a modern browser.
        </p>
      </div>
    `
    return
  }

  // Stage container & progress overlay while procedural textures generate
  const stageRoot = document.createElement('div')
  stageRoot.className = 'stage-root'
  app.appendChild(stageRoot)

  const canvasMount = document.createElement('div')
  canvasMount.className = 'canvas-mount'
  stageRoot.appendChild(canvasMount)

  const progressScreen = document.createElement('div')
  progressScreen.className = 'overlay-screen'
  progressScreen.innerHTML = `
    <h2>Night Garden</h2>
    <p id="loading-step">Weaving silk gradient &amp; botanical embroidery…</p>
    <div class="progress-track"><div class="progress-fill" id="loading-bar"></div></div>
  `
  stageRoot.appendChild(progressScreen)

  const stepEl = progressScreen.querySelector('#loading-step') as HTMLElement
  const barEl = progressScreen.querySelector('#loading-bar') as HTMLElement
  const setProgress = async (pct: number, text: string) => {
    barEl.style.width = `${pct}%`
    stepEl.textContent = text
    await nextFrame()
  }

  const store = new LampStore()
  const isRecordMode = new URLSearchParams(window.location.search).get('record') === '1'
  if (isRecordMode) {
    store.set('quality', 'high')
    store.set('soundEnabled', false)
    store.set('isOn', true)
    store.set('isPluggedIn', true)
    store.set('dimmer', 88)
    store.set('kelvin', 2700)
    store.set('breeze', 0.22)
    store.set('roomMode', 'evening')
    store.set('cameraPreset', 'whole')
    store.set('exploded', false)
  }
  const audio = new LampAudio()
  audio.setEnabled(store.get().soundEnabled)
  const initialQuality = store.get().quality
  const shadeTexSize = initialQuality === 'high' ? 2048 : 1024
  const propTexSize = initialQuality === 'high' ? 1024 : 512

  // 1. Procedural canvas textures (yielding between steps so loading bar animates smoothly)
  await setProgress(14, 'Dyeing silk dome & stitching irises and swallows…')
  const shadeTex = generateShadeTextures(shadeTexSize)

  await setProgress(42, 'Spinning antique metallic openwork lace…')
  const laceTex = generateLaceTextures(propTexSize)

  await setProgress(60, 'Veining green marble & patinating verdigris bronze…')
  const marbleTex = generateMarbleTextures(propTexSize)
  const patinaTex = generatePatinaAndBraidTextures(propTexSize)

  await setProgress(68, 'Carving Safavid walls, carpet floor & coffered ceiling…')
  const persianTex = generatePersianWallTextures(shadeTexSize)
  const persianRoomTex = generatePersianRoomTextures(propTexSize)

  await setProgress(86, 'Finishing walnut table, mirror & beaded fringe…')
  const roomTex = generateWoodAndWallTextures(propTexSize)

  // 2. Materials & Studio Scene
  const materials = createLampMaterialSuite(
    shadeTex,
    laceTex,
    marbleTex,
    patinaTex,
    roomTex,
    initialQuality === 'high'
  )
  const studio = createStudioScene(
    canvasMount,
    materials.tableWood,
    persianTex,
    persianRoomTex,
    initialQuality
  )

  // 3. Assemble Night Garden Lamp (lamp geometry, materials & physics remain untouched!)
  const lampRoot = new THREE.Group()
  lampRoot.name = 'night-garden-lamp'
  studio.scene.add(lampRoot)

  const baseAsm = createBaseAssembly(materials.marble, materials.bronze)
  const stemSocketAsm = createStemAndSocketAssembly(materials.bronze)
  const bulbAsm = createBulbAssembly(materials.bulbGlass, materials.filament, materials.wireFrame)
  const shadeAsm = createShadeAssembly(materials.silk, materials.wireFrame)
  const trimAsm = createTrimAssembly(materials.silverTrim, materials.silverCord, materials.lace)
  const finialAsm = createFinialAssembly(materials.finialSilver, materials.finialGlass)

  const fringeSim = new FringePendulumSim(132)
  const fringeAsm = createFringeAssembly(
    fringeSim,
    materials.beadThread,
    materials.seedBead,
    materials.facetedBead,
    materials.teardrop
  )
  const pullChainAsm = createPullChainAssembly(
    materials.pullChain,
    materials.tassel,
    materials.finialSilver
  )

  // Wall socket, ceramic plug & 64-segment Verlet indigo/gold power cord
  const plugAsm = createWallSocketAndPlugAssembly(
    persianTex,
    store.get().isPluggedIn,
    (plugged) => {
      store.set('isPluggedIn', plugged)
      plugAsm.setPluggedVisual(plugged)
      audio.playPlugClick(plugged)
    }
  )
  studio.scene.add(plugAsm.socketGroup, plugAsm.plugGroup, plugAsm.cordMesh)

  // Place marble foot & bronze collar separately inside base group for crisp exploded separation
  const marbleGroup = new THREE.Group()
  marbleGroup.add(baseAsm.marbleMesh, baseAsm.grommetMesh)
  const collarGroup = new THREE.Group()
  collarGroup.add(baseAsm.collarMesh)

  lampRoot.add(
    marbleGroup,
    collarGroup,
    stemSocketAsm.stemGroup,
    stemSocketAsm.socketGroup,
    bulbAsm.group,
    pullChainAsm.group,
    shadeAsm.group,
    trimAsm.group,
    fringeAsm.group,
    finialAsm.group
  )

  // 4. Title badge, clean mains/socket status display, interaction hint & exploded view callout layer
  const titleBadge = document.createElement('div')
  titleBadge.className = 'title-badge'
  titleBadge.innerHTML = `
    <h1>Night Garden</h1>
    <p>Embroidered Silk &amp; Beaded Table Lamp</p>
  `
  const mainsStatusBtn = document.createElement('button')
  mainsStatusBtn.type = 'button'
  mainsStatusBtn.className = 'mains-status-pill'
  mainsStatusBtn.title = 'Click to focus on the wall socket & plug'
  titleBadge.appendChild(mainsStatusBtn)
  stageRoot.appendChild(titleBadge)

  const syncMainsPill = () => {
    const s = store.get()
    mainsStatusBtn.classList.toggle('is-plugged', s.isPluggedIn)
    const label = s.isPluggedIn
      ? s.isOn
        ? 'Wall Socket: Plugged In · Lit'
        : 'Wall Socket: Plugged In · Off'
      : 'Wall Socket: Unplugged (Press P)'
    mainsStatusBtn.innerHTML = `<span class="mains-dot"></span><span>${label}</span>`
  }
  syncMainsPill()

  const hintEl = document.createElement('div')
  hintEl.className = 'interaction-hint'
  hintEl.textContent = 'Pull tassel (L) to switch · Drag wall plug (P) · Brush bead fringe · Drag to orbit'
  stageRoot.appendChild(hintEl)

  const labelsLayer = document.createElement('div')
  labelsLayer.className = 'exploded-labels-layer'
  stageRoot.appendChild(labelsLayer)

  const makePartCallout = (
    label: string,
    object: THREE.Object3D,
    offsetY: number,
    anchorLocal: THREE.Vector3
  ): ExplodePart => {
    const el = document.createElement('div')
    el.className = 'part-callout'
    el.textContent = label
    el.style.opacity = '0'
    labelsLayer.appendChild(el)
    return { label, object, baseY: object.position.y, offsetY, anchorLocal, el }
  }

  const explodeParts: ExplodePart[] = [
    makePartCallout('Green Marble Foot', marbleGroup, 0.0, new THREE.Vector3(0.11, 0.015, 0)),
    makePartCallout('Verdigris Collar', collarGroup, 0.035, new THREE.Vector3(0.06, 0.04, 0)),
    makePartCallout('Bronze Stem & Lotus Knop', stemSocketAsm.stemGroup, 0.075, new THREE.Vector3(0.03, 0.18, 0)),
    makePartCallout('Socket & Harp', stemSocketAsm.socketGroup, 0.125, new THREE.Vector3(0.06, 0.43, 0)),
    makePartCallout('Filament Bulb', bulbAsm.group, 0.165, new THREE.Vector3(0.032, 0.46, 0)),
    makePartCallout('Beaded Glass Fringe', fringeAsm.group, 0.195, new THREE.Vector3(0.19, 0.34, 0)),
    makePartCallout('Embroidered Silk Dome', shadeAsm.group, 0.255, new THREE.Vector3(0.17, 0.47, 0)),
    makePartCallout('Silver Braid & Openwork Lace', trimAsm.group, 0.315, new THREE.Vector3(0.18, 0.41, 0)),
    makePartCallout('Cobalt Glass Finial', finialAsm.group, 0.385, new THREE.Vector3(0.02, 0.61, 0)),
  ]

  // 5. Camera smooth glide controller
  const camGlide = {
    active: false,
    destPos: CAMERA_PRESET_POSES.whole.position.clone(),
    destTarget: CAMERA_PRESET_POSES.whole.target.clone(),
  }

  const triggerCameraPreset = (preset: CameraPreset) => {
    const pose = CAMERA_PRESET_POSES[preset]
    if (!pose) return
    if (prefersReducedMotion()) {
      studio.camera.position.copy(pose.position)
      studio.controls.target.copy(pose.target)
      studio.controls.update()
      camGlide.active = false
    } else {
      camGlide.destPos.copy(pose.position)
      camGlide.destTarget.copy(pose.target)
      camGlide.active = true
    }
  }

  // Apply saved preset immediately on load
  const initialPose = CAMERA_PRESET_POSES[store.get().cameraPreset]
  studio.camera.position.copy(initialPose.position)
  studio.controls.target.copy(initialPose.target)
  studio.controls.update()

  mainsStatusBtn.addEventListener('click', () => {
    store.set('cameraPreset', 'socket')
    triggerCameraPreset('socket')
  })

  const toggleLampWithSound = () => {
    const nowOn = store.toggleLamp()
    audio.playSwitchClick(nowOn)
    pullChainAsm.sim.impulseTassel(0.02, -0.18, 0.02)
  }

  const controlsUI = createControlsUI(stageRoot, store, {
    onToggleSwitch: toggleLampWithSound,
    onTogglePlug: () => plugAsm.sim.triggerAnimatedToggle(),
    onSelectPreset: (preset) => triggerCameraPreset(preset),
    onSavePng: () => {
      studio.render(store.get().quality === 'high')
      const url = studio.renderer.domElement.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = url
      a.download = `night-garden-lamp-${Date.now()}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      controlsUI.showToast('Saved PNG snapshot')
    },
    onReset: () => {
      store.reset()
      plugAsm.sim.initPose(true)
      plugAsm.setPluggedVisual(true)
      audio.setEnabled(store.get().soundEnabled)
      studio.setQuality(store.get().quality)
      materials.setQuality(store.get().quality === 'high')
      triggerCameraPreset('whole')
      controlsUI.showToast('Lamp, plug & camera reset')
    },
  })

  // Subscribe to settings changes
  const unsubStore = store.subscribe((s, key) => {
    syncMainsPill()
    if (key === 'soundEnabled' || !key) {
      audio.setEnabled(s.soundEnabled)
    }
    if (key === 'quality' || !key) {
      studio.setQuality(s.quality)
      materials.setQuality(s.quality === 'high')
    }
  })

  // 6. Real-life physical pointer interactions:
  //    - Pull chain down past threshold (16 mm) OR click tassel -> toggles lamp with metallic click!
  //    - Brush mouse/finger across glass bead fringe -> physically sweeps strands & plays glass tinkles!
  const raycaster = new THREE.Raycaster()
  const pointerNDC = new THREE.Vector2()
  const dragPlane = new THREE.Plane()
  const dragIntersect = new THREE.Vector3()
  const brushPlane = new THREE.Plane()
  const brushHit = new THREE.Vector3()
  const prevBrushHit = new THREE.Vector3()
  const scratchCamDir = new THREE.Vector3()
  const scratchPlaneOrigin = new THREE.Vector3()
  let hasPrevBrush = false

  let draggingChain = false
  let draggingPlug = false
  let chainSwitchedDuringDrag = false
  let chainPointerDownPos = { x: 0, y: 0 }
  let activePointerId = -1
  let isOrbiting = false
  const plugDragPlane = new THREE.Plane()
  const plugDragNormal = new THREE.Vector3()
  const plugDragHit = new THREE.Vector3()

  const updateNDC = (clientX: number, clientY: number) => {
    const rect = studio.renderer.domElement.getBoundingClientRect()
    pointerNDC.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
    pointerNDC.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
  }

  const canvasEl = studio.renderer.domElement

  const onPointerDown = (e: PointerEvent) => {
    camGlide.active = false
    updateNDC(e.clientX, e.clientY)
    raycaster.setFromCamera(pointerNDC, studio.camera)

    // 1. Check pull-chain tassel grab
    const chainHits = raycaster.intersectObject(pullChainAsm.hitTarget, false)
    if (chainHits.length > 0) {
      draggingChain = true
      chainSwitchedDuringDrag = false
      activePointerId = e.pointerId
      chainPointerDownPos = { x: e.clientX, y: e.clientY }
      studio.controls.enabled = false
      canvasEl.setPointerCapture(e.pointerId)
      canvasEl.style.cursor = 'grabbing'

      studio.camera.getWorldDirection(scratchCamDir)
      scratchCamDir.y = 0
      if (scratchCamDir.lengthSq() < 1e-4) scratchCamDir.set(0, 0, 1)
      scratchCamDir.normalize()
      dragPlane.setFromNormalAndCoplanarPoint(scratchCamDir, chainHits[0].point)
      pullChainAsm.sim.beginDrag(chainHits[0].point)
      return
    }

    // 2. Check ceramic wall-plug grab (orbit controls disabled during drag!)
    const plugHits = raycaster.intersectObject(plugAsm.plugHitTarget, false)
    if (plugHits.length > 0) {
      draggingPlug = true
      activePointerId = e.pointerId
      studio.controls.enabled = false
      canvasEl.setPointerCapture(e.pointerId)
      canvasEl.style.cursor = 'grabbing'

      // Inclined plane passing through the plug lets dragging pull smoothly OUT (+Z) from wall & onto table,
      // and push smoothly BACK (-Z) into the recessed wall socket!
      plugDragNormal.set(
        THREE.MathUtils.clamp((studio.camera.position.x - plugAsm.sim.plugPos.x) * 0.25, -0.25, 0.25),
        0.64,
        0.74
      ).normalize()
      plugDragPlane.setFromNormalAndCoplanarPoint(plugDragNormal, plugAsm.sim.plugPos)
      plugAsm.sim.beginDrag(plugHits[0].point)
      return
    }

    isOrbiting = true
  }

  const onPointerMove = (e: PointerEvent) => {
    updateNDC(e.clientX, e.clientY)
    raycaster.setFromCamera(pointerNDC, studio.camera)

    if (draggingChain && e.pointerId === activePointerId) {
      if (raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
        const travel = pullChainAsm.sim.updateDrag(dragIntersect)
        if (!chainSwitchedDuringDrag && travel >= 0.016) {
          chainSwitchedDuringDrag = true
          const nowOn = store.toggleLamp()
          audio.playSwitchClick(nowOn)
        }
      }
      return
    }

    if (draggingPlug && e.pointerId === activePointerId) {
      if (raycaster.ray.intersectPlane(plugDragPlane, plugDragHit)) {
        plugAsm.sim.updateDrag(plugDragHit)
      }
      return
    }

    // Hover cursor cue over tassel or ceramic wall plug
    if (!isOrbiting && e.pointerType === 'mouse') {
      const tasselHover = raycaster.intersectObject(pullChainAsm.hitTarget, false)
      const plugHover = tasselHover.length === 0 ? raycaster.intersectObject(plugAsm.plugHitTarget, false) : []
      canvasEl.style.cursor = tasselHover.length > 0 || plugHover.length > 0 ? 'grab' : ''
    }

    // Brush across beaded fringe (works on hover for mouse, or non-orbiting touch sweeps)
    if (!isOrbiting || e.pointerType === 'touch') {
      studio.camera.getWorldDirection(scratchCamDir)
      scratchCamDir.y = 0
      if (scratchCamDir.lengthSq() < 1e-4) scratchCamDir.set(0, 0, 1)
      scratchCamDir.normalize()

      const fringeCenterY = 0.34 + fringeAsm.group.position.y
      scratchPlaneOrigin.set(0, fringeCenterY, 0)
      brushPlane.setFromNormalAndCoplanarPoint(scratchCamDir, scratchPlaneOrigin)
      if (raycaster.ray.intersectPlane(brushPlane, brushHit)) {
        if (hasPrevBrush) {
          const vx = (brushHit.x - prevBrushHit.x) * 30
          const vz = (brushHit.z - prevBrushHit.z) * 30
          const hitStrength = fringeSim.applyBrush(raycaster.ray, vx, vz, fringeAsm.group.position.y)
          if (hitStrength > 0.12) {
            audio.playGlassTinkle(hitStrength)
          }
        }
        prevBrushHit.copy(brushHit)
        hasPrevBrush = true
      }
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    if (draggingChain && e.pointerId === activePointerId) {
      const moveDist = Math.hypot(
        e.clientX - chainPointerDownPos.x,
        e.clientY - chainPointerDownPos.y
      )
      // Clean click on tassel (without dragging far) also switches the lamp!
      if (!chainSwitchedDuringDrag && moveDist < 12) {
        chainSwitchedDuringDrag = true
        const nowOn = store.toggleLamp()
        audio.playSwitchClick(nowOn)
        pullChainAsm.sim.impulseTassel(0.015, -0.22, 0.015)
      }
      pullChainAsm.sim.endDrag(chainSwitchedDuringDrag)
      draggingChain = false
      activePointerId = -1
      studio.controls.enabled = true
      canvasEl.style.cursor = ''
      if (canvasEl.hasPointerCapture(e.pointerId)) {
        canvasEl.releasePointerCapture(e.pointerId)
      }
    }
    if (draggingPlug && e.pointerId === activePointerId) {
      plugAsm.sim.endDrag()
      draggingPlug = false
      activePointerId = -1
      studio.controls.enabled = true
      canvasEl.style.cursor = ''
      if (canvasEl.hasPointerCapture(e.pointerId)) {
        canvasEl.releasePointerCapture(e.pointerId)
      }
    }
    isOrbiting = false
    hasPrevBrush = false
  }

  // Smooth keyboard room walking state (Arrow keys + WASD + Q/E look turn)
  const pressedKeys = new Set<string>()
  const walkForward = new THREE.Vector3()
  const walkRight = new THREE.Vector3()
  const walkDelta = new THREE.Vector3()
  const worldUp = new THREE.Vector3(0, 1, 0)

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    const k = e.key
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault()
      pressedKeys.add(k)
      camGlide.active = false
      return
    }
    const low = k.toLowerCase()
    if (low === 'w' || low === 'a' || low === 's' || low === 'd' || low === 'q' || low === 'e' || k === 'Shift') {
      pressedKeys.add(low)
      camGlide.active = false
      return
    }
    if (low === 'l') {
      toggleLampWithSound()
    } else if (low === 'p') {
      plugAsm.sim.triggerAnimatedToggle()
    }
  }

  const onKeyUp = (e: KeyboardEvent) => {
    pressedKeys.delete(e.key)
    pressedKeys.delete(e.key.toLowerCase())
  }

  const onWindowBlur = () => {
    pressedKeys.clear()
  }

  const onResize = () => {
    studio.resize(canvasMount.clientWidth, canvasMount.clientHeight)
  }

  canvasEl.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onWindowBlur)
  window.addEventListener('resize', onResize)

  // Pause rendering cleanly when browser tab is hidden
  let tabHidden = document.hidden
  const onVisibilityChange = () => {
    tabHidden = document.hidden
    lastFrameMs = performance.now()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)

  // 7. Continuous Physical State & Render Loop (ZERO per-frame object allocations!)
  let filamentGlow = store.get().isOn && store.get().isPluggedIn ? 1 : 0
  let nightWeight = store.get().roomMode === 'night' ? 1 : 0
  let eveningWeight = store.get().roomMode === 'evening' ? 1 : 0
  let daylightWeight = store.get().roomMode === 'daylight' ? 1 : 0
  let explodeBlend = store.get().exploded ? 1 : 0

  const tempKelvinColor = new THREE.Color()
  const silkWarmTint = new THREE.Color('#f0aa6e')
  const silkEmissiveColor = new THREE.Color()
  const diffuseColor = new THREE.Color()
  const projVec = new THREE.Vector3()
  const bgTemp = new THREE.Color()

  // Automatic quality fallback monitor if sustained FPS drops below 24 fps in High mode
  let slowFrameStreak = 0
  let autoFallbackTriggered = isRecordMode

  await setProgress(100, 'Ready')
  progressScreen.classList.add('is-hidden')
  if (isRecordMode) {
    progressScreen.remove()
    document.querySelectorAll('.title-badge, .interaction-hint, .controls-shell, .status-toast, .exploded-labels-layer').forEach((el) => {
      ;(el as HTMLElement).style.display = 'none'
    })
    studio.controls.enabled = false
    studio.controls.enableDamping = false
    studio.renderer.setPixelRatio(1)
    studio.resize(canvasMount.clientWidth, canvasMount.clientHeight)
  } else {
    window.setTimeout(() => progressScreen.remove(), 420)
  }

  let rafId = 0
  let lastFrameMs = performance.now()

  const stepFrame = (rawDt: number) => {
    const s = store.get()

    // Automatic low-quality fallback on sustained slow frames (> 45 ms)
    if (s.quality === 'high' && !autoFallbackTriggered) {
      if (rawDt > 0.044) {
        slowFrameStreak++
        if (slowFrameStreak > 45) {
          autoFallbackTriggered = true
          store.set('quality', 'low')
          controlsUI.showToast('Switched to Low quality for smoother frame rate')
        }
      } else {
        slowFrameStreak = Math.max(0, slowFrameStreak - 1)
      }
    }

    // 1. Incandescent tungsten thermal inertia: light requires mains power (plugged in AND switched on!)
    const targetOn = s.isOn && s.isPluggedIn && s.dimmer > 0 ? 1 : 0
    const rampRate = targetOn > filamentGlow ? 1 / 0.15 : 1 / 0.25
    if (filamentGlow < targetOn) {
      filamentGlow = Math.min(targetOn, filamentGlow + rawDt * rampRate)
    } else if (filamentGlow > targetOn) {
      filamentGlow = Math.max(targetOn, filamentGlow - rawDt * rampRate)
    }
    // Realistic thermal S-curve + perceptual incandescent dimmer law
    const thermal = filamentGlow * filamentGlow * (3 - 2 * filamentGlow)
    const dimNorm = s.dimmer / 100
    const luminousFlux = Math.pow(dimNorm, 1.42) * thermal
    const silkGlowFactor = Math.pow(dimNorm, 0.88) * thermal

    // Effective Kelvin shifts warmly toward glowing amber-ember (1780 K) as filament dims or cools
    const effectiveKelvin = THREE.MathUtils.lerp(1780, s.kelvin, 0.28 + 0.72 * Math.pow(Math.max(0, luminousFlux), 0.55))
    kelvinToColor(effectiveKelvin, tempKelvinColor)

    // 2. Smooth 3-mode Room Lighting cross-fade (Night = true pitch-black dark room | Evening | Daylight)
    const roomStep = prefersReducedMotion() ? 1 : 1 - Math.exp(-5.0 * rawDt)
    const tNight = s.roomMode === 'night' ? 1 : 0
    const tEvening = s.roomMode === 'evening' ? 1 : 0
    const tDaylight = s.roomMode === 'daylight' ? 1 : 0
    nightWeight += (tNight - nightWeight) * roomStep
    eveningWeight += (tEvening - eveningWeight) * roomStep
    daylightWeight += (tDaylight - daylightWeight) * roomStep

    // Snap tiny residuals to exact 0 so Night blackout is 100% pure zero light
    if (tNight === 1 && nightWeight > 0.996) {
      nightWeight = 1
      eveningWeight = 0
      daylightWeight = 0
    } else if (tEvening === 1 && eveningWeight > 0.996) {
      nightWeight = 0
      eveningWeight = 1
      daylightWeight = 0
    } else if (tDaylight === 1 && daylightWeight > 0.996) {
      nightWeight = 0
      eveningWeight = 0
      daylightWeight = 1
    }

    // 3. Drive Bulb, Direct Shadow Pool, Diffused Silk Glow, Indirect Lamp Radiosity & Bloom together!
    //    In Night mode the lamp is the SOLE light source — gentle eye-adaptation boost when lit, exact 0 when off!
    const nightBoost = 1 + 0.16 * nightWeight
    studio.bulbLight.color.copy(tempKelvinColor)
    studio.bulbLight.intensity = 6.2 * luminousFlux * nightBoost
    studio.bulbLight.position.y = 0.460 + bulbAsm.group.position.y

    diffuseColor.copy(tempKelvinColor).lerp(silkWarmTint, 0.36)
    studio.silkDiffuseLight.color.copy(diffuseColor)
    studio.silkDiffuseLight.intensity = 1.55 * luminousFlux * nightBoost
    studio.silkDiffuseLight.position.y = 0.475 + shadeAsm.group.position.y

    // Indirect warm room bounce strictly proportional to lamp luminous flux (0.0 when lamp OFF!)
    studio.lampBounceLight.color.copy(diffuseColor)
    studio.lampBounceLight.intensity = 0.18 * luminousFlux * (0.65 + 0.35 * nightWeight)

    silkEmissiveColor.copy(tempKelvinColor)
    materials.silk.emissive.copy(silkEmissiveColor)
    materials.silk.emissiveIntensity = 1.72 * silkGlowFactor

    materials.filament.emissive.copy(tempKelvinColor)
    materials.filament.emissiveIntensity = 11.5 * thermal * (0.25 + 0.75 * dimNorm)
    materials.bulbGlass.emissive.copy(tempKelvinColor)
    materials.bulbGlass.emissiveIntensity = 1.25 * silkGlowFactor

    // Zero bloom when completely dark in Night mode; restrained sparkle when lit
    studio.bloomPass.strength = (0.04 * (eveningWeight + daylightWeight) + 0.24 * silkGlowFactor)

    // Hide socket pilot jewel in pitch-black Night mode when lamp is off so literally nothing is seen!
    plugAsm.setPluggedVisual(s.isPluggedIn && (nightWeight < 0.95 || luminousFlux > 0.005))

    // Ambient room lights: EXACT 0.0 in Night mode so nothing is visible when lamp is OFF!
    bgTemp.setRGB(
      studio.nightBg.r * nightWeight + studio.eveningBg.r * eveningWeight + studio.daylightBg.r * daylightWeight,
      studio.nightBg.g * nightWeight + studio.eveningBg.g * eveningWeight + studio.daylightBg.g * daylightWeight,
      studio.nightBg.b * nightWeight + studio.eveningBg.b * eveningWeight + studio.daylightBg.b * daylightWeight
    )
    if (studio.scene.background instanceof THREE.Color) {
      studio.scene.background.copy(bgTemp)
    }
    // Dynamic IBL: 0.0 when Night + OFF; subtle warm metallic/bead reflection (0.14 * flux) when Night + ON!
    const roomEnvBase = 0.0 * nightWeight + 0.22 * eveningWeight + 0.78 * daylightWeight
    studio.scene.environmentIntensity = roomEnvBase + 0.14 * luminousFlux * nightWeight

    studio.keyLight.intensity = 0.0 * nightWeight + 0.38 * eveningWeight + 2.05 * daylightWeight
    studio.rimLight.intensity = 0.0 * nightWeight + 0.28 * eveningWeight + 0.72 * daylightWeight
    studio.hemiLight.intensity = 0.0 * nightWeight + 0.16 * eveningWeight + 0.85 * daylightWeight
    studio.renderer.toneMappingExposure = 1.08 * nightWeight + 1.04 * eveningWeight + 1.02 * daylightWeight

    // 4. Smooth Exploded View vertical assembly separation + floating labels
    const targetExplode = s.exploded ? 1 : 0
    const expStep = prefersReducedMotion() ? 1 : 1 - Math.exp(-6.0 * rawDt)
    explodeBlend += (targetExplode - explodeBlend) * expStep
    const expEase = explodeBlend * explodeBlend * (3 - 2 * explodeBlend)

    for (let i = 0; i < explodeParts.length; i++) {
      const part = explodeParts[i]
      part.object.position.y = part.baseY + part.offsetY * expEase
    }
    // Keep pull-chain anchor synced with socket during Exploded View
    pullChainAsm.sim.setAnchor(0.026, 0.416 + stemSocketAsm.socketGroup.position.y, 0.026)

    // Project 3D part labels when Exploded View is open
    const viewW = canvasMount.clientWidth
    const viewH = canvasMount.clientHeight
    for (let i = 0; i < explodeParts.length; i++) {
      const part = explodeParts[i]
      if (expEase < 0.08) {
        part.el.style.opacity = '0'
        continue
      }
      projVec.copy(part.anchorLocal)
      projVec.y += part.object.position.y
      projVec.project(studio.camera)
      if (projVec.z > 1) {
        part.el.style.opacity = '0'
        continue
      }
      const sx = (projVec.x * 0.5 + 0.5) * viewW
      const sy = (-projVec.y * 0.5 + 0.5) * viewH
      part.el.style.left = `${sx}px`
      part.el.style.top = `${sy}px`
      part.el.style.opacity = String(Math.min(1, (expEase - 0.08) * 1.4))
    }

    // 5. Fixed-timestep 1/120 s Physics (132 fringe pendulums + Verlet pull-chain + 64-seg power cable)
    const activeBreeze = prefersReducedMotion() ? 0 : s.breeze
    fringeSim.update(rawDt, activeBreeze)
    fringeAsm.updateFromSim(fringeSim)

    pullChainAsm.sim.update(rawDt, activeBreeze)
    pullChainAsm.updateFromSim()

    plugAsm.sim.update(rawDt)
    plugAsm.updateFromSim()

    // 6. Smooth Arrow-key / WASD Room Walking + Camera Preset Glide
    const moveFwd =
      (pressedKeys.has('ArrowUp') || pressedKeys.has('w') ? 1 : 0) -
      (pressedKeys.has('ArrowDown') || pressedKeys.has('s') ? 1 : 0)
    const moveStrafe =
      (pressedKeys.has('ArrowRight') || pressedKeys.has('d') ? 1 : 0) -
      (pressedKeys.has('ArrowLeft') || pressedKeys.has('a') ? 1 : 0)
    const yawTurn = (pressedKeys.has('q') ? 1 : 0) - (pressedKeys.has('e') ? 1 : 0)

    if (moveFwd !== 0 || moveStrafe !== 0) {
      camGlide.active = false
      studio.camera.getWorldDirection(walkForward)
      walkForward.y = 0
      if (walkForward.lengthSq() > 1e-6) walkForward.normalize()
      else walkForward.set(0, 0, -1)
      walkRight.crossVectors(walkForward, worldUp).normalize()

      const walkSpeed = pressedKeys.has('shift') ? 2.2 : 1.35
      walkDelta
        .set(0, 0, 0)
        .addScaledVector(walkForward, moveFwd)
        .addScaledVector(walkRight, moveStrafe)
      if (walkDelta.lengthSq() > 1e-6) {
        walkDelta.normalize().multiplyScalar(walkSpeed * rawDt)
        studio.camera.position.add(walkDelta)
        studio.controls.target.add(walkDelta)
      }
    }

    if (yawTurn !== 0) {
      camGlide.active = false
      walkDelta.subVectors(studio.controls.target, studio.camera.position)
      walkDelta.applyAxisAngle(worldUp, yawTurn * 1.45 * rawDt)
      studio.controls.target.copy(studio.camera.position).add(walkDelta)
    }

    if (camGlide.active) {
      const gAlpha = 1 - Math.exp(-5.5 * rawDt)
      studio.camera.position.lerp(camGlide.destPos, gAlpha)
      studio.controls.target.lerp(camGlide.destTarget, gAlpha)
      if (
        studio.camera.position.distanceTo(camGlide.destPos) < 0.002 &&
        studio.controls.target.distanceTo(camGlide.destTarget) < 0.002
      ) {
        studio.camera.position.copy(camGlide.destPos)
        studio.controls.target.copy(camGlide.destTarget)
        camGlide.active = false
      }
    }

    if (!isRecordMode) {
      studio.controls.update()
      // Keep walker smoothly inside all 4 Safavid room walls, above tabletop when over table, and below ceiling
      const camOverTable =
        Math.abs(studio.camera.position.x) < 0.80 &&
        studio.camera.position.z > WALL_Z &&
        studio.camera.position.z < 0.62
      const minCamY = camOverTable ? 0.06 : -0.42
      studio.camera.position.x = THREE.MathUtils.clamp(
        studio.camera.position.x,
        -SIDE_WALL_X + 0.16,
        SIDE_WALL_X - 0.16
      )
      studio.camera.position.y = THREE.MathUtils.clamp(
        studio.camera.position.y,
        minCamY,
        CEILING_Y - 0.14
      )
      studio.camera.position.z = THREE.MathUtils.clamp(
        studio.camera.position.z,
        WALL_Z + 0.14,
        FRONT_WALL_Z - 0.18
      )
      studio.controls.target.x = THREE.MathUtils.clamp(
        studio.controls.target.x,
        -SIDE_WALL_X + 0.12,
        SIDE_WALL_X - 0.12
      )
      studio.controls.target.y = THREE.MathUtils.clamp(
        studio.controls.target.y,
        -0.45,
        CEILING_Y - 0.10
      )
      studio.controls.target.z = THREE.MathUtils.clamp(
        studio.controls.target.z,
        WALL_Z + 0.02,
        FRONT_WALL_Z - 0.12
      )
    }

    // 7. Render frame (HDR Bloom composer in High quality, direct WebGL in Low quality)
    studio.render(s.quality === 'high')
  }

  const brushRay = new THREE.Ray()
  ;(window as unknown as Record<string, unknown>).__studioRecorder = {
    ready: true,
    canvas: studio.renderer.domElement,
    setCamera: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov?: number) => {
      camGlide.active = false
      studio.camera.position.set(px, py, pz)
      studio.controls.target.set(tx, ty, tz)
      if (typeof fov === 'number' && Math.abs(studio.camera.fov - fov) > 1e-4) {
        studio.camera.fov = fov
        studio.camera.updateProjectionMatrix()
      }
      studio.camera.lookAt(tx, ty, tz)
    },
    setState: (patch: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(patch)) {
        store.set(k as keyof ReturnType<typeof store.get>, v as never)
      }
    },
    setPlugged: (plugged: boolean) => {
      if (store.get().isPluggedIn !== plugged) {
        plugAsm.sim.triggerAnimatedToggle()
      }
    },
    tugChain: () => {
      store.toggleLamp()
      pullChainAsm.sim.impulseTassel(0.03, -0.22, 0.03)
    },
    brushFringeAt: (px: number, py: number, pz: number, vx: number, vz: number) => {
      brushRay.origin.set(px, py, pz + 0.25)
      brushRay.direction.set(0, 0, -1)
      fringeSim.applyBrush(brushRay, vx, vz, fringeAsm.group.position.y)
    },
    step: (dt: number) => stepFrame(dt),
  }

  const tick = (nowMs: number) => {
    rafId = window.requestAnimationFrame(tick)
    if (tabHidden) return
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000))
    lastFrameMs = nowMs
    stepFrame(rawDt)
  }

  if (!isRecordMode) {
    rafId = window.requestAnimationFrame(tick)
  } else {
    stepFrame(1 / 60)
  }

  // Clean resource disposal on page teardown
  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(rafId)
    unsubStore()
    canvasEl.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', onWindowBlur)
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    controlsUI.dispose()
    audio.dispose()
    baseAsm.dispose()
    stemSocketAsm.dispose()
    bulbAsm.dispose()
    shadeAsm.dispose()
    trimAsm.dispose()
    fringeAsm.dispose()
    pullChainAsm.dispose()
    finialAsm.dispose()
    plugAsm.dispose()
    materials.dispose()
    shadeTex.dispose()
    laceTex.dispose()
    marbleTex.dispose()
    patinaTex.dispose()
    persianTex.dispose()
    persianRoomTex.dispose()
    roomTex.dispose()
    studio.dispose()
  })
}

void bootstrap()
