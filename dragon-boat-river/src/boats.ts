import { drawHead, drawTorso, limb2 } from './characters'
import {
  INK,
  PI,
  SKIN,
  SKIN_SHADE,
  TAU,
  abs,
  atan2,
  clamp,
  cos,
  ease,
  floor,
  lerp,
  line,
  mkCanvas,
  oval,
  ribbon,
  shape,
  sin,
} from './math'

export interface BoatLane {
  id: number
  y: number
  s: number
  v: number
  x: number
  ph: number
  k: number
  paint: readonly [string, string, string]
  mane: string
  cloth: readonly [string, string, string]
  sash: string
  flag: string
  bannerChar: string
}

export const SEATS: number[] = Array.from({ length: 8 }, (_, i) => -122 + i * 41)

export function createBoatLanes(): BoatLane[] {
  return [
    {
      id: 0,
      y: 652,
      s: 0.45,
      v: 50,
      x: 1410,
      ph: 0.3,
      k: 1,
      paint: ['#3a6e69', '#234541', '#deb962'],
      mane: '#b4482f',
      cloth: ['#dcd7c2', '#b3b5a0', '#2e4e49'],
      sash: '#2c6c64',
      flag: '#2c6c64',
      bannerChar: '勇',
    },
    {
      id: 1,
      y: 722,
      s: 0.67,
      v: 72,
      x: 925,
      ph: 0.0,
      k: 1,
      paint: ['#ad7d2a', '#6b4616', '#f4da8d'],
      mane: '#5b7a4d',
      cloth: ['#485f88', '#344668', '#803a22'],
      sash: '#e4ba52',
      flag: '#c98d22',
      bannerChar: '胜',
    },
    {
      id: 2,
      y: 806,
      s: 0.96,
      v: 98,
      x: 1520,
      ph: 0.55,
      k: 1,
      paint: ['#a43222', '#5b150d', '#e8bb58'],
      mane: '#386a62',
      cloth: ['#b8412c', '#882e1d', '#2b495b'],
      sash: '#f2dea6',
      flag: '#b82519',
      bannerChar: '龙',
    },
  ]
}

export interface RowingPose {
  lean: number
  spineCurve: number
  shoulderTwist: number
  tx: number
  ty: number
  bx: number
  by: number
  headBob: number
  exertion: number
}

/**
 * True 4-phase biomechanical dragon-boat stroke:
 * 1) Catch (0.00..0.11): deep forward reach, blade enters vertically
 * 2) Power Drive (0.11..0.46): hips & torso uncoil smoothly, strong water pull, slight shoulder rotation
 * 3) Exit & Feather (0.46..0.58): crisp wrist lift cleanly clearing the surface
 * 4) Fluid Recovery (0.58..1.00): smooth relaxed elliptical forward swing with natural breathing
 */
