export const W = 1600
export const H = 900
export const HOR = 560
export const TAU = Math.PI * 2
export const INK = '#262521'
export const INK_SOFT = 'rgba(38, 37, 33, 0.72)'
export const SKIN = '#deb38c'
export const SKIN_SHADE = '#c4936b'
export const SKIN_BLUSH = 'rgba(198, 96, 84, 0.34)'
export const HAIR = '#1f1c19'

export const { sin, cos, abs, min, max, PI, hypot, atan2, sqrt, floor } = Math

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x))
export const ease = (t: number): number => {
  const c = clamp(t)
  return c * c * (3 - 2 * c)
}
export const easeOut = (t: number): number => {
  const c = clamp(t)
  return 1 - (1 - c) * (1 - c) * (1 - c)
}
export const easeInOutQuint = (t: number): number => {
  const c = clamp(t)
  return c * c * c * (c * (c * 6 - 15) + 10)
}

let seed = 11
export const rnd = (): number => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
export const rr = (a: number, b: number): number => a + (b - a) * rnd()
export const pick = <T,>(arr: readonly T[]): T => arr[floor(rnd() * arr.length)]

export function mkCanvas(w: number, h: number, k: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * k))
  c.height = Math.max(1, Math.round(h * k))
  const g = c.getContext('2d')!
  g.scale(k, k)
  g.lineCap = g.lineJoin = 'round'
  return [c, g]
}

export function line(
  g: CanvasRenderingContext2D,
  c: string | CanvasGradient,
  w: number,
  ...p: number[]
): void {
  g.strokeStyle = c
  g.lineWidth = w
  g.beginPath()
  g.moveTo(p[0], p[1])
  if (p.length === 4) g.lineTo(p[2], p[3])
  else if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5])
  else g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7])
  g.stroke()
}

export function oval(
  g: CanvasRenderingContext2D,
  c: string | CanvasGradient,
  x: number,
  y: number,
  a: number,
  b = a,
  r = 0
): void {
  g.fillStyle = c
  g.beginPath()
  g.ellipse(x, y, max(0.01, a), max(0.01, b), r, 0, TAU)
  g.fill()
}

export function shape(
  g: CanvasRenderingContext2D,
  c: string | CanvasGradient | null,
  pts: number[],
  o?: string,
  ow = 1
): void {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 4) {
    if (i + 3 < pts.length) g.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3])
    else g.lineTo(pts[i], pts[i + 1])
  }
  g.closePath()
  if (c) {
    g.fillStyle = c
    g.fill()
  }
  if (o) {
    g.strokeStyle = o
    g.lineWidth = ow
    g.stroke()
  }
}

export function dabs(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  n: number,
  cols: readonly string[],
  s0: number,
  s1: number,
  al = 0.5
): void {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU
    const q = sqrt(rnd())
    g.globalAlpha = al * rr(0.4, 1)
    oval(g, pick(cols), cx + cos(a) * q * rx, cy + sin(a) * q * ry, rr(s0, s1), rr(s0, s1) * 0.62, rnd() * 3)
  }
  g.globalAlpha = 1
}

export function shore(
  g: CanvasRenderingContext2D,
  top: (x: number) => number,
  x0: number,
  x1: number,
  bot: number,
  cols: readonly [string, string, string]
): void {
  g.save()
  g.beginPath()
  g.moveTo(x0, bot)
  for (let x = x0; x <= x1; x += 3) g.lineTo(x, top(x))
  g.lineTo(x1, bot)
  g.closePath()
  const gr = g.createLinearGradient(0, bot - 115, 0, bot)
  gr.addColorStop(0, cols[0])
  gr.addColorStop(0.68, cols[1])
  gr.addColorStop(1, cols[2])
  g.fillStyle = gr
  g.fill()
  g.clip()
  for (let i = 0; i < (x1 - x0) * 3.6; i++) {
    const x = rr(x0, x1)
    const y = lerp(top(x), bot, rnd())
    const l = rr(10, 64)
    g.globalAlpha = rr(0.04, 0.18)
    line(
      g,
      pick([INK, cols[1], '#9a9a70', '#4c5a45', '#6a5a40']),
      rr(0.6, 3.2),
      x,
      y,
      x + l * 0.5,
      y + rr(-4, 3),
      x + l,
      y + rr(-1, 5)
    )
  }
  g.restore()
  g.globalAlpha = 1
  for (let x = x0; x < x1; x += 2.0) {
    g.globalAlpha = rr(0.22, 0.68)
    const y = top(x) + 2
    const h = rr(3.5, 10)
    line(g, pick(['#46543c', '#5f6d49', '#737a50']), rr(0.6, 1.3), x, y, x + rr(-3, 1), y - h * 0.6, x + rr(-5, 3), y - h)
  }
  g.globalAlpha = 1
}

export function rock(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const n = 10
  const p: Array<[number, number]> = []
  for (let i = 0; i <= n; i++) {
    const a = PI + (i / n) * PI
    p.push([x + cos(a) * w * rr(0.86, 1.08), y + sin(a) * h * rr(0.72, 1.12)])
  }
  g.save()
  g.beginPath()
  g.moveTo(x - w, y + 4)
  p.forEach((q) => g.lineTo(q[0], q[1]))
  g.lineTo(x + w, y + 4)
  g.closePath()
  const gr = g.createLinearGradient(x - w, y - h, x + w * 0.6, y)
  gr.addColorStop(0, '#929584')
  gr.addColorStop(0.48, '#636a5e')
  gr.addColorStop(1, '#303630')
  g.fillStyle = gr
  g.fill()
  g.clip()
  for (let i = 0; i < w * 1.9; i++) {
    const a = rr(x - w, x + w)
    const b = rr(y - h, y)
    g.globalAlpha = rr(0.06, 0.3)
    line(g, pick([INK, INK, '#b7b7a0']), rr(0.6, 2.5), a, b, a + rr(3, 12), b + rr(4, 14), a + rr(0, 16), b + rr(12, 34))
  }
  g.restore()
  g.globalAlpha = 0.58
  g.strokeStyle = INK
  g.lineWidth = 1.4
  g.beginPath()
  p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])))
  g.stroke()
  g.globalAlpha = 1
}

/** Smooth fluttering silk ribbon tail (headbands, waist sashes, sleeves) */
export function ribbon(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  dirX: number,
  len: number,
  width: number,
  col: string,
  t: number,
  phase: number,
  windBoost = 1
): void {
  const amp = (2.6 + windBoost * 2.2) * (len / 18)
  const w1 = sin(t * (7.5 + windBoost * 2.5) + phase) * amp
  const w2 = sin(t * (7.5 + windBoost * 2.5) + phase - 1.4) * amp * 1.35
  const mx = x + dirX * len * 0.52
  const my = y + w1 * 0.65 + 1.5
  const ex = x + dirX * len
  const ey = y + w2 + 3.2
  line(g, INK_SOFT, width + 0.8, x, y, mx, my, ex, ey)
  line(g, col, width, x, y, mx, my, ex, ey)
}
