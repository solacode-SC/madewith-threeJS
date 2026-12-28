import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { KitchenAudio } from '../audio'
import { KitchenSurfaceTextures } from '../textures/surfaces'
import { createBevelledBox } from './geometry'
import { KitchenPropItem } from './propsAndPlants'

export interface KitchenStoveHandle {
  group: THREE.Group
  burnerLeftHit: THREE.Object3D[]
  burnerRightHit: THREE.Object3D[]
  burnerLeftCenter: THREE.Vector3
  burnerRightCenter: THREE.Vector3
  grateTopY: number
  setBurners: (leftOn: boolean, rightOn: boolean) => void
  triggerSizzle: (worldPos: THREE.Vector3, audio: KitchenAudio) => void
  update: (
    dt: number,
    time: number,
    items: KitchenPropItem[],
    audio: KitchenAudio
  ) => { maxWaterTemp: number; boilingCount: number; anyLit: boolean }
  dispose: () => void
}

/**
 * Provençal Antique Cast-Iron & Brass 2-Burner Gas Cooktop with:
 * - Hammered dark-enamel recessed hob, antique brass rim, cast-iron spider grates & brass control knobs
 * - Hammered copper backsplash heat shield & antique brass hanging cookware rail above the hob
 * - Animated cobalt-blue & warm-amber gas flame rings + flickering burner fire illumination
 * - Full thermal water-boiling physics: heats vessels on lit burners (20°C -> 100°C), animates surface
 *   boil tremor, 3D rising/popping bubbles, billowing steam plumes, gradual evaporation & sizzling dry pans!
 */
