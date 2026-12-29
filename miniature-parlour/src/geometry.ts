import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export const { sin, cos, abs, sqrt, min, max, pow, floor, PI, sign } = Math
export const TAU = PI * 2

export const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z)
export const V2 = (x = 0, y = 0): THREE.Vector2 => new THREE.Vector2(x, y)
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x))
export const ease = (t: number): number => t * t * (3 - 2 * t)

/** Project each triangle along its dominant face normal so paper/fabric patterns keep uniform scale */
export function boxUV(g: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g
  const p = out.attributes.position as THREE.BufferAttribute
  const n = out.attributes.normal as THREE.BufferAttribute
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i += 3) {
    let x = 0
    let y = 0
    let z = 0
    for (let j = 0; j < 3; j++) {
      x += n.getX(i + j)
      y += n.getY(i + j)
      z += n.getZ(i + j)
    }
    const ax = abs(x)
    const ay = abs(y)
    const az = abs(z)
    for (let j = 0; j < 3; j++) {
      const X = p.getX(i + j)
      const Y = p.getY(i + j)
      const Z = p.getZ(i + j)
      const pair =
        az >= ax && az >= ay
          ? [X * k * (z < 0 ? -1 : 1), Y * k]
          : ax >= ay
            ? [-Z * k * sign(x || 1), Y * k]
            : [X * k, -Z * k]
      uv[(i + j) * 2] = pair[0]
      uv[(i + j) * 2 + 1] = pair[1]
    }
  }
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return out
}

/** Rounded block; positive puff swells it organically like a stuffed Victorian velvet/chintz cushion */
export function soft(w: number, h: number, d: number, r: number, puff = 0, s = 8): THREE.BufferGeometry {
  const rr = min(r, w / 2.01, h / 2.01, d / 2.01)
  const n = s + 4
  const g0 = new THREE.BoxGeometry(2, 2, 2, n, n, n)
  const p = g0.attributes.position as THREE.BufferAttribute
  const H = [w / 2, h / 2, d / 2]
  const map = (t: number, half: number) => {
    const i = Math.round(((t + 1) / 2) * n)
    const e = 2
    if (i <= e) return -half + rr * (1 - cos((i / e) * (PI / 2)))
    if (i >= n - e) return half - rr * (1 - cos(((n - i) / e) * (PI / 2)))
    return lerp(-half + rr, half - rr, (i - e) / (n - 2 * e))
  }
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)]
    const q = [map(v[0], H[0]), map(v[1], H[1]), map(v[2], H[2])]
    const c = [clamp(q[0], -H[0] + rr, H[0] - rr), clamp(q[1], -H[1] + rr, H[1] - rr), clamp(q[2], -H[2] + rr, H[2] - rr)]
    let d0 = q[0] - c[0]
    let d1 = q[1] - c[1]
    let d2 = q[2] - c[2]
    const l = Math.hypot(d0, d1, d2) || 1
    d0 /= l
    d1 /= l
    d2 /= l
    const o = [c[0] + d0 * rr, c[1] + d1 * rr, c[2] + d2 * rr]
    if (puff) {
      const a0 = abs(v[0])
      const a1 = abs(v[1])
      const a2 = abs(v[2])
      const m = a0 >= a1 && a0 >= a2 ? 0 : a1 >= a2 ? 1 : 2
      let f = 1
      for (let a = 0; a < 3; a++) {
        if (a !== m) f *= 1 - pow(abs(v[a]), 2.6)
      }
      o[0] += d0 * puff * f
      o[1] += d1 * puff * f
      o[2] += d2 * puff * f
    }
    p.setXYZ(i, o[0], o[1], o[2])
  }
  g0.deleteAttribute('uv')
  g0.deleteAttribute('normal')
  const g = mergeVertices(g0, 1e-5)
  g0.dispose()
  g.computeVertexNormals()
  return g
}

export const box = (w: number, h: number, d: number, r = 0.012): THREE.BufferGeometry => soft(w, h, d, r, 0, 2)

