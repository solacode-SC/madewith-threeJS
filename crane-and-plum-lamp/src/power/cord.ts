import * as THREE from 'three'
import { VerletRope } from '../physics/verlet'
import { TABLE_CENTER_Z, TABLE_FRONT_Z, TABLE_REAR_Z, TABLE_TOP_Y, TABLE_WIDTH } from '../scene/furniture'
import { ROOM_HALF } from '../scene/room'
import { PowerPlugHandle } from './plug'
import { SOCKET_POS } from './socket'

export type PlugState = 'plugged' | 'unplugging' | 'dragging' | 'free' | 'snapping'

export interface PowerCordHandle {
  mesh: THREE.Mesh
  isPluggedIn: () => boolean
  isDragging: () => boolean
  isNearSnap: () => boolean
  getPlugState: () => PlugState
  beginPlugDrag: (worldPt: THREE.Vector3) => void
  updatePlugDrag: (worldPt: THREE.Vector3) => void
  endPlugDrag: () => void
  setPluggedTarget: (plugged: boolean, immediate?: boolean) => void
  resetPlugged: () => void
  update: (dt: number) => void
  dispose: () => void
}

const CORD_SEGMENTS = 64 // >= 60 Verlet segments
const CORD_LENGTH = 1.20 // 1.2 m cloth-covered red & gold cord
const CORD_RADIUS = 0.0038
const RADIAL_SEGS = 10
const PULL_RESISTANCE_THRESHOLD = 0.018 // 18 mm pull to overcome socket grip
const SNAP_CAPTURE_RADIUS = 0.032 // 30 mm+ snap-in capture radius

// Seated plug position: ceramic mating face recessed slightly inside socket well (z = -1.792)
const PLUG_SEATED_POS = new THREE.Vector3(SOCKET_POS.x, SOCKET_POS.y, SOCKET_POS.z + 0.008)
const PLUG_CLEARED_POS = new THREE.Vector3(SOCKET_POS.x, SOCKET_POS.y, SOCKET_POS.z + 0.048)

/**
 * Simulates the 1.2 m red-and-gold cloth-covered power cord (64 Verlet segments) from the
 * back of the rosewood lamp stand to the ivory ceramic plug, rebuilding the tube mesh
 * in-place with zero per-frame allocations.
 */
