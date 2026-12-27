import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CameraViewId, LAYOUT, LightMood, QualityTier, prefersReducedMotion } from '../state'
import { KitchenSurfaceTextures } from '../textures/surfaces'
import { createBevelledBox } from '../kitchen/geometry'

export interface CameraPreset {
  pos: THREE.Vector3
  target: THREE.Vector3
}

export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  photo: {
    pos: new THREE.Vector3(LAYOUT.camera.position[0], 1.22, 5.75),
    target: new THREE.Vector3(LAYOUT.camera.target[0], 1.13, LAYOUT.camera.target[2]),
  },
  sink: {
    pos: new THREE.Vector3(0.36, 1.15, 1.46),
    target: new THREE.Vector3(0.33, 0.86, 0.25),
  },
  upper: {
    pos: new THREE.Vector3(0.0, 1.62, 2.35),
    target: new THREE.Vector3(0.0, 1.60, 0.16),
  },
  undersink: {
    pos: new THREE.Vector3(0.36, 0.44, 1.62),
    target: new THREE.Vector3(0.35, 0.34, 0.22),
  },
  drawers: {
    pos: new THREE.Vector3(-0.20, 0.96, 1.88),
    target: new THREE.Vector3(-0.14, 0.56, 0.36),
  },
  artwork: {
    pos: new THREE.Vector3(0.0, 1.56, 1.70),
    target: new THREE.Vector3(0.0, 1.58, 0.30),
  },
}

export interface KitchenSceneHandle {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  controls: OrbitControls
  setQuality: (quality: QualityTier) => void
  setLightMood: (mood: LightMood, dt: number) => boolean
  goToView: (view: CameraViewId, instant?: boolean) => void
  cancelGlide: () => void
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
  // Neutral / AgX tone mapping keeps delicate chalky pastels rich and true without washing out!
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  container.appendChild(renderer.domElement)

  const camera = new THREE.PerspectiveCamera(LAYOUT.camera.fovY, width / height, 0.05, 30)
  const initPose = CAMERA_PRESETS[initialView] ?? CAMERA_PRESETS.photo
  camera.position.copy(initPose.pos)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(initPose.target)
  controls.enableDamping = true
  controls.dampingFactor = 0.075
  controls.enablePan = true
  controls.panSpeed = 0.55
  controls.rotateSpeed = 0.65
  // Orbit strictly limited to ±60° horizontally so orbiting never reveals empty wall edges!
  controls.minAzimuthAngle = -Math.PI / 3
  controls.maxAzimuthAngle = Math.PI / 3
  controls.minPolarAngle = 0.25
  controls.maxPolarAngle = Math.PI * 0.56
  controls.minDistance = 0.75
  controls.maxDistance = 6.8
  controls.update()

  // Moderate PMREM RoomEnvironment for crisp porcelain, glass & brass reflections
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const envTarget = pmrem.fromScene(roomEnv, 0.04)
  scene.environment = envTarget.texture
  scene.environmentIntensity = 0.44
  roomEnv.dispose()
  pmrem.dispose()

