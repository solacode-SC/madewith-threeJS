import * as THREE from 'three'
import { SOCKET_POS, TABLE_BACK_Z, WALL_Z } from '../scene/persianWall'

export interface CableNode {
  x: number
  y: number
  z: number
  px: number
  py: number
  pz: number
}

export type PlugMode = 'plugged' | 'dragging' | 'free' | 'animating_in' | 'animating_out'

const FIXED_DT = 1 / 120
const GRAVITY = -9.81
export const CABLE_SEGMENTS = 64 // >= 60 segments
export const CABLE_LENGTH = 1.10 // ~1.1 m cloth-covered lamp cord
export const CORD_RADIUS = 0.0038

// Table bounds (top surface y = 0, ends at z = TABLE_BACK_Z just in front of wall at WALL_Z = -0.35)
const TABLE_HALF_W = 0.74
const TABLE_FRONT_Z = 0.56
const TABLE_FLOOR_Y = -0.74

// Fixed cord exit at back of marble foot
export const FOOT_CORD_EXIT = new THREE.Vector3(0.0, 0.009, -0.107)
// Plug origin when fully seated into the flush single-zellige-tile square brass socket
export const PLUG_SEATED_POS = new THREE.Vector3(SOCKET_POS.x, SOCKET_POS.y, WALL_Z + 0.0085)
// Distance from plug origin to its rubber strain-relief cord entry (+Z local)
export const PLUG_STRAIN_OFFSET = 0.056

/**
 * 64-segment Verlet power cable & weighted European plug physics engine:
 * - Fixed 1/120 s step, slight bending stiffness, damping
 * - Collides cleanly with table top, table edges, wall, marble foot & bronze stem
 * - Handles tactile drag-to-unplug resistance (18 mm), 30 mm magnetic socket alignment,
 *   gravity settling on/over table edge, and animated UI/keyboard plug/unplug.
 */
export class PowerCableSim {
  readonly nodes: CableNode[] = []
  readonly segLength = CABLE_LENGTH / CABLE_SEGMENTS
  readonly plugPos = new THREE.Vector3()
  readonly plugQuat = new THREE.Quaternion()
  mode: PlugMode = 'plugged'

  private accumulator = 0
  private onPlugChange: (plugged: boolean) => void

  // Drag & resistance state
  private dragTarget = new THREE.Vector3()
  private pullOrigin = new THREE.Vector3()
  private isNearSocket = false

  // Smooth animated plug/unplug state
  private animT = 0
  private animStartPos = new THREE.Vector3()
  private animStartQuat = new THREE.Quaternion()
  private animMidPos = new THREE.Vector3()
  private animEndPos = new THREE.Vector3()
  private animClicked = false

  // Scratch vectors (ZERO allocations inside step/update!)
  private readonly seatedQuat = new THREE.Quaternion() // Identity: pins point along -Z into wall
  private readonly freeQuat = new THREE.Quaternion()
  private readonly dirVec = new THREE.Vector3()
  private readonly strainWorld = new THREE.Vector3()
  private readonly zAxis = new THREE.Vector3(0, 0, 1)
  private readonly plugOffsetLocal = new THREE.Vector3(0, 0, PLUG_STRAIN_OFFSET)
  private readonly snapTarget = new THREE.Vector3()

  constructor(initialPlugged: boolean, onPlugChange: (plugged: boolean) => void) {
    this.onPlugChange = onPlugChange
    this.initPose(initialPlugged)
  }