export function createKitchenStove(surf: KitchenSurfaceTextures): KitchenStoveHandle {
  const group = new THREE.Group()
  group.name = 'provencal-gas-cooktop'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const texs: THREE.Texture[] = []

  const toNI = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g.clone())
  const mergeAndPush = (parts: THREE.BufferGeometry[]) => {
    const ni = parts.map(toNI)
    const m = mergeGeometries(ni, false)!
    for (const p of parts) p.dispose()
    for (const p of ni) p.dispose()
    geos.push(m)
    return m
  }

  // Placement centered cleanly on the left stone counter wing!
  const stoveCX = -1.86
  const stoveCZ = 0.305
  const counterY = 0.81
  const grateTopY = counterY + 0.028 // 0.838 m

  const burnerLeftCenter = new THREE.Vector3(stoveCX - 0.145, grateTopY, stoveCZ)
  const burnerRightCenter = new THREE.Vector3(stoveCX + 0.145, grateTopY, stoveCZ)

  // --- MATERIALS (Unified MeshStandardMaterial for instant shader startup!) ---
  const castIronMat = new THREE.MeshStandardMaterial({
    color: '#252629',
    roughness: 0.56,
    metalness: 0.72,
    envMapIntensity: 0.9,
  })
  const darkEnamelMat = new THREE.MeshStandardMaterial({
    color: '#1b1d21',
    roughness: 0.24,
    metalness: 0.28,
    envMapIntensity: 1.25,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    map: surf.brassColor,
    roughnessMap: surf.brassRough,
    metalness: 1.0,
    roughness: 0.78,
    envMapIntensity: 1.4,
  })
  const copperShieldMat = new THREE.MeshStandardMaterial({
    color: '#bc6d42',
    normalMap: surf.stoneNormal,
    normalScale: new THREE.Vector2(0.05, 0.05),
    metalness: 0.90,
    roughness: 0.24,
    envMapIntensity: 1.5,
  })
  const hitInvisibleMat = new THREE.MeshBasicMaterial({ visible: false })

  mats.push(castIronMat, darkEnamelMat, brassMat, copperShieldMat, hitInvisibleMat)

  // --- 1. RECESSED COOKTOP BODY + ANTIQUE BRASS BEZEL + CAST-IRON SPIDER GRATES ---
  const hobW = 0.62
  const hobD = 0.45

  // Outer brass perimeter frame sitting cleanly on counterY = 0.81
  const frameParts: THREE.BufferGeometry[] = []
  const railF = createBevelledBox(hobW + 0.022, 0.016, 0.018, 0.003)
  railF.translate(stoveCX, counterY + 0.008, stoveCZ + hobD * 0.5 + 0.004)
  const railB = createBevelledBox(hobW + 0.022, 0.016, 0.016, 0.003)
  railB.translate(stoveCX, counterY + 0.008, stoveCZ - hobD * 0.5 - 0.003)
  const railL = createBevelledBox(0.016, 0.016, hobD + 0.014, 0.003)
  railL.translate(stoveCX - hobW * 0.5 - 0.004, counterY + 0.008, stoveCZ)
  const railR = createBevelledBox(0.016, 0.016, hobD + 0.014, 0.003)
  railR.translate(stoveCX + hobW * 0.5 + 0.004, counterY + 0.008, stoveCZ)
  // Front angled brass control bezel strip holding the two burner knobs
  const frontBezel = createBevelledBox(0.28, 0.022, 0.044, 0.003)
  frontBezel.translate(stoveCX, counterY + 0.011, stoveCZ + hobD * 0.5 - 0.014)
  frameParts.push(railF, railB, railL, railR, frontBezel)

  // Hammered dark-enamel cooktop deck + 2 recessed drip bowls
  const deck = createBevelledBox(hobW, 0.010, hobD, 0.002)
  deck.translate(stoveCX, counterY + 0.005, stoveCZ)
  geos.push(deck)
  const deckMesh = new THREE.Mesh(deck, darkEnamelMat)
  deckMesh.receiveShadow = true
  group.add(deckMesh)

  // Cast-iron spider grates & burner heads (left & right)
  const ironParts: THREE.BufferGeometry[] = []
  const burnerXs = [burnerLeftCenter.x, burnerRightCenter.x]
  for (const bx of burnerXs) {
    // Burner base collar + flame spreader disc
    const baseCol = new THREE.CylinderGeometry(0.048, 0.056, 0.012, 24)
    baseCol.translate(bx, counterY + 0.012, stoveCZ)
    const cap = new THREE.CylinderGeometry(0.046, 0.046, 0.006, 24)
    cap.translate(bx, counterY + 0.021, stoveCZ)
    ironParts.push(baseCol, cap)

    // Brass flame-spreader crown ring
    const crown = new THREE.CylinderGeometry(0.049, 0.049, 0.005, 24)
    crown.translate(bx, counterY + 0.0175, stoveCZ)
    frameParts.push(crown)

    // Outer cast-iron grate ring + 8 radial spider fingers supporting cookware cleanly at grateTopY!
    const outerRing = new THREE.TorusGeometry(0.105, 0.0048, 8, 28)
    outerRing.rotateX(Math.PI / 2)
    outerRing.translate(bx, grateTopY - 0.005, stoveCZ)
    const innerRing = new THREE.TorusGeometry(0.058, 0.0042, 8, 22)
    innerRing.rotateX(Math.PI / 2)
    innerRing.translate(bx, grateTopY - 0.0045, stoveCZ)
    ironParts.push(outerRing, innerRing)

    for (let f = 0; f < 4; f++) {
      const ang = (f / 4) * Math.PI + Math.PI * 0.25
      const bar = createBevelledBox(0.228, 0.008, 0.0085, 0.0018)
      bar.rotateY(ang)
      bar.translate(bx, grateTopY - 0.004, stoveCZ)
      ironParts.push(bar)
    }
    // 4 short grate feet anchoring to the enamel deck
    for (let f = 0; f < 4; f++) {
      const ang = (f / 4) * Math.PI * 2 + Math.PI * 0.25
      const foot = new THREE.CylinderGeometry(0.0045, 0.0055, 0.018, 8)
      foot.translate(bx + Math.cos(ang) * 0.106, counterY + 0.016, stoveCZ + Math.sin(ang) * 0.106)
      ironParts.push(foot)
    }
  }

  // Hammered copper backsplash heat-shield panel behind the stove (x: -2.18..-1.54, y: 0.96..1.42)
  const shieldGeo = createBevelledBox(0.64, 0.44, 0.008, 0.0025)
  shieldGeo.translate(stoveCX, 1.18, 0.015)
  geos.push(shieldGeo)
  const shieldMesh = new THREE.Mesh(shieldGeo, copperShieldMat)
  shieldMesh.receiveShadow = true
  group.add(shieldMesh)

  // Brass perimeter molding + corner rivets + horizontal pot-lid rail across the copper shield
  const shTop = createBevelledBox(0.652, 0.014, 0.014, 0.002)
  shTop.translate(stoveCX, 1.404, 0.016)
  const shBot = createBevelledBox(0.652, 0.014, 0.014, 0.002)
  shBot.translate(stoveCX, 0.956, 0.016)
  const shL = createBevelledBox(0.014, 0.452, 0.014, 0.002)
  shL.translate(stoveCX - 0.320, 1.18, 0.016)
  const shR = createBevelledBox(0.014, 0.452, 0.014, 0.002)
  shR.translate(stoveCX + 0.320, 1.18, 0.016)
  frameParts.push(shTop, shBot, shL, shR)
  for (const rx of [stoveCX - 0.295, stoveCX + 0.295]) {
    for (const ry of [0.985, 1.375]) {
      const riv = new THREE.SphereGeometry(0.0055, 8, 6)
      riv.translate(rx, ry, 0.020)
      frameParts.push(riv)
    }
  }
  const stoveRail = new THREE.CylinderGeometry(0.0045, 0.0045, 0.52, 12)
  stoveRail.rotateZ(Math.PI / 2)
  stoveRail.translate(stoveCX, 1.32, 0.042)
  frameParts.push(stoveRail)
  for (const sx of [stoveCX - 0.24, stoveCX + 0.24]) {
    const post = new THREE.CylinderGeometry(0.0045, 0.0055, 0.026, 8)
    post.rotateX(Math.PI / 2)
    post.translate(sx, 1.32, 0.029)
    frameParts.push(post)
  }

  // Hanging sculpted copper ladle (hollow cup + curved forged neck) & slotted brass skimmer on stove rail!
  const spoonHandle = createBevelledBox(0.008, 0.155, 0.0032, 0.001)
  spoonHandle.translate(stoveCX - 0.13, 1.225, 0.044)
  const spoonHook = new THREE.TorusGeometry(0.007, 0.0018, 6, 12, Math.PI * 1.4)
  spoonHook.translate(stoveCX - 0.13, 1.312, 0.044)
  const spoonBowl = new THREE.SphereGeometry(0.024, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52)
  spoonBowl.rotateX(Math.PI * 0.42)
  spoonBowl.translate(stoveCX - 0.13, 1.135, 0.052)
  const spoonRim = new THREE.TorusGeometry(0.0235, 0.0018, 6, 18)
  spoonRim.rotateX(Math.PI * 0.08)
  spoonRim.translate(stoveCX - 0.13, 1.135, 0.052)

  const skimHandle = createBevelledBox(0.0085, 0.145, 0.0032, 0.001)
  skimHandle.translate(stoveCX + 0.13, 1.228, 0.044)
  const skimHook = new THREE.TorusGeometry(0.007, 0.0018, 6, 12, Math.PI * 1.4)
  skimHook.translate(stoveCX + 0.13, 1.312, 0.044)
  const skimRing = new THREE.TorusGeometry(0.028, 0.0028, 8, 20)
  skimRing.translate(stoveCX + 0.13, 1.132, 0.045)
  const skimMeshParts: THREE.BufferGeometry[] = [spoonHandle, spoonHook, spoonBowl, spoonRim, skimHandle, skimHook, skimRing]
  // Inner concentric skimmer wires for realistic perforated copper skimmer look!
  for (const r of [0.017, 0.008]) {
    const ir = new THREE.TorusGeometry(r, 0.0014, 6, 16)
    ir.translate(stoveCX + 0.13, 1.132, 0.045)
    skimMeshParts.push(ir)
  }
  for (let w = 0; w < 3; w++) {
    const bar = new THREE.CylinderGeometry(0.0012, 0.0012, 0.054, 6)
    bar.rotateZ((w / 3) * Math.PI)
    bar.translate(stoveCX + 0.13, 1.132, 0.045)
    skimMeshParts.push(bar)
  }
  const hangingCopper = mergeAndPush(skimMeshParts)
  const hangingMesh = new THREE.Mesh(hangingCopper, copperShieldMat)
  hangingMesh.castShadow = true
  group.add(hangingMesh)

  const brassFrameMesh = new THREE.Mesh(mergeAndPush(frameParts), brassMat)
  brassFrameMesh.castShadow = true
  brassFrameMesh.receiveShadow = true
  group.add(brassFrameMesh)

  const ironGratesMesh = new THREE.Mesh(mergeAndPush(ironParts), castIronMat)
  ironGratesMesh.castShadow = true
  ironGratesMesh.receiveShadow = true
  group.add(ironGratesMesh)

  // --- 2. CLICKABLE ANTIQUE BRASS BURNER KNOBS & BURNER HIT DISCS ---
  const buildKnob = (x: number, name: string) => {
    const kGroup = new THREE.Group()
    kGroup.position.set(x, counterY + 0.022, stoveCZ + hobD * 0.5 - 0.014)
    const base = new THREE.CylinderGeometry(0.017, 0.019, 0.009, 18)
    const grip = createBevelledBox(0.011, 0.014, 0.032, 0.0025)
    grip.translate(0, 0.008, 0)
    const indDot = new THREE.SphereGeometry(0.0028, 8, 6)
    indDot.translate(0, 0.0155, -0.011)
    geos.push(base, grip, indDot)
    kGroup.add(new THREE.Mesh(base, brassMat), new THREE.Mesh(grip, brassMat))
    const dotMat = new THREE.MeshStandardMaterial({
      color: '#3a3028',
      emissive: new THREE.Color('#ff6a1a'),
      emissiveIntensity: 0,
      roughness: 0.35,
    })
    mats.push(dotMat)
    kGroup.add(new THREE.Mesh(indDot, dotMat))
    const hitGeo = new THREE.SphereGeometry(0.042, 8, 8)
    geos.push(hitGeo)
    const hit = new THREE.Mesh(hitGeo, hitInvisibleMat)
    hit.name = name
    kGroup.add(hit)
    group.add(kGroup)
    return { kGroup, dotMat, hit }
  }

  const knobL = buildKnob(stoveCX - 0.068, 'burner-left-knob')
  const knobR = buildKnob(stoveCX + 0.068, 'burner-right-knob')

  // Also add direct click targets on the burner rings themselves (only hit when no pot blocks them!)
  const burnerRingHitGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.022, 14)
  geos.push(burnerRingHitGeo)
  const ringHitL = new THREE.Mesh(burnerRingHitGeo, hitInvisibleMat)
  ringHitL.position.set(burnerLeftCenter.x, counterY + 0.016, burnerLeftCenter.z)
  ringHitL.name = 'burner-left-ring'
  const ringHitR = new THREE.Mesh(burnerRingHitGeo, hitInvisibleMat)
  ringHitR.position.set(burnerRightCenter.x, counterY + 0.016, burnerRightCenter.z)
  ringHitR.name = 'burner-right-ring'
  group.add(ringHitL, ringHitR)

  // --- 3. REALISTIC GAS FLAME RINGS (BLUE CORE + AMBER DANCING TIPS + EMBER GLOW + WARM LIGHT) ---
  const FLAMES_PER_BURNER = 20
  const flameConeGeo = new THREE.ConeGeometry(0.0062, 0.036, 6, 1, true)
  flameConeGeo.translate(0, 0.018, 0)
  geos.push(flameConeGeo)

  const blueFlameMat = new THREE.MeshBasicMaterial({
    color: '#3aa0ff',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const amberFlameMat = new THREE.MeshBasicMaterial({
    color: '#ff962c',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const emberRingGeo = new THREE.TorusGeometry(0.052, 0.0045, 6, 28)
  emberRingGeo.rotateX(Math.PI / 2)
  const emberMatL = new THREE.MeshBasicMaterial({
    color: '#4698ff',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const emberMatR = emberMatL.clone()
  geos.push(emberRingGeo)
  mats.push(blueFlameMat, amberFlameMat, emberMatL, emberMatR)

  const blueFlames = new THREE.InstancedMesh(flameConeGeo, blueFlameMat, FLAMES_PER_BURNER * 2)
  const amberFlames = new THREE.InstancedMesh(flameConeGeo, amberFlameMat, FLAMES_PER_BURNER * 2)
  blueFlames.frustumCulled = false
  amberFlames.frustumCulled = false
  blueFlames.visible = false
  amberFlames.visible = false
  group.add(blueFlames, amberFlames)

  const emberL = new THREE.Mesh(emberRingGeo, emberMatL)
  emberL.position.set(burnerLeftCenter.x, counterY + 0.019, burnerLeftCenter.z)
  const emberR = new THREE.Mesh(emberRingGeo, emberMatR)
  emberR.position.set(burnerRightCenter.x, counterY + 0.019, burnerRightCenter.z)
  group.add(emberL, emberR)

  // Flickering warm firelight illuminating pan bottom, backsplash & counter!
  const stoveLight = new THREE.PointLight('#ff9a46', 0.0, 2.2, 2.0)
  stoveLight.position.set(stoveCX, counterY + 0.14, stoveCZ + 0.05)
  group.add(stoveLight)

  // --- 4. BOILING WATER 3D BUBBLES + BILLOWING STEAM PLUMES (ZERO-ALLOC POOLS!) ---
  const BUBBLE_POOL = 72
  const bubbleGeo = new THREE.SphereGeometry(0.0045, 7, 6)
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: '#eef8fc',
    emissive: new THREE.Color('#a8d8e8'),
    emissiveIntensity: 0.35,
    roughness: 0.06,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
  })
  geos.push(bubbleGeo)
  mats.push(bubbleMat)
  const bubbleInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_POOL)
  bubbleInst.frustumCulled = false
  bubbleInst.visible = false
  group.add(bubbleInst)

  interface BoilBubble {
    active: boolean
    x: number
    y: number
    z: number
    maxY: number
    vy: number
    scale: number
    life: number
    maxLife: number
  }
  const bubbles: BoilBubble[] = Array.from({ length: BUBBLE_POOL }, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    maxY: 0,
    vy: 0.05,
    scale: 1,
    life: 0,
    maxLife: 0.5,
  }))
  let bubbleCursor = 0

  // Soft curling steam puff texture (generated once on 64x64 canvas, < 0.5ms!)
  const steamCanvas = document.createElement('canvas')
  steamCanvas.width = 64
  steamCanvas.height = 64
  const sctx = steamCanvas.getContext('2d')!
  const sg = sctx.createRadialGradient(32, 32, 3, 32, 32, 30)
  sg.addColorStop(0, 'rgba(255, 255, 255, 0.72)')
  sg.addColorStop(0.45, 'rgba(244, 249, 252, 0.34)')
  sg.addColorStop(1, 'rgba(244, 249, 252, 0)')
  sctx.fillStyle = sg
  sctx.fillRect(0, 0, 64, 64)
  const steamTex = new THREE.CanvasTexture(steamCanvas)
  steamTex.colorSpace = THREE.SRGBColorSpace
  texs.push(steamTex)

  const STEAM_POOL = 54
  const steamGeo = new THREE.PlaneGeometry(0.13, 0.13)
  const steamMat = new THREE.MeshBasicMaterial({
    map: steamTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  geos.push(steamGeo)
  mats.push(steamMat)
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_POOL)
  steamInst.frustumCulled = false
  steamInst.visible = false
  group.add(steamInst)

  interface SteamPuff {
    active: boolean
    x: number
    y: number
    z: number
    vx: number
    vy: number
    vz: number
    life: number
    maxLife: number
    baseScale: number
    spin: number
    phase: number
  }
  const steams: SteamPuff[] = Array.from({ length: STEAM_POOL }, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0.2,
    vz: 0,
    life: 0,
    maxLife: 1.5,
    baseScale: 1,
    spin: 0,
    phase: 0,
  }))
  let steamCursor = 0

  const spawnSteamPuff = (x: number, y: number, z: number, intensity: number) => {
    const p = steams[steamCursor]
    steamCursor = (steamCursor + 1) % STEAM_POOL
    p.active = true
    p.x = x + (Math.random() - 0.5) * 0.06
    p.y = y
    p.z = z + (Math.random() - 0.5) * 0.06
    p.vx = (Math.random() - 0.5) * 0.045
    p.vy = 0.16 + Math.random() * 0.14 + intensity * 0.12
    p.vz = (Math.random() - 0.5) * 0.04
    p.life = 0
    p.maxLife = 1.15 + Math.random() * 0.85
    p.baseScale = 0.55 + intensity * 0.85 + Math.random() * 0.35
    p.spin = (Math.random() - 0.5) * 0.8
    p.phase = Math.random() * Math.PI * 2
  }

  const spawnBubble = (x: number, y: number, z: number, surfaceY: number, intensity: number) => {
    const b = bubbles[bubbleCursor]
    bubbleCursor = (bubbleCursor + 1) % BUBBLE_POOL
    b.active = true
    b.x = x
    b.y = y
    b.z = z
    b.maxY = surfaceY
    b.vy = 0.04 + intensity * 0.09 + Math.random() * 0.04
    b.scale = (0.55 + intensity * 0.85) * (0.7 + Math.random() * 0.6)
    b.life = 0
    b.maxLife = 0.25 + Math.random() * 0.32
  }

  // Runtime state & zero-allocation scratch objects
  let targetLeft = false
  let targetRight = false
  let powerLeft = 0
  let powerRight = 0
  let flareLeft = 0
  let flareRight = 0
  const dummy = new THREE.Object3D()
  const tmpWorld = new THREE.Vector3()
  let steamAccum = 0
  let bubbleAccum = 0

  return {
    group,
    burnerLeftHit: [knobL.hit, ringHitL],
    burnerRightHit: [knobR.hit, ringHitR],
    burnerLeftCenter,
    burnerRightCenter,
    grateTopY,

    setBurners: (leftOn, rightOn) => {
      if (leftOn && !targetLeft) flareLeft = 1.0
      if (rightOn && !targetRight) flareRight = 1.0
      targetLeft = leftOn
      targetRight = rightOn
    },

    triggerSizzle: (worldPos, audio) => {
      audio.playSizzle()
      for (let i = 0; i < 9; i++) {
        spawnSteamPuff(worldPos.x, worldPos.y + 0.02, worldPos.z, 1.15)
      }
    },

    update: (dt, time, items, audio) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt))
      const rate = 7.5
      powerLeft += ((targetLeft ? 1 : 0) - powerLeft) * Math.min(1, safeDt * rate)
      powerRight += ((targetRight ? 1 : 0) - powerRight) * Math.min(1, safeDt * rate)
      if (powerLeft < 0.004 && !targetLeft) powerLeft = 0
      if (powerRight < 0.004 && !targetRight) powerRight = 0
      flareLeft = Math.max(0, flareLeft - safeDt * 3.2)
      flareRight = Math.max(0, flareRight - safeDt * 3.2)

      // Smoothly rotate brass burner knobs & glow indicator dots
      knobL.kGroup.rotation.y = THREE.MathUtils.lerp(knobL.kGroup.rotation.y, targetLeft ? -Math.PI * 0.58 : 0, safeDt * 12)
      knobR.kGroup.rotation.y = THREE.MathUtils.lerp(knobR.kGroup.rotation.y, targetRight ? -Math.PI * 0.58 : 0, safeDt * 12)
      knobL.dotMat.emissiveIntensity = powerLeft * 2.2
      knobR.dotMat.emissiveIntensity = powerRight * 2.2

      // Animate dancing blue & amber flame petals on both burners
      const anyLit = powerLeft > 0.01 || powerRight > 0.01
      blueFlames.visible = anyLit
      amberFlames.visible = anyLit
      emberMatL.opacity = powerLeft * (0.58 + Math.sin(time * 24) * 0.08)
      emberMatR.opacity = powerRight * (0.58 + Math.sin(time * 27 + 1.5) * 0.08)

      if (anyLit) {
        const powers = [powerLeft, powerRight]
        const flares = [flareLeft, flareRight]
        const centers = [burnerLeftCenter, burnerRightCenter]
        for (let b = 0; b < 2; b++) {
          const pw = powers[b]
          const fl = flares[b]
          const c = centers[b]
          for (let i = 0; i < FLAMES_PER_BURNER; i++) {
            const idx = b * FLAMES_PER_BURNER + i
            if (pw <= 0.01) {
              dummy.position.set(0, -10, 0)
              dummy.scale.setScalar(0.0001)
              dummy.updateMatrix()
              blueFlames.setMatrixAt(idx, dummy.matrix)
              amberFlames.setMatrixAt(idx, dummy.matrix)
              continue
            }
            const ang = (i / FLAMES_PER_BURNER) * Math.PI * 2
            const flick = 0.82 + 0.24 * Math.sin(time * 28 + i * 1.9 + b * 4) + 0.14 * Math.cos(time * 41 + i * 3.1)
            const r = 0.049
            // Inner blue gas jet pointing slightly outward & upward around burner crown
            dummy.position.set(c.x + Math.cos(ang) * r, counterY + 0.019, c.z + Math.sin(ang) * r)
            dummy.rotation.set(Math.sin(ang) * 0.55, -ang, -Math.cos(ang) * 0.55)
            const hScale = pw * (0.85 + fl * 0.75) * flick
            dummy.scale.set(0.95 * pw, hScale, 0.95 * pw)
            dummy.updateMatrix()
            blueFlames.setMatrixAt(idx, dummy.matrix)

            // Warm dancing amber-orange flame tips (taller during ignition flare or turbulence peaks!)
            const tipShow = fl * 0.9 + Math.max(0, flick - 0.92) * 2.4 + 0.32
            dummy.position.set(
              c.x + Math.cos(ang) * (r + 0.008),
              counterY + 0.024,
              c.z + Math.sin(ang) * (r + 0.008)
            )
            dummy.rotation.set(Math.sin(ang) * 0.35, -ang, -Math.cos(ang) * 0.35)
            dummy.scale.set(0.65 * pw, Math.max(0.001, pw * tipShow * 0.85), 0.65 * pw)
            dummy.updateMatrix()
            amberFlames.setMatrixAt(idx, dummy.matrix)
          }
        }
        blueFlames.instanceMatrix.needsUpdate = true
        amberFlames.instanceMatrix.needsUpdate = true
      }

      // Warm flickering stove point light (shifts softly toward active burner!)
      const totalFlame = powerLeft + powerRight
      if (totalFlame > 0.01) {
        const lx = (burnerLeftCenter.x * powerLeft + burnerRightCenter.x * powerRight) / totalFlame
        stoveLight.position.set(lx, counterY + 0.12, stoveCZ + 0.04)
        stoveLight.intensity = totalFlame * (0.72 + Math.sin(time * 26) * 0.08 + (flareLeft + flareRight) * 0.45)
      } else {
        stoveLight.intensity = 0
      }

      // --- 5. THERMAL WATER-BOILING SIMULATION FOR ALL DISHES & COOKWARE ---
      let maxWaterTemp = 20
      let boilingCount = 0
      let maxBoilPower = 0
      steamAccum += safeDt
      bubbleAccum += safeDt

      for (const it of items) {
        if (it.removed) continue
        if (it.waterTempC === undefined) it.waterTempC = 20
        if (it.boilIntensity === undefined) it.boilIntensity = 0

        it.group.getWorldPosition(tmpWorld)
        const nearL =
          powerLeft > 0.25 &&
          Math.abs(tmpWorld.y - grateTopY) < 0.055 &&
          Math.hypot(tmpWorld.x - burnerLeftCenter.x, tmpWorld.z - burnerLeftCenter.z) < 0.135
        const nearR =
          powerRight > 0.25 &&
          Math.abs(tmpWorld.y - grateTopY) < 0.055 &&
          Math.hypot(tmpWorld.x - burnerRightCenter.x, tmpWorld.z - burnerRightCenter.z) < 0.135
        const onFire = nearL || nearR

        const hasWater = it.fillable && it.fillLevel > 0.015
        if (onFire) {
          const heatRate = hasWater ? 22.0 : 34.0
          const maxT = hasWater ? 100.0 : 155.0
          it.waterTempC = Math.min(maxT, it.waterTempC + heatRate * safeDt)
        } else {
          // Cool gently back toward room temperature (20°C)
          it.waterTempC = Math.max(20, it.waterTempC - (it.waterTempC > 100 ? 11.0 : 5.5) * safeDt)
        }

        if (hasWater) {
          if (it.waterTempC > maxWaterTemp) maxWaterTemp = it.waterTempC
          const boil01 = THREE.MathUtils.clamp((it.waterTempC - 55) / 45, 0, 1)
          it.boilIntensity = boil01
          if (boil01 > maxBoilPower) maxBoilPower = boil01
          if (it.waterTempC >= 92) boilingCount++

          const wMin = it.waterMinY ?? 0.015
          const wMax = it.waterMaxY ?? 0.085
          // Animate water surface tremor & gentle evaporation when boiling!
          if (it.waterMesh) {
            const baseY = THREE.MathUtils.lerp(wMin, wMax, it.fillLevel)
            if (boil01 > 0.02) {
              const wave = Math.sin(time * (14 + boil01 * 18) + it.group.position.x * 10) * 0.0022 * boil01
              it.waterMesh.position.y = baseY + wave
              const pulseR = 1 + Math.sin(time * 22) * 0.016 * boil01
              it.waterMesh.scale.set(pulseR, 1, pulseR)
              const wMat = it.waterMesh.material as THREE.MeshStandardMaterial
              if (wMat && wMat.emissive) {
                // Bright frothy white-cyan aeration shimmer as bubbles boil!
                wMat.emissive.setRGB(0.28 * boil01, 0.34 * boil01, 0.38 * boil01)
                wMat.emissiveIntensity = boil01 * 0.55
              }
            } else {
              it.waterMesh.position.y = baseY
              it.waterMesh.scale.set(1, 1, 1)
            }
          }

          // Slow realistic evaporation at rolling boil (>= 96°C)
          if (it.waterTempC >= 96 && onFire) {
            it.fillLevel = Math.max(0, it.fillLevel - 0.0085 * safeDt)
            if (it.waterMesh) {
              it.waterMesh.visible = it.fillLevel > 0.012
            }
          }

          // Spawn rising 3D boiling bubbles inside the hot water!
          const waterSurfWorldY = tmpWorld.y + THREE.MathUtils.lerp(wMin, wMax, it.fillLevel)
          const rMax = Math.max(0.018, it.radius * 0.62)
          if (boil01 > 0.08 && Math.random() < (0.18 + boil01 * 0.82) * safeDt * 42) {
            const ang = Math.random() * Math.PI * 2
            const rad = Math.sqrt(Math.random()) * rMax
            spawnBubble(
              tmpWorld.x + Math.cos(ang) * rad,
              Math.max(tmpWorld.y + wMin * 0.6, waterSurfWorldY - 0.028),
              tmpWorld.z + Math.sin(ang) * rad,
              waterSurfWorldY + 0.005,
              boil01
            )
          }

          // Spawn rising steam wisps starting around 48°C, billowing at 95–100°C!
          const steam01 = THREE.MathUtils.clamp((it.waterTempC - 46) / 54, 0, 1)
          if (steam01 > 0.04 && Math.random() < (0.12 + steam01 * 0.9) * safeDt * 18) {
            spawnSteamPuff(tmpWorld.x, waterSurfWorldY + 0.012, tmpWorld.z, steam01)
          }

          // Subtle physical simmer tremor on the pot when at full rolling boil!
          if (onFire && it.waterTempC > 94) {
            it.group.rotation.z = Math.sin(time * 38) * 0.006 * boil01
          } else if (Math.abs(it.group.rotation.z) < 0.015) {
            it.group.rotation.z = 0
          }
        } else {
          it.boilIntensity = 0
          if (it.waterMesh) {
            const wMat = it.waterMesh.material as THREE.MeshStandardMaterial
            if (wMat?.emissive) wMat.emissiveIntensity = 0
          }
          // Faint heat shimmer wisp if a dry pan sits very hot (> 115°C)
          if (onFire && it.waterTempC > 115 && Math.random() < safeDt * 2.5) {
            spawnSteamPuff(tmpWorld.x, tmpWorld.y + it.height * 0.6, tmpWorld.z, 0.25)
          }
        }
      }

      // --- 6. UPDATE ACTIVE BOILING BUBBLES & STEAM PUFFS ---
      let anyBubbles = false
      for (let i = 0; i < BUBBLE_POOL; i++) {
        const b = bubbles[i]
        if (!b.active) {
          dummy.position.set(0, -10, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          bubbleInst.setMatrixAt(i, dummy.matrix)
          continue
        }
        b.life += safeDt
        b.y = Math.min(b.maxY, b.y + b.vy * safeDt)
        if (b.life >= b.maxLife) {
          b.active = false
          dummy.position.set(0, -10, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          bubbleInst.setMatrixAt(i, dummy.matrix)
          continue
        }
        anyBubbles = true
        const u = b.life / b.maxLife
        const popScale = u < 0.2 ? u / 0.2 : u > 0.78 ? 1.25 * (1 - (u - 0.78) / 0.22) : 1.0
        dummy.position.set(b.x + Math.sin(time * 18 + i) * 0.0018, b.y, b.z + Math.cos(time * 16 + i) * 0.0018)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(Math.max(0.0001, b.scale * popScale))
        dummy.updateMatrix()
        bubbleInst.setMatrixAt(i, dummy.matrix)
      }
      bubbleInst.visible = anyBubbles
      if (anyBubbles) bubbleInst.instanceMatrix.needsUpdate = true

      let anySteam = false
      for (let i = 0; i < STEAM_POOL; i++) {
        const s = steams[i]
        if (!s.active) {
          dummy.position.set(0, -10, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          steamInst.setMatrixAt(i, dummy.matrix)
          continue
        }
        s.life += safeDt
        if (s.life >= s.maxLife) {
          s.active = false
          dummy.position.set(0, -10, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          steamInst.setMatrixAt(i, dummy.matrix)
          continue
        }
        anySteam = true
        const u = s.life / s.maxLife
        s.x += (s.vx + Math.sin(time * 2.2 + s.phase) * 0.03) * safeDt
        s.y += s.vy * safeDt
        s.z += (s.vz + Math.cos(time * 1.8 + s.phase) * 0.025) * safeDt
        const grow = 0.45 + u * 1.85
        const fade = u < 0.16 ? u / 0.16 : Math.max(0, 1 - (u - 0.16) / 0.84)
        dummy.position.set(s.x, s.y, s.z)
        dummy.rotation.set(0, Math.sin(time * 0.6 + s.phase) * 0.35, s.spin * s.life)
        dummy.scale.setScalar(Math.max(0.0001, s.baseScale * grow * Math.sqrt(fade)))
        dummy.updateMatrix()
        steamInst.setMatrixAt(i, dummy.matrix)
      }
      steamInst.visible = anySteam
      if (anySteam) steamInst.instanceMatrix.needsUpdate = true

      // Drive continuous gas flame hiss & simmering/boiling bubble audio!
      audio.updateCookingSound(Math.min(1, totalFlame * 0.75), maxBoilPower)

      return { maxWaterTemp, boilingCount, anyLit }
    },

    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const t of texs) t.dispose()
    },
  }
}
