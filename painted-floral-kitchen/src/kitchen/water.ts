import * as THREE from 'three'
import { KitchenAudio } from '../audio'
import { KitchenSurfaceTextures } from '../textures/surfaces'

export interface WaterUpdateContext {
  dt: number
  requestedFlow: number // 0..1 from tap lever
  waterTemp: number // 0 cold .. 1 hot
  stopperIn: boolean
  coldValveOpen: boolean
  hotValveOpen: boolean
  underSpoutVessel?: {
    rimY: number
    fillLevel: number
    addFill: (delta: number) => void
  } | null
}

export interface KitchenWaterHandle {
  group: THREE.Group
  getBasinLevel: () => number
  getEffectiveFlow: () => number
  getEffectiveTemp: () => number
  addPourWater: (litresFrac: number, temp?: number) => void
  spawnSpill: (
    origin: THREE.Vector3,
    amount01: number,
    targetSurfaceY: number,
    landingKind: 'plant' | 'sink' | 'puddle',
    vx?: number,
    vz?: number
  ) => void
  wipePuddlesNear: (x: number, y: number, z: number, radius: number) => boolean
  update: (ctx: WaterUpdateContext) => boolean
  dispose: () => void
}

const STREAM_RINGS = 24
const STREAM_RADIAL = 10
const SPLASH_COUNT = 36
const DROPLET_COUNT = 18
const SPILL_DROP_COUNT = 48
const PUDDLE_COUNT = 12
const STEAM_COUNT = 14

/**
 * Physical tap-water simulation (zero per-frame heap allocations):
 * - Gravity-narrowing dynamic water stream tube with scrolling noise normals & glassy transmission
 * - Smooth growth from spout on open, falling tail & trailing drips on close, droplet breakup at low flow
 * - Impact splash spray particles, foam ring, spreading basin ripples & drain swirl
 * - Basin fill with stopper IN (exits at overflow slot) & drain with stopper OUT
 * - Hot-water rising steam wisps & dynamic stone wet-darkening around basin
 */