  /**
   * Initializes the 65 Verlet nodes along a realistic relaxed drape from foot exit to plug.
   */
  initPose(plugged: boolean): void {
    this.nodes.length = 0
    this.mode = plugged ? 'plugged' : 'free'
    this.animT = 0
    this.isNearSocket = false

    const start = FOOT_CORD_EXIT
    let endPos: THREE.Vector3
    if (plugged) {
      this.plugPos.copy(PLUG_SEATED_POS)
      this.plugQuat.copy(this.seatedQuat)
      endPos = new THREE.Vector3(
        PLUG_SEATED_POS.x,
        PLUG_SEATED_POS.y,
        PLUG_SEATED_POS.z + PLUG_STRAIN_OFFSET
      )
    } else {
      // Rest unplugged plug neatly on the walnut tabletop on the right side
      this.plugPos.set(0.32, 0.017, -0.14)
      this.plugQuat.setFromEuler(new THREE.Euler(0, 0.65, 0))
      endPos = this.plugOffsetLocal.clone().applyQuaternion(this.plugQuat).add(this.plugPos)
    }

    // Create a clean, graceful S-curve resting COMPLETELY ON TOP of the walnut tabletop (y >= CORD_RADIUS + 0.002)
    // and rising smoothly up into the flush single-zellige-tile wall socket (ZERO tabletop penetration!)
    const p1 = new THREE.Vector3(0.06, 0.009, -0.215)
    const p2 = new THREE.Vector3(0.24, 0.007, -0.265)
    const p3 = new THREE.Vector3(0.49, 0.007, -0.210)
    const p4 = new THREE.Vector3(0.56, 0.007, -0.105)
    const p5 = new THREE.Vector3(0.45, 0.009, -0.225)
    const p6 = plugged
      ? new THREE.Vector3(0.435, 0.065, -0.265)
      : new THREE.Vector3(0.36, 0.012, -0.17)

    const initCurve = new THREE.CatmullRomCurve3([start, p1, p2, p3, p4, p5, p6, endPos])
    const pt = new THREE.Vector3()
    for (let i = 0; i <= CABLE_SEGMENTS; i++) {
      initCurve.getPoint(i / CABLE_SEGMENTS, pt)
      this.nodes.push({ x: pt.x, y: pt.y, z: pt.z, px: pt.x, py: pt.y, pz: pt.z })
    }

    // Run a few settling constraint iterations so initial drape has exact rest length & clean contacts
    for (let s = 0; s < 40; s++) {
      this.stepFixed(FIXED_DT)
    }
  }

  get isPlugged(): boolean {
    return this.mode === 'plugged'
  }

  beginDrag(hitWorld: THREE.Vector3): void {
    this.dragTarget.copy(hitWorld)
    this.pullOrigin.copy(this.plugPos)
    this.isNearSocket = false
    if (this.mode === 'free' || this.mode === 'animating_in' || this.mode === 'animating_out') {
      this.mode = 'dragging'
    }
    // If mode === 'plugged', stay in 'plugged' until pull passes 18 mm resistance threshold!
  }

  updateDrag(worldPoint: THREE.Vector3): void {
    this.dragTarget.copy(worldPoint)

    // 1. Resistance threshold when unplugging from socket
    if (this.mode === 'plugged') {
      const pullOutZ = worldPoint.z - this.pullOrigin.z
      const pullTotal = worldPoint.distanceTo(this.pullOrigin)
      if (pullOutZ > 0.018 || pullTotal > 0.024) {
        this.mode = 'dragging'
        this.plugPos.z = PLUG_SEATED_POS.z + 0.024 // Smooth pin exit
        this.onPlugChange(false)
      } else {
        // Subtle 0..3.5 mm elastic give against pin friction while pulling
        const give = THREE.MathUtils.clamp(pullOutZ * 0.22, 0, 0.0035)
        this.plugPos.set(PLUG_SEATED_POS.x, PLUG_SEATED_POS.y, PLUG_SEATED_POS.z + give)
      }
      return
    }

    if (this.mode !== 'dragging') return

    // 2. Clamp dragged plug position cleanly within cord reach & outside wall/table/lamp
    this.clampPlugTarget(this.dragTarget)

    // 3. Check 30 mm magnetic alignment zone in front of the wall socket
    const socketMouthZ = PLUG_SEATED_POS.z + 0.020
    const distToSocket = Math.hypot(
      this.dragTarget.x - SOCKET_POS.x,
      this.dragTarget.y - SOCKET_POS.y,
      this.dragTarget.z - socketMouthZ
    )
    this.isNearSocket = distToSocket < 0.030

    if (this.isNearSocket) {
      // Align smoothly straight in front of the pin holes!
      this.snapTarget.set(
        SOCKET_POS.x,
        SOCKET_POS.y,
        Math.max(PLUG_SEATED_POS.z + 0.004, this.dragTarget.z)
      )
      this.plugPos.lerp(this.snapTarget, 0.45)
      this.plugQuat.slerp(this.seatedQuat, 0.45)

      // Pushing right into the socket while dragging snaps it cleanly in!
      if (distToSocket < 0.016 && this.dragTarget.z < PLUG_SEATED_POS.z + 0.016) {
        this.mode = 'plugged'
        this.plugPos.copy(PLUG_SEATED_POS)
        this.plugQuat.copy(this.seatedQuat)
        this.isNearSocket = false
        this.onPlugChange(true)
      }
    } else {
      this.plugPos.lerp(this.dragTarget, 0.55)
      // Orient plug naturally along incoming cord direction while dragging
      this.orientPlugFromCord(0.28)
    }
  }

