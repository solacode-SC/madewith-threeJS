import * as THREE from 'three'

export interface VerletNode {
  x: number
  y: number
  z: number
  px: number
  py: number
  pz: number
  pinned: boolean
}

const FIXED_DT = 1 / 120
const GRAVITY = -9.81

/**
 * Fixed-timestep (1/120 s) Verlet chain simulation with distance constraints
 * for the antique ball pull-chain and silk tassel.
 * Supports smooth interactive downward pull-to-switch & gentle room breeze with zero allocations.
 */
export class VerletChainSim {
  readonly nodes: VerletNode[]
  readonly segLength: number
  readonly anchor = new THREE.Vector3()
  private accumulator = 0
  private simTime = 0

  // Interactive drag state
  private dragging = false
  private dragTarget = new THREE.Vector3()
  private pullTravel = 0

  constructor(anchor: THREE.Vector3, nodeCount: number, totalLength: number) {
    this.anchor.copy(anchor)
    this.segLength = totalLength / Math.max(1, nodeCount - 1)
    this.nodes = []

    for (let i = 0; i < nodeCount; i++) {
      const y = anchor.y - i * this.segLength
      this.nodes.push({
        x: anchor.x,
        y,
        z: anchor.z,
        px: anchor.x,
        py: y,
        pz: anchor.z,
        pinned: i === 0,
      })
    }
  }

  setAnchor(x: number, y: number, z: number): void {
    const dx = x - this.anchor.x
    const dy = y - this.anchor.y
    const dz = z - this.anchor.z
    this.anchor.set(x, y, z)
    // Shift entire chain smoothly when exploded view moves the socket
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]
      n.x += dx
      n.y += dy
      n.z += dz
      n.px += dx
      n.py += dy
      n.pz += dz
    }
  }

  beginDrag(worldPoint: THREE.Vector3): void {
    this.dragging = true
    this.dragTarget.copy(worldPoint)
  }

  updateDrag(worldPoint: THREE.Vector3): number {
    this.dragTarget.copy(worldPoint)
    const restBottomY = this.anchor.y - this.segLength * (this.nodes.length - 1)
    this.pullTravel = Math.max(0, restBottomY - worldPoint.y)
    return this.pullTravel
  }

  endDrag(switched: boolean): void {
    this.dragging = false
    this.pullTravel = 0
    // Give a tactile upward rebound recoil when released after clicking the switch!
    const last = this.nodes[this.nodes.length - 1]
    if (switched) {
      last.py -= 0.0022
      last.px += (Math.random() - 0.5) * 0.0014
      last.pz += (Math.random() - 0.5) * 0.0014
    }
  }

  impulseTassel(vx: number, vy: number, vz: number): void {
    const last = this.nodes[this.nodes.length - 1]
    last.px -= vx * FIXED_DT
    last.py -= vy * FIXED_DT
    last.pz -= vz * FIXED_DT
  }

  update(frameDt: number, breezeStrength: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, frameDt))
    this.accumulator += clampedDt

    let steps = 0
    while (this.accumulator >= FIXED_DT && steps < 8) {
      this.stepFixed(FIXED_DT, breezeStrength)
      this.accumulator -= FIXED_DT
      steps++
    }
    if (steps === 8) this.accumulator = 0
  }

  private stepFixed(dt: number, breezeStrength: number): void {
    this.simTime += dt
    const dt2 = dt * dt
    const damping = 0.992
    const nodes = this.nodes
    const count = nodes.length

    const breezeX = breezeStrength * Math.sin(this.simTime * 1.35 + 0.8) * 0.55
    const breezeZ = breezeStrength * Math.cos(this.simTime * 1.12 - 0.4) * 0.55

    // 1. Verlet integration
    for (let i = 1; i < count; i++) {
      const n = nodes[i]
      const vx = (n.x - n.px) * damping
      const vy = (n.y - n.py) * damping
      const vz = (n.z - n.pz) * damping

      n.px = n.x
      n.py = n.y
      n.pz = n.z

      // Tassel at bottom catches slightly more air breeze
      const windWeight = i === count - 1 ? 1.8 : 0.7
      n.x += vx + breezeX * windWeight * dt2
      n.y += vy + GRAVITY * dt2
      n.z += vz + breezeZ * windWeight * dt2
    }

    // 2. If user is pulling the chain/tassel, smoothly pull bottom node toward pointer
    if (this.dragging) {
      const tip = nodes[count - 1]
      // Allow realistic 26 mm elastic switch travel downward from rest
      const restLen = this.segLength * (count - 1)
      const dx = this.dragTarget.x - this.anchor.x
      const dy = this.dragTarget.y - this.anchor.y
      const dz = this.dragTarget.z - this.anchor.z
      const dist = Math.hypot(dx, dy, dz)
      const maxReach = restLen + 0.024
      let tx = this.dragTarget.x
      let ty = this.dragTarget.y
      let tz = this.dragTarget.z
      if (dist > maxReach && dist > 1e-6) {
        const s = maxReach / dist
        tx = this.anchor.x + dx * s
        ty = this.anchor.y + dy * s
        tz = this.anchor.z + dz * s
      }
      tip.x += (tx - tip.x) * 0.42
      tip.y += (ty - tip.y) * 0.42
      tip.z += (tz - tip.z) * 0.42
    }

    // 3. Distance constraints + stem clearance (6 iterations for crisp inextensible chain)
    const allowedSeg = this.dragging ? this.segLength * 1.07 : this.segLength
    for (let iter = 0; iter < 6; iter++) {
      nodes[0].x = this.anchor.x
      nodes[0].y = this.anchor.y
      nodes[0].z = this.anchor.z

      for (let i = 0; i < count - 1; i++) {
        const a = nodes[i]
        const b = nodes[i + 1]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dz = b.z - a.z
        const dist = Math.max(1e-6, Math.hypot(dx, dy, dz))
        const diff = (dist - allowedSeg) / dist

        if (a.pinned) {
          b.x -= dx * diff
          b.y -= dy * diff
          b.z -= dz * diff
        } else {
          const half = diff * 0.5
          a.x += dx * half
          a.y += dy * half
          a.z += dz * half
          b.x -= dx * half
          b.y -= dy * half
          b.z -= dz * half
        }

        // Keep chain outside bronze stem (r >= 0.022 m) and above table (y >= 0.035 m)
        const rad = Math.hypot(b.x, b.z)
        if (rad < 0.024 && rad > 1e-6) {
          const push = 0.024 / rad
          b.x *= push
          b.z *= push
        }
        if (b.y < 0.04) b.y = 0.04
      }
    }
  }
}