/** Carved tapered wooden member along a 3D spline with superellipse (squarish) cross-section */
export function sweep(
  pts: Array<[number, number, number]>,
  rad: number | number[],
  opt: { sides?: number; sq?: number; flat?: number; n?: number } = {}
): THREE.BufferGeometry {
  const { sides = 12, sq = 2.6, flat = 1, n = pts.length * 6 } = opt
  const c = new THREE.CatmullRomCurve3(
    pts.map((p) => V(p[0], p[1], p[2])),
    false,
    'centripetal'
  )
  const pos: number[] = []
  const idx: number[] = []
  const lastPt = pts[pts.length - 1]
  const ref =
    abs(pts[0][2] - lastPt[2]) > abs(pts[0][1] - lastPt[1]) || abs(pts[0][0] - lastPt[0]) > abs(pts[0][1] - lastPt[1])
      ? V(0, 1, 0)
      : V(1, 0, 0)

  const R = (u: number): number => {
    if (typeof rad === 'number') return rad
    const f = u * (rad.length - 1)
    const i = min(rad.length - 2, floor(f))
    return lerp(rad[i], rad[i + 1], ease(f - i))
  }

  for (let i = 0; i <= n; i++) {
    const u = i / n
    const pt = c.getPoint(u)
    const tan = c.getTangent(u)
    const a = V().crossVectors(ref, tan).normalize()
    const b = V().crossVectors(tan, a)
    const r = R(u)
    for (let k = 0; k < sides; k++) {
      const w = (k / sides) * TAU
      const s = pow(pow(abs(cos(w)), sq) + pow(abs(sin(w)), sq), -1 / sq) * r
      const q = pt
        .clone()
        .addScaledVector(a, cos(w) * s)
        .addScaledVector(b, sin(w) * s * flat)
      pos.push(q.x, q.y, q.z)
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k
      const b = i * sides + ((k + 1) % sides)
      idx.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  for (const [i, flip] of [
    [0, 1],
    [n, 0],
  ] as const) {
    const pt = c.getPoint(i / n)
    const m = pos.length / 3
    pos.push(pt.x, pt.y, pt.z)
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k
      const b = i * sides + ((k + 1) % sides)
      if (flip) idx.push(m, b, a)
      else idx.push(m, a, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function lathe(pts: Array<[number, number]>, seg = 36): THREE.BufferGeometry {
  if (pts[pts.length - 1][1] < pts[0][1] - 1e-6) return lathe([...pts].reverse(), seg)
  return new THREE.LatheGeometry(
    new THREE.SplineCurve(pts.map((p) => V2(p[0], p[1]))).getPoints(pts.length * 6),
    seg
  )
}

export const extrude = (s: THREE.Shape, d: number, b = 0, seg = 32): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(s, {
    depth: d - 2 * b,
    bevelEnabled: b > 0,
    bevelSize: b,
    bevelThickness: b,
    bevelOffset: -b,
    bevelSegments: 2,
    curveSegments: seg,
  }).translate(0, 0, b)

export const cyl = (r: number, h: number, r2 = r, s = 24): THREE.BufferGeometry => new THREE.CylinderGeometry(r2, r, h, s)

export function plate(x: number, z0: number, z1: number, c: number): THREE.Shape {
  const s = new THREE.Shape()
  s.moveTo(-x, -z0)
  s.lineTo(x, -z0)
  s.lineTo(x, -z1 + c * 0.75)
  s.lineTo(x - c, -z1)
  s.lineTo(-x + c, -z1)
  s.lineTo(-x, -z1 + c * 0.75)
  s.closePath()
  return s
}

export function archPath<T extends THREE.Path | THREE.Shape>(s: T, cx: number, r: number, y0: number, yt: number): T {
  s.moveTo(cx - r, y0)
  s.lineTo(cx - r, yt - r)
  s.absarc(cx, yt - r, r, PI, 0, true)
  s.lineTo(cx + r, y0)
  s.closePath()
  return s
}