  endDrag(): void {
    if (this.mode === 'plugged') {
      // Snap back flush if user didn't pull past the resistance threshold
      this.plugPos.copy(PLUG_SEATED_POS)
      this.plugQuat.copy(this.seatedQuat)
      return
    }

    if (this.mode === 'dragging') {
      // Released within 30 mm of the socket -> smoothly slide in & click!
      const distToSocket = Math.hypot(
        this.plugPos.x - SOCKET_POS.x,
        this.plugPos.y - SOCKET_POS.y,
        this.plugPos.z - (PLUG_SEATED_POS.z + 0.020)
      )
      if (distToSocket < 0.036 || this.isNearSocket) {
        this.startAnimateIn()
      } else {
        this.mode = 'free'
      }
    }
    this.isNearSocket = false
  }

  /**
   * Animates plugging in or unplugging (triggered by UI button or keyboard P).
   */
  triggerAnimatedToggle(): void {
    if (this.mode === 'plugged' || this.mode === 'animating_in') {
      this.startAnimateOut()
    } else {
      this.startAnimateIn()
    }
  }

  private startAnimateOut(): void {
    this.mode = 'animating_out'
    this.animT = 0
    this.animClicked = false
    this.animStartPos.copy(this.plugPos)
    this.animStartQuat.copy(this.plugQuat)
    // Pull straight out (+Z) so the 19 mm brass pins clear the socket holes cleanly before dropping!
    this.animMidPos.set(SOCKET_POS.x, SOCKET_POS.y, PLUG_SEATED_POS.z + 0.042)
    this.animEndPos.set(SOCKET_POS.x - 0.04, 0.09, PLUG_SEATED_POS.z + 0.12)
  }

  private startAnimateIn(): void {
    this.mode = 'animating_in'
    this.animT = 0
    this.animClicked = false
    this.animStartPos.copy(this.plugPos)
    this.animStartQuat.copy(this.plugQuat)
    // Approach straight in front of the socket mouth first, then slide pins horizontally into the holes
    this.animMidPos.set(SOCKET_POS.x, SOCKET_POS.y, PLUG_SEATED_POS.z + 0.038)
    this.animEndPos.copy(PLUG_SEATED_POS)
  }

  private clampPlugTarget(p: THREE.Vector3): void {
    // Keep strictly outside wall
    if (p.z < PLUG_SEATED_POS.z + 0.002) p.z = PLUG_SEATED_POS.z + 0.002
    // Keep above table top if over table
    const overTable =
      Math.abs(p.x) < TABLE_HALF_W + 0.02 && p.z > TABLE_BACK_Z - 0.015 && p.z < TABLE_FRONT_Z + 0.015
    if (overTable && p.y < 0.018) p.y = 0.018
    if (p.y < -0.35) p.y = -0.35
    if (p.y > 0.55) p.y = 0.55

    // Keep outside lamp marble foot & stem
    const rad = Math.hypot(p.x, p.z)
    const minLampR = p.y < 0.05 ? 0.135 : 0.07
    if (rad < minLampR && rad > 1e-5) {
      const s = minLampR / rad
      p.x *= s
      p.z *= s
    }

    // Clamp to fixed cable reach so cord never stretches!
    const dx = p.x - FOOT_CORD_EXIT.x
    const dy = p.y - FOOT_CORD_EXIT.y
    const dz = p.z - FOOT_CORD_EXIT.z
    const dist = Math.hypot(dx, dy, dz)
    const maxReach = CABLE_LENGTH * 0.94
    if (dist > maxReach && dist > 1e-6) {
      const s = maxReach / dist
      p.set(FOOT_CORD_EXIT.x + dx * s, FOOT_CORD_EXIT.y + dy * s, FOOT_CORD_EXIT.z + dz * s)
    }
  }

