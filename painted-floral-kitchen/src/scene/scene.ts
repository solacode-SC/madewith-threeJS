import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { CameraViewId, LightMood, QualityTier, prefersReducedMotion } from '../state'
import { KitchenSurfaceTextures } from '../textures/surfaces'
import { CottageRoomHandle, createCottageRoom } from './cottageRoom'

export interface CameraPreset {
  pos: THREE.Vector3
  target: THREE.Vector3
}

export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  photo: {
    pos: new THREE.Vector3(0.0, 1.28, 4.98),
    target: new THREE.Vector3(0.0, 1.15, 0.16),
  },
  room: {
    pos: new THREE.Vector3(1.85, 1.48, 4.35),
    target: new THREE.Vector3(-0.22, 1.12, 0.30),
  },
  stove: {
    pos: new THREE.Vector3(-1.32, 1.32, 1.48),
    target: new THREE.Vector3(-1.86, 0.90, 0.30),
  },
  sink: {
    pos: new THREE.Vector3(0.36, 1.15, 1.42),
    target: new THREE.Vector3(0.32, 0.87, 0.24),
  },
  upper: {
    pos: new THREE.Vector3(0.0, 1.62, 2.25),
    target: new THREE.Vector3(0.0, 1.60, 0.16),
  },
  undersink: {
    pos: new THREE.Vector3(0.36, 0.44, 1.56),
    target: new THREE.Vector3(0.35, 0.35, 0.22),
  },
  drawers: {
    pos: new THREE.Vector3(-0.22, 0.96, 1.82),
    target: new THREE.Vector3(-0.14, 0.56, 0.36),
  },
  artwork: {
    pos: new THREE.Vector3(0.0, 1.54, 1.65),
    target: new THREE.Vector3(0.0, 1.56, 0.30),
  },
}

export interface KitchenSceneHandle {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  controls: OrbitControls
  cottageRoom: CottageRoomHandle
  setQuality: (quality: QualityTier) => void
  setLightMood: (mood: LightMood, dt: number, pendantOn: boolean, underLightOn: boolean) => boolean
  goToView: (view: CameraViewId, instant?: boolean) => void
  cancelGlide: () => void
  walkBy: (fwd: number, strafe: number, yaw: number, fast: boolean, dt: number) => void
  update: (dt: number) => boolean
  render: () => void
  resize: () => void
  capturePng: () => string
  dispose: () => void
}

