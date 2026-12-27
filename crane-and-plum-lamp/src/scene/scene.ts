import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { CameraViewId, QualityTier, kelvinToColor, prefersReducedMotion } from '../state'
import { TABLE_CENTER_Z, TABLE_TOP_Y } from './furniture'
import { ROOM_HALF, ROOM_HEIGHT } from './room'

interface CameraPreset {
  pos: THREE.Vector3
  target: THREE.Vector3
}

export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  room: {
    pos: new THREE.Vector3(-1.38, 1.52, 1.52),
    target: new THREE.Vector3(0.18, 1.24, -1.05),
  },
  lamp: {
    pos: new THREE.Vector3(0.32, 1.24, -0.18),
    target: new THREE.Vector3(0.08, 1.14, -1.48),
  },
  shade: {
    pos: new THREE.Vector3(0.28, 1.32, -0.94),
    target: new THREE.Vector3(0.0, 1.29, TABLE_CENTER_Z),
  },
  socket: {
    pos: new THREE.Vector3(0.66, 1.02, -1.14),
    target: new THREE.Vector3(0.55, 0.94, -1.78),
  },
  mirror: {
    pos: new THREE.Vector3(-0.36, 1.46, -0.40),
    target: new THREE.Vector3(0.0, 1.44, -1.78),
  },
  ceiling: {
    pos: new THREE.Vector3(0.02, 1.15, 0.42),
    target: new THREE.Vector3(0.0, 2.76, -0.04),
  },
}

export interface RoomSceneHandle {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  controls: OrbitControls
  setQuality: (quality: QualityTier) => void
  setLampEmission: (level: number, kelvin: number) => void
  setRoomDaylightMix: (mix: number) => void
  goToView: (view: CameraViewId, instant?: boolean) => void
  cancelCameraGlide: () => void
  walkBy: (forwardInput: number, strafeInput: number, yawInput: number, fast: boolean, dt: number) => void
  update: (dt: number) => void
  render: () => void
  resize: () => void
  capturePngDataUrl: () => string
  dispose: () => void
}

