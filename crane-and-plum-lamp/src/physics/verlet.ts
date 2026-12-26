import * as THREE from 'three'

export interface VerletParticle {
  x: number
  y: number
  z: number
  px: number
  py: number
  pz: number
  pinned: boolean
}

export const FIXED_STEP = 1 / 120
export const GRAVITY_Y = -9.81

/**
 * Reusable fixed-timestep (1/120 s) Verlet particle chain simulator with distance constraints,
 * optional 2-hop bending stiffness, damping, and zero per-frame heap allocations.
 */
export class VerletRope {
  readonly nodes: VerletParticle[] = []
  readonly segLength: number
  private accumulator = 0

  constructor(points: THREE.Vector3[], totalLength: number) {
    const count = points.length
    this.segLength = totalLength / Math.max(1, count - 1)
    for (let i = 0; i < count; i++) {
      const p = points[i]
      this.nodes.push({
        x: p.x,
        y: p.y,
        z: p.z,
        px: p.x,
        py: p.y,
        pz: p.z,
        pinned: i === 0,
      })
    }
  }

  resetPoints(points: THREE.Vector3[]): void {
    for (let i = 0; i < this.nodes.length && i < points.length; i++) {
      const p = points[i]
      const n = this.nodes[i]
      n.x = p.x
      n.y = p.y
      n.z = p.z
      n.px = p.x
      n.py = p.y
      n.pz = p.z
    }
  }

  step(
    frameDt: number,
    options: {
      damping: number
      iterations: number
      bendStiffness?: number
      segScale?: number
      onBeforeConstraints?: (dt: number) => void
      onAfterIteration?: (iter: number) => void
    }
  ): void {
    const clamped = Math.min(0.05, Math.max(0, frameDt))
    this.accumulator += clamped

    let sub = 0
    while (this.accumulator >= FIXED_STEP && sub < 8) {
      this.stepFixed(FIXED_STEP, options)
      this.accumulator -= FIXED_STEP
      sub++
    }
    if (sub === 8) this.accumulator = 0
  }

  private stepFixed(
    dt: number,
    opts: {
      damping: number
      iterations: number
      bendStiffness?: number
      segScale?: number
      onBeforeConstraints?: (dt: number) => void
      onAfterIteration?: (iter: number) => void
    }
  ): void {
    const nodes = this.nodes
    const nCount = nodes.length
    const dt2 = dt * dt
    const damp = opts.damping
    const restLen = this.segLength * (opts.segScale ?? 1)
    const bendK = opts.bendStiffness ?? 0
    const bendRest = restLen * 1.96

    // 1. Integrate free particles
    for (let i = 0; i < nCount; i++) {
      const n = nodes[i]
      if (n.pinned) continue
      const vx = (n.x - n.px) * damp
      const vy = (n.y - n.py) * damp
      const vz = (n.z - n.pz) * damp
      n.px = n.x
      n.py = n.y
      n.pz = n.z
      n.x += vx
      n.y += vy + GRAVITY_Y * dt2
      n.z += vz
    }

    opts.onBeforeConstraints?.(dt)

    // 2. Relax distance constraints + optional bending stiffness + external colliders
    for (let iter = 0; iter < opts.iterations; iter++) {
      for (let i = 0; i < nCount - 1; i++) {
        const a = nodes[i]
        const b = nodes[i + 1]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dz = b.z - a.z
        const dist = Math.max(1e-6, Math.hypot(dx, dy, dz))
        const diff = (dist - restLen) / dist

        if (a.pinned && !b.pinned) {
          b.x -= dx * diff
          b.y -= dy * diff
          b.z -= dz * diff
        } else if (!a.pinned && b.pinned) {
          a.x += dx * diff
          a.y += dy * diff
          a.z += dz * diff
        } else if (!a.pinned && !b.pinned) {
          const half = diff * 0.5
          a.x += dx * half
          a.y += dy * half
          a.z += dz * half
          b.x -= dx * half
          b.y -= dy * half
          b.z -= dz * half
        }
      }

      if (bendK > 0 && iter % 2 === 0) {
        for (let i = 0; i < nCount - 2; i++) {
          const a = nodes[i]
          const c = nodes[i + 2]
          const dx = c.x - a.x
          const dy = c.y - a.y
          const dz = c.z - a.z
          const dist = Math.hypot(dx, dy, dz)
          if (dist < bendRest && dist > 1e-6) {
            const push = ((bendRest - dist) / dist) * bendK
            if (!a.pinned && !c.pinned) {
              a.x -= dx * push * 0.5
              a.y -= dy * push * 0.5
              a.z -= dz * push * 0.5
              c.x += dx * push * 0.5
              c.y += dy * push * 0.5
              c.z += dz * push * 0.5
            } else if (!a.pinned) {
              a.x -= dx * push
              a.y -= dy * push
              a.z -= dz * push
            } else if (!c.pinned) {
              c.x += dx * push
              c.y += dy * push
              c.z += dz * push
            }
          }
        }
      }

      opts.onAfterIteration?.(iter)
    }
  }
}
