import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { CameraViewId, QualityTier, prefersReducedMotion } from '../state'
import { ROOM_D, ROOM_HALF_X, ROOM_H } from './europeanRoom'
import { CONSOLE_TOP_Y, CONSOLE_Z } from './furniture'

export interface CameraPreset {
  pos: THREE.Vector3
  target: THREE.Vector3
}

export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  lamp: {
    pos: new THREE.Vector3(-0.36, 1.26, 2.04),
    target: new THREE.Vector3(0.0, CONSOLE_TOP_Y + 0.36, CONSOLE_Z),
  },
  salon: {
    pos: new THREE.Vector3(-1.42, 1.56, 3.85),
    target: new THREE.Vector3(0.18, 1.22, 0.95),
  },
  fireplace: {
    pos: new THREE.Vector3(-0.78, 1.24, 2.38),
    target: new THREE.Vector3(ROOM_HALF_X - 0.14, 1.22, 2.05),
  },
  window: {
    pos: new THREE.Vector3(0.85, 1.52, 2.25),
    target: new THREE.Vector3(-ROOM_HALF_X, 1.50, 1.65),
  },
  embroidery: {
    pos: new THREE.Vector3(0.06, CONSOLE_TOP_Y + 0.49, CONSOLE_Z + 0.56),
    target: new THREE.Vector3(0.0, CONSOLE_TOP_Y + 0.46, CONSOLE_Z),
  },
  ruby: {
    pos: new THREE.Vector3(-0.24, CONSOLE_TOP_Y + 0.22, CONSOLE_Z + 0.48),
    target: new THREE.Vector3(0.0, CONSOLE_TOP_Y + 0.16, CONSOLE_Z),
  },
  ceiling: {
    pos: new THREE.Vector3(-0.88, 1.44, 3.48),
    target: new THREE.Vector3(0.0, 2.74, 2.02),
  },
}

export interface SalonSceneHandle {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  controls: OrbitControls
  invalidateShadows: () => void
  setQuality: (q: QualityTier) => void
  setDaylight: (day01: number, anyInteriorLightOn: boolean) => void
  goToView: (view: CameraViewId, instant?: boolean) => void
  cancelGlide: () => void
  walkBy: (fwd: number, strafe: number, yaw: number, fast: boolean, dt: number) => void
  update: (dt: number) => void
  render: () => void
  resize: () => void
  capturePng: () => string
  dispose: () => void
}