export function createPowerCord(
  lampStandGrommetWorld: THREE.Vector3,
  plug: PowerPlugHandle,
  cordMat: THREE.MeshPhysicalMaterial,
  callbacks: {
    onPluggedChange: (plugged: boolean) => void
    onPlugClickSound: (inserted: boolean) => void
  }
): PowerCordHandle {
  const nodeCount = CORD_SEGMENTS + 1
  const anchorPos = lampStandGrommetWorld.clone()
  const seatedStrainWorld = PLUG_SEATED_POS.clone().add(plug.strainTipLocal)

  // Initial graceful S-drape resting 100% ON TOP of the rosewood altar table (y >= TABLE_TOP_Y + 0.008)
  // and rising smoothly up to the wall socket plug — ZERO nodes ever start below the tabletop!
  const buildInitialPoints = (): THREE.Vector3[] => {
    const tableRestY = TABLE_TOP_Y + CORD_RADIUS + 0.004
    const initCurve = new THREE.CatmullRomCurve3([
      anchorPos.clone(),
      new THREE.Vector3(0.06, tableRestY + 0.003, -1.66),
      new THREE.Vector3(0.24, tableRestY, -1.70),
      new THREE.Vector3(0.46, tableRestY, -1.63),
      new THREE.Vector3(0.52, tableRestY, -1.44),
      new THREE.Vector3(0.42, tableRestY, -1.56),
      new THREE.Vector3(0.51, tableRestY + 0.02, -1.68),
      new THREE.Vector3(0.545, TABLE_TOP_Y + 0.095, -1.715),
      seatedStrainWorld.clone(),
    ])
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < nodeCount; i++) {
      pts.push(initCurve.getPoint(i / (nodeCount - 1)))
    }
    return pts
  }

  const rope = new VerletRope(buildInitialPoints(), CORD_LENGTH)
  rope.nodes[0].pinned = true
  rope.nodes[nodeCount - 1].pinned = true

  // --- IN-PLACE DYNAMIC TUBE BUFFER GEOMETRY (ZERO PER-FRAME ALLOCATIONS!) ---
  const ringStride = RADIAL_SEGS + 1
  const vertCount = nodeCount * ringStride
  const positions = new Float32Array(vertCount * 3)
  const normals = new Float32Array(vertCount * 3)
  const uvs = new Float32Array(vertCount * 2)
  const indices: number[] = []

  for (let i = 0; i < nodeCount; i++) {
    const u = (i / (nodeCount - 1)) * 22 // Crisp repeating diagonal braided cloth texture
    for (let j = 0; j <= RADIAL_SEGS; j++) {
      const idx = i * ringStride + j
      uvs[idx * 2] = u
      uvs[idx * 2 + 1] = j / RADIAL_SEGS
    }
  }
  for (let i = 0; i < nodeCount - 1; i++) {
    for (let j = 0; j < RADIAL_SEGS; j++) {
      const a = i * ringStride + j
      const b = a + 1
      const c = (i + 1) * ringStride + j
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const tubeGeo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(positions, 3)
  const normAttr = new THREE.BufferAttribute(normals, 3)
  posAttr.setUsage(THREE.DynamicDrawUsage)
  normAttr.setUsage(THREE.DynamicDrawUsage)
  tubeGeo.setAttribute('position', posAttr)
  tubeGeo.setAttribute('normal', normAttr)
  tubeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  tubeGeo.setIndex(indices)

  const mesh = new THREE.Mesh(tubeGeo, cordMat)
  mesh.name = 'red-gold-power-cord'
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false

  // --- PLUG STATE MACHINE ---
  let state: PlugState = 'plugged'
  let dragStartPos = new THREE.Vector3()
  let dragTargetPos = new THREE.Vector3()
  let nearSnap = false
  let animT = 0
  let animFromPos = new THREE.Vector3()
  let animFromQuat = new THREE.Quaternion()
  const seatedQuat = new THREE.Quaternion() // Identity: pins face -Z into back wall

  // Scratch math vectors (zero heap allocations inside update!)
  const plugPos = PLUG_SEATED_POS.clone()
  const plugQuat = seatedQuat.clone()
  const freeVel = new THREE.Vector3()
  const tmpV1 = new THREE.Vector3()
  const tmpV2 = new THREE.Vector3()
  const tmpTan = new THREE.Vector3()
  const tmpPrevTan = new THREE.Vector3()
  const tmpNorm = new THREE.Vector3()
  const tmpBinorm = new THREE.Vector3()
  const tmpRotAxis = new THREE.Vector3()
  const tmpQuat = new THREE.Quaternion()
  const tmpZ = new THREE.Vector3(0, 0, 1)
  const tmpUp = new THREE.Vector3(0, 1, 0)
  const tmpStrainWorld = new THREE.Vector3()

  // Pre-compute unit circle cos/sin table for tube ring rebuild
  const cosTable = new Float32Array(ringStride)
  const sinTable = new Float32Array(ringStride)
  for (let j = 0; j <= RADIAL_SEGS; j++) {
    const a = (j / RADIAL_SEGS) * Math.PI * 2
    cosTable[j] = Math.cos(a)
    sinTable[j] = Math.sin(a)
  }

  /**
   * Resolves hard geometry collisions for any cord node or plug point against:
   * - Floor (y >= r)
   * - Room walls (back z >= -1.80 + r, side x in [-1.80+r, 1.80-r], front z <= 1.80-r)
   * - Rosewood altar table box (x in [-0.61, 0.61], z in [-1.755, -1.195], y in [0.68, 0.750])
   * - Lamp carved stand & porcelain double gourd (cylinder around (0, -1.475))
   */
  const collidePoint = (
    p: { x: number; y: number; z: number; px?: number; py?: number; pz?: number },
    radius: number,
    isPlug = false
  ) => {
    // 1. Floor collision
    if (p.y < radius) {
      p.y = radius
      if (p.px !== undefined && p.pz !== undefined) {
        p.px += (p.x - p.px) * 0.45
        p.pz += (p.z - p.pz) * 0.45
      }
    }

    // 2. Room wall boundaries
    const minZ = -ROOM_HALF + radius
    const maxZ = ROOM_HALF - radius
    const maxX = ROOM_HALF - radius
    if (p.z < minZ) p.z = minZ
    if (p.z > maxZ) p.z = maxZ
    if (p.x < -maxX) p.x = -maxX
    if (p.x > maxX) p.x = maxX

    // 3. Rosewood altar table FULL-HEIGHT SOLID EXCLUSION VOLUME (from floor y = 0 up to tabletop y = 0.750 + radius)
    //    Includes upturned qiaotou end flanges (+0.028 m X) so cord NEVER passes through or under the altar table!
    const halfW = TABLE_WIDTH * 0.5 + 0.028 + radius
    const rearZ = TABLE_REAR_Z - radius
    const frontZ = TABLE_FRONT_Z + radius
    const topY = TABLE_TOP_Y + radius

    if (p.x > -halfW && p.x < halfW && p.z > rearZ && p.z < frontZ && p.y < topY) {
      const penTop = topY - p.y
      const penRear = p.z - rearZ
      const penFront = frontZ - p.z
      const penLeft = p.x + halfW
      const penRight = halfW - p.x
      const minPen = Math.min(penTop, penRear, penFront, penLeft, penRight)

      if (minPen === penTop) {
        p.y = topY
        if (p.px !== undefined && p.pz !== undefined) {
          p.px += (p.x - p.px) * 0.42
          p.pz += (p.z - p.pz) * 0.42
        }
      } else if (minPen === penRear) {
        p.z = rearZ
      } else if (minPen === penFront) {
        p.z = frontZ
      } else if (minPen === penRight) {
        p.x = halfW
      } else {
        p.x = -halfW
      }
    }

    // 4. Lamp stand & porcelain gourd exclusion cylinder (never passes through the lamp!)
    if (!isPlug && p.y > TABLE_TOP_Y - 0.02 && p.y < TABLE_TOP_Y + 0.44) {
      const dx = p.x
      const dz = p.z - TABLE_CENTER_Z
      const dist = Math.hypot(dx, dz)
      const minLampR = p.y < TABLE_TOP_Y + 0.25 ? 0.114 + radius : 0.075 + radius
      if (dist < minLampR && dist > 1e-6) {
        const s = minLampR / dist
        p.x = dx * s
        p.z = TABLE_CENTER_Z + dz * s
      }
    }
  }

  const syncPlugVisual = () => {
    plug.group.position.copy(plugPos)
    plug.group.quaternion.copy(plugQuat)
  }

  const computeStrainWorld = (out: THREE.Vector3) => {
    out.copy(plug.strainTipLocal).applyQuaternion(plugQuat).add(plugPos)
    return out
  }

  // Parallel-transport (Bishop frame) in-place tube geometry update
  const rebuildTubeInPlace = () => {
    const nodes = rope.nodes
    let pOff = 0

    for (let i = 0; i < nodeCount; i++) {
      const cur = nodes[i]
      if (i === 0) {
        const nxt = nodes[1]
        tmpTan.set(nxt.x - cur.x, nxt.y - cur.y, nxt.z - cur.z)
      } else if (i === nodeCount - 1) {
        const prv = nodes[i - 1]
        tmpTan.set(cur.x - prv.x, cur.y - prv.y, cur.z - prv.z)
      } else {
        const prv = nodes[i - 1]
        const nxt = nodes[i + 1]
        tmpTan.set(nxt.x - prv.x, nxt.y - prv.y, nxt.z - prv.z)
      }

      if (tmpTan.lengthSq() < 1e-10) tmpTan.set(0, -1, 0)
      else tmpTan.normalize()

      if (i === 0) {
        if (Math.abs(tmpTan.y) < 0.9) tmpNorm.set(0, 1, 0).cross(tmpTan).normalize()
        else tmpNorm.set(1, 0, 0).cross(tmpTan).normalize()
      } else {
        tmpRotAxis.crossVectors(tmpPrevTan, tmpTan)
        const sinA = tmpRotAxis.length()
        if (sinA > 1e-6) {
          tmpRotAxis.divideScalar(sinA)
          const cosA = THREE.MathUtils.clamp(tmpPrevTan.dot(tmpTan), -1, 1)
          tmpQuat.setFromAxisAngle(tmpRotAxis, Math.acos(cosA))
          tmpNorm.applyQuaternion(tmpQuat).normalize()
        }
      }
      tmpPrevTan.copy(tmpTan)
      tmpBinorm.crossVectors(tmpTan, tmpNorm).normalize()

      for (let j = 0; j <= RADIAL_SEGS; j++) {
        const c = cosTable[j]
        const s = sinTable[j]
        const nx = tmpNorm.x * c + tmpBinorm.x * s
        const ny = tmpNorm.y * c + tmpBinorm.y * s
        const nz = tmpNorm.z * c + tmpBinorm.z * s

        normals[pOff] = nx
        normals[pOff + 1] = ny
        normals[pOff + 2] = nz
        positions[pOff] = cur.x + nx * CORD_RADIUS
        positions[pOff + 1] = cur.y + ny * CORD_RADIUS
        positions[pOff + 2] = cur.z + nz * CORD_RADIUS
        pOff += 3
      }
    }

    posAttr.needsUpdate = true
    normAttr.needsUpdate = true
  }

  // Settle initial drape nicely for 30 substeps so it loads completely still
  syncPlugVisual()
  for (let k = 0; k < 40; k++) {
    rope.step(1 / 60, {
      damping: 0.94,
      iterations: 10,
      bendStiffness: 0.14,
      onAfterIteration: () => {
        const n0 = rope.nodes[0]
        n0.x = anchorPos.x
        n0.y = anchorPos.y
        n0.z = anchorPos.z
        const nLast = rope.nodes[nodeCount - 1]
        nLast.x = seatedStrainWorld.x
        nLast.y = seatedStrainWorld.y
        nLast.z = seatedStrainWorld.z
        for (let i = 1; i < nodeCount - 1; i++) {
          collidePoint(rope.nodes[i], CORD_RADIUS + 0.002)
        }
      },
    })
  }
  rebuildTubeInPlace()

  const clampPlugToCordReach = (target: THREE.Vector3) => {
    const maxDist = CORD_LENGTH - 0.085
    tmpV1.subVectors(target, anchorPos)
    const d = tmpV1.length()
    if (d > maxDist && d > 1e-6) {
      tmpV1.multiplyScalar(maxDist / d)
      target.copy(anchorPos).add(tmpV1)
    }
    target.x = THREE.MathUtils.clamp(target.x, -ROOM_HALF + 0.06, ROOM_HALF - 0.06)
    target.y = THREE.MathUtils.clamp(target.y, 0.04, 1.55)
    target.z = THREE.MathUtils.clamp(target.z, -ROOM_HALF + 0.024, ROOM_HALF - 0.08)
    // Keep dragged plug cleanly above the altar tabletop when positioned over the table footprint
    if (
      Math.abs(target.x) < TABLE_WIDTH * 0.5 + 0.05 &&
      target.z > TABLE_REAR_Z - 0.025 &&
      target.z < TABLE_FRONT_Z + 0.025 &&
      target.y < TABLE_TOP_Y + 0.026
    ) {
      target.y = TABLE_TOP_Y + 0.026
    }
  }

  const setPluggedState = (nextPlugged: boolean) => {
    callbacks.onPluggedChange(nextPlugged)
  }

  return {
    mesh,
    isPluggedIn: () => state === 'plugged',
    isDragging: () => state === 'dragging',
    isNearSnap: () => nearSnap,
    getPlugState: () => state,

    beginPlugDrag: (worldPt) => {
      dragStartPos.copy(worldPt)
      dragTargetPos.copy(plugPos)
      nearSnap = false
      if (state === 'plugged') {
        // Stay in dragging mode with initial socket friction resistance
        state = 'dragging'
      } else {
        state = 'dragging'
        freeVel.set(0, 0, 0)
      }
    },

    updatePlugDrag: (worldPt) => {
      if (state !== 'dragging') return
      const wasStillSeated = plugPos.distanceTo(PLUG_SEATED_POS) < 0.015

      if (wasStillSeated && worldPt.z - PLUG_SEATED_POS.z < PULL_RESISTANCE_THRESHOLD) {
        // Subtle tactile resistance creep while pulling straight out before pins release
        const pull = Math.max(0, worldPt.z - PLUG_SEATED_POS.z)
        plugPos.set(
          PLUG_SEATED_POS.x + THREE.MathUtils.clamp((worldPt.x - PLUG_SEATED_POS.x) * 0.08, -0.002, 0.002),
          PLUG_SEATED_POS.y + THREE.MathUtils.clamp((worldPt.y - PLUG_SEATED_POS.y) * 0.08, -0.002, 0.002),
          PLUG_SEATED_POS.z + pull * 0.45
        )
        plugQuat.copy(seatedQuat)
        nearSnap = true
        return
      }

      // If we just broke past the resistance threshold from seated -> unplug!
      if (wasStillSeated) {
        plugPos.copy(PLUG_CLEARED_POS)
        setPluggedState(false)
        callbacks.onPlugClickSound(false)
      }

      dragTargetPos.copy(worldPt)
      clampPlugToCordReach(dragTargetPos)

      // Check proximity to wall socket (30 mm alignment capture zone)
      const distToSocket = dragTargetPos.distanceTo(PLUG_CLEARED_POS)
      nearSnap = distToSocket < SNAP_CAPTURE_RADIUS + 0.025

      if (distToSocket < SNAP_CAPTURE_RADIUS) {
        // Smoothly align facing straight into socket
        plugPos.lerp(PLUG_CLEARED_POS, 0.45)
        plugQuat.slerp(seatedQuat, 0.35)
      } else {
        plugPos.lerp(dragTargetPos, 0.55)
        // Tilt plug naturally toward the cord vector
        const prevNode = rope.nodes[nodeCount - 4]
        tmpV1.set(prevNode.x - plugPos.x, prevNode.y - plugPos.y, prevNode.z - plugPos.z)
        if (tmpV1.lengthSq() > 1e-6) {
          tmpV1.normalize()
          tmpQuat.setFromUnitVectors(tmpZ, tmpV1)
          plugQuat.slerp(tmpQuat, 0.16)
        }
      }
    },

    endPlugDrag: () => {
      if (state !== 'dragging') return
      const distToSocket = plugPos.distanceTo(PLUG_SEATED_POS)
      const distToCleared = plugPos.distanceTo(PLUG_CLEARED_POS)

      if (distToSocket < 0.022) {
        // Released before crossing resistance threshold -> stay smoothly plugged in
        plugPos.copy(PLUG_SEATED_POS)
        plugQuat.copy(seatedQuat)
        state = 'plugged'
        nearSnap = false
        return
      }

      if (distToCleared < SNAP_CAPTURE_RADIUS + 0.015) {
        // Snap neatly into socket!
        animFromPos.copy(plugPos)
        animFromQuat.copy(plugQuat)
        animT = 0
        state = 'snapping'
        nearSnap = false
      } else {
        // Released away from socket -> free fall under gravity!
        state = 'free'
        nearSnap = false
        freeVel.set(0, -0.05, 0.04)
      }
    },

    setPluggedTarget: (plugged, immediate = false) => {
      if (plugged) {
        if (immediate) {
          plugPos.copy(PLUG_SEATED_POS)
          plugQuat.copy(seatedQuat)
          state = 'plugged'
          nearSnap = false
          setPluggedState(true)
          syncPlugVisual()
          return
        }
        if (state === 'plugged' || state === 'snapping') return
        animFromPos.copy(plugPos)
        animFromQuat.copy(plugQuat)
        animT = 0
        state = 'snapping'
      } else {
        if (immediate) {
          plugPos.set(0.56, TABLE_TOP_Y + 0.025, -1.56)
          plugQuat.setFromAxisAngle(tmpUp, 0.4)
          state = 'free'
          nearSnap = false
          setPluggedState(false)
          syncPlugVisual()
          return
        }
        if (state === 'free' || state === 'unplugging') return
        animFromPos.copy(plugPos)
        animFromQuat.copy(plugQuat)
        animT = 0
        state = 'unplugging'
        setPluggedState(false)
        callbacks.onPlugClickSound(false)
      }
    },

    resetPlugged: () => {
      plugPos.copy(PLUG_SEATED_POS)
      plugQuat.copy(seatedQuat)
      state = 'plugged'
      nearSnap = false
      freeVel.set(0, 0, 0)
      rope.resetPoints(buildInitialPoints())
      setPluggedState(true)
      syncPlugVisual()
      rebuildTubeInPlace()
    },

    update: (dt) => {
      const safeDt = Math.min(0.05, Math.max(0, dt))

      if (state === 'snapping') {
        animT = Math.min(1, animT + safeDt / 0.24)
        // First 45%: align cleanly in front of socket; remaining 55%: slide brass pins straight home
        if (animT < 0.45) {
          const e = animT / 0.45
          const s = e * e * (3 - 2 * e)
          plugPos.lerpVectors(animFromPos, PLUG_CLEARED_POS, s)
          plugQuat.slerpQuaternions(animFromQuat, seatedQuat, s)
        } else {
          const e = (animT - 0.45) / 0.55
          const s = e * e * (3 - 2 * e)
          plugPos.lerpVectors(PLUG_CLEARED_POS, PLUG_SEATED_POS, s)
          plugQuat.copy(seatedQuat)
        }
        if (animT >= 1) {
          plugPos.copy(PLUG_SEATED_POS)
          plugQuat.copy(seatedQuat)
          state = 'plugged'
          setPluggedState(true)
          callbacks.onPlugClickSound(true)
        }
      } else if (state === 'unplugging') {
        animT = Math.min(1, animT + safeDt / 0.20)
        const s = animT * animT * (3 - 2 * animT)
        plugPos.lerpVectors(animFromPos, PLUG_CLEARED_POS, s)
        plugQuat.copy(seatedQuat)
        if (animT >= 1) {
          state = 'free'
          freeVel.set(0.02, -0.04, 0.14)
        }
      } else if (state === 'free') {
        // Gravity + air drag on free plug body, coupled to the last Verlet cord node
        freeVel.y -= 9.81 * safeDt
        freeVel.multiplyScalar(Math.pow(0.22, safeDt))
        plugPos.addScaledVector(freeVel, safeDt)

        // Enforce fixed cord length tether from anchor to plug
        clampPlugToCordReach(plugPos)

        // Collide plug body with tabletop, floor & walls
        const beforeY = plugPos.y
        collidePoint(plugPos, 0.024, true)
        if (plugPos.y > beforeY + 1e-5) {
          // Rested on tabletop or floor: damp bounce & settle horizontally
          freeVel.y = 0
          freeVel.x *= 0.65
          freeVel.z *= 0.65
          // Gently orient plug horizontally when resting flat on table or floor
          const prevN = rope.nodes[nodeCount - 4]
          tmpV1.set(prevN.x - plugPos.x, 0, prevN.z - plugPos.z)
          if (tmpV1.lengthSq() > 1e-5) {
            tmpV1.normalize()
            tmpQuat.setFromUnitVectors(tmpZ, tmpV1)
            plugQuat.slerp(tmpQuat, Math.min(1, safeDt * 7))
          }
        } else {
          // Hanging freely: align strain relief upward toward cord tangent
          const prevN = rope.nodes[nodeCount - 3]
          tmpV1.set(prevN.x - plugPos.x, prevN.y - plugPos.y, prevN.z - plugPos.z)
          if (tmpV1.lengthSq() > 1e-6) {
            tmpV1.normalize()
            tmpQuat.setFromUnitVectors(tmpZ, tmpV1)
            plugQuat.slerp(tmpQuat, Math.min(1, safeDt * 10))
          }
        }

        // Pull back gently if rope tail tensions the plug
        const prevN = rope.nodes[nodeCount - 2]
        computeStrainWorld(tmpStrainWorld)
        tmpV2.set(prevN.x - tmpStrainWorld.x, prevN.y - tmpStrainWorld.y, prevN.z - tmpStrainWorld.z)
        const tailDist = tmpV2.length()
        if (tailDist > rope.segLength * 1.15) {
          const pull = (tailDist - rope.segLength) * 0.45
          tmpV2.normalize()
          plugPos.addScaledVector(tmpV2, pull)
          freeVel.addScaledVector(tmpV2, pull * 4)
        }
      }

      syncPlugVisual()
      computeStrainWorld(tmpStrainWorld)

      // Step 64-segment Verlet cord with fixed length, bending stiffness & collisions
      rope.step(safeDt, {
        damping: 0.985,
        iterations: 12,
        bendStiffness: 0.12,
        onAfterIteration: () => {
          const n0 = rope.nodes[0]
          n0.x = anchorPos.x
          n0.y = anchorPos.y
          n0.z = anchorPos.z

          const nEnd = rope.nodes[nodeCount - 1]
          nEnd.x = tmpStrainWorld.x
          nEnd.y = tmpStrainWorld.y
          nEnd.z = tmpStrainWorld.z

          for (let i = 1; i < nodeCount - 1; i++) {
            collidePoint(rope.nodes[i], CORD_RADIUS + 0.0022)
          }
          // Segment-midpoint anti-tunneling check across altar tabletop & edges
          const segTop = TABLE_TOP_Y + CORD_RADIUS + 0.003
          const segHalfW = TABLE_WIDTH * 0.5 + 0.032
          const segRearZ = TABLE_REAR_Z - 0.006
          const segFrontZ = TABLE_FRONT_Z + 0.006
          for (let i = 0; i < nodeCount - 1; i++) {
            const a = rope.nodes[i]
            const b = rope.nodes[i + 1]
            const mx = (a.x + b.x) * 0.5
            const my = (a.y + b.y) * 0.5
            const mz = (a.z + b.z) * 0.5
            if (mx > -segHalfW && mx < segHalfW && mz > segRearZ && mz < segFrontZ && my < segTop) {
              const lift = segTop - my
              if (i > 0) a.y += lift
              if (i + 1 < nodeCount - 1) b.y += lift
            }
          }
        },
      })

      rebuildTubeInPlace()
    },

    dispose: () => {
      tubeGeo.dispose()
    },
  }
}