export function createKitchenWaterSystem(
  spoutTipWorld: THREE.Vector3,
  basin: { minX: number; maxX: number; minZ: number; maxZ: number; floorY: number; topY: number; overflowY: number },
  surf: KitchenSurfaceTextures,
  audio: KitchenAudio,
  highQuality: boolean
): KitchenWaterHandle {
  const group = new THREE.Group()
  group.name = 'interactive-water-system'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  // Clone scrolling water normal map so we can animate UV offset cleanly
  const streamNorm = surf.waterNormal.clone()
  streamNorm.needsUpdate = true
  streamNorm.repeat.set(1.5, 4.0)

  const basinNorm = surf.waterNormal.clone()
  basinNorm.needsUpdate = true
  basinNorm.repeat.set(3.0, 2.2)

  // Glassy water material
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#d8eef4',
    normalMap: streamNorm,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.06,
    metalness: 0.0,
    transmission: highQuality ? 0.92 : 0.0,
    transparent: true,
    opacity: highQuality ? 0.94 : 0.62,
    ior: 1.333,
    thickness: 0.015,
    envMapIntensity: 1.4,
  })
  const basinWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#c9e4ec',
    normalMap: basinNorm,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.08,
    metalness: 0.04,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
  })
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#f2f9fb',
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  })
  // Soft radial-gradient wispy steam cloud texture (replaces hard flat circles!)
  const steamCanvas = document.createElement('canvas')
  steamCanvas.width = 64
  steamCanvas.height = 64
  const stCtx = steamCanvas.getContext('2d')!
  const stGrad = stCtx.createRadialGradient(32, 32, 2, 32, 32, 30)
  stGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)')
  stGrad.addColorStop(0.42, 'rgba(246, 251, 254, 0.38)')
  stGrad.addColorStop(1, 'rgba(240, 248, 252, 0)')
  stCtx.fillStyle = stGrad
  stCtx.fillRect(0, 0, 64, 64)
  const steamTex = new THREE.CanvasTexture(steamCanvas)
  steamTex.colorSpace = THREE.SRGBColorSpace

  const steamMat = new THREE.MeshBasicMaterial({
    map: steamTex,
    color: '#f5f9fc',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  mats.push(waterMat, basinWaterMat, foamMat, steamMat)

  // --- 1. IN-PLACE GRAVITY STREAM TUBE (ZERO PER-FRAME ALLOCATIONS) ---
  const cols = STREAM_RADIAL + 1
  const vCount = (STREAM_RINGS + 1) * cols
  const sPos = new Float32Array(vCount * 3)
  const sNorm = new Float32Array(vCount * 3)
  const sUv = new Float32Array(vCount * 2)
  const sIdx: number[] = []
  const cosT = new Float32Array(cols)
  const sinT = new Float32Array(cols)
  for (let j = 0; j <= STREAM_RADIAL; j++) {
    const a = (j / STREAM_RADIAL) * Math.PI * 2
    cosT[j] = Math.cos(a)
    sinT[j] = Math.sin(a)
  }
  for (let i = 0; i <= STREAM_RINGS; i++) {
    for (let j = 0; j <= STREAM_RADIAL; j++) {
      const k = i * cols + j
      sUv[k * 2] = j / STREAM_RADIAL
      sUv[k * 2 + 1] = i / STREAM_RINGS
    }
  }
  for (let i = 0; i < STREAM_RINGS; i++) {
    for (let j = 0; j < STREAM_RADIAL; j++) {
      const a = i * cols + j
      const b = a + 1
      const c = (i + 1) * cols + j
      const d = c + 1
      sIdx.push(a, c, b, b, c, d)
    }
  }
  const streamGeo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(sPos, 3)
  const normAttr = new THREE.BufferAttribute(sNorm, 3)
  posAttr.setUsage(THREE.DynamicDrawUsage)
  normAttr.setUsage(THREE.DynamicDrawUsage)
  streamGeo.setAttribute('position', posAttr)
  streamGeo.setAttribute('normal', normAttr)
  streamGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2))
  streamGeo.setIndex(sIdx)
  geos.push(streamGeo)

  const streamMesh = new THREE.Mesh(streamGeo, waterMat)
  streamMesh.visible = false
  streamMesh.frustumCulled = false
  group.add(streamMesh)

  // --- 2. BASIN POOL WATER SURFACE + IMPACT FOAM RING + DRAIN SWIRL ---
  const bW = basin.maxX - basin.minX - 0.004
  const bD = basin.maxZ - basin.minZ - 0.004
  const bCX = (basin.minX + basin.maxX) * 0.5
  const bCZ = (basin.minZ + basin.maxZ) * 0.5

  const basinPlaneGeo = new THREE.PlaneGeometry(bW, bD, 16, 12)
  basinPlaneGeo.rotateX(-Math.PI / 2)
  geos.push(basinPlaneGeo)
  const basinWaterMesh = new THREE.Mesh(basinPlaneGeo, basinWaterMat)
  basinWaterMesh.position.set(bCX, basin.floorY + 0.003, bCZ)
  basinWaterMesh.visible = false
  group.add(basinWaterMesh)

  const foamGeo = new THREE.RingGeometry(0.008, 0.028, 24)
  foamGeo.rotateX(-Math.PI / 2)
  geos.push(foamGeo)
  const foamMesh = new THREE.Mesh(foamGeo, foamMat)
  foamMesh.position.set(spoutTipWorld.x, basin.floorY + 0.005, spoutTipWorld.z)
  foamMesh.visible = false
  group.add(foamMesh)

  // --- 3. INSTANCED SPLASH PARTICLES, LOW-FLOW DROPLETS & HOT STEAM WISPS ---
  const dropGeo = new THREE.SphereGeometry(0.0032, 8, 6)
  geos.push(dropGeo)

  const splashInst = new THREE.InstancedMesh(dropGeo, foamMat, SPLASH_COUNT)
  splashInst.visible = false
  group.add(splashInst)

  const dropletInst = new THREE.InstancedMesh(dropGeo, waterMat, DROPLET_COUNT)
  dropletInst.visible = false
  group.add(dropletInst)

  // Dedicated falling water-spill droplets (for cups/jugs spilling, pouring or dropping water!)
  const spillInst = new THREE.InstancedMesh(dropGeo, waterMat, SPILL_DROP_COUNT)
  spillInst.visible = false
  group.add(spillInst)

  // Soft glossy wet puddle meshes on counter / floor when water drops out of a filled cup!
  const puddleCanvas = document.createElement('canvas')
  puddleCanvas.width = 64
  puddleCanvas.height = 64
  const pCtx = puddleCanvas.getContext('2d')!
  const pGrad = pCtx.createRadialGradient(32, 32, 4, 32, 32, 30)
  pGrad.addColorStop(0, 'rgba(180, 214, 224, 0.78)')
  pGrad.addColorStop(0.62, 'rgba(162, 200, 214, 0.56)')
  pGrad.addColorStop(0.86, 'rgba(148, 188, 204, 0.22)')
  pGrad.addColorStop(1, 'rgba(148, 188, 204, 0)')
  pCtx.fillStyle = pGrad
  pCtx.fillRect(0, 0, 64, 64)
  const puddleTex = new THREE.CanvasTexture(puddleCanvas)
  puddleTex.colorSpace = THREE.SRGBColorSpace
  const puddleMat = new THREE.MeshPhysicalMaterial({
    map: puddleTex,
    color: '#cde5ee',
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    envMapIntensity: 1.6,
  })
  mats.push(puddleMat)
  const puddleGeo = new THREE.PlaneGeometry(0.16, 0.16)
  puddleGeo.rotateX(-Math.PI / 2)
  geos.push(puddleGeo)

  interface SpillDrop {
    x: number
    y: number
    z: number
    vx: number
    vy: number
    vz: number
    targetY: number
    landingKind: 'plant' | 'sink' | 'puddle'
    life: number
    maxLife: number
    scale: number
  }
  const spillDrops: SpillDrop[] = Array.from({ length: SPILL_DROP_COUNT }, () => ({
    x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, targetY: 0, landingKind: 'puddle', life: 0, maxLife: 1, scale: 1,
  }))
  let spillSpawnIdx = 0

  interface WetPuddle {
    mesh: THREE.Mesh
    x: number
    y: number
    z: number
    size: number
    targetSize: number
    life: number
  }
  const puddles: WetPuddle[] = Array.from({ length: PUDDLE_COUNT }, () => {
    const pm = new THREE.Mesh(puddleGeo, puddleMat)
    pm.visible = false
    pm.renderOrder = 2
    group.add(pm)
    return { mesh: pm, x: 0, y: -10, z: 0, size: 0, targetSize: 0, life: 0 }
  })
  let puddleIdx = 0

  const addOrGrowPuddle = (x: number, y: number, z: number, addSize: number) => {
    // Merge into existing nearby puddle on same surface if within 9 cm
    for (const p of puddles) {
      if (p.life > 0 && Math.abs(p.y - y) < 0.025 && Math.hypot(p.x - x, p.z - z) < 0.09) {
        p.targetSize = Math.min(1.65, p.targetSize + addSize * 0.55)
        p.life = Math.min(34, p.life + 14)
        return
      }
    }
    const p = puddles[puddleIdx++ % PUDDLE_COUNT]
    p.x = x
    p.y = y + 0.0022
    p.z = z
    p.size = 0.25
    p.targetSize = Math.min(1.35, 0.45 + addSize)
    p.life = 28
    p.mesh.position.set(p.x, p.y, p.z)
    p.mesh.rotation.y = Math.random() * Math.PI * 2
    p.mesh.visible = true
  }

  const steamGeo = new THREE.PlaneGeometry(0.082, 0.082)
  geos.push(steamGeo)
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_COUNT)
  steamInst.visible = false
  group.add(steamInst)

  // Pre-allocated particle pools (zero allocations in update loop!)
  interface Particle {
    x: number
    y: number
    z: number
    vx: number
    vy: number
    vz: number
    life: number
    maxLife: number
    scale: number
  }
  const makePool = (n: number): Particle[] =>
    Array.from({ length: n }, () => ({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1 }))

  const splashes = makePool(SPLASH_COUNT)
  const droplets = makePool(DROPLET_COUNT)
  const steams = makePool(STEAM_COUNT)

  const m4 = new THREE.Matrix4()
  const pVec = new THREE.Vector3()
  const sVec = new THREE.Vector3()
  const qId = new THREE.Quaternion()

  let effectiveFlow = 0
  let effectiveTemp = 0.35
  let basinTemp = 0.25
  let streamHead = 0 // 0..1 downward growth from spout
  let streamTail = 0 // 0..1 falling tail when closing
  let basinLevel = 0 // metres above basin.floorY (0 .. 0.125)
  let wetness = 0
  let time = 0
  let dripCountdown = 0
  let dripsRemaining = 0
  let splashSpawnIdx = 0
  let dropSpawnIdx = 0
  let steamSpawnIdx = 0
  let dripTimer = 0
  let steamTimer = 0

  return {
    group,
    getBasinLevel: () => basinLevel,
    getEffectiveFlow: () => effectiveFlow,
    getEffectiveTemp: () => effectiveTemp,
    addPourWater: (litresFrac: number, temp = 0.35) => {
      const addH = THREE.MathUtils.clamp(litresFrac, 0, 1) * 0.032
      const prevH = basinLevel
      basinLevel = Math.min(basin.overflowY - basin.floorY, basinLevel + addH)
      if (basinLevel > 0.001) {
        basinTemp = (basinTemp * prevH + temp * addH) / (prevH + addH)
      }
      wetness = Math.min(1, wetness + 0.35)
    },
    spawnSpill: (origin, amount01, targetSurfaceY, landingKind, vx = 0, vz = 0) => {
      const count = Math.max(4, Math.min(20, Math.round(amount01 * 24)))
      for (let i = 0; i < count; i++) {
        const sd = spillDrops[spillSpawnIdx++ % SPILL_DROP_COUNT]
        const ang = Math.random() * Math.PI * 2
        const spread = 0.04 + Math.random() * 0.14
        sd.x = origin.x + (Math.random() - 0.5) * 0.018
        sd.y = origin.y + (Math.random() - 0.5) * 0.012
        sd.z = origin.z + (Math.random() - 0.5) * 0.018
        sd.vx = vx * 0.35 + Math.cos(ang) * spread
        sd.vy = -0.05 + Math.random() * 0.16
        sd.vz = vz * 0.35 + Math.sin(ang) * spread
        sd.targetY = targetSurfaceY
        sd.landingKind = landingKind
        sd.life = 0.001
        sd.maxLife = 0.95
        sd.scale = 0.85 + Math.random() * 0.85
      }
    },
    wipePuddlesNear: (x, y, z, radius) => {
      let wiped = false
      for (const p of puddles) {
        if (p.life > 0 && Math.abs(p.y - y) < 0.06 && Math.hypot(p.x - x, p.z - z) < radius + p.size * 0.08) {
          p.life = 0
          p.size = 0
          p.targetSize = 0
          p.mesh.visible = false
          wiped = true
        }
      }
      return wiped
    },
    update: (ctx) => {
      const dt = Math.min(0.05, Math.max(0.001, ctx.dt))
      time += dt

      // Authentic physical cold/hot mixing & under-sink shut-off valve logic!
      // Shutting off Hot cuts hot flow to exact 0; shutting off Cold cuts cold flow to exact 0.
      const coldAvail = ctx.coldValveOpen ? Math.max(0, 1 - ctx.waterTemp) : 0
      const hotAvail = ctx.hotValveOpen ? Math.max(0, ctx.waterTemp) : 0
      const mixTotal = coldAvail + hotAvail
      const targetFlow = ctx.requestedFlow * mixTotal
      if (mixTotal > 0.001) {
        effectiveTemp = hotAvail / mixTotal
      } else {
        effectiveTemp = 0
      }
      const prevFlow = effectiveFlow
      effectiveFlow += (targetFlow - effectiveFlow) * Math.min(1, dt * 8.5)
      if (targetFlow === 0 && effectiveFlow < 0.004) effectiveFlow = 0

      // Trigger trailing drips when tap closes
      if (prevFlow > 0.02 && effectiveFlow <= 0.02) {
        dripsRemaining = 4
        dripCountdown = 0.25
      }

      // Stream head grows down when opening, tail falls away when closed
      if (effectiveFlow > 0.015) {
        streamHead = Math.min(1, streamHead + dt * 3.8)
        streamTail = 0
      } else if (streamHead > 0.01) {
        streamTail = Math.min(1, streamTail + dt * 3.6)
        if (streamTail >= streamHead) {
          streamHead = 0
          streamTail = 0
        }
      }

      // Compute impact elevation (vessel rim if placed under spout, else basin water surface)
      const waterSurfaceY = basin.floorY + Math.max(0.002, basinLevel)
      const hitVessel = ctx.underSpoutVessel && ctx.underSpoutVessel.rimY > waterSurfaceY
      const impactY = hitVessel ? ctx.underSpoutVessel!.rimY : waterSurfaceY
      const fallHeight = Math.max(0.03, spoutTipWorld.y - impactY)
      const streamImpacting = streamHead > 0.92 && streamTail < 0.85

      // Update continuous stream tube geometry in-place when flow >= 0.14 (breaks into droplets below!)
      const showTube = (effectiveFlow >= 0.14 || streamTail > 0) && streamHead > streamTail + 0.02
      streamMesh.visible = showTube
      if (showTube) {
        streamNorm.offset.y -= dt * (2.6 + effectiveFlow * 3.5)
        const baseR = 0.0028 + effectiveFlow * 0.0042
        let ptr = 0
        for (let i = 0; i <= STREAM_RINGS; i++) {
          const u = i / STREAM_RINGS
          const frac = streamTail + (streamHead - streamTail) * u
          const y = spoutTipWorld.y - frac * fallHeight
          // Slight forward arc & natural thinning under gravity (continuity eq r ∝ v^-0.5)
          const r = baseR * Math.pow(1 + frac * 2.4, -0.26) * (0.94 + Math.sin(time * 18 - frac * 14) * 0.06)
          const wobX = Math.sin(time * 13 + frac * 8) * 0.0012 * frac
          const wobZ = Math.cos(time * 11 + frac * 7) * 0.0012 * frac + frac * frac * 0.008 * effectiveFlow
          const cx = spoutTipWorld.x + wobX
          const cz = spoutTipWorld.z + wobZ

          for (let j = 0; j <= STREAM_RADIAL; j++) {
            const nx = cosT[j]
            const nz = sinT[j]
            sPos[ptr] = cx + nx * r
            sPos[ptr + 1] = y
            sPos[ptr + 2] = cz + nz * r
            sNorm[ptr] = nx
            sNorm[ptr + 1] = 0
            sNorm[ptr + 2] = nz
            ptr += 3
          }
        }
        posAttr.needsUpdate = true
        normAttr.needsUpdate = true
      }

      // Low-flow falling droplets OR post-close trailing drips!
      if (effectiveFlow > 0.01 && effectiveFlow < 0.22) {
        dripTimer += dt * (4 + effectiveFlow * 36)
        if (dripTimer >= 1) {
          dripTimer = 0
          const d = droplets[dropSpawnIdx++ % DROPLET_COUNT]
          d.x = spoutTipWorld.x + (Math.random() - 0.5) * 0.002
          d.y = spoutTipWorld.y
          d.z = spoutTipWorld.z + (Math.random() - 0.5) * 0.002
          d.vx = (Math.random() - 0.5) * 0.015
          d.vy = -0.18
          d.vz = 0.015
          d.life = 0.001
          d.maxLife = 0.65
          d.scale = 0.75 + effectiveFlow * 2.2
        }
      } else if (dripsRemaining > 0) {
        dripCountdown -= dt
        if (dripCountdown <= 0) {
          dripsRemaining--
          dripCountdown = 0.35 + Math.random() * 0.35
          const d = droplets[dropSpawnIdx++ % DROPLET_COUNT]
          d.x = spoutTipWorld.x
          d.y = spoutTipWorld.y
          d.z = spoutTipWorld.z
          d.vx = 0
          d.vy = -0.08
          d.vz = 0
          d.life = 0.001
          d.maxLife = 0.65
          d.scale = 1.0
        }
      }

      let activeDrops = 0
      for (let i = 0; i < DROPLET_COUNT; i++) {
        const d = droplets[i]
        if (d.life > 0) {
          d.life += dt
          d.vy -= 9.81 * dt
          d.x += d.vx * dt
          d.y += d.vy * dt
          d.z += d.vz * dt
          if (d.y <= impactY || d.life >= d.maxLife) {
            d.life = 0
            sVec.set(0, 0, 0)
            pVec.set(0, -10, 0)
          } else {
            activeDrops++
            pVec.set(d.x, d.y, d.z)
            sVec.set(d.scale * 0.85, d.scale * 1.45, d.scale * 0.85)
          }
        } else {
          pVec.set(0, -10, 0)
          sVec.set(0, 0, 0)
        }
        m4.compose(pVec, qId, sVec)
        dropletInst.setMatrixAt(i, m4)
      }
      dropletInst.visible = activeDrops > 0
      if (activeDrops > 0) dropletInst.instanceMatrix.needsUpdate = true

      // Vessel filling + Basin filling / thermal mixing / overflow / draining
      if (streamImpacting && effectiveFlow > 0.01) {
        let added = 0
        if (hitVessel) {
          ctx.underSpoutVessel!.addFill(effectiveFlow * 0.28 * dt)
          // Overflow from full vessel spills into basin!
          if (ctx.underSpoutVessel!.fillLevel >= 0.98) {
            added = effectiveFlow * 0.016 * dt
          }
        } else {
          added = effectiveFlow * 0.024 * dt
        }
        if (added > 0) {
          const prevLvl = basinLevel
          basinLevel += added
          basinTemp = (basinTemp * prevLvl + effectiveTemp * added) / Math.max(1e-5, prevLvl + added)
        }
        wetness = Math.min(1, wetness + effectiveFlow * 0.22 * dt)
      } else {
        wetness = Math.max(0, wetness - 0.025 * dt)
        // Standing warm basin water cools gradually toward room temp (0.25)
        basinTemp += (0.25 - basinTemp) * Math.min(1, dt * 0.05)
      }

      const maxLevel = basin.overflowY - basin.floorY // stops cleanly at overflow slot!
      if (ctx.stopperIn) {
        if (basinLevel > maxLevel) basinLevel = maxLevel
      } else if (basinLevel > 0) {
        // Drain cleanly out with gentle swirl
        basinLevel = Math.max(0, basinLevel - (0.018 + basinLevel * 0.25) * dt)
      }

      // Basin water surface & ripples
      basinWaterMesh.visible = basinLevel > 0.0025
      if (basinWaterMesh.visible) {
        basinWaterMesh.position.y = basin.floorY + basinLevel
        basinNorm.offset.x += dt * (ctx.stopperIn ? 0.14 : 0.48)
        basinNorm.offset.y += dt * (streamImpacting ? 0.36 : 0.10)
        if (!ctx.stopperIn) {
          // Subtle drain swirl rotation when draining!
          basinNorm.rotation = (basinNorm.rotation + dt * 1.8) % (Math.PI * 2)
        }
      }

      // Impact foam ring & splash spray particles
      foamMesh.visible = streamImpacting && effectiveFlow > 0.08
      if (foamMesh.visible) {
        foamMesh.position.set(spoutTipWorld.x, impactY + 0.003, spoutTipWorld.z)
        const pulse = 0.8 + effectiveFlow * 0.75 + Math.sin(time * 22) * 0.12
        foamMesh.scale.set(pulse, 1, pulse)
        foamMat.opacity = 0.25 + effectiveFlow * 0.45

        // Emit crisp splash droplets
        const emitCount = Math.ceil(effectiveFlow * 3)
        for (let e = 0; e < emitCount; e++) {
          const sp = splashes[splashSpawnIdx++ % SPLASH_COUNT]
          const ang = Math.random() * Math.PI * 2
          const spd = (0.14 + Math.random() * 0.34) * (0.45 + effectiveFlow)
          sp.x = spoutTipWorld.x
          sp.y = impactY + 0.005
          sp.z = spoutTipWorld.z
          sp.vx = Math.cos(ang) * spd
          sp.vy = 0.22 + Math.random() * 0.42 * effectiveFlow
          sp.vz = Math.sin(ang) * spd
          sp.life = 0.001
          sp.maxLife = 0.22 + Math.random() * 0.16
          sp.scale = 0.45 + Math.random() * 0.65
        }
      }

      let activeSplashes = 0
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const sp = splashes[i]
        if (sp.life > 0) {
          sp.life += dt
          sp.vy -= 6.5 * dt
          sp.x += sp.vx * dt
          sp.y += sp.vy * dt
          sp.z += sp.vz * dt
          if (sp.life >= sp.maxLife || sp.y < impactY - 0.01) {
            sp.life = 0
            pVec.set(0, -10, 0)
            sVec.set(0, 0, 0)
          } else {
            activeSplashes++
            const fade = 1 - sp.life / sp.maxLife
            pVec.set(sp.x, sp.y, sp.z)
            sVec.setScalar(sp.scale * fade)
          }
        } else {
          pVec.set(0, -10, 0)
          sVec.set(0, 0, 0)
        }
        m4.compose(pVec, qId, sVec)
        splashInst.setMatrixAt(i, m4)
      }
      splashInst.visible = activeSplashes > 0
      if (activeSplashes > 0) splashInst.instanceMatrix.needsUpdate = true

      // Hot water rising steam wisps (driven by TRUE effective stream temperature OR hot standing basin water!)
      const streamHot = effectiveFlow > 0.06 && effectiveTemp > 0.54
      const poolHot = basinLevel > 0.025 && basinTemp > 0.54
      const steamHeat = Math.max(streamHot ? effectiveTemp : 0, poolHot ? basinTemp : 0)
      if (steamHeat > 0.54) {
        steamTimer += dt * (2.5 + steamHeat * 5.2)
        if (steamTimer >= 1) {
          steamTimer = 0
          const st = steams[steamSpawnIdx++ % STEAM_COUNT]
          st.x = spoutTipWorld.x + (Math.random() - 0.5) * 0.09
          st.y = impactY + 0.015
          st.z = spoutTipWorld.z + (Math.random() - 0.5) * 0.08
          st.vx = (Math.random() - 0.5) * 0.04
          st.vy = 0.12 + Math.random() * 0.08
          st.vz = (Math.random() - 0.5) * 0.03
          st.life = 0.001
          st.maxLife = 1.4 + Math.random() * 0.6
          st.scale = 0.5
        }
      }
      let activeSteam = 0
      for (let i = 0; i < STEAM_COUNT; i++) {
        const st = steams[i]
        if (st.life > 0) {
          st.life += dt
          st.x += (st.vx + Math.sin(time * 2 + i) * 0.015) * dt
          st.y += st.vy * dt
          st.z += st.vz * dt
          if (st.life >= st.maxLife) {
            st.life = 0
            pVec.set(0, -10, 0)
            sVec.set(0, 0, 0)
          } else {
            activeSteam++
            const u = st.life / st.maxLife
            const grow = (0.6 + u * 2.1) * Math.sin(u * Math.PI)
            pVec.set(st.x, st.y, st.z)
            sVec.set(grow, grow, 1)
          }
        } else {
          pVec.set(0, -10, 0)
          sVec.set(0, 0, 0)
        }
        m4.compose(pVec, qId, sVec)
        steamInst.setMatrixAt(i, m4)
      }
      steamInst.visible = activeSteam > 0
      if (activeSteam > 0) steamInst.instanceMatrix.needsUpdate = true

      // Update cup spill / pour droplets falling under gravity & forming glossy puddles on impact!
      let activeSpills = 0
      for (let i = 0; i < SPILL_DROP_COUNT; i++) {
        const sd = spillDrops[i]
        if (sd.life > 0) {
          sd.life += dt
          sd.vy -= 9.81 * dt
          sd.x += sd.vx * dt
          sd.y += sd.vy * dt
          sd.z += sd.vz * dt
          if (sd.y <= sd.targetY || sd.life >= sd.maxLife) {
            if (sd.landingKind === 'puddle') {
              addOrGrowPuddle(sd.x, sd.targetY, sd.z, 0.12)
            } else if (sd.landingKind === 'sink') {
              basinLevel = Math.min(basin.overflowY - basin.floorY, basinLevel + 0.0012)
              wetness = Math.min(1, wetness + 0.06)
            }
            sd.life = 0
            pVec.set(0, -10, 0)
            sVec.set(0, 0, 0)
          } else {
            activeSpills++
            pVec.set(sd.x, sd.y, sd.z)
            sVec.set(sd.scale * 0.9, sd.scale * 1.55, sd.scale * 0.9)
          }
        } else {
          pVec.set(0, -10, 0)
          sVec.set(0, 0, 0)
        }
        m4.compose(pVec, qId, sVec)
        spillInst.setMatrixAt(i, m4)
      }
      spillInst.visible = activeSpills > 0
      if (activeSpills > 0) spillInst.instanceMatrix.needsUpdate = true

      // Animate & slowly evaporate wet counter/floor puddles
      let activePuddles = 0
      for (const p of puddles) {
        if (p.life > 0) {
          activePuddles++
          p.life = Math.max(0, p.life - dt)
          const fade = Math.min(1, p.life / 4.0)
          p.size += (p.targetSize * fade - p.size) * Math.min(1, dt * 6)
          p.mesh.scale.set(p.size, 1, p.size * 0.86)
          if (p.life <= 0.01) p.mesh.visible = false
        }
      }

      // Stone counter wet darkening around sink + dynamic WebAudio acoustics
      surf.updateStoneWetness(wetness)
      const surfaceKind = hitVessel ? 'vessel' : basinLevel > 0.012 ? 'water' : 'stone'
      audio.updateWaterSound(
        streamImpacting ? effectiveFlow : effectiveFlow * 0.35,
        surfaceKind,
        ctx.underSpoutVessel?.fillLevel ?? 0
      )

      return effectiveFlow > 0.002 || basinLevel > 0.002 || activeDrops > 0 || activeSplashes > 0 || activeSteam > 0 || activeSpills > 0 || activePuddles > 0
    },
    dispose: () => {
      streamNorm.dispose()
      basinNorm.dispose()
      steamTex.dispose()
      puddleTex.dispose()
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