  // --- ROOM ARCHITECTURE (Extended duck-egg plaster walls, white skirting, dark plank floor) ---
  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  const wallMat = new THREE.MeshStandardMaterial({
    map: surf.wallColor,
    normalMap: surf.wallNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.90,
    metalness: 0.0,
  })
  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#ebe6dc',
    roughness: 0.52,
    metalness: 0.0,
  })
  const floorMat = new THREE.MeshStandardMaterial({
    map: surf.floorColor,
    normalMap: surf.floorNormal,
    roughnessMap: surf.floorRough,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 1.0,
    metalness: 0.04,
  })
  mats.push(wallMat, skirtMat, floorMat)

  // Wide back wall (9 m × 4 m) + left & right wing walls so ±60° orbiting always sees continuous plaster!
  const backWallGeo = new THREE.PlaneGeometry(9.0, 4.0)
  backWallGeo.translate(0, 2.0, 0)
  geos.push(backWallGeo)
  const backWall = new THREE.Mesh(backWallGeo, wallMat)
  backWall.receiveShadow = true
  scene.add(backWall)

  for (const sx of [-1, 1]) {
    const sideWallGeo = new THREE.PlaneGeometry(5.5, 4.0)
    sideWallGeo.rotateY(sx < 0 ? Math.PI / 2 : -Math.PI / 2)
    sideWallGeo.translate(sx * 4.5, 2.0, 2.75)
    geos.push(sideWallGeo)
    const sw = new THREE.Mesh(sideWallGeo, wallMat)
    sw.receiveShadow = true
    scene.add(sw)
  }

  // Moulded white skirting baseboard along back wall (y = 0 .. 0.11 m)
  const skirtGeo = createBevelledBox(9.0, 0.11, 0.018, 0.0025)
  skirtGeo.translate(0, 0.055, 0.009)
  geos.push(skirtGeo)
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat)
  skirtMesh.receiveShadow = true
  scene.add(skirtMesh)

  // Dark brown plank floor (y = 0)
  const floorGeo = new THREE.PlaneGeometry(9.0, 6.0)
  floorGeo.rotateX(-Math.PI / 2)
  floorGeo.translate(0, 0, 3.0)
  geos.push(floorGeo)
  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  floorMesh.receiveShadow = true
  scene.add(floorMesh)

  // --- SOFT UPPER-LEFT DAYLIGHT MATCHING THE REFERENCE PHOTO ---
  const keyLight = new THREE.DirectionalLight('#fff8ec', 2.45)
  keyLight.position.set(-2.4, 3.8, 3.2)
  keyLight.castShadow = true
  const sRes = initialQuality === 'high' ? 2048 : 1024
  keyLight.shadow.mapSize.set(sRes, sRes)
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 11
  keyLight.shadow.camera.left = -1.6
  keyLight.shadow.camera.right = 1.6
  keyLight.shadow.camera.top = 2.6
  keyLight.shadow.camera.bottom = -0.3
  keyLight.shadow.bias = -0.0004
  keyLight.shadow.normalBias = 0.014
  keyLight.shadow.radius = 3.2
  scene.add(keyLight)

  // Gentle cool-white studio bounce fill from right/floor to keep shadows clean & pastel-true
  const hemiLight = new THREE.HemisphereLight('#eef5f6', '#7a6554', 0.68)
  scene.add(hemiLight)

  // Warm ambient evening kitchen fill lamp (fades in smoothly in Evening mode)
  const eveningLamp = new THREE.PointLight('#ffd29c', 0, 7.5, 1.5)
  eveningLamp.position.set(1.2, 2.35, 1.65)
  scene.add(eveningLamp)

  // --- CAMERA GLIDE & MOOD CROSS-FADE STATE ---
  let gliding = false
  let glideT = 0
  const glideFromPos = new THREE.Vector3()
  const glideToPos = new THREE.Vector3()
  const glideFromTarget = new THREE.Vector3()
  const glideToTarget = new THREE.Vector3()

  let eveningMix = 0
  const dayKeyCol = new THREE.Color('#fff8ec')
  const eveKeyCol = new THREE.Color('#7a95be')
  const dayBg = new THREE.Color('#9db7b6')
  const eveBg = new THREE.Color('#27353d')

  return {
    scene,
    camera,
    renderer,
    controls,

    setQuality: (quality) => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5))
      const sm = quality === 'high' ? 2048 : 1024
      if (keyLight.shadow.mapSize.width !== sm) {
        keyLight.shadow.mapSize.set(sm, sm)
        keyLight.shadow.map?.dispose()
        keyLight.shadow.map = null
      }
    },

    setLightMood: (mood, dt) => {
      const target = mood === 'evening' ? 1 : 0
      if (Math.abs(target - eveningMix) < 0.001) {
        eveningMix = target
        return false
      }
      const step = prefersReducedMotion() ? 1 : Math.min(1, dt * 3.5)
      eveningMix += (target - eveningMix) * step
      if (Math.abs(target - eveningMix) < 0.002) eveningMix = target

      keyLight.color.lerpColors(dayKeyCol, eveKeyCol, eveningMix)
      keyLight.intensity = THREE.MathUtils.lerp(2.45, 0.45, eveningMix)
      hemiLight.intensity = THREE.MathUtils.lerp(0.68, 0.22, eveningMix)
      eveningLamp.intensity = THREE.MathUtils.lerp(0.0, 5.2, eveningMix)
      scene.environmentIntensity = THREE.MathUtils.lerp(0.44, 0.16, eveningMix)
      if (scene.background instanceof THREE.Color) {
        scene.background.lerpColors(dayBg, eveBg, eveningMix)
      }
      return true
    },

    goToView: (view, instant = false) => {
      const preset = CAMERA_PRESETS[view]
      if (!preset) return
      if (instant || prefersReducedMotion()) {
        gliding = false
        camera.position.copy(preset.pos)
        controls.target.copy(preset.target)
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
      // Keep camera cleanly above the plank floor & in front of the wall
      camera.position.y = Math.max(0.14, camera.position.y)
      camera.position.z = Math.max(0.62, camera.position.z)
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.12, 2.2)
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1.2, 1.2)
      return moving
    },

    render: () => {
      renderer.render(scene, camera)
    },

    resize: () => {
      const w = Math.max(1, container.clientWidth)
      const h = Math.max(1, container.clientHeight)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    },

    capturePng: () => {
      renderer.render(scene, camera)
      return renderer.domElement.toDataURL('image/png')
    },

    dispose: () => {
      controls.dispose()
      envTarget.dispose()
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
