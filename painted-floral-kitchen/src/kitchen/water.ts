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
  update: (ctx: WaterUpdateContext) => boolean
  dispose: () => void
}

const STREAM_RINGS = 24
const STREAM_RADIAL = 10
const SPLASH_COUNT = 36
const DROPLET_COUNT = 18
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
  const steamMat = new THREE.MeshBasicMaterial({
    color: '#f5f8fa',
    transparent: true,
    opacity: 0.14,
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

  const steamGeo = new THREE.CircleGeometry(0.032, 14)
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
    update: (ctx) => {
      const dt = Math.min(0.05, Math.max(0.001, ctx.dt))
      time += dt

      // Under-sink shut-off valve logic!
      const coldAvail = ctx.coldValveOpen ? 1 - ctx.waterTemp : 0
      const hotAvail = ctx.hotValveOpen ? ctx.waterTemp : 0
      const valveFactor = !ctx.coldValveOpen && !ctx.hotValveOpen ? 0 : Math.min(1, coldAvail + hotAvail + (ctx.coldValveOpen || ctx.hotValveOpen ? 0.25 : 0))
      const targetFlow = ctx.requestedFlow * (ctx.coldValveOpen || ctx.hotValveOpen ? Math.max(0.15, valveFactor) : 0)
      const prevFlow = effectiveFlow
      effectiveFlow += (targetFlow - effectiveFlow) * Math.min(1, dt * 8)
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

      // Vessel filling + Basin filling / overflow / draining
      if (streamImpacting && effectiveFlow > 0.01) {
        if (hitVessel) {
          ctx.underSpoutVessel!.addFill(effectiveFlow * 0.28 * dt)
          // Overflow from full vessel spills into basin!
          if (ctx.underSpoutVessel!.fillLevel >= 0.98) {
            basinLevel += effectiveFlow * 0.016 * dt
          }
        } else {
          basinLevel += effectiveFlow * 0.024 * dt
        }
        wetness = Math.min(1, wetness + effectiveFlow * 0.22 * dt)
      } else {
        wetness = Math.max(0, wetness - 0.025 * dt)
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

      // Hot water rising steam wisps!
      const isHot = ctx.hotValveOpen && ctx.waterTemp > 0.52 && (effectiveFlow > 0.06 || basinLevel > 0.03)
      if (isHot) {
        steamTimer += dt * (2.5 + ctx.waterTemp * 5.0)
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

      // Stone counter wet darkening around sink + dynamic WebAudio acoustics
      surf.updateStoneWetness(wetness)
      const surfaceKind = hitVessel ? 'vessel' : basinLevel > 0.012 ? 'water' : 'stone'
      audio.updateWaterSound(
        streamImpacting ? effectiveFlow : effectiveFlow * 0.35,
        surfaceKind,
        ctx.underSpoutVessel?.fillLevel ?? 0
      )

      return effectiveFlow > 0.002 || basinLevel > 0.002 || activeDrops > 0 || activeSplashes > 0 || activeSteam > 0
    },
    dispose: () => {
      streamNorm.dispose()
      basinNorm.dispose()
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
