import * as THREE from 'three'
import { evaluateShadePoint } from '../lamp/shade'
import { createRng } from '../textures/random'

export interface StrandState {
  theta: number
  uLobe: number
  anchorX: number
  anchorY: number
  anchorZ: number
  length: number // 0.025 .. 0.070 m
  mass: number
  phase: number
  // Primary upper-strand spherical pendulum angles (radians from -Y vertical)
  angX: number
  angZ: number
  velX: number
  velZ: number
  // Secondary lower-bead lag angles so each strand bends gracefully as it swings
  lagX: number
  lagZ: number
  lagVelX: number
  lagVelZ: number
}

const FIXED_DT = 1 / 120
const GRAVITY = 9.81

/**
 * Fixed-timestep (1/120 s) damped spherical pendulum simulation for all 132 glass bead strands:
 * - Own length (25–70 mm scalloped swags), mass & phase
 * - Lower-bead lag curvature
 * - Soft neighbour-to-neighbour repulsion so strands never interpenetrate
 * - Noise-based room breeze
 * - Mouse / touch pointer brushing with glass tinkle audio callback
 * - Zero heap allocations inside step()
 */
export class FringePendulumSim {
  readonly strands: StrandState[]
  private accumulator = 0
  private simTime = 0
  private readonly rayClosest = new THREE.Vector3()
  private readonly strandMid = new THREE.Vector3()

  constructor(strandCount = 132) {
    const rng = createRng(99124)
    this.strands = []
    const p = new THREE.Vector3()

    for (let i = 0; i < strandCount; i++) {
      const frac = i / strandCount
      const theta = frac * Math.PI * 2
      // Position within one of the 6 lobes: uLobe in [0, 1]
      const uLobe = (frac * 6) % 1
      evaluateShadePoint(theta, 0.002, 0.0014, true, p)

      // Exact spec scalloped swag formula: 25 mm at valleys -> 70 mm at lobe centres
      const length = 0.025 + 0.045 * Math.sin(Math.PI * uLobe)
      const mass = 0.85 + length * 9.0 + (rng() - 0.5) * 0.12

      this.strands.push({
        theta,
        uLobe,
        anchorX: p.x,
        anchorY: p.y,
        anchorZ: p.z,
        length,
        mass,
        phase: rng() * Math.PI * 2,
        angX: 0,
        angZ: 0,
        velX: 0,
        velZ: 0,
        lagX: 0,
        lagZ: 0,
        lagVelX: 0,
        lagVelZ: 0,
      })
    }
  }

