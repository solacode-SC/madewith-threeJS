import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { CameraPreset, QualityLevel } from '../state'
import type { PersianRoomSurfaceTextures } from '../textures/persianRoom'
import type { PersianWallTextures } from '../textures/persianWall'
import { createPersianMirrorAssembly } from './mirror'
import { createPersianWallAssembly, FLOOR_Y, SIDE_WALL_X, TABLE_BACK_Z, WALL_Z } from './persianWall'

export interface CameraPresetPose {
  position: THREE.Vector3
  target: THREE.Vector3
}

/**
 * Studio camera presets (35° FOV, whole lamp fills ~75% of viewport height).
 */
export const CAMERA_PRESET_POSES: Record<CameraPreset, CameraPresetPose> = {
  whole: {
    position: new THREE.Vector3(0.74, 0.43, 1.12),
    target: new THREE.Vector3(0.0, 0.325, 0.0),
  },
  room: {
    position: new THREE.Vector3(1.36, 0.72, 2.86),
    target: new THREE.Vector3(-0.08, 0.36, 0.05),
  },
  fringe: {
    position: new THREE.Vector3(0.24, 0.33, 0.40),
    target: new THREE.Vector3(0.04, 0.33, 0.08),
  },
  embroidery: {
    position: new THREE.Vector3(0.28, 0.47, 0.38),
    target: new THREE.Vector3(0.03, 0.455, 0.05),
  },
  top: {
    position: new THREE.Vector3(0.18, 0.96, 0.35),
    target: new THREE.Vector3(0.0, 0.47, 0.0),
  },
  socket: {
    position: new THREE.Vector3(0.50, 0.18, 0.02),
    target: new THREE.Vector3(0.4275, 0.1295, WALL_Z + 0.01),
  },
  mirror: {
    position: new THREE.Vector3(0.34, 0.80, 0.62),
    target: new THREE.Vector3(-SIDE_WALL_X + 0.02, 0.64, 0.28),
  },
}

export interface StudioSceneBundle {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  composer: EffectComposer
  bloomPass: UnrealBloomPass
  bulbLight: THREE.PointLight
  silkDiffuseLight: THREE.PointLight
  lampBounceLight: THREE.HemisphereLight
  keyLight: THREE.DirectionalLight
  rimLight: THREE.DirectionalLight
  hemiLight: THREE.HemisphereLight
  nightBg: THREE.Color
  eveningBg: THREE.Color
  daylightBg: THREE.Color
  setQuality: (quality: QualityLevel) => void
  resize: (width: number, height: number) => void
  render: (useBloom: boolean) => void
  dispose: () => void
}