export function rowingPose(phase: number, sprintFactor: number): RowingPose {
  const p = phase - floor(phase)
  const sp = clamp(sprintFactor)
  const maxLean = lerp(0.54, 0.64, sp)
  const minLean = lerp(-0.10, -0.18, sp)

  if (p < 0.11) {
    // Phase 1: Catch (quick vertical plunge into water!)
    const q = ease(p / 0.11)
    return {
      lean: lerp(maxLean - 0.04, maxLean, q),
      spineCurve: lerp(2.2, 3.0, q),
      shoulderTwist: lerp(1.5, 3.2, q),
      tx: lerp(-42, -45, q),
      ty: lerp(-44, -40, q),
      bx: lerp(-65, -63, q),
      by: lerp(-2, 15, q),
      headBob: -1.8 * q,
      exertion: 0.75 + 0.25 * q,
    }
  }
  if (p < 0.46) {
    // Phase 2: Power Drive (uncoil torso & pull blade powerfully through river!)
    const q = ease((p - 0.11) / 0.35)
    return {
      lean: lerp(maxLean, minLean, q),
      spineCurve: lerp(3.0, -0.6, q),
      shoulderTwist: lerp(3.2, -2.4, q),
      tx: lerp(-45, -18, q),
      ty: lerp(-40, -35, q) - sin(q * PI) * 2.5,
      bx: lerp(-63, 2, q),
      by: 15 - sin(q * PI) * 2.0,
      headBob: lerp(-1.8, 1.8, q),
      exertion: 1.0,
    }
  }
  if (p < 0.58) {
    // Phase 3: Crisp Exit & Wrist Feather
    const q = ease((p - 0.46) / 0.12)
    return {
      lean: lerp(minLean, minLean + 0.08, q),
      spineCurve: lerp(-0.6, 0.2, q),
      shoulderTwist: lerp(-2.4, -1.6, q),
      tx: lerp(-18, -22, q),
      ty: lerp(-35, -42, q),
      bx: lerp(2, -8, q),
      by: lerp(15, -12, q),
      headBob: lerp(1.8, 0.8, q),
      exertion: 0.35,
    }
  }
  // Phase 4: Fluid Elliptical Recovery
  const q = (p - 0.58) / 0.42
  const e = ease(q)
  return {
    lean: lerp(minLean + 0.08, maxLean - 0.04, e),
    spineCurve: lerp(0.2, 2.2, e),
    shoulderTwist: lerp(-1.6, 1.5, e),
    tx: lerp(-22, -42, e),
    ty: lerp(-42, -44, e) - sin(q * PI) * 4.5,
    bx: lerp(-8, -65, e),
    by: lerp(-12, -2, e) - sin(q * PI) * 16,
    headBob: lerp(0.8, -1.8, e) - sin(q * PI) * 1.0,
    exertion: 0.1,
  }
}