  private orientPlugFromCord(slerpAlpha: number): void {
    const nLast = this.nodes[CABLE_SEGMENTS]
    const nPrev = this.nodes[CABLE_SEGMENTS - 2]
    // Cord enters plug at +Z local; so plug's +Z points from plug toward cord (nPrev - nLast)
    this.dirVec.set(nPrev.x - nLast.x, nPrev.y - nLast.y, nPrev.z - nLast.z)
    if (this.dirVec.lengthSq() > 1e-8) {
      this.dirVec.normalize()
      // When resting on table top, flatten pitch gently so plug lies neatly on walnut wood
      if (this.plugPos.y < 0.025 && Math.abs(this.plugPos.x) <= TABLE_HALF_W && this.plugPos.z >= TABLE_BACK_Z) {
        this.dirVec.y *= 0.15
        if (this.dirVec.lengthSq() > 1e-6) this.dirVec.normalize()
      }
      this.freeQuat.setFromUnitVectors(this.zAxis, this.dirVec)
      this.plugQuat.slerp(this.freeQuat, slerpAlpha)
    }
  }

  update(frameDt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, frameDt))
    this.accumulator += clampedDt

    let steps = 0
    while (this.accumulator >= FIXED_DT && steps < 8) {
      this.stepFixed(FIXED_DT)
      this.accumulator -= FIXED_DT
      steps++
    }
    if (steps === 8) this.accumulator = 0
  }

  private stepFixed(dt: number): void {
    // 1. Advance animated plug/unplug sequence if active
    if (this.mode === 'animating_out') {
      this.animT += dt / 0.34
      if (this.animT < 0.55) {
        const u = this.animT / 0.55
        const e = u * u * (3 - 2 * u)
        this.plugPos.lerpVectors(this.animStartPos, this.animMidPos, e)
        this.plugQuat.copy(this.seatedQuat)
        if (!this.animClicked && u > 0.35) {
          this.animClicked = true
          this.onPlugChange(false)
        }
      } else if (this.animT < 1.0) {
        const u = (this.animT - 0.55) / 0.45
        const e = u * u * (3 - 2 * u)
        this.plugPos.lerpVectors(this.animMidPos, this.animEndPos, e)
        this.orientPlugFromCord(0.2)
      } else {
        // Release into free gravity so plug settles naturally onto the table!
        this.mode = 'free'
        const tip = this.nodes[CABLE_SEGMENTS]
        tip.px = tip.x - 0.0005
        tip.py = tip.y + 0.0006
        tip.pz = tip.z - 0.0008
      }
    } else if (this.mode === 'animating_in') {
      this.animT += dt / 0.46
      if (this.animT < 0.62) {
        // Lift & align cleanly in front of the socket mouth
        const u = this.animT / 0.62
        const e = u * u * (3 - 2 * u)
        this.plugPos.lerpVectors(this.animStartPos, this.animMidPos, e)
        this.plugPos.y += Math.sin(u * Math.PI) * 0.045
        this.plugQuat.slerpQuaternions(this.animStartQuat, this.seatedQuat, e)
      } else if (this.animT < 1.0) {
        // Slide brass pins horizontally into socket holes
        const u = (this.animT - 0.62) / 0.38
        const e = u * u * (3 - 2 * u)
        this.plugPos.lerpVectors(this.animMidPos, this.animEndPos, e)
        this.plugQuat.copy(this.seatedQuat)
      } else {
        this.plugPos.copy(PLUG_SEATED_POS)
        this.plugQuat.copy(this.seatedQuat)
        this.mode = 'plugged'
        if (!this.animClicked) {
          this.animClicked = true
          this.onPlugChange(true)
        }
      }
    }

    const nodes = this.nodes
    const count = nodes.length
    const dt2 = dt * dt
    const damping = 0.985
    const endPinned = this.mode !== 'free'

    // 2. Verlet integration for interior nodes (and end node when free!)
    const lastFreeIdx = endPinned ? count - 2 : count - 1
    for (let i = 1; i <= lastFreeIdx; i++) {
      const n = nodes[i]
      // Slight extra tabletop friction when resting on the walnut surface
      const onTable =
        n.y <= CORD_RADIUS + 0.0015 &&
        Math.abs(n.x) <= TABLE_HALF_W &&
        n.z >= TABLE_BACK_Z &&
        n.z <= TABLE_FRONT_Z
      const damp = onTable ? 0.90 : damping

      const vx = (n.x - n.px) * damp
      const vy = (n.y - n.py) * damp
      const vz = (n.z - n.pz) * damp
      n.px = n.x
      n.py = n.y
      n.pz = n.z

      // Plug at the end is slightly heavier so it settles briskly and hangs crisply over edge
      const gScale = i === count - 1 ? 1.25 : 1.0
      n.x += vx
      n.y += vy + GRAVITY * gScale * dt2
      n.z += vz
    }

    // Compute strain-relief pin point when plug is controlled (plugged / dragging / animating)
    if (endPinned) {
      this.strainWorld.copy(this.plugOffsetLocal).applyQuaternion(this.plugQuat).add(this.plugPos)
    }

    // 3. Constraint & collision relaxation (12 iterations -> inextensible 1.1 m rope, zero clipping!)
    const segLen = this.segLength
    const bendRest = segLen * 1.96
    const bendStiff = 0.14

    for (let iter = 0; iter < 12; iter++) {
      // Pin node 0 to back of marble foot exit
      nodes[0].x = FOOT_CORD_EXIT.x
      nodes[0].y = FOOT_CORD_EXIT.y
      nodes[0].z = FOOT_CORD_EXIT.z

      // Gently guide node 1 straight out the back grommet
      nodes[1].z = Math.min(nodes[1].z, FOOT_CORD_EXIT.z - segLen * 0.72)

      if (endPinned) {
        const last = nodes[count - 1]
        last.x = this.strainWorld.x
        last.y = this.strainWorld.y
        last.z = this.strainWorld.z
      }

      // Distance constraints (exact fixed segment length)
      for (let i = 0; i < count - 1; i++) {
        const a = nodes[i]
        const b = nodes[i + 1]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dz = b.z - a.z
        const dist = Math.max(1e-6, Math.hypot(dx, dy, dz))
        const diff = (dist - segLen) / dist

        const aPin = i === 0
        const bPin = endPinned && i + 1 === count - 1
        if (aPin && !bPin) {
          b.x -= dx * diff
          b.y -= dy * diff
          b.z -= dz * diff
        } else if (!aPin && bPin) {
          a.x += dx * diff
          a.y += dy * diff
          a.z += dz * diff
        } else if (!aPin && !bPin) {
          const half = diff * 0.5
          a.x += dx * half
          a.y += dy * half
          a.z += dz * half
          b.x -= dx * half
          b.y -= dy * half
          b.z -= dz * half
        }
      }

      // Subtle bending stiffness across 2-hop neighbours (natural cloth-covered cord curve!)
      if (iter % 2 === 0) {
        for (let i = 0; i < count - 2; i++) {
          const a = nodes[i]
          const c = nodes[i + 2]
          const dx = c.x - a.x
          const dy = c.y - a.y
          const dz = c.z - a.z
          const dist = Math.hypot(dx, dy, dz)
          if (dist < bendRest && dist > 1e-6) {
            const push = ((bendRest - dist) / dist) * bendStiff
            const aPin = i === 0
            const cPin = endPinned && i + 2 === count - 1
            if (!aPin) {
              a.x -= dx * push * (cPin ? 1 : 0.5)
              a.y -= dy * push * (cPin ? 1 : 0.5)
              a.z -= dz * push * (cPin ? 1 : 0.5)
            }
            if (!cPin) {
              c.x += dx * push * (aPin ? 1 : 0.5)
              c.y += dy * push * (aPin ? 1 : 0.5)
              c.z += dz * push * (aPin ? 1 : 0.5)
            }
          }
        }
      }

      // Collisions against wall, FULL-HEIGHT SOLID walnut table volume, and lamp marble foot/stem
      for (let i = 1; i < count; i++) {
        if (endPinned && i === count - 1) continue
        const n = nodes[i]
        const radMargin = i === count - 1 && !endPinned ? 0.017 : CORD_RADIUS + 0.0018

        // A. Wall plane collision (stay strictly in front of glazed zellige tiles)
        const minWallZ = WALL_Z + 0.007 + radMargin
        if (n.z < minWallZ) n.z = minWallZ

        // B. Walnut table FULL-HEIGHT solid exclusion volume (from floor y = -0.74 up to tabletop y = 0 + radMargin):
        //    Mathematically guarantees the cable can NEVER pass through or slip underneath the tabletop!
        const minX = -TABLE_HALF_W - radMargin
        const maxX = TABLE_HALF_W + radMargin
        const maxY = radMargin
        const minZ = TABLE_BACK_Z - radMargin
        const maxZ = TABLE_FRONT_Z + radMargin

        if (n.x > minX && n.x < maxX && n.y < maxY && n.z > minZ && n.z < maxZ) {
          const dTop = maxY - n.y
          const dBack = n.z - minZ
          const dFront = maxZ - n.z
          const dLeft = n.x - minX
          const dRight = maxX - n.x
          // Prefer keeping cord resting on tabletop unless clearly draping over an edge
          const minD = Math.min(dTop, dBack, dFront, dLeft, dRight)

          if (minD === dTop) {
            n.y = maxY
          } else if (minD === dBack) {
            n.z = minZ
          } else if (minD === dFront) {
            n.z = maxZ
          } else if (minD === dLeft) {
            n.x = minX
          } else {
            n.x = maxX
          }
        }

        // C. Lamp marble foot & bronze collar/stem exclusion (never clips through lamp!)
        if (i >= 2) {
          const radial = Math.hypot(n.x, n.z)
          const minLampR =
            n.y < 0.036 ? 0.114 + radMargin : n.y < 0.056 ? 0.064 + radMargin : 0.032 + radMargin
          if (radial < minLampR && radial > 1e-6) {
            const s = minLampR / radial
            n.x *= s
            n.z *= s
          }
        }

        // D. Room floor limit
        if (n.y < TABLE_FLOOR_Y + radMargin) n.y = TABLE_FLOOR_Y + radMargin
      }

      // E. Segment-midpoint anti-tunneling guard across tabletop corners (prevents any straight chord dipping into wood!)
      const segMargin = CORD_RADIUS + 0.0022
      const sMinX = -TABLE_HALF_W - segMargin
      const sMaxX = TABLE_HALF_W + segMargin
      const sMinZ = TABLE_BACK_Z - segMargin
      const sMaxZ = TABLE_FRONT_Z + segMargin
      for (let i = 0; i < count - 1; i++) {
        const a = nodes[i]
        const b = nodes[i + 1]
        const mx = (a.x + b.x) * 0.5
        const my = (a.y + b.y) * 0.5
        const mz = (a.z + b.z) * 0.5
        if (mx > sMinX && mx < sMaxX && my < segMargin && mz > sMinZ && mz < sMaxZ) {
          const pushUp = segMargin - my
          if (i > 0) a.y += pushUp
          if (!(endPinned && i + 1 === count - 1)) b.y += pushUp
        }
      }
    }

    // 4. When free (unplugged & released), sync plug visual body smoothly to end Verlet node!
    if (this.mode === 'free') {
      const tip = nodes[count - 1]
      this.orientPlugFromCord(0.32)
      // Place plug origin offset slightly forward (-Z local) from the strain relief node
      this.strainWorld.copy(this.plugOffsetLocal).applyQuaternion(this.plugQuat)
      this.plugPos.set(
        tip.x - this.strainWorld.x,
        tip.y - this.strainWorld.y,
        tip.z - this.strainWorld.z
      )
      // Keep plug body cleanly on top of table & in front of wall
      if (this.plugPos.z < WALL_Z + 0.025) this.plugPos.z = WALL_Z + 0.025
      if (
        Math.abs(this.plugPos.x) <= TABLE_HALF_W + 0.01 &&
        this.plugPos.z >= TABLE_BACK_Z - 0.01 &&
        this.plugPos.z <= TABLE_FRONT_Z + 0.01 &&
        this.plugPos.y < 0.017
      ) {
        this.plugPos.y = 0.017
      }
    }
  }
}