  /**
   * Advances simulation with fixed 1/120 s steps and clamps large frame gaps.
   */
  update(frameDt: number, breezeStrength: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, frameDt))
    this.accumulator += clampedDt

    let steps = 0
    while (this.accumulator >= FIXED_DT && steps < 8) {
      this.stepFixed(FIXED_DT, breezeStrength)
      this.accumulator -= FIXED_DT
      steps++
    }
    if (steps === 8) {
      this.accumulator = 0
    }
  }

  private stepFixed(dt: number, breezeStrength: number): void {
    this.simTime += dt
    const t = this.simTime
    const n = this.strands.length
    const maxAngle = 0.62 // ~35 deg physical limit

    // Subtle shifting breeze direction across the room
    const breezeDirX = Math.cos(t * 0.37) * 0.7 + Math.sin(t * 0.91) * 0.3
    const breezeDirZ = Math.sin(t * 0.29) * 0.7 + Math.cos(t * 0.77) * 0.3

    for (let i = 0; i < n; i++) {
      const s = this.strands[i]
      // Effective physical pendulum frequency (slightly softer than point mass for aesthetic studio motion)
      const effLen = s.length * 1.45 + 0.018
      const omegaSq = GRAVITY / effLen

      // Smooth spatial noise breeze force per strand
      let forceX = 0
      let forceZ = 0
      if (breezeStrength > 0.001) {
        const gust =
          0.55 +
          0.45 * Math.sin(t * 1.65 + s.theta * 2.0 + s.phase * 0.4) *
            Math.cos(t * 0.88 - s.anchorX * 7.0)
        const amp = breezeStrength * 1.45 * gust / s.mass
        forceX = breezeDirX * amp
        forceZ = breezeDirZ * amp
      }

      // Soft neighbour-to-neighbour angular repulsion so adjacent strands don't intersect
      const prev = this.strands[(i - 1 + n) % n]
      const next = this.strands[(i + 1) % n]
      const tipX = s.anchorX + Math.sin(s.angX) * s.length
      const tipZ = s.anchorZ + Math.sin(s.angZ) * s.length

      for (let k = 0; k < 2; k++) {
        const nb = k === 0 ? prev : next
        const nbTipX = nb.anchorX + Math.sin(nb.angX) * nb.length
        const nbTipZ = nb.anchorZ + Math.sin(nb.angZ) * nb.length
        const dx = tipX - nbTipX
        const dz = tipZ - nbTipZ
        const distSq = dx * dx + dz * dz
        const minSep = 0.0078 // ~7.8 mm bead clearance
        if (distSq < minSep * minSep && distSq > 1e-9) {
          const dist = Math.sqrt(distSq)
          const push = ((minSep - dist) / minSep) * 14.0
          forceX += (dx / dist) * push
          forceZ += (dz / dist) * push
        }
      }

      // Prevent strands from swinging inward through the silk shade hem
      const radialDot = Math.cos(s.theta) * s.angX + Math.sin(s.theta) * s.angZ
      if (radialDot < -0.14) {
        const inwardPush = (-0.14 - radialDot) * 42.0
        forceX += Math.cos(s.theta) * inwardPush
        forceZ += Math.sin(s.theta) * inwardPush
      }

      // Damped spherical pendulum acceleration
      const damping = 2.65
      const accX = -omegaSq * Math.sin(s.angX) - damping * s.velX + forceX
      const accZ = -omegaSq * Math.sin(s.angZ) - damping * s.velZ + forceZ

      s.velX += accX * dt
      s.velZ += accZ * dt
      s.angX += s.velX * dt
      s.angZ += s.velZ * dt

      // Soft clamp to guarantee strands never jitter or explode
      if (s.angX > maxAngle) {
        s.angX = maxAngle
        s.velX *= -0.25
      } else if (s.angX < -maxAngle) {
        s.angX = -maxAngle
        s.velX *= -0.25
      }
      if (s.angZ > maxAngle) {
        s.angZ = maxAngle
        s.velZ *= -0.25
      } else if (s.angZ < -maxAngle) {
        s.angZ = -maxAngle
        s.velZ *= -0.25
      }

      // Lower-bead secondary lag oscillator (follows primary angle with realistic inertia & curvature)
      const lagK = 68.0
      const lagDamp = 9.5
      const lAccX = (s.angX - s.lagX) * lagK - s.lagVelX * lagDamp
      const lAccZ = (s.angZ - s.lagZ) * lagK - s.lagVelZ * lagDamp
      s.lagVelX += lAccX * dt
      s.lagVelZ += lAccZ * dt
      s.lagX += s.lagVelX * dt
      s.lagZ += s.lagVelZ * dt
    }
  }

  /**
   * Brushes nearby fringe strands when mouse/finger sweeps across them in 3D space.
   * Returns peak contact intensity (0..1) so WebAudio can play delicate glass tinkles.
   */
  applyBrush(
    ray: THREE.Ray,
    worldVelocityX: number,
    worldVelocityZ: number,
    explodeOffsetY: number
  ): number {
    const speed = Math.hypot(worldVelocityX, worldVelocityZ)
    if (speed < 0.02) return 0

    let maxHit = 0
    const radius = 0.048 // 48 mm brush touch envelope
    const radiusSq = radius * radius

    for (let i = 0; i < this.strands.length; i++) {
      const s = this.strands[i]
      const midY = s.anchorY + explodeOffsetY - s.length * 0.55
      const midX = s.anchorX + Math.sin(s.angX) * s.length * 0.55
      const midZ = s.anchorZ + Math.sin(s.angZ) * s.length * 0.55
      this.strandMid.set(midX, midY, midZ)

      ray.closestPointToPoint(this.strandMid, this.rayClosest)
      const distSq = this.rayClosest.distanceToSquared(this.strandMid)
      if (distSq < radiusSq) {
        const falloff = 1 - Math.sqrt(distSq) / radius
        const impulse = falloff * Math.min(2.6, speed * 0.9) / s.mass
        s.velX += THREE.MathUtils.clamp(worldVelocityX * impulse * 1.9, -4.5, 4.5)
        s.velZ += THREE.MathUtils.clamp(worldVelocityZ * impulse * 1.9, -4.5, 4.5)
        // Extra whip on lower beads for organic tactile feel
        s.lagVelX += THREE.MathUtils.clamp(worldVelocityX * impulse * 0.9, -2.5, 2.5)
        s.lagVelZ += THREE.MathUtils.clamp(worldVelocityZ * impulse * 0.9, -2.5, 2.5)
        if (falloff * Math.min(1, speed * 0.6) > maxHit) {
          maxHit = falloff * Math.min(1, speed * 0.6)
        }
      }
    }

    return maxHit
  }
}