export function createKitchenScene(
  container: HTMLElement,
  surf: KitchenSurfaceTextures,
  initialQuality: QualityTier,
  initialView: CameraViewId
): KitchenSceneHandle {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#9db7b6')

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
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  container.appendChild(renderer.domElement)

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 30)
  const initPose = CAMERA_PRESETS[initialView] ?? CAMERA_PRESETS.photo
  camera.position.copy(initPose.pos)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(initPose.target)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.enablePan = true
  controls.screenSpacePanning = true
  controls.panSpeed = 0.85
  controls.rotateSpeed = 0.78
  controls.zoomSpeed = 1.05
  // Full 360° free room rotation + ceiling-to-floor vertical exploration!
  controls.minAzimuthAngle = -Infinity
  controls.maxAzimuthAngle = Infinity
  controls.minPolarAngle = 0.08
  controls.maxPolarAngle = Math.PI * 0.88
  controls.minDistance = 0.28
  controls.maxDistance = 5.4
  controls.update()

  // Moderate PMREM RoomEnvironment for crisp porcelain, glazed tile, glass & brass reflections
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const envTarget = pmrem.fromScene(roomEnv, 0.04)
  scene.environment = envTarget.texture
  scene.environmentIntensity = 0.42
  roomEnv.dispose()
  pmrem.dispose()

  // Full Provençal cottage kitchen architectural room (backsplash tile, window, beams, pendant, rug)
  const cottageRoom = createCottageRoom(surf)
  scene.add(cottageRoom.group)

  // --- LIGHTING (Sunlit Left Cottage Window + Soft Ambient Bounce + Moon/Sunset Moods) ---
  const keyLight = new THREE.DirectionalLight('#fff5e4', 2.35)
  keyLight.position.set(-3.2, 3.1, 2.4)
  keyLight.castShadow = true
  const sRes = initialQuality === 'high' ? 1024 : 512
  keyLight.shadow.mapSize.set(sRes, sRes)
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 11.0
  keyLight.shadow.camera.left = -2.65
  keyLight.shadow.camera.right = 2.65
  keyLight.shadow.camera.top = 2.8
  keyLight.shadow.camera.bottom = -0.25
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.018
  keyLight.shadow.radius = 2.5
  scene.add(keyLight)

  // Gentle right-side sky fill so shadowed cabinet recesses stay warm & legible in Day mode
  const fillLight = new THREE.DirectionalLight('#dce9ec', 0.48)
  fillLight.position.set(2.4, 2.2, 2.6)
  scene.add(fillLight)

  const hemiLight = new THREE.HemisphereLight('#eef5f4', '#6b5544', 0.62)
  scene.add(hemiLight)

  // --- LAZY POST-PROCESSING (Direct native-MSAA render in Day mode for instant startup; lazy bloom for warm lamps/Evening/Night!) ---
  let composerRT: THREE.WebGLRenderTarget | null = null
  let composer: EffectComposer | null = null
  let bloomPass: UnrealBloomPass | null = null
  let bloomStrengthTarget = 0.06
  let useBloom = false

  const ensureComposer = () => {
    if (composer) return
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    const pr = renderer.getPixelRatio()
    composerRT = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(w * pr)),
      Math.max(1, Math.floor(h * pr)),
      { type: THREE.HalfFloatType }
    )
    composer = new EffectComposer(renderer, composerRT)
    composer.setPixelRatio(pr)
    composer.setSize(w, h)
    composer.addPass(new RenderPass(scene, camera))
    bloomPass = new UnrealBloomPass(new THREE.Vector2(w * pr, h * pr), bloomStrengthTarget, 0.32, 1.25)
    composer.addPass(bloomPass)
    composer.addPass(new OutputPass())
  }

  let currentQuality: QualityTier = initialQuality

  // --- CAMERA GLIDE, WALKING & 3-MODE LIGHTING STATE ---
  let gliding = false
  let glideT = 0
  const glideFromPos = new THREE.Vector3()
  const glideToPos = new THREE.Vector3()
  const glideFromTarget = new THREE.Vector3()
  const glideToTarget = new THREE.Vector3()

  let dayW = 1
  let eveW = 0
  let nightW = 0
  const dayKeyCol = new THREE.Color('#fff5e4')
  const eveKeyCol = new THREE.Color('#ffad66')
  const nightKeyCol = new THREE.Color('#6f94c8')
  const dayHemiSky = new THREE.Color('#eef5f4')
  const eveHemiSky = new THREE.Color('#d4a07e')
  const nightHemiSky = new THREE.Color('#2c4466')
  const dayHemiGnd = new THREE.Color('#6b5544')
  const eveHemiGnd = new THREE.Color('#3b271c')
  const nightHemiGnd = new THREE.Color('#141820')
  const dayBg = new THREE.Color('#9db7b6')
  const eveBg = new THREE.Color('#352d2b')
  const nightBg = new THREE.Color('#0c121b')

  const walkForward = new THREE.Vector3()
  const walkRight = new THREE.Vector3()
  const walkDelta = new THREE.Vector3()
  const worldUp = new THREE.Vector3(0, 1, 0)

  const clampInsideRoom = () => {
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -2.30, 2.30)
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.18, 2.58)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, 0.48, 5.22)
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -2.40, 2.40)
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.05, 2.66)
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, 0.04, 5.28)
  }

  return {
    scene,
    camera,
    renderer,
    controls,
    cottageRoom,

    setQuality: (quality) => {
      currentQuality = quality
      if (quality !== 'high') useBloom = false
      const nextPr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5)
      renderer.setPixelRatio(nextPr)
      const sm = quality === 'high' ? 1024 : 512
      if (keyLight.shadow.mapSize.width !== sm) {
        keyLight.shadow.mapSize.set(sm, sm)
        keyLight.shadow.map?.dispose()
        keyLight.shadow.map = null
      }
      if (composer && bloomPass) {
        const w = Math.max(1, container.clientWidth)
        const h = Math.max(1, container.clientHeight)
        composer.setPixelRatio(nextPr)
        composer.setSize(w, h)
        bloomPass.resolution.set(Math.floor(w * nextPr), Math.floor(h * nextPr))
      }
    },

    setLightMood: (mood, dt, pendantOn, underLightOn) => {
      const tDay = mood === 'day' ? 1 : 0
      const tEve = mood === 'evening' ? 1 : 0
      const tNight = mood === 'night' ? 1 : 0
      const step = prefersReducedMotion() ? 1 : Math.min(1, 1 - Math.exp(-4.5 * dt))
      dayW += (tDay - dayW) * step
      eveW += (tEve - eveW) * step
      nightW += (tNight - nightW) * step
      if (tDay === 1 && dayW > 0.996) { dayW = 1; eveW = 0; nightW = 0 }
      else if (tEve === 1 && eveW > 0.996) { dayW = 0; eveW = 1; nightW = 0 }
      else if (tNight === 1 && nightW > 0.996) { dayW = 0; eveW = 0; nightW = 1 }

      keyLight.color.setRGB(
        dayKeyCol.r * dayW + eveKeyCol.r * eveW + nightKeyCol.r * nightW,
        dayKeyCol.g * dayW + eveKeyCol.g * eveW + nightKeyCol.g * nightW,
        dayKeyCol.b * dayW + eveKeyCol.b * eveW + nightKeyCol.b * nightW
      )
      keyLight.intensity = 2.35 * dayW + 0.85 * eveW + 0.16 * nightW
      fillLight.intensity = 0.48 * dayW + 0.10 * eveW + 0.0 * nightW

      hemiLight.color.setRGB(
        dayHemiSky.r * dayW + eveHemiSky.r * eveW + nightHemiSky.r * nightW,
        dayHemiSky.g * dayW + eveHemiSky.g * eveW + nightHemiSky.g * nightW,
        dayHemiSky.b * dayW + eveHemiSky.b * eveW + nightHemiSky.b * nightW
      )
      hemiLight.groundColor.setRGB(
        dayHemiGnd.r * dayW + eveHemiGnd.r * eveW + nightHemiGnd.r * nightW,
        dayHemiGnd.g * dayW + eveHemiGnd.g * eveW + nightHemiGnd.g * nightW,
        dayHemiGnd.b * dayW + eveHemiGnd.b * eveW + nightHemiGnd.b * nightW
      )
      hemiLight.intensity = 0.62 * dayW + 0.18 * eveW + 0.04 * nightW

      const indoorGlow = (pendantOn ? 0.10 : 0) + (underLightOn ? 0.06 : 0)
      scene.environmentIntensity = 0.42 * dayW + 0.16 * eveW + (0.03 + indoorGlow) * nightW
      renderer.toneMappingExposure = 1.02 * dayW + 1.02 * eveW + 1.04 * nightW
      bloomStrengthTarget = 0.04 * dayW + (0.065 + (pendantOn || underLightOn ? 0.025 : 0)) * (eveW + nightW)
      useBloom = currentQuality === 'high' && (eveW + nightW > 0.04 || pendantOn || underLightOn)
      if (useBloom) {
        ensureComposer()
        if (bloomPass) bloomPass.strength = bloomStrengthTarget
      }

      if (scene.background instanceof THREE.Color) {
        scene.background.setRGB(
          dayBg.r * dayW + eveBg.r * eveW + nightBg.r * nightW,
          dayBg.g * dayW + eveBg.g * eveW + nightBg.g * nightW,
          dayBg.b * dayW + eveBg.b * eveW + nightBg.b * nightW
        )
      }
      cottageRoom.setRoomMood(dayW, eveW, nightW)
      return true
    },

    goToView: (view, instant = false) => {
      const preset = CAMERA_PRESETS[view]
      if (!preset) return
      if (instant || prefersReducedMotion()) {
        gliding = false
        camera.position.copy(preset.pos)
        controls.target.copy(preset.target)
        clampInsideRoom()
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

    cancelGlide: () => {
      gliding = false
    },

    walkBy: (fwd, strafe, yaw, fast, dt) => {
      if (fwd !== 0 || strafe !== 0) {
        gliding = false
        camera.getWorldDirection(walkForward)
        walkForward.y = 0
        if (walkForward.lengthSq() > 1e-6) walkForward.normalize()
        else walkForward.set(0, 0, -1)
        walkRight.crossVectors(walkForward, worldUp).normalize()
        const spd = fast ? 2.5 : 1.55
        walkDelta.set(0, 0, 0).addScaledVector(walkForward, fwd).addScaledVector(walkRight, strafe)
        if (walkDelta.lengthSq() > 1e-6) {
          walkDelta.normalize().multiplyScalar(spd * dt)
          // Clamp displacement against room walls so camera & orbit target move in lockstep without compressing!
          const nextCamX = THREE.MathUtils.clamp(camera.position.x + walkDelta.x, -2.28, 2.28)
          const nextCamZ = THREE.MathUtils.clamp(camera.position.z + walkDelta.z, 0.62, 5.18)
          const actualDx = nextCamX - camera.position.x
          const actualDz = nextCamZ - camera.position.z
          camera.position.x = nextCamX
          camera.position.z = nextCamZ
          controls.target.x += actualDx
          controls.target.z += actualDz
        }
      }
      if (yaw !== 0) {
        gliding = false
        // Rotate look direction smoothly around the camera's own eye position (first-person turn!)
        walkDelta.subVectors(controls.target, camera.position)
        walkDelta.applyAxisAngle(worldUp, yaw * 1.55 * dt)
        controls.target.copy(camera.position).add(walkDelta)
      }
      clampInsideRoom()
    },

    update: (dt) => {
      let moving = false
      if (gliding) {
        moving = true
        glideT = Math.min(1, glideT + dt / 0.72)
        const s = glideT < 0.5 ? 2 * glideT * glideT : 1 - Math.pow(-2 * glideT + 2, 2) / 2
        camera.position.lerpVectors(glideFromPos, glideToPos, s)
        controls.target.lerpVectors(glideFromTarget, glideToTarget, s)
        if (glideT >= 1) gliding = false
      }
      controls.update()
      clampInsideRoom()
      return moving
    },

    render: () => {
      if (useBloom && composer) {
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
      if (composer && bloomPass) {
        const curPr = renderer.getPixelRatio()
        composer.setPixelRatio(curPr)
        composer.setSize(w, h)
        bloomPass.resolution.set(Math.floor(w * curPr), Math.floor(h * curPr))
      }
    },

    capturePng: () => {
      if (useBloom && composer) composer.render()
      else renderer.render(scene, camera)
      return renderer.domElement.toDataURL('image/png')
    },

    dispose: () => {
      controls.dispose()
      composer?.dispose()
      composerRT?.dispose()
      envTarget.dispose()
      cottageRoom.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