export function createStudioScene(
  container: HTMLElement,
  tableMat: THREE.MeshStandardMaterial,
  persianTex: PersianWallTextures,
  persianRoomTex: PersianRoomSurfaceTextures,
  initialQuality: QualityLevel
): StudioSceneBundle {
  const width = Math.max(1, container.clientWidth)
  const height = Math.max(1, container.clientHeight)

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true, // Enables crisp PNG Save Image at any moment
  })
  renderer.setSize(width, height)
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, initialQuality === 'high' ? 2 : 1.25)
  )
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const nightBg = new THREE.Color('#000000')
  const eveningBg = new THREE.Color('#0c1018')
  const daylightBg = new THREE.Color('#8e9baa')
  scene.background = eveningBg.clone()

  // Subtle PMREM RoomEnvironment for sharp reflections on glass beads, cobalt drops & antique silver
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const envRT = pmrem.fromScene(roomEnv, 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.24
  roomEnv.dispose()
  pmrem.dispose()

  // 35° studio lens framing the 0.635 m lamp at ~75% of viewport height
  const camera = new THREE.PerspectiveCamera(35, width / height, 0.02, 18)
  camera.position.copy(CAMERA_PRESET_POSES.whole.position)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(CAMERA_PRESET_POSES.whole.target)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.minDistance = 0.14
  controls.maxDistance = 4.20
  controls.maxPolarAngle = Math.PI * 0.90 // Full look up at coffered ceiling & down across Persian carpet
  controls.minPolarAngle = 0.08
  controls.panSpeed = 0.72
  controls.rotateSpeed = 0.72
  controls.zoomSpeed = 1.05
  controls.update()

  // --- LIGHTING ---
  // 1. Main incandescent bulb PointLight at y = 0.460 m (decay = 2, soft shadows, pools above & below)
  const bulbLight = new THREE.PointLight('#ffd29c', 5.8, 7.5, 2)
  bulbLight.position.set(0, 0.460, 0)
  bulbLight.castShadow = true
  const shadowRes = initialQuality === 'high' ? 2048 : 1024
  bulbLight.shadow.mapSize.set(shadowRes, shadowRes)
  bulbLight.shadow.camera.near = 0.035
  bulbLight.shadow.camera.far = 5.5
  bulbLight.shadow.bias = -0.00045
  bulbLight.shadow.normalBias = 0.005
  bulbLight.shadow.radius = 2.6
  scene.add(bulbLight)

  // 2. Weak shadowless PointLight representing warm light diffusing softly through the silk dome
  const silkDiffuseLight = new THREE.PointLight('#f5ad72', 1.45, 6.0, 2)
  silkDiffuseLight.position.set(0, 0.475, 0.025)
  silkDiffuseLight.castShadow = false
  scene.add(silkDiffuseLight)

  // 2b. Lamp-driven indirect warm room radiosity bounce (strictly 0 when lamp is OFF!)
  const lampBounceLight = new THREE.HemisphereLight('#ffc888', '#3c2414', 0.16)
  scene.add(lampBounceLight)

  // 3. Cool soft studio key light from front-left (ensures silk sheen, bronze & beads read when OFF)
  const keyLight = new THREE.DirectionalLight('#c7dcf7', 0.44)
  keyLight.position.set(-1.15, 1.35, 1.25)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.near = 0.2
  keyLight.shadow.camera.far = 4.5
  keyLight.shadow.camera.left = -0.6
  keyLight.shadow.camera.right = 0.6
  keyLight.shadow.camera.top = 0.8
  keyLight.shadow.camera.bottom = -0.2
  keyLight.shadow.bias = -0.0004
  scene.add(keyLight)

  // 4. Dim studio rim light from behind-right to outline the scalloped silhouette & silver braids
  const rimLight = new THREE.DirectionalLight('#a8c4ed', 0.34)
  rimLight.position.set(0.95, 0.92, -1.05)
  scene.add(rimLight)

  // 5. Gentle ambient bounce hemisphere
  const hemiLight = new THREE.HemisphereLight('#5c7396', '#211711', 0.22)
  scene.add(hemiLight)

  // --- TABLE WITH TURNED LEGS, ANTIQUE PERSIAN MIRROR & FULL 360° SAFAVID ROOM ---
  const roomGroup = new THREE.Group()
  roomGroup.name = 'studio-room'

  // Bevelled solid antique walnut tabletop: top surface sits at EXACT y = 0.000 m,
  // ending just in front of the Persian wall (z = TABLE_BACK_Z = -0.312 m -> front z = +0.56 m)
  const tableDepth = 0.56 - TABLE_BACK_Z
  const tableCenterZ = (0.56 + TABLE_BACK_Z) * 0.5
  const tableGeo = new THREE.BoxGeometry(1.48, 0.044, tableDepth)
  tableGeo.translate(0, -0.022, tableCenterZ)
  const tableMesh = new THREE.Mesh(tableGeo, tableMat)
  tableMesh.name = 'walnut-table'
  tableMesh.castShadow = true
  tableMesh.receiveShadow = true
  roomGroup.add(tableMesh)

  // Recessed dark walnut apron + 4 turned walnut legs resting cleanly on the Persian carpet (y = FLOOR_Y)
  const legParts: THREE.BufferGeometry[] = []
  const apronGeo = new THREE.BoxGeometry(1.36, 0.09, tableDepth - 0.09)
  apronGeo.translate(0, -0.088, tableCenterZ)
  legParts.push(apronGeo)

  const legProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.016, FLOOR_Y),
    new THREE.Vector2(0.020, FLOOR_Y + 0.03),
    new THREE.Vector2(0.015, FLOOR_Y + 0.06),
    new THREE.Vector2(0.022, FLOOR_Y + 0.28),
    new THREE.Vector2(0.028, FLOOR_Y + 0.48),
    new THREE.Vector2(0.022, FLOOR_Y + 0.54),
    new THREE.Vector2(0.030, -0.09),
  ]
  const legXs = [-0.62, 0.62]
  const legZs = [TABLE_BACK_Z + 0.085, 0.56 - 0.085]
  for (const lx of legXs) {
    for (const lz of legZs) {
      const leg = new THREE.LatheGeometry(legProfile, 16)
      leg.translate(lx, 0, lz)
      legParts.push(leg)
    }
  }
  const legNonIdx = legParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedTableFrame = mergeGeometries(legNonIdx, false)!
  for (const g of legParts) g.dispose()
  for (const g of legNonIdx) g.dispose()
  mergedTableFrame.computeVertexNormals()
  const tableFrameMesh = new THREE.Mesh(mergedTableFrame, tableMat)
  tableFrameMesh.castShadow = true
  tableFrameMesh.receiveShadow = true
  roomGroup.add(tableFrameMesh)

  // Full 360° Safavid Persian room (all 4 walls, travertine & Persian carpet floor, coffered cedar roof)
  const persianWall = createPersianWallAssembly(persianTex, persianRoomTex)
  roomGroup.add(persianWall.group)

  // Real-time reflective antique Persian arched mirror (Ayeneh) standing on back-left of walnut table
  const persianMirror = createPersianMirrorAssembly(initialQuality === 'high')
  roomGroup.add(persianMirror.group)

  scene.add(roomGroup)

  // --- POST-PROCESSING (Restrained HDR bloom for bulb & crystal bead glints only) ---
  const pr = renderer.getPixelRatio()
  const composerRT = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * pr)),
    Math.max(1, Math.floor(height * pr)),
    {
      type: THREE.HalfFloatType,
      samples: initialQuality === 'high' ? 4 : 0,
    }
  )
  const composer = new EffectComposer(renderer, composerRT)
  composer.setPixelRatio(pr)
  composer.setSize(width, height)

  const renderPass = new RenderPass(scene, camera)
  // High threshold (1.12) ensures bloom kisses ONLY the glowing filament and sharp specular glass/silver glints
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width * pr, height * pr), 0.26, 0.36, 1.12)
  const outputPass = new OutputPass()

  composer.addPass(renderPass)
  composer.addPass(bloomPass)
  composer.addPass(outputPass)

  const resize = (w: number, h: number) => {
    const safeW = Math.max(1, w)
    const safeH = Math.max(1, h)
    camera.aspect = safeW / safeH
    camera.updateProjectionMatrix()
    renderer.setSize(safeW, safeH)
    const curPr = renderer.getPixelRatio()
    composer.setPixelRatio(curPr)
    composer.setSize(safeW, safeH)
    bloomPass.resolution.set(Math.floor(safeW * curPr), Math.floor(safeH * curPr))
  }

  const setQuality = (quality: QualityLevel) => {
    const nextPr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.25)
    renderer.setPixelRatio(nextPr)
    persianMirror.setQuality(quality === 'high')
    const sRes = quality === 'high' ? 2048 : 1024
    if (bulbLight.shadow.mapSize.width !== sRes) {
      bulbLight.shadow.mapSize.set(sRes, sRes)
      bulbLight.shadow.map?.dispose()
      bulbLight.shadow.map = null
    }
    resize(container.clientWidth, container.clientHeight)
  }

  const render = (useBloom: boolean) => {
    if (useBloom) {
      composer.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  const dispose = () => {
    controls.dispose()
    composer.dispose()
    composerRT.dispose()
    envRT.dispose()
    tableGeo.dispose()
    mergedTableFrame.dispose()
    persianWall.dispose()
    persianMirror.dispose()
    renderer.dispose()
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement)
    }
  }

  return {
    renderer,
    scene,
    camera,
    controls,
    composer,
    bloomPass,
    bulbLight,
    silkDiffuseLight,
    lampBounceLight,
    keyLight,
    rimLight,
    hemiLight,
    nightBg,
    eveningBg,
    daylightBg,
    setQuality,
    resize,
    render,
    dispose,
  }
}