export function createSalonScene(
  container: HTMLElement,
  initialQuality: QualityTier,
  initialView: CameraViewId
): SalonSceneHandle {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#2a2018')

  const width = Math.max(1, container.clientWidth)
  const height = Math.max(1, container.clientHeight)

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialQuality === 'high' ? 1.5 : 1.1))
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  // Static shadow caching: eliminates 7 shadow passes (6 cube-faces + sun) every single frame!
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  container.appendChild(renderer.domElement)

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 30)
  const initPose = CAMERA_PRESETS[initialView] ?? CAMERA_PRESETS.lamp
  camera.position.copy(initPose.pos)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(initPose.target)
  controls.enableDamping = true
  controls.dampingFactor = 0.075
  controls.enablePan = true
  controls.screenSpacePanning = true
  controls.panSpeed = 0.8
  controls.rotateSpeed = 0.72
  controls.minAzimuthAngle = -Infinity
  controls.maxAzimuthAngle = Infinity
  controls.minPolarAngle = 0.08
  controls.maxPolarAngle = Math.PI * 0.88
  controls.minDistance = 0.28
  controls.maxDistance = 4.6
  controls.update()

  // Custom Parisian studio PMREM environment matching the user's Ruby Lamp reflections (tall paned window + warm floor)!
  {
    const envScene = new THREE.Scene()
    const box = (w: number, h: number, x: number, y: number, z: number, c: string, k: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
      )
      m.position.set(x, y, z)
      m.lookAt(0, 0, 0)
      envScene.add(m)
    }
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 128
    const g = c.getContext('2d')!
    const gr = g.createLinearGradient(0, 0, 0, 128)
    gr.addColorStop(0, '#968878')
    gr.addColorStop(0.46, '#88745e')
    gr.addColorStop(0.58, '#664e36')
    gr.addColorStop(1, '#826444')
    g.fillStyle = gr
    g.fillRect(0, 0, 8, 128)
    const domeTex = new THREE.CanvasTexture(c)
    domeTex.colorSpace = THREE.SRGBColorSpace
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(28, 24, 14), new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide })))
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 3; j++) {
        box(3.1, 3.1, -11 + i * 2.6, 2.5 + j * 3.5, 9.5 + i * 2.4, '#fff4e2', 12)
      }
    }
    box(4, 12, 14, 5, 4, '#ffe2b8', 3.0)
    box(12, 4, 0, 16, 3, '#fff1da', 3.5)
    box(2.4, 14, -14, 4, -6, '#e9efff', 3.5)
    box(7, 16, 9, 3, 16, '#1c130c', 1)
    const pmrem = new THREE.PMREMGenerator(renderer)
    const rt = pmrem.fromScene(envScene, 0.014)
    scene.environment = rt.texture
    scene.environmentIntensity = 0.45
    domeTex.dispose()
    pmrem.dispose()
  }

  // --- PARISIAN DAYLIGHT SUNLIGHT & SOFT SKY FILL ---
  const sunLight = new THREE.DirectionalLight('#ffefd6', 1.45)
  sunLight.position.set(-4.6, 3.6, 2.2)
  sunLight.castShadow = true
  const sRes = initialQuality === 'high' ? 1024 : 512
  sunLight.shadow.mapSize.set(sRes, sRes)
  sunLight.shadow.camera.near = 0.5
  sunLight.shadow.camera.far = 12
  sunLight.shadow.camera.left = -2.8
  sunLight.shadow.camera.right = 2.8
  sunLight.shadow.camera.top = 3.0
  sunLight.shadow.camera.bottom = -0.3
  sunLight.shadow.bias = -0.0006
  sunLight.shadow.normalBias = 0.018
  sunLight.shadow.radius = 3.0
  scene.add(sunLight)

  const hemiLight = new THREE.HemisphereLight('#f2ece2', '#5b4432', 0.48)
  scene.add(hemiLight)

  // Warm picture-light spotlight accenting the Hero Painting & Ruby Lamp
  const galleryFill = new THREE.DirectionalLight('#ffe4c4', 0.25)
  galleryFill.position.set(1.6, 2.4, 2.8)
  scene.add(galleryFill)

  // --- RESTRAINED BLOOM COMPOSER (HIGH QUALITY) ---
  let currentQuality: QualityTier = initialQuality
  let composerRT: THREE.WebGLRenderTarget | null = null
  let composer: EffectComposer | null = null
  let bloomPass: UnrealBloomPass | null = null

  const ensureComposer = () => {
    if (composer) return
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    const pr = renderer.getPixelRatio()
    composerRT = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)), {
      type: THREE.HalfFloatType,
    })
    composer = new EffectComposer(renderer, composerRT)
    composer.setPixelRatio(pr)
    composer.setSize(w, h)
    composer.addPass(new RenderPass(scene, camera))
    bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))), 0.14, 0.55, 1.08)
    composer.addPass(bloomPass)
    composer.addPass(new OutputPass())
  }
  if (initialQuality === 'high') ensureComposer()

  // Camera smooth glide & 360° room walking
  let gliding = false
  let glideT = 0
  const glideFromPos = new THREE.Vector3()
  const glideToPos = new THREE.Vector3()
  const glideFromTarget = new THREE.Vector3()
  const glideToTarget = new THREE.Vector3()

  const walkForward = new THREE.Vector3()
  const walkRight = new THREE.Vector3()
  const walkDelta = new THREE.Vector3()
  const worldUp = new THREE.Vector3(0, 1, 0)

  const clampInsideRoom = () => {
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -ROOM_HALF_X + 0.22, ROOM_HALF_X - 0.22)
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.24, ROOM_H - 0.22)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, 0.34, ROOM_D - 0.24)
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -ROOM_HALF_X + 0.04, ROOM_HALF_X - 0.04)
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.08, ROOM_H - 0.12)
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, 0.08, ROOM_D - 0.08)
  }

  return {
    scene,
    camera,
    renderer,
    controls,

    invalidateShadows: () => {
      renderer.shadowMap.needsUpdate = true
    },

    setQuality: (q) => {
      currentQuality = q
      const pr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 1.5 : 1.1)
      renderer.setPixelRatio(pr)
      const sm = q === 'high' ? 1024 : 512
      if (sunLight.shadow.mapSize.width !== sm) {
        sunLight.shadow.mapSize.set(sm, sm)
        sunLight.shadow.map?.dispose()
        sunLight.shadow.map = null
      }
      renderer.shadowMap.needsUpdate = true
      if (q === 'high') {
        ensureComposer()
        const w = Math.max(1, container.clientWidth)
        const h = Math.max(1, container.clientHeight)
        composer!.setPixelRatio(pr)
        composer!.setSize(w, h)
        bloomPass!.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)))
      }
    },

    setDaylight: (day01, anyInteriorLightOn) => {
      const D = THREE.MathUtils.clamp(day01, 0, 1)
      // At Daylight = 0 (Midnight) with all lights off, the salon goes truly pitch-dark like real life!
      const nightAmbient = anyInteriorLightOn ? 0.08 : 0.012
      scene.environmentIntensity = nightAmbient + D * 0.62
      sunLight.intensity = D * D * 2.55
      sunLight.color.setRGB(1.0, 0.78 + D * 0.18, 0.56 + D * 0.32)
      hemiLight.intensity = (anyInteriorLightOn ? 0.09 : 0.01) + D * 0.62
      galleryFill.intensity = D * 0.28 + (anyInteriorLightOn ? 0.06 : 0)
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.12, 0.98, D)
      if (bloomPass) {
        bloomPass.strength = 0.16 - D * 0.08
      }
    },

    goToView: (view, instant = false) => {
      const p = CAMERA_PRESETS[view]
      if (!p) return
      if (instant || prefersReducedMotion()) {
        gliding = false
        camera.position.copy(p.pos)
        controls.target.copy(p.target)
        clampInsideRoom()
        controls.update()
        return
      }
      glideFromPos.copy(camera.position)
      glideToPos.copy(p.pos)
      glideFromTarget.copy(controls.target)
      glideToTarget.copy(p.target)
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
        const spd = fast ? 2.4 : 1.5
        walkDelta.set(0, 0, 0).addScaledVector(walkForward, fwd).addScaledVector(walkRight, strafe)
        if (walkDelta.lengthSq() > 1e-6) {
          walkDelta.normalize().multiplyScalar(spd * dt)
          const nx = THREE.MathUtils.clamp(camera.position.x + walkDelta.x, -ROOM_HALF_X + 0.24, ROOM_HALF_X - 0.24)
          const nz = THREE.MathUtils.clamp(camera.position.z + walkDelta.z, 0.58, ROOM_D - 0.26)
          const dx = nx - camera.position.x
          const dz = nz - camera.position.z
          camera.position.x = nx
          camera.position.z = nz
          controls.target.x += dx
          controls.target.z += dz
        }
      }
      if (yaw !== 0) {
        gliding = false
        walkDelta.subVectors(controls.target, camera.position)
        walkDelta.applyAxisAngle(worldUp, yaw * 1.55 * dt)
        controls.target.copy(camera.position).add(walkDelta)
      }
      clampInsideRoom()
    },

    update: (dt) => {
      if (gliding) {
        glideT = Math.min(1, glideT + dt / 0.72)
        const s = glideT < 0.5 ? 2 * glideT * glideT : 1 - Math.pow(-2 * glideT + 2, 2) / 2
        camera.position.lerpVectors(glideFromPos, glideToPos, s)
        controls.target.lerpVectors(glideFromTarget, glideToTarget, s)
        if (glideT >= 1) gliding = false
      }
      controls.update()
      clampInsideRoom()
    },

    render: () => {
      if (currentQuality === 'high' && composer) composer.render()
      else renderer.render(scene, camera)
    },

    resize: () => {
      const w = Math.max(1, container.clientWidth)
      const h = Math.max(1, container.clientHeight)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      if (composer && bloomPass) {
        const pr = renderer.getPixelRatio()
        composer.setPixelRatio(pr)
        composer.setSize(w, h)
        bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)))
      }
    },

    capturePng: () => {
      if (currentQuality === 'high' && composer) composer.render()
      else renderer.render(scene, camera)
      return renderer.domElement.toDataURL('image/png')
    },

    dispose: () => {
      controls.dispose()
      composer?.dispose()
      composerRT?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