export function drawFlag(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  c: string,
  t: number,
  s = 1,
  char?: string
): void {
  line(g, '#4a3524', 2.2 * Math.max(0.7, s), x, y, x, y - h)
  oval(g, '#d8ad4c', x, y - h - 2.2 * s, 2.6 * s)
  g.beginPath()
  const L = 34 * s
  const B = 20 * s
  const n = 10
  g.moveTo(x, y - h)
  for (let i = 1; i <= n; i++) {
    const u = i / n
    g.lineTo(x + L * u, y - h + B * 0.46 * u + sin(u * 6.2 - t * 9.5) * 3.8 * u)
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n
    g.lineTo(x + L * u, y - h + B - B * 0.46 * u + sin(u * 6.2 - t * 9.5) * 3.8 * u)
  }
  g.closePath()
  g.fillStyle = c
  g.fill()
  g.strokeStyle = '#d9b152'
  g.lineWidth = 0.9
  g.stroke()

  if (char && s >= 0.8) {
    g.save()
    g.fillStyle = '#f6e7bd'
    g.font = `400 ${Math.round(12 * s)}px "Ma Shan Zheng","KaiTi","STKaiti",serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(char, x + L * 0.36, y - h + B * 0.5 + sin(2.2 - t * 9.5) * 1.4)
    g.restore()
  }
}

// Pre-baked glowing radial lantern halo sprite (avoids allocating createRadialGradient every frame!)
let lanternHaloSprite: HTMLCanvasElement | null = null
export function getLanternHaloSprite(): HTMLCanvasElement {
  if (lanternHaloSprite) return lanternHaloSprite
  const [c, g] = mkCanvas(96, 96, 1)
  const gr = g.createRadialGradient(48, 48, 2, 48, 48, 46)
  gr.addColorStop(0, 'rgba(255, 220, 120, 0.9)')
  gr.addColorStop(0.45, 'rgba(244, 130, 44, 0.36)')
  gr.addColorStop(1, 'rgba(244, 130, 44, 0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 96, 96)
  lanternHaloSprite = c
  return c
}

// Pre-baked painted dragon boat hulls (eliminates 684 scale strokes + 6 clip() + 6 gradients EVERY frame!)
const hullCache = new Map<number, { c: HTMLCanvasElement; x: number; y: number; w: number; h: number }>()

function getHullSprite(b: BoatLane): { c: HTMLCanvasElement; x: number; y: number; w: number; h: number } {
  const cached = hullCache.get(b.id)
  if (cached) return cached
  const x = -270
  const y = -68
  const w = 568
  const h = 90
  const k = b.s >= 0.8 ? 1.5 : 1.0
  const [c, g] = mkCanvas(w, h, k)
  g.translate(-x, -y)
  const [red, deep, gold] = b.paint
  g.beginPath()
  g.moveTo(-254, -40)
  g.bezierCurveTo(-222, -16, -120, -18, 0, -18)
  g.bezierCurveTo(120, -18, 222, -18, 288, -62)
  g.bezierCurveTo(268, -6, 214, 14, 110, 14)
  g.lineTo(-150, 14)
  g.bezierCurveTo(-216, 12, -250, -4, -262, -34)
  g.closePath()
  const gr = g.createLinearGradient(0, -40, 0, 12)
  gr.addColorStop(0, red)
  gr.addColorStop(0.62, red)
  gr.addColorStop(1, deep)
  g.fillStyle = gr
  g.fill()
  g.strokeStyle = INK
  g.lineWidth = 1.25
  g.stroke()

  g.save()
  g.clip()
  g.strokeStyle = gold
  g.lineWidth = 1.15
  g.globalAlpha = 0.66
  g.beginPath()
  for (let r = 0; r < 3; r++) {
    for (let px = -250 + (r % 2) * 7; px < 270; px += 14) {
      const lift = px > 140 ? -32 * ((px - 140) / 130) ** 2 : px < -190 ? -16 * ((-190 - px) / 70) ** 2 : 0
      const py = -10 + r * 7 + lift
      g.moveTo(px + 7 * cos(0.1), py + 7 * sin(0.1))
      g.arc(px, py, 7, 0.1, PI - 0.1)
    }
  }
  g.stroke()
  g.globalAlpha = 1
  g.restore()

  line(g, gold, 3.0, -250, -38, -222, -15, -120, -17, 0, -17)
  line(g, gold, 3.0, 0, -17, 120, -17, 222, -17, 286, -60)

  const entry = { c, x, y, w, h }
  hullCache.set(b.id, entry)
  return entry
}

function drawBoatLantern(g: CanvasRenderingContext2D, x: number, y: number, t: number, glowAmt: number, phase: number, simple = false): void {
  const sw = sin(t * 2.4 + phase) * 0.14
  g.save()
  g.translate(x, y)
  line(g, '#523420', 1.6, 12, 4, 4, -2, 0, 2)
  g.rotate(sw)
  line(g, '#4a3022', 1.2, 0, 2, 0, 11)
  if (glowAmt > 0.04) {
    const prevA = g.globalAlpha
    g.globalAlpha = prevA * glowAmt * 0.9
    g.drawImage(getLanternHaloSprite(), -40, 19 - 40, 80, 80)
    g.globalAlpha = prevA
  }
  oval(g, glowAmt > 0.25 ? '#ec5824' : '#b82e1e', 0, 19, 7.2, 8.8)
  if (!simple) {
    if (glowAmt > 0.12) {
      g.globalAlpha = 0.88 * glowAmt
      oval(g, '#ffd974', 0, 19, 4.4, 5.8)
      g.globalAlpha = 1
    }
    g.fillStyle = '#d8a846'
    g.fillRect(-4.2, 10.2, 8.4, 2.3)
    g.fillRect(-4.2, 26.5, 8.4, 2.3)
    line(g, '#c83b26', 1.3, 0, 28.8, -sw * 12, 38)
  }
  g.restore()
}

function drawDragonHeadAndTail(g: CanvasRenderingContext2D, b: BoatLane, t: number, sprint01: number): void {
  const [red, deep, gold] = b.paint
  const wag = sin(t * 2.4 + b.id) * 3.2
  const roarJaw = sprint01 * 0.16 + sin(t * 4.2 + b.id) * 0.04

  // Carved sweeping dragon tail at stern
  for (const [a, l] of [
    [-1.92, 42],
    [-1.46, 54],
    [-1.0, 48],
    [-0.54, 38],
  ]) {
    const x = 292
    const y = -88
    const q = a + sin(t * 3.2 + a * 2) * 0.07
    shape(
      g,
      a < -1.2 ? gold : deep,
      [
        x - 5,
        y + 6,
        x + cos(q - 0.25) * l * 0.6,
        y + sin(q - 0.25) * l * 0.6,
        x + cos(q) * l,
        y + sin(q) * l,
        x + cos(q + 0.3) * l * 0.5,
        y + sin(q + 0.3) * l * 0.5,
        x + 6,
        y + 6,
      ],
      INK,
      0.85
    )
  }
  shape(g, red, [236, -26, 284, -34, 289, -92, 300, -84, 297, -60, 290, -14, 236, -2], INK, 1)

  // Flowing layered imperial mane behind dragon neck
  for (let i = 0; i < 8; i++) {
    const u = i / 7
    const x = lerp(-272, -238, u)
    const y = lerp(-114, -36, u)
    const l = lerp(44, 22, u)
    const q = -0.55 + u * 0.52 + sin(t * (4.2 + sprint01 * 3) - u * 3.2) * (0.14 + sprint01 * 0.07)
    shape(
      g,
      i % 2 ? gold : b.mane,
      [
        x - 6,
        y - 3,
        x + cos(q - 0.35) * l * 0.6,
        y + sin(q - 0.35) * l * 0.6,
        x + cos(q) * l,
        y + sin(q) * l,
        x + cos(q + 0.45) * l * 0.5,
        y + sin(q + 0.45) * l * 0.5,
        x - 3,
        y + 10,
      ],
      INK,
      0.75
    )
  }
  shape(g, red, [-212, -4, -262, -22, -276, -62, -282, -88, -303, -100, -272, -118, -256, -88, -250, -46, -206, -26], INK, 1)
  for (let i = 0; i < 6; i++) {
    const u = i / 5
    line(g, gold, 1.7, lerp(-288, -240, u), lerp(-84, -16, u), lerp(-280, -234, u), lerp(-80, -22, u), lerp(-272, -228, u), lerp(-86, -30, u))
  }

  // Sculpted Dragon Head with snapping articulated lower jaw & streaming whiskers!
  g.save()
  g.translate(-284, -102)
  g.rotate(wag * 0.008)
  for (const [dx, k] of [
    [8, 0.8],
    [0, 1],
  ]) {
    line(g, k < 1 ? '#a88647' : gold, 3.8 * k, dx + 2, -14, dx + 14, -34, dx + 35, -43)
    line(g, k < 1 ? '#a88647' : gold, 2.7 * k, dx + 13, -29, dx + 14, -43, dx + 23, -52)
  }

  // Articulated lower jaw opens wider during Sprint roar!
  g.save()
  g.rotate(-roarJaw)
  shape(g, deep, [-2, 12, -20, 20, -42, 17, -46, 13, -44, 8, -26, 9, -6, 0], INK, 1)
  shape(g, '#cf412c', [-6, 8, -24, 13, -41, 8, -26, 6, -8, 3])
  shape(g, '#f5ecd5', [-40, 12, -38, 4, -35, 12.5])
  for (let i = 0; i < 4; i++) line(g, b.mane, 2.2, -34 + i * 8, 17, -30 + i * 8, 27 + sin(t * 4.5 + i) * 2.5, -20 + i * 8, 34 + sin(t * 4.5 + i) * 3.5)
  g.restore()

  // Upper snout, fangs, fiery gilded brow & luminous pearl eye
  shape(g, red, [14, -10, 4, -24, -14, -18, -26, -12, -38, -17, -50, -17, -54, -6, -48, 1, -30, 2, -14, 5, -4, 12, 12, 14, 16, 0, 14, -10], INK, 1.1)
  for (let i = 0; i < 5; i++) shape(g, '#f5ecd5', [-46 + i * 8, 1, -44 + i * 8, 8.5, -42 + i * 8, 1.5])
  oval(g, gold, -47, -14, 5.6, 4.1)
  oval(g, INK, -48.5, -13, 1.6, 1.3)
  oval(g, '#fdf7e6', -15, -13, 6.2, 5.5)
  oval(g, INK, -17, -13, 2.8, 3.1)
  oval(g, '#ffffff', -18.2, -14.4, 1.0)
  shape(g, gold, [-26, -18, -16, -27, -2, -18, -14, -20.5, -26, -18], INK, 0.75)
  shape(g, gold, [0, 2, 10, -6, 22, -4, 12, 0, 20, 6, 10, 6, 14, 14, 4, 10, 0, 2], INK, 0.75)

  // Streaming golden dragon whiskers
  for (const s of [0, 1]) {
    const w = sin(t * (3.6 + sprint01 * 2.5) + s) * (7.5 + sprint01 * 4)
    line(g, gold, 1.8, -50, -4 + s * 3, -69, -2 + w * 0.4, -64, 22 + w, -82 + s * 10, 31 + w * 1.35)
  }
  g.restore()
}

function drawHull(g: CanvasRenderingContext2D, b: BoatLane): void {
  const sp = getHullSprite(b)
  g.drawImage(sp.c, sp.x, sp.y, sp.w, sp.h)
}

function drawRowerBody(
  g: CanvasRenderingContext2D,
  x: number,
  s: RowingPose,
  b: BoatLane,
  i: number,
  far: boolean,
  t: number,
  sprint01: number,
  simple = false
): [number, number] {
  const hy = -19
  const sx = x - sin(s.lean) * 28.5 + (far ? s.shoulderTwist * 0.45 : -s.shoulderTwist * 0.45)
  const sy = hy - cos(s.lean) * 27.5 + s.spineCurve * 0.35
  const c = far ? b.cloth[1] : b.cloth[0]
  const lowDetail = simple || b.s < 0.55
  drawTorso(g, x, hy, sx, sy, 7.8, c, b.sash, b.paint[2], lowDetail)
  if (!lowDetail) line(g, SKIN_SHADE, 4.8, sx, sy, sx - 2, sy - 8.5)
  const mood = sprint01 > 0.35 && s.exertion > 0.65 ? 'chant' : sprint01 > 0.25 ? 'smile' : 'calm'
  drawHead(g, sx - sin(s.lean) * 6.5 - 2, sy - 15 + s.headBob, 8.1, -1, s.lean * -0.22, b.sash, {
    bun: i % 3 !== 1,
    t,
    blinkSeed: b.id * 11 + i * 1.37 + (far ? 4.2 : 0),
    mood,
    ribbonTail: lowDetail ? 0 : far ? 8 : 13 + sprint01 * 5,
    windBoost: 1 + sprint01 * 1.3,
    simple: lowDetail,
  })
  return [sx, sy]
}

function drawRowerPaddleAndArms(
  g: CanvasRenderingContext2D,
  x: number,
  s: RowingPose,
  b: BoatLane,
  sh: [number, number],
  far: boolean,
  simple = false
): void {
  const tx = x + s.tx
  const ty = s.ty
  const a = atan2(s.by - ty, x + s.bx - tx)
  const ca = cos(a)
  const sa = sin(a)
  const L = 58
  const ex = tx + ca * L
  const ey = ty + sa * L
  const lx = tx + ca * 21.5
  const ly = ty + sa * 21.5
  const c = far ? b.cloth[1] : b.cloth[0]
  const lowDetail = simple || b.s < 0.55

  // Analytical waterline clip at y = 3 (eliminates 96 expensive Canvas2D g.clip() calls per frame!)
  const waterY = 3
  const shaftEndX = ex - ca * 18
  const shaftEndY = ey - sa * 18
  if (shaftEndY <= waterY) {
    if (!lowDetail) line(g, INK, 3.7, tx, ty, shaftEndX, shaftEndY)
    line(g, '#be9155', 2.4, tx, ty, shaftEndX, shaftEndY)
  } else if (ty < waterY) {
    const f = (waterY - ty) / (shaftEndY - ty)
    const wx = tx + (shaftEndX - tx) * f
    if (!lowDetail) line(g, INK, 3.7, tx, ty, wx, waterY)
    line(g, '#be9155', 2.4, tx, ty, wx, waterY)
  }

  if (ey <= waterY + 2) {
    g.save()
    g.translate(ex, ey)
    g.rotate(a)
    shape(g, '#cb9f60', [-20, -1.6, -13, -5.2, -2, -4.8, 3.2, 0, -2, 4.8, -13, 5.2, -20, 1.6], lowDetail ? undefined : INK, 0.85)
    if (!lowDetail) line(g, b.paint[2], 1.7, -10.5, -3.8, -10.5, 3.8)
    g.restore()
  } else if (!lowDetail) {
    // Faint submerged paddle blade visible through clear water (no clip needed!)
    const prevA = g.globalAlpha
    g.globalAlpha = prevA * 0.16
    line(g, '#be9155', 2.4, tx, ty, shaftEndX, shaftEndY)
    g.save()
    g.translate(ex, ey)
    g.rotate(a)
    shape(g, '#cb9f60', [-20, -1.6, -13, -5.2, -2, -4.8, 3.2, 0, -2, 4.8, -13, 5.2, -20, 1.6])
    g.restore()
    g.globalAlpha = prevA
  }

  // Articulated top & bottom arms gripping the wooden paddle shaft!
  limb2(g, sh[0], sh[1] + 1, tx, ty, 14.5, 15.5, -1, 5.1, c, SKIN, b.paint[2], lowDetail)
  if (!lowDetail) oval(g, SKIN_SHADE, tx, ty, 2.7)
  limb2(g, sh[0] + 2, sh[1] + 3, lx, ly, 15.5, 16.5, -1, 5.1, c, SKIN, b.paint[2], lowDetail)
  if (!lowDetail) oval(g, SKIN_SHADE, lx, ly, 2.8)
}

function drawDrummer(g: CanvasRenderingContext2D, b: BoatLane, beat: number, t: number, sprint01: number): void {
  const x = -196
  // Double-time energetic cadence with crisp anticipation wind-up & strike recoil!
  const strike = (k: number) => {
    const u = (beat - k + 1) % 1
    if (u < 0.12) return 1 - ease(u / 0.12) // Whip snap down onto drumhead!
    if (u < 0.44) return ease((u - 0.12) / 0.32) // Rebound & dramatic high wind-up!
    return 1 - ease((u - 0.44) / 0.56) * 0.25
  }
  const lLift = strike(0)
  const rLift = strike(0.5)
  const impact = Math.exp(-((beat % 0.5) * 16))

  // Leaning enthusiastically forward on every drum strike
  const leanX = 3.5 + impact * 2.4 + sprint01 * 2.0
  drawTorso(g, x, -22, x + leanX, -55, 8.8, b.cloth[2], b.sash, b.paint[2])

  // Lacquered crimson-and-gold imperial dragon war drum with brass rivets & tassels
  const drumBounce = impact * 1.4
  oval(g, '#7e2116', x + 31, -24 + drumBounce * 0.4, 14, 14.5)
  g.fillStyle = '#922a1b'
  g.fillRect(x + 17, -38 + drumBounce * 0.4, 28, 18)
  oval(g, '#f2e5c6', x + 31, -38 + drumBounce, 14, 5.0)
  g.strokeStyle = INK
  g.lineWidth = 1.0
  g.beginPath()
  g.ellipse(x + 31, -38 + drumBounce, 14, 5.0, 0, 0, TAU)
  g.stroke()
  // Brass drumhead studs
  for (let s = -2; s <= 2; s++) oval(g, b.paint[2], x + 31 + s * 5.2, -33.5 + drumBounce * 0.4, 1.1)

  // Expanding calligraphy ink rhythm ring above drumhead on every impact!
  if (impact > 0.12) {
    g.globalAlpha = impact * 0.55
    g.strokeStyle = sprint01 > 0.3 ? '#f4d378' : '#f6f0dc'
    g.lineWidth = 1.4
    g.beginPath()
    g.ellipse(x + 31, -41 - (1 - impact) * 14, 10 + (1 - impact) * 20, 3.5 + (1 - impact) * 5.5, 0, 0, TAU)
    g.stroke()
    g.globalAlpha = 1
  }

  // Expressive drummer head chanting & nodding to the beat!
  drawHead(g, x + leanX + 2.5, -67 + impact * 1.5, 8.2, 1, 0.08 * impact + sprint01 * 0.06, b.sash, {
    t,
    blinkSeed: b.id * 7 + 1.5,
    mood: sprint01 > 0.25 || impact > 0.4 ? 'chant' : 'smile',
    ribbonTail: 15 + sprint01 * 6,
    windBoost: 1.2 + sprint01 * 1.4,
  })

  // Articulated double drumsticks with snapping wrist rotation!
  for (const [q, ox] of [
    [rLift, 5],
    [lLift, -2],
  ]) {
    const hx = x + 19 + ox * 0.4
    const hy = -47 - q * 22
    limb2(g, x + leanX + 1, -54, hx, hy, 13.5, 13.5, 1, 5.1, b.cloth[2], SKIN, b.paint[2])
    oval(g, SKIN, hx, hy, 2.3)
    const tipX = hx + 11
    const tipY = lerp(-39, -74, q)
    line(g, '#6a4626', 2.3, hx, hy, tipX, tipY)
    oval(g, '#d8aa4e', tipX, tipY, 2.2)
  }
}

function drawSteersman(g: CanvasRenderingContext2D, b: BoatLane, t: number, surge: number, sprint01: number): void {
  const sw = sin(t * 1.85 + b.id) * 4.5 - surge * 2.2
  const x = 222
  const kneeDip = abs(sw) * 0.35

  // Wide athletic stance with bent knees balancing the stern
  limb2(g, x - 3, -38 + kneeDip, x - 10, -20, 11, 11, -1, 5.6, '#3b332b', '#3b332b')
  limb2(g, x + 5, -38 + kneeDip, x + 11, -20, 11, 11, -1, 5.6, '#3b332b', '#3b332b')

  // Flowing sash ribbon + layered steersman tunic
  ribbon(g, x + 6, -37 + kneeDip, 1, 18 + sprint01 * 6, 2.4, b.sash, t, b.id * 4.1, 1.1 + sprint01)
  const sx = x - 3 + sw * 0.45
  const sy = -69 + kneeDip
  drawTorso(g, x, -38 + kneeDip, sx, sy, 8.4, b.cloth[2], b.sash, b.paint[2])

  drawHead(g, sx - 1, sy - 12, 8.0, -1, -sw * 0.015, b.sash, {
    t,
    blinkSeed: b.id * 5 + 3.1,
    mood: sprint01 > 0.3 ? 'chant' : 'calm',
    ribbonTail: 14 + sprint01 * 5,
    windBoost: 1.1 + sprint01,
  })

  // Long carved sweep steering oar braced cleanly by both articulated hands
  const oarHandleX = x - 12 + sw
  const oarHandleY = -58 + kneeDip
  line(g, INK, 4.4, oarHandleX, oarHandleY, x + 114, 7 + sw * 0.45)
  line(g, '#b18248', 2.9, oarHandleX, oarHandleY, x + 114, 7 + sw * 0.45)
  limb2(g, sx, sy + 2, oarHandleX + 5, oarHandleY + 3, 13.5, 13.5, 1, 5.0, b.cloth[2], SKIN, b.paint[2])
  limb2(g, sx + 3, sy + 3, x + 15 + sw * 0.8, -45 + kneeDip, 14.5, 14.5, -1, 5.0, b.cloth[2], SKIN, b.paint[2])
}

export function drawDragonBoat(
  g: CanvasRenderingContext2D,
  b: BoatLane,
  t: number,
  sprint01: number,
  lanternGlow: number,
  isReflection = false
): void {
  const beat = b.ph - floor(b.ph)
  const surge = sin(b.ph * TAU - 0.6)

  g.save()
  g.translate(b.x + surge * (3.4 + sprint01 * 1.6) * b.s, b.y + sin(t * 1.35 + b.id * 2) * 1.65 * b.s)
  g.scale(b.s, b.s)
  g.rotate(sin(t * 1.1 + b.id) * 0.006 - surge * 0.0048)

  // Dragon head & carved tail
  drawDragonHeadAndTail(g, b, t, sprint01)

  // Far-side crew (skip in blurred reflection pass for 2x reflection speed!)
  if (!isReflection) {
    SEATS.forEach((x, i) => {
      const s = rowingPose(b.ph - i * 0.018 + 0.01, sprint01)
      const X = x + 9
      g.save()
      g.translate(0, -6)
      const sh = drawRowerBody(g, X, s, b, i + 1, true, t, sprint01, false)
      drawRowerPaddleAndArms(g, X, s, b, sh, true, false)
      g.restore()
    })
  }

  // Bow drummer
  drawDrummer(g, b, beat, t, sprint01)

  // Cache near-side poses once (avoids computing rowingPose twice per rower!)
  const poses = SEATS.map((_, i) => rowingPose(b.ph - i * 0.018, sprint01))
  const shs = SEATS.map((x, i) => drawRowerBody(g, x, poses[i], b, i, false, t, sprint01, isReflection))

  // Stern steersman
  drawSteersman(g, b, t, surge, sprint01)

  // Calligraphy silk festival banners & glowing festival bow/stern lanterns!
  drawFlag(g, -222, -34, 74, b.flag, t, 1, isReflection ? undefined : b.bannerChar)
  drawFlag(g, 196, -24, 86, b.flag, t + 1.3, 1.05, isReflection ? undefined : b.bannerChar)
  if (lanternGlow > 0.03) {
    drawBoatLantern(g, -234, -84, t, lanternGlow, b.id * 1.7, isReflection)
    drawBoatLantern(g, 184, -84, t, lanternGlow, b.id * 2.3 + 1.1, isReflection)
  }

  // Pre-baked gilded-scale hull sprite (1 drawImage instead of 115 paths + clip!)
  drawHull(g, b)

  // Near-side paddles & arms layered cleanly over the gilded gunwale!
  SEATS.forEach((x, i) => drawRowerPaddleAndArms(g, x, poses[i], b, shs[i], false, isReflection))

  g.restore()
}

export function drawBoatWake(g: CanvasRenderingContext2D, b: BoatLane, t: number, sprint01: number): void {
  const s = b.s
  const x0 = b.x - 236 * s
  const x1 = b.x + 260 * s
  const boost = 1 + sprint01 * 0.45

  // Zero-allocation wake strokes (eliminates 45 createLinearGradient heap objects every frame!)
  g.save()
  g.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const u = i / 6
    const y = b.y + (3 + u * 24) * s
    const len = (280 + 220 * sin(i * 2.1 + 1) ** 2) * s * boost
    const sx = x0 + u * 210 * s + sin(t * 2 + i * 1.7) * 8 * s
    const c = i % 3 === 2 ? '64,78,70' : '250,248,236'
    const baseA = 0.36 - u * 0.22
    const mx = sx + len * 0.55
    const my = y + (3.5 + sin(t * 3 + i) * 2.2) * s
    const ex = sx + len * 1.35
    const ey = y + (4.5 + u * 10) * s
    line(g, `rgba(${c},${baseA.toFixed(2)})`, (2.0 - u * 0.9) * s + 0.4, sx, y, mx, my, ex, ey)
  }
  for (let i = 0; i < 4; i++) {
    const y = b.y + (i * 5.2 - 4) * s
    const al = (0.36 - i * 0.05).toFixed(2)
    line(
      g,
      `rgba(250,248,236,${al})`,
      1.7 * s,
      x1 - 50 * s,
      y,
      x1 + 110 * s,
      y + sin(t * 4 + i) * 3.5 * s,
      x1 + 230 * s * boost,
      y + (i - 1.5) * 6 * s,
      x1 + 330 * s * boost,
      y + (i - 1.5) * 9 * s
    )
  }
  // Crisp foaming bow wave
  for (let i = 0; i < 3; i++) {
    line(
      g,
      `rgba(252,250,240,${(0.76 - i * 0.2).toFixed(2)})`,
      (2.6 - i * 0.6) * s * (1 + sprint01 * 0.25),
      x0 - (6 - i * 5) * s,
      b.y + (1 + i * 3) * s,
      x0 + 20 * s,
      b.y + (-4 + i * 4 + sin(t * 9 + i) * 1.6) * s,
      x0 + (68 + i * 18) * s,
      b.y + (3 + i * 4) * s
    )
  }
  g.restore()
}