export function createRoomScene(
  container: HTMLElement,
  initialQuality: QualityTier,
  initialView: CameraViewId
): RoomSceneHandle {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0c1118')

  const width = Math.max(1, container.clientWidth)
  const height = Math.max(1, container.clientHeight)

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialQuality === 'high' ? 2 : 1.5))
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  container.appendChild(renderer.domElement)

  const camera = new THREE.PerspectiveCamera(44, width / height, 0.03, 25)
  const initPreset = CAMERA_PRESETS[initialView] ?? CAMERA_PRESETS.lamp
  camera.position.copy(initPreset.pos)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(initPreset.target)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.enablePan = true
  controls.panSpeed = 0.72
  controls.rotateSpeed = 0.72
  controls.minDistance = 0.22
  controls.maxDistance = 4.45
  controls.maxPolarAngle = Math.PI * 0.95
  controls.minPolarAngle = 0.06
  controls.update()

  // Subtle PMREM environment for realistic porcelain, brass, jade & mirror glints
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const envTarget = pmrem.fromScene(roomEnv, 0.04)
  scene.environment = envTarget.texture
  scene.environmentIntensity = 0.24
  roomEnv.dispose()
  pmrem.dispose()

  // --- LIGHTING ---
  const bulbWorldY = TABLE_TOP_Y + 0.50 // 1.25 m
  const warmColor = kelvinToColor(2700)

  // 1. Main warm incandescent lamp bulb PointLight (~470 lumens, decay 2, soft shadows)
  const mainLampLight = new THREE.PointLight(warmColor, 38, 7.5, 2)
  mainLampLight.position.set(0, bulbWorldY, TABLE_CENTER_Z)
  mainLampLight.castShadow = true
  mainLampLight.shadow.mapSize.set(
    initialQuality === 'high' ? 1024 : 512,
    initialQuality === 'high' ? 1024 : 512
  )
  mainLampLight.shadow.bias = -0.0005
  mainLampLight.shadow.normalBias = 0.015
  mainLampLight.shadow.radius = 3.2
  mainLampLight.shadow.camera.near = 0.04
  mainLampLight.shadow.camera.far = 5.5
  scene.add(mainLampLight)

  // 2. Weak unshadowed PointLight simulating warm glow diffusing through the silk shade
  const silkDiffLight = new THREE.PointLight(warmColor, 6.2, 6.0, 2)
  silkDiffLight.position.set(0, bulbWorldY + 0.04, TABLE_CENTER_Z + 0.05)
  silkDiffLight.castShadow = false
  scene.add(silkDiffLight)

  // 3. Cool Moonlight (shifts to sunlit daylight) shining through the left ice-crack lattice window
  const moonLight = new THREE.SpotLight('#9cc0f2', 14, 9.5, 0.74, 0.28, 1.35)
  moonLight.position.set(-3.35, 2.08, -0.58)
  moonLight.target.position.set(0.55, 0.0, -0.22)
  moonLight.castShadow = true
  moonLight.shadow.mapSize.set(
    initialQuality === 'high' ? 1024 : 512,
    initialQuality === 'high' ? 1024 : 512
  )
  moonLight.shadow.bias = -0.0004
  moonLight.shadow.normalBias = 0.014
  moonLight.shadow.radius = 2.0
  moonLight.shadow.camera.near = 1.1
  moonLight.shadow.camera.far = 7.5
  scene.add(moonLight)
  scene.add(moonLight.target)

  // 4. Very soft ceiling fill & hemisphere bounce so art, ceiling roundel, and porcelain read even when off
  const hemiFill = new THREE.HemisphereLight('#9db2cc', '#382a20', 0.28)
  scene.add(hemiFill)

  const ceilingFill = new THREE.PointLight('#cdd6e2', 2.2, 7.0, 1.5)
  ceilingFill.position.set(0.0, 2.48, -0.15)
  scene.add(ceilingFill)

  // --- POST-PROCESSING (EffectComposer + RenderPass + restrained UnrealBloomPass + OutputPass) ---
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(renderer.getPixelRatio())
  composer.setSize(width, height)

  const renderPass = new RenderPass(scene, camera)
  composer.addPass(renderPass)

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.18, 0.45, 1.06)
  composer.addPass(bloomPass)

  const outputPass = new OutputPass()
  composer.addPass(outputPass)

  let currentQuality: QualityTier = initialQuality

  // Camera glide state (zero per-frame allocations)
  let gliding = false
  let glideT = 0
  const glideDuration = 0.75
  const glideFromPos = new THREE.Vector3()
  const glideToPos = new THREE.Vector3()
  const glideFromTarget = new THREE.Vector3()
  const glideToTarget = new THREE.Vector3()

  // Reusable colors for smooth transitions
  const scratchLampCol = new THREE.Color()
  const nightMoonCol = new THREE.Color('#9cc0f2')
  const daySunCol = new THREE.Color('#fff1d9')
  const nightHemiSky = new THREE.Color('#8ea5c4')
  const dayHemiSky = new THREE.Color('#e8eff7')
  const nightHemiGnd = new THREE.Color('#34261c')
  const dayHemiGnd = new THREE.Color('#7a6552')

  // Reusable scratch vectors for smooth Arrow-key / WASD walking (zero per-frame allocations)
  const walkForward = new THREE.Vector3()
  const walkRight = new THREE.Vector3()
  const walkDelta = new THREE.Vector3()
  const worldUp = new THREE.Vector3(0, 1, 0)

  const clampCameraInsideRoom = () => {
    const pad = 0.16
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -ROOM_HALF + pad, ROOM_HALF - pad)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -ROOM_HALF + pad, ROOM_HALF - pad)
    // Stay above altar table when positioned over it, otherwise allow walking at any natural eye height
    const overTable =
      Math.abs(camera.position.x) < 0.68 && camera.position.z < -1.14
    const minY = overTable ? TABLE_TOP_Y + 0.10 : 0.24
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, minY, ROOM_HEIGHT - 0.16)

    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -ROOM_HALF + 0.06, ROOM_HALF - 0.06)
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -ROOM_HALF + 0.02, ROOM_HALF - 0.06)
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.12, ROOM_HEIGHT - 0.04)
  }

  return {
    scene,
    camera,
    renderer,
    controls,

    setQuality: (quality) => {
      currentQuality = quality
      const dpr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5)
      renderer.setPixelRatio(dpr)
      composer.setPixelRatio(dpr)
      const sm = quality === 'high' ? 1024 : 512
      mainLampLight.shadow.mapSize.set(sm, sm)
      mainLampLight.shadow.map?.dispose()
      mainLampLight.shadow.map = null
      moonLight.shadow.mapSize.set(sm, sm)
      moonLight.shadow.map?.dispose()
      moonLight.shadow.map = null
    },

    setLampEmission: (level, kelvin) => {
      kelvinToColor(kelvin, scratchLampCol)
      mainLampLight.color.copy(scratchLampCol)
      silkDiffLight.color.copy(scratchLampCol)

      // 470 lumens ≈ 37.4 cd at 100% dimmer with physical decay = 2
      mainLampLight.intensity = 38.0 * level
      silkDiffLight.intensity = 6.8 * level
      bloomPass.strength = 0.04 + 0.17 * level
    },

    setRoomDaylightMix: (mix) => {
      moonLight.color.lerpColors(nightMoonCol, daySunCol, mix)
      moonLight.intensity = THREE.MathUtils.lerp(16.5, 34.0, mix)

      hemiFill.color.lerpColors(nightHemiSky, dayHemiSky, mix)
      hemiFill.groundColor.lerpColors(nightHemiGnd, dayHemiGnd, mix)
      hemiFill.intensity = THREE.MathUtils.lerp(0.28, 0.85, mix)

      ceilingFill.intensity = THREE.MathUtils.lerp(2.4, 8.5, mix)
      scene.environmentIntensity = THREE.MathUtils.lerp(0.24, 0.62, mix)
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.08, 1.12, mix)
    },

    goToView: (view, instant = false) => {
      const preset = CAMERA_PRESETS[view]
      if (!preset) return
      if (instant || prefersReducedMotion()) {
        gliding = false
        camera.position.copy(preset.pos)
        controls.target.copy(preset.target)
        clampCameraInsideRoom()
        controls.update()
        return
      }
      glideFromPos.copy(camera.position)
      glideToPos.copy(preset.pos)
      glideFromTarget.copy(controls.target)
      glideToTarget.copy(preset.target)
      glideT = 0
      gliding = true
    },

    cancelCameraGlide: () => {
      gliding = false
    },

    walkBy: (forwardInput, strafeInput, yawInput, fast, dt) => {
      if (forwardInput !== 0 || strafeInput !== 0) {
        gliding = false
        camera.getWorldDirection(walkForward)
        walkForward.y = 0
        if (walkForward.lengthSq() > 1e-6) walkForward.normalize()
        else walkForward.set(0, 0, -1)
        walkRight.crossVectors(walkForward, worldUp).normalize()

        const speed = fast ? 2.2 : 1.35
        walkDelta
          .set(0, 0, 0)
          .addScaledVector(walkForward, forwardInput)
          .addScaledVector(walkRight, strafeInput)
        if (walkDelta.lengthSq() > 1e-6) {
          walkDelta.normalize().multiplyScalar(speed * dt)
          camera.position.add(walkDelta)
          controls.target.add(walkDelta)
        }
      }
      if (yawInput !== 0) {
        gliding = false
        walkDelta.subVectors(controls.target, camera.position)
        walkDelta.applyAxisAngle(worldUp, yawInput * 1.45 * dt)
        controls.target.copy(camera.position).add(walkDelta)
      }
    },

    update: (dt) => {
      if (gliding) {
        glideT = Math.min(1, glideT + dt / glideDuration)
        const s = glideT < 0.5 ? 2 * glideT * glideT : 1 - Math.pow(-2 * glideT + 2, 2) / 2
        camera.position.lerpVectors(glideFromPos, glideToPos, s)
        controls.target.lerpVectors(glideFromTarget, glideToTarget, s)
        if (glideT >= 1) gliding = false
      }
      controls.update()
      clampCameraInsideRoom()
    },

    render: () => {
      if (currentQuality === 'high') {
        composer.render()
      } else {
        renderer.render(scene, camera)
      }
    },

    resize: () => {
      const w = Math.max(1, container.clientWidth)
      const h = Math.max(1, container.clientHeight)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      composer.setSize(w, h)
      bloomPass.resolution.set(w, h)
    },

    capturePngDataUrl: () => {
      if (currentQuality === 'high') composer.render()
      else renderer.render(scene, camera)
      return renderer.domElement.toDataURL('image/png')
    },

    dispose: () => {
      controls.dispose()
      composer.dispose()
      envTarget.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
