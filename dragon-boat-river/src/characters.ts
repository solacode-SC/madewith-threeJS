import {
  HAIR,
  INK,
  INK_SOFT,
  PI,
  SKIN,
  SKIN_BLUSH,
  SKIN_SHADE,
  TAU,
  abs,
  atan2,
  clamp,
  cos,
  ease,
  floor,
  hypot,
  lerp,
  line,
  max,
  min,
  oval,
  ribbon,
  shape,
  sin,
  sqrt,
} from './math'

/* ---------- Analytical 2-Bone IK & Tapered Ink-Wash Limbs ---------- */
export function joint(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  l1: number,
  l2: number,
  bend: number
): [number, number, number, number] {
  let dx = bx - ax
  let dy = by - ay
  let d = hypot(dx, dy) || 1
  const m = (l1 + l2) * 0.992
  if (d > m) {
    bx = ax + (dx / d) * m
    by = ay + (dy / d) * m
    dx = bx - ax
    dy = by - ay
    d = m
  }
  const minD = abs(l1 - l2) + 0.5
  if (d < minD) {
    bx = ax + (dx / d) * minD
    by = ay + (dy / d) * minD
    dx = bx - ax
    dy = by - ay
    d = minD
  }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = sqrt(max(0, l1 * l1 - a * a)) * bend
  return [ax + (dx / d) * a - (dy / d) * h, ay + (dy / d) * a + (dx / d) * h, bx, by]
}

export function limb2(
  g: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  l1: number,
  l2: number,
  bend: number,
  w: number,
  c1: string,
  c2: string,
  cuff?: string,
  simple = false
): [number, number, number, number] {
  const [ex, ey, hx, hy] = joint(ax, ay, bx, by, l1, l2, bend)
  if (simple) {
    line(g, c1, w, ax, ay, ex, ey)
    line(g, c2, w * 0.78, ex, ey, hx, hy)
    return [hx, hy, ex, ey]
  }
  // Soft ink outline for upper and lower segments
  line(g, INK, w + 1.4, ax, ay, ex, ey)
  line(g, INK, w * 0.78 + 1.3, ex, ey, hx, hy)
  line(g, c1, w, ax, ay, ex, ey)
  const prevA = g.globalAlpha
  g.globalAlpha = prevA * 0.22
  line(g, '#fff9ea', w * 0.28, ax, ay - 0.6, ex, ey - 0.6)
  g.globalAlpha = prevA
  line(g, c2, w * 0.78, ex, ey, hx, hy)
  if (cuff) {
    const ang = atan2(hy - ey, hx - ex)
    const cx = lerp(ex, hx, 0.22)
    const cy = lerp(ey, hy, 0.22)
    const nx = -sin(ang) * (w * 0.48)
    const ny = cos(ang) * (w * 0.48)
    line(g, cuff, 1.8, cx - nx, cy - ny, cx + nx, cy + ny)
  }
  return [hx, hy, ex, ey]
}

export interface HeadOptions {
  bun?: boolean
  look?: number
  t?: number
  blinkSeed?: number
  mood?: 'calm' | 'smile' | 'chant' | 'cheer'
  ribbonTail?: number
  hairpin?: boolean
  windBoost?: number
  simple?: boolean
}

/** Expressive Song-dynasty scroll portrait head with blinking almond eyes, blush, hair bun & fluttering headband */
export function drawHead(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  dir: number,
  tilt: number,
  band: string | null,
  opt: HeadOptions = {}
): void {
  const { bun = true, look = 0, t = 0, blinkSeed = 0, mood = 'calm', ribbonTail = 0, hairpin = false, windBoost = 1, simple = false } = opt

  // Fast silhouette path for blurred reflections & distant rowers (cuts ~14 micro-calls per head!)
  if (simple) {
    oval(g, SKIN, x, y, r * 0.88, r * 0.94)
    oval(g, HAIR, x - dir * r * 0.14, y - r * 0.28, r * 0.92, r * 0.72)
    if (bun) oval(g, HAIR, x - dir * r * 0.34, y - r * 1.14, r * 0.4, r * 0.34)
    if (band) line(g, band, r * 0.28, x - r * 0.85, y - r * 0.32, x + r * 0.85, y - r * 0.42)
    return
  }

  // Natural periodic blink (~every 3.8–5.2s)
  const bCycle = (t * 0.24 + blinkSeed * 1.73) % 1
  const blink = bCycle > 0.945 && bCycle < 0.985 ? 1 : 0

  g.save()
  g.translate(x, y)
  g.rotate(tilt)
  g.scale(dir, 1)

  // Fluttering silk headband tails trailing behind the head
  if (band && ribbonTail > 0) {
    ribbon(g, -r * 0.88, -r * 0.28, -1, ribbonTail, r * 0.26, band, t, blinkSeed * 5, windBoost)
    ribbon(g, -r * 0.86, -r * 0.16, -1, ribbonTail * 0.78, r * 0.2, band, t, blinkSeed * 5 + 1.1, windBoost)
  }

  // Soft neck shadow & refined Song-dynasty portrait silhouette (faces +x)
  oval(g, SKIN_SHADE, -r * 0.05, r * 0.08, r * 0.88, r * 0.96)
  oval(g, SKIN, 0, 0, r * 0.86, r * 0.94)
  // Gentle classical nose bridge & soft rounded chin
  shape(g, SKIN, [r * 0.72, -r * 0.14, r * 0.96, r * 0.06, r * 0.96, r * 0.18, r * 0.84, r * 0.34, r * 0.62, r * 0.48])
  // Warm mineral cheek blush
  oval(g, SKIN_BLUSH, r * 0.34, r * 0.22, r * 0.24, r * 0.14)

  // Layered ink hair dome + flowing side lock
  g.fillStyle = HAIR
  g.beginPath()
  g.arc(-r * 0.08, -r * 0.08, r * 1.04, PI * 0.62, PI * 1.76)
  g.quadraticCurveTo(r * 0.14, -r * 0.44, -r * 0.18, -r * 0.08)
  g.quadraticCurveTo(-r * 0.12, r * 0.34, -r * 0.42, r * 0.86)
  g.fill()
  // Soft sheen on ink hair
  g.globalAlpha = 0.22
  oval(g, '#6a655e', -r * 0.32, -r * 0.56, r * 0.32, r * 0.14, -0.45)
  g.globalAlpha = 1

  // Traditional Song-dynasty topknot (ji) + optional jade/gold hairpin
  if (bun) {
    oval(g, HAIR, -r * 0.34, -r * 1.18, r * 0.42, r * 0.36)
    if (band) line(g, band, r * 0.14, -r * 0.64, -r * 0.95, -r * 0.06, -r * 0.96)
    if (hairpin) {
      line(g, '#dfb654', r * 0.16, -r * 0.92, -r * 1.24, r * 0.22, -r * 1.06)
      oval(g, '#b83224', -r * 0.95, -r * 1.25, r * 0.18)
    }
  }

  // Cloth headband wrap
  if (band) {
    line(g, INK_SOFT, r * 0.34, -r * 0.94, -r * 0.28, 0, -r * 0.62, r * 0.78, -r * 0.48)
    line(g, band, r * 0.26, -r * 0.94, -r * 0.28, 0, -r * 0.62, r * 0.78, -r * 0.48)
  }

  // Expressive curved ink eyebrow + blinking eye with crisp spark highlight
  const browLift = mood === 'cheer' ? -r * 0.12 : mood === 'chant' ? r * 0.06 : 0
  const browTilt = mood === 'chant' ? 0.16 : mood === 'cheer' ? -0.1 : 0
  line(
    g,
    INK,
    max(0.8, r * 0.11),
    r * 0.26,
    -r * 0.32 + browLift - browTilt * r * 0.4,
    r * 0.5,
    -r * 0.39 + browLift,
    r * 0.74,
    -r * 0.29 + browLift + browTilt * r * 0.5
  )

  const ex = r * 0.49 + clamp(look, -0.35, 0.35) * r * 0.35
  const ey = -r * 0.05
  if (blink > 0.5) {
    line(g, INK, max(0.9, r * 0.11), ex - r * 0.14, ey + r * 0.02, ex, ey + r * 0.07, ex + r * 0.14, ey + r * 0.01)
  } else {
    oval(g, '#f8f5ec', ex, ey, r * 0.16, r * 0.13)
    oval(g, INK, ex + r * 0.03, ey, r * 0.11, r * 0.13)
    oval(g, '#ffffff', ex + r * 0.06, ey - r * 0.04, r * 0.04)
  }

  // Mouth expression: serene line, joyful smile, or energetic sprint chant!
  if (mood === 'chant') {
    oval(g, '#7c2b22', r * 0.64, r * 0.46, r * 0.14, r * 0.16)
  } else if (mood === 'cheer' || mood === 'smile') {
    line(g, '#8d3c30', max(0.9, r * 0.12), r * 0.48, r * 0.45, r * 0.64, r * 0.56, r * 0.8, r * 0.42)
  } else {
    line(g, '#8d4a3a', max(0.85, r * 0.11), r * 0.5, r * 0.48, r * 0.76, r * 0.45)
  }

  g.restore()
}

/** Layered Song-dynasty cross-collar (jiaoling) Hanfu tunic with sash, trim & ink shading */
export function drawTorso(
  g: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  sx: number,
  sy: number,
  w: number,
  col: string,
  sash?: string,
  collarTrim?: string,
  simple = false
): void {
  if (simple) {
    line(g, col, w * 1.75, hx, hy, sx, sy)
    if (sash) line(g, sash, 2.8, hx - w * 0.85, hy - 3, hx + w * 0.85, hy - 3)
    return
  }
  const a = atan2(sy - hy, sx - hx)
  const nx = -sin(a) * w
  const ny = cos(a) * w
  const mx = (hx + sx) * 0.5
  const my = (hy + sy) * 0.5

  // Main tailored tunic silhouette
  shape(
    g,
    col,
    [
      hx + nx * 0.94,
      hy + ny * 0.94,
      mx + nx * 1.12,
      my + ny * 1.12,
      sx + nx * 0.82,
      sy + ny * 0.82,
      sx + cos(a) * w * 0.65,
      sy + sin(a) * w * 0.65,
      sx - nx * 0.82,
      sy - ny * 0.82,
      mx - nx * 1.08,
      my - ny * 1.08,
      hx - nx * 0.94,
      hy - ny * 0.94,
      hx,
      hy,
      hx + nx * 0.94,
      hy + ny * 0.94,
    ],
    INK,
    0.95
  )

  // Soft volumetric ink-wash shadow on back side of torso
  const k = nx > 0 ? 1 : -1
  shape(g, 'rgba(18, 20, 32, 0.22)', [
    hx + nx * 0.88 * k,
    hy + ny * 0.88 * k,
    mx + nx * 1.05 * k,
    my + ny * 1.05 * k,
    sx + nx * 0.72 * k,
    sy + ny * 0.72 * k,
    mx + nx * 0.1 * k,
    my + ny * 0.1 * k,
    hx + nx * 0.24 * k,
    hy + ny * 0.24 * k,
  ])

  // Authentic right-over-left Hanfu Y-collar (jiaoling youren) starting cleanly at the neckline
  const trim = collarTrim ?? sash ?? '#efe4c8'
  const chestX = lerp(sx, hx, 0.36)
  const chestY = lerp(sy, hy, 0.36)
  const ribX = lerp(sx, hx, 0.56)
  const ribY = lerp(sy, hy, 0.56)
  // Subtle ivory inner silk under-collar at the throat
  shape(g, '#f4efe2', [
    sx - nx * 0.34,
    sy - ny * 0.34,
    sx + nx * 0.34,
    sy + ny * 0.34,
    chestX + nx * 0.04,
    chestY + ny * 0.04,
  ])
  // Right lapel tucking cleanly into the V-center
  line(g, trim, 1.35, sx + nx * 0.38, sy + ny * 0.38, chestX + nx * 0.02, chestY + ny * 0.02)
  // Left lapel sweeping gracefully across to the right ribcage
  line(g, trim, 1.6, sx - nx * 0.4, sy - ny * 0.4, chestX + nx * 0.04, chestY + ny * 0.04, ribX + nx * 0.52, ribY + ny * 0.52)

  // Woven silk waist sash
  if (sash) {
    line(g, INK_SOFT, 3.8, hx + nx * 0.86 + cos(a) * 4, hy + ny * 0.86 + sin(a) * 4, hx - nx * 0.86 + cos(a) * 4, hy - ny * 0.86 + sin(a) * 4)
    line(g, sash, 2.8, hx + nx * 0.84 + cos(a) * 4, hy + ny * 0.84 + sin(a) * 4, hx - nx * 0.84 + cos(a) * 4, hy - ny * 0.84 + sin(a) * 4)
  }
}

/* ==========================================================================
   UPGRADED SONG-DYNASTY CUJU KICKBALL (Fluid Volleys + Real Goal Shot!)
   ========================================================================== */
export const GX = 1361
export const CUJU_LEG = 1.65

export interface CujuPlayerDef {
  x: number
  dir: number
  c: string
  trim: string
  d: string
  sash: string
}

export const CUJU_PLAYERS: readonly CujuPlayerDef[] = [
  { x: 1218, dir: 1, c: '#a63826', trim: '#efe3c2', d: '#efe3c6', sash: '#e6c46e' },
  { x: 1504, dir: -1, c: '#37586e', trim: '#dce4df', d: '#e8dcbd', sash: '#d8b45c' },
]

export interface CujuSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  r: number
  c: string
}

export interface CujuState {
  cheer: number
  goalPhase: number // 0 = regular rally, >0 = active goal shot flight (0..1)
  goalShooter: number // 0 or 1
  netRipple: number
  sparks: CujuSpark[]
  ballTrail: Array<{ x: number; y: number; a: number }>
  scoreCount: number
}

export function createCujuState(): CujuState {
  return {
    cheer: 0,
    goalPhase: 0,
    goalShooter: 0,
    netRipple: 0,
    sparks: [],
    ballTrail: [],
    scoreCount: 0,
  }
}

export function triggerCujuShot(state: CujuState, t: number): void {
  if (state.goalPhase > 0.05 && state.goalPhase < 0.85) return
  const legIdx = floor(t / CUJU_LEG) % 2
  state.goalShooter = legIdx
  state.goalPhase = 0.001
}

export interface BallSample {
  x: number
  y: number
  q: number
  l: number
  isGoalFlight: boolean
  isTrick: boolean
}

export function sampleCujuBall(state: CujuState, t: number, bankTop: (x: number) => number): BallSample {
  if (state.goalPhase > 0) {
    // Dramatic golden-arc volley sailing DIRECTLY through the central Fengliuyan golden ring!
    const shooter = CUJU_PLAYERS[state.goalShooter]
    const receiver = CUJU_PLAYERS[1 - state.goalShooter]
    const x0 = shooter.x + shooter.dir * 18
    const y0 = bankTop(x0) - 10
    const gx = GX
    const gy = bankTop(GX) - 82 // Dead center of the golden Fengliuyan ring!
    const x2 = receiver.x - receiver.dir * 16
    const y2 = bankTop(x2) - 8

    const u = clamp(state.goalPhase)
    let x: number
    let y: number
    if (u < 0.55) {
      const s = u / 0.55
      x = lerp(x0, gx, s)
      y = lerp(y0, gy, s) - sin(s * PI) * 44
    } else {
      const s = (u - 0.55) / 0.45
      x = lerp(gx, x2, s)
      y = lerp(gy, y2, s * s) - sin(s * PI) * 14
    }
    return { x, y, q: u, l: state.goalShooter, isGoalFlight: true, isTrick: false }
  }

  const u = t / CUJU_LEG
  const k = floor(u)
  const q = u - k
  const l = k % 2
  const isTrick = k % 3 === 2
  const x0 = CUJU_PLAYERS[l].x + CUJU_PLAYERS[l].dir * 17
  const x1 = CUJU_PLAYERS[1 - l].x + CUJU_PLAYERS[1 - l].dir * 17
  // Alternate gracefully between high sweeping volleys and lofted trick passes!
  const arcH = isTrick ? 132 : 108
  return {
    x: lerp(x0, x1, q),
    y: lerp(bankTop(x0) - 9, bankTop(x1) - 9, q) - arcH * 4 * q * (1 - q),
    q,
    l,
    isGoalFlight: false,
    isTrick,
  }
}

export function updateCuju(
  state: CujuState,
  dt: number,
  t: number,
  bankTop: (x: number) => number,
  onGoalScore?: () => void
): BallSample {
  state.cheer = max(0, state.cheer - dt * 0.42)
  state.netRipple = max(0, state.netRipple - dt * 1.4)

  if (state.goalPhase > 0) {
    const prev = state.goalPhase
    state.goalPhase += dt * 0.78
    // Exact instant the ball pierces the Fengliuyan golden ring!
    if (prev < 0.55 && state.goalPhase >= 0.55) {
      state.cheer = 1.15
      state.netRipple = 1.0
      state.scoreCount++
      const gy = bankTop(GX) - 82
      const cols = ['#f2d27a', '#d8452c', '#faf4dc', '#e5a93c']
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU + Math.random() * 0.2
        const spd = 28 + Math.random() * 68
        state.sparks.push({
          x: GX,
          y: gy,
          vx: cos(a) * spd,
          vy: sin(a) * spd - 22,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.55,
          r: 1.6 + Math.random() * 2.1,
          c: cols[i % cols.length],
        })
      }
      onGoalScore?.()
    }
    if (state.goalPhase >= 1.0) {
      state.goalPhase = 0
    }
  }

  const b = sampleCujuBall(state, t, bankTop)
  if (b.isGoalFlight && state.goalPhase < 0.72) {
    state.ballTrail.push({ x: b.x, y: b.y, a: 0.85 })
    if (state.ballTrail.length > 18) state.ballTrail.shift()
  }
  for (let i = state.ballTrail.length - 1; i >= 0; i--) {
    state.ballTrail[i].a -= dt * 2.4
    if (state.ballTrail[i].a <= 0) state.ballTrail.splice(i, 1)
  }

  for (let i = state.sparks.length - 1; i >= 0; i--) {
    const sp = state.sparks[i]
    sp.life += dt
    sp.vy += 120 * dt
    sp.x += sp.vx * dt
    sp.y += sp.vy * dt
    if (sp.life >= sp.maxLife) state.sparks.splice(i, 1)
  }

  return b
}

export function drawCujuPlayer(
  g: CanvasRenderingContext2D,
  p: CujuPlayerDef,
  i: number,
  t: number,
  b: BallSample,
  state: CujuState,
  bankTop: (x: number) => number
): void {
  const mine = b.l === i
  const since = b.isGoalFlight
    ? mine
      ? b.q * 1.3
      : (b.q - 1) * 1.3
    : mine
      ? b.q * CUJU_LEG
      : (b.q - 1) * CUJU_LEG

  const kickBoost = b.isGoalFlight && mine ? 1.35 : 1.0
  const kick = Math.exp(-((since - 0.03) ** 2) / 0.024) * kickBoost
  const wind = Math.exp(-((since + 0.28) ** 2) / 0.022) * kickBoost
  const follow = Math.exp(-((since - 0.22) ** 2) / 0.045) * kickBoost
  const footwork = clamp(abs(since) - 0.34, 0, 0.52) * 1.9
  const stepPh = t * 8.4 + i * 2.1

  const cheerAmt = clamp(state.cheer)
  const hop = kick * 4.5 + abs(sin(stepPh * 0.5)) * 2.4 * footwork + cheerAmt * abs(sin(t * 9.5 + i * 1.4)) * 15
  const shift = sin(t * 1.7 + i * 2.2) * 10 * footwork - wind * 5 + kick * 6
  const x = p.x + shift
  const gy = bankTop(x) + 2

  g.save()
  g.translate(x, gy - hop)
  g.scale(p.dir * 0.86, 0.86)

  // Soft ink ground contact shadow scaling cleanly with jump height
  oval(g, 'rgba(36, 42, 32, 0.26)', 0, hop + 1.5, max(10, 17.5 - hop * 0.25), 3.6)

  // Expressive spine & hip kinematics (plant squat -> explosive follow-through!)
  const squat = wind * 4.2 + (1 - cheerAmt) * abs(sin(stepPh)) * 1.6 * footwork
  const lean = -kick * 0.34 + wind * 0.22 - follow * 0.14 + cheerAmt * sin(t * 6 + i) * 0.08
  const hx = 0
  const hy = -29 + squat
  const sx = sin(lean) * 24.5
  const sy = hy - cos(lean) * 24.5

  // Plant leg & striking leg with articulated knees & traditional Song cloth boots
  const plantX = -8 - sin(stepPh) * 8.5 * footwork - kick * 4
  const plantY = -max(0, -cos(stepPh)) * 6 * footwork
  const strikeX = kick * 28 - wind * 20 + follow * 14 + sin(stepPh) * 9 * footwork + 5
  const strikeY = -kick * 24 - wind * 10 - follow * 8 - max(0, cos(stepPh)) * 6 * footwork

  // Far leg
  limb2(g, hx - 2.5, hy, plantX, plantY, 15.5, 15.5, -1, 5.8, p.d, p.d)
  oval(g, INK, plantX + 3, plantY, 5.2, 2.4)

  // Near striking leg
  limb2(g, hx + 2.5, hy, strikeX + 2, strikeY, 15.5, 15.5, -1, 6.2, p.d, p.d)
  oval(g, INK, strikeX + 5.5, strikeY, 5.4, 2.6, -kick * 0.65)

  // Far arm (counter-balance during kick; raised triumphantly during goal cheer!)
  const farHandX = lerp(sx - 16 - kick * 9 + wind * 10, sx - 13 + sin(t * 11 + i) * 5, cheerAmt)
  const farHandY = lerp(sy + 14 - kick * 18 - follow * 8, sy - 22, cheerAmt)
  limb2(g, sx - 2, sy + 2, farHandX, farHandY, 12.5, 12.5, -1, 5.0, p.c, SKIN, p.trim)
  oval(g, SKIN, farHandX, farHandY, 2.4)

  // Flowing waist sash ribbons trailing motion
  ribbon(g, hx - 6, hy - 1, -1, 16 + kick * 8, 2.2, p.sash, t, i * 3.1, 1 + kick * 1.4)

  // Tailored Song-dynasty cross-collar tunic + dynamic billowing skirt panels!
  drawTorso(g, hx, hy, sx, sy, 7.8, p.c, p.sash, p.trim)
  const hemFlow = kick * 6.5 - wind * 4 + sin(t * 6.5 + i) * 2
  shape(
    g,
    p.c,
    [
      hx - 8,
      hy - 3,
      hx - 13 - hemFlow,
      hy + 9,
      hx - 9 - hemFlow * 1.15,
      hy + 15,
      hx + 1,
      hy + 10,
      hx + 10 + kick * 5,
      hy + 13,
      hx + 9,
      hy + 2,
      hx + 7,
      hy - 3,
    ],
    INK,
    0.85
  )

  // Near arm + wide billowing silk cuff
  const nearHandX = lerp(sx + 15 - kick * 22 + wind * 7, sx + 14 + cos(t * 11 + i) * 5, cheerAmt)
  const nearHandY = lerp(sy + 14 - kick * 4 - follow * 12, sy - 23, cheerAmt)
  const [, , ex, ey] = limb2(g, sx + 2, sy + 2, nearHandX, nearHandY, 12.5, 12.5, 1, 5.2, p.c, SKIN, p.trim)
  // Soft hanging wide silk sleeve drape from elbow
  shape(g, p.c, [ex - 2, ey, ex - 6 - kick * 3, ey + 9 + sin(t * 8 + i) * 1.5, ex + 4, ey + 7, nearHandX, nearHandY], INK_SOFT, 0.7)
  oval(g, SKIN, nearHandX, nearHandY, 2.5)

  // Expressive head tracking the Cuju ball smoothly!
  const gazeTilt = -clamp((gy - 62 - b.y) / 155, -0.15, 0.48) * 0.85
  drawHead(g, sx + 1, sy - 11.5, 7.5, 1, gazeTilt, p.sash, {
    t,
    blinkSeed: i * 1.9 + 0.4,
    mood: cheerAmt > 0.25 ? 'cheer' : kick > 0.55 ? 'chant' : 'smile',
    ribbonTail: 13 + kick * 6,
    windBoost: 1 + kick * 1.2,
  })

  g.restore()
}

export function drawCujuGoal(
  g: CanvasRenderingContext2D,
  t: number,
  state: CujuState,
  bankTop: (x: number) => number,
  drawFlag: (g: CanvasRenderingContext2D, x: number, y: number, h: number, c: string, t: number, s?: number) => void
): void {
  const y = bankTop(GX) + 3
  const rip = sin(t * 28) * state.netRipple * 5.5

  // Twin carved crimson lacquered bamboo goalposts & festive pennants
  for (const s of [-1, 1]) {
    line(g, '#5a2116', 4.5, GX + s * 18, y, GX + s * 15, y - 106)
    line(g, '#8d3624', 2.2, GX + s * 17.5, y, GX + s * 14.5, y - 106)
    drawFlag(g, GX + s * 15, y - 102, 24, '#b8281b', t + s, 0.46)
  }
  line(g, '#6a281b', 3.4, GX - 20, y - 106, GX + 20, y - 106)
  line(g, '#6a281b', 2.6, GX - 17, y - 58, GX + 17, y - 58)

  // Silk net mesh that physically ripples when the ball pierces the ring!
  g.strokeStyle = 'rgba(62, 52, 40, 0.42)'
  g.lineWidth = 0.85
  for (let i = -2; i <= 2; i++) {
    g.beginPath()
    g.moveTo(GX + i * 7 - 5, y - 58)
    g.quadraticCurveTo(GX + i * 7 + rip, y - 82, GX + i * 7 + 5, y - 104)
    g.moveTo(GX + i * 7 + 5, y - 58)
    g.quadraticCurveTo(GX + i * 7 - rip * 0.7, y - 82, GX + i * 7 - 5, y - 104)
    g.stroke()
  }

  // Gilded central Fengliuyan ("Wind-Flow Eye") goal ring!
  g.strokeStyle = state.netRipple > 0.1 ? '#ffdf78' : '#cfa248'
  g.lineWidth = state.netRipple > 0.1 ? 3.8 : 3.2
  g.beginPath()
  g.ellipse(GX + rip * 0.35, y - 82, 10, 15.5, 0, 0, TAU)
  g.stroke()

  // Goal sparkle confetti burst!
  for (const sp of state.sparks) {
    const a = 1 - sp.life / sp.maxLife
    g.globalAlpha = a * 0.92
    oval(g, sp.c, sp.x, sp.y, sp.r * (0.5 + a * 0.6))
  }
  g.globalAlpha = 1
}

export function drawCujuBall(g: CanvasRenderingContext2D, b: BallSample, state: CujuState, t: number): void {
  // Golden calligraphy motion trail during a Goal Shot!
  for (let i = 0; i < state.ballTrail.length; i++) {
    const tr = state.ballTrail[i]
    const k = i / max(1, state.ballTrail.length)
    g.globalAlpha = tr.a * 0.45 * k
    oval(g, '#f0cc72', tr.x, tr.y, 1.8 + k * 3.4)
  }
  g.globalAlpha = 1

  g.save()
  g.translate(b.x, b.y)
  g.rotate(t * (b.isGoalFlight ? 14 : 7.5))
  oval(g, '#ad3f2a', 0, 0, 5.6)
  oval(g, '#ebd4a2', -1.5, -1.6, 2.1)
  g.strokeStyle = '#3a1a12'
  g.lineWidth = 0.85
  g.beginPath()
  g.arc(0, 0, 5.6, 0, TAU)
  g.moveTo(-5.2, 0)
  g.quadraticCurveTo(0, 4.2, 5.2, 0)
  g.moveTo(0, -5.2)
  g.quadraticCurveTo(3.4, 0, 0, 5.2)
  g.stroke()
  g.restore()
}

/* ==========================================================================
   UPGRADED MOTHER & CHILD ON FOREGROUND MOSSY ROCKS
   ========================================================================== */
export function drawFamily(
  g: CanvasRenderingContext2D,
  t: number,
  nearestBoatX: number,
  boatExcitement: number,
  cujuCheer: number
): void {
  const hype = clamp(boatExcitement + cujuCheer * 0.85)
  const look = clamp((nearestBoatX - 392) / 480, -1, 1)
  const br = sin(t * 1.55)

  g.save()
  g.translate(362, 848)

  // Mother's layered Song-dynasty pleated silk Baizhequn skirt spread gracefully over the stone
  shape(
    g,
    '#ced2be',
    [-38, 6, -35, -14, -13, -28, -6, -36, 9, -35, 17, -20, 42, -8, 58, 4 + br * 0.9, 41, 11, 4, 12, -38, 6],
    INK,
    1.1
  )
  shape(g, '#8aa096', [-32, 6, -21, -11, -7, -23, 5, -12, 2, 10, -15, 11, -32, 6])
  // Fine silk skirt pleat lines
  for (let i = 0; i < 6; i++) {
    g.globalAlpha = 0.42
    line(g, '#5a6b63', 0.95, -8 + i * 5.6, -22, -3 + i * 8.4, -8, 2 + i * 10.6, 7)
  }
  g.globalAlpha = 1

  // Mother's flowing celadon Song-dynasty pibo silk shawl drifting softly behind her shoulders
  ribbon(g, -6, -54, -1, 28, 3.6, '#849e94', t, 0.4, 0.7)
  ribbon(g, -4, -34, -1, 24, 3.2, '#96afa5', t, 1.9, 0.65)
  // Mother's layered silk Beizi robe
  drawTorso(g, 0, -28, 1 + br * 0.6, -59, 9.2, '#e4e5d4', '#a83c34', '#7a948a')
  // Soft draped celadon shoulder collar wrap
  shape(g, '#7e988e', [-8.5, -56, -4, -61, 4, -58, 1.5, -49, -6.5, -46], INK_SOFT, 0.7)

  // Mother's serene expressive portrait head, cloud-bun (yunji), gold hairpin & dangling pearl
  const headX = 2 + br * 0.5
  const headY = -72
  drawHead(g, headX, headY, 8.6, 1, -0.05 * hype + 0.04, null, {
    bun: false,
    look: look * 0.75,
    t,
    blinkSeed: 0.7,
    mood: hype > 0.35 ? 'smile' : 'calm',
  })
  // Cloud bun + ornate gold hairpin + swaying vermilion pearl drop
  oval(g, HAIR, headX - 6.5, headY - 10.5, 5.4, 4.2, 0.38)
  line(g, '#dfb34e', 1.7, headX - 15, headY - 14, headX + 3.5, headY - 9)
  const dropSway = sin(t * 2.4) * 1.6
  line(g, '#d8ad4a', 0.9, headX - 14, headY - 13.5, headX - 14 + dropSway, headY - 6)
  oval(g, '#b8372c', headX - 14 + dropSway, headY - 5, 2.0)
  // Soft draped hair ribbon down shoulder
  line(g, HAIR, 3.2, headX - 7.5, headY + 4, headX - 12.5, headY + 16, headX - 10 + br, headY + 29)

  // Mother's graceful figure-8 silk fan motion (hand-painted plum-blossom Tuanshan!)
  const fanWave = sin(t * 2.8) * 0.34 + sin(t * 5.6) * 0.06
  const hx = 20 + cos(t * 2.8) * 1.8
  const hy = -44 + sin(t * 2.8) * 2.4 - hype * 3
  // Flowing wide silk guangxiu sleeve draping cleanly beneath the forearm
  shape(
    g,
    '#d4d8c4',
    [4, -54, 15, -47, hx - 1, hy + 2, 16, -29 + br, 9 + sin(t * 2.8) * 1.6, -26 + br, 5, -39],
    INK_SOFT,
    0.8
  )
  limb2(g, 4, -56, hx, hy, 14.5, 14.5, -1, 7.6, '#e4e5d4', '#e4e5d4', '#7e988e')
  oval(g, SKIN, hx + 1.2, hy, 2.7)

  g.save()
  g.translate(hx + 1.2, hy)
  g.rotate(0.32 + fanWave)
  line(g, '#7a5630', 1.9, 0, 3.5, 0, -14)
  oval(g, 'rgba(246, 239, 218, 0.95)', 0, -23, 11.2, 11.2)
  g.strokeStyle = '#8e5c34'
  g.lineWidth = 1.4
  g.beginPath()
  g.arc(0, -23, 11.2, 0, TAU)
  g.stroke()
  // Tiny ink branch & pink plum blossoms painted on the silk fan
  line(g, '#5a7449', 1.0, -5.5, -17, 0, -23, 4.5, -29)
  oval(g, '#c96b74', 4.2, -28, 2.4)
  oval(g, '#df939b', -1.2, -24, 1.9)
  oval(g, '#c96b74', 2.4, -20.5, 1.5)
  g.restore()

  // --- JOYFUL FESTIVAL CHILD (Bending knees, leaping, waving & spinning a bamboo pinwheel!) ---
  const jumpCycle = abs(sin(t * 6.4))
  const squatC = hype * (1 - jumpCycle) * 3.5
  const jump = hype * powJump(jumpCycle) * 15
  const wave = sin(t * 9.2) * 0.56 * (0.35 + hype)

  g.translate(76, 2 - jump)
  oval(g, 'rgba(30, 34, 28, 0.28)', 0, jump + 4, max(8, 13.5 - jump * 0.25), 3.1)

  // Child's bent knees & bouncy festive trousers
  limb2(g, -3.2, -18 + squatC, -5.5, 2 - jump * 0.14, 10.5, 10.5, -1, 5.4, '#dbd0ac', '#dbd0ac')
  limb2(g, 3.2, -18 + squatC, 5.5 + hype * 2.5, 2 - jump * 0.22, 10.5, 10.5, -1, 5.4, '#dbd0ac', '#dbd0ac')
  oval(g, INK, -5.5, 2.5 - jump * 0.14, 4.2, 2.1)
  oval(g, INK, 6 + hype * 2.5, 2.5 - jump * 0.22, 4.2, 2.1)

  // Embroidered crimson festive vest + fluttering golden waist tie
  const cTopY = -35 + squatC * 0.85
  drawTorso(g, 0, -17 + squatC, 0, cTopY, 7.6, '#b8402c', '#edd38f', '#f2e4bd')

  // Left arm waving excitedly toward the boats
  const lhx = -13 - wave * 4
  const lhy = lerp(cTopY + 8, cTopY - 17, hype)
  limb2(g, -4.5, cTopY + 2, lhx, lhy, 9.5, 10, 1, 4.7, '#b8402c', SKIN)
  oval(g, SKIN, lhx, lhy, 2.2)

  // Right arm holding a spinning Song-dynasty paper festival pinwheel!
  const rAng = -1.12 + wave
  const rhx = 5 + cos(rAng) * 17.5
  const rhy = cTopY + sin(rAng) * 17.5
  limb2(g, 4.5, cTopY + 2, rhx, rhy, 9.5, 10, -1, 4.7, '#b8402c', SKIN)
  oval(g, SKIN, rhx, rhy, 2.2)

  // Bamboo pinwheel stick & whirling 4-vane festival pinwheel
  const px = rhx + cos(rAng - 0.15) * 14
  const py = rhy + sin(rAng - 0.15) * 14
  line(g, '#7c5d36', 1.5, rhx, rhy, px, py)
  g.save()
  g.translate(px, py)
  g.rotate(t * (6.5 + hype * 9))
  const vaneCols = ['#d4422c', '#e9be56', '#4a7b72', '#e89ca4']
  for (let v = 0; v < 4; v++) {
    g.rotate(PI * 0.5)
    shape(g, vaneCols[v], [0, 0, 5.5, -2.2, 6.2, 3.6, 1.4, 2.5, 0, 0], INK_SOFT, 0.55)
  }
  oval(g, '#f6efd8', 0, 0, 1.4)
  g.restore()

  // Child's joyful face & twin zongjiao hair buns with fluttering red silk ribbons!
  const chY = cTopY - 11
  drawHead(g, 0, chY, 8.1, 1, -0.05 + sin(t * 5) * 0.04 * hype, null, {
    bun: false,
    look: look * 0.75,
    t,
    blinkSeed: 2.3,
    mood: hype > 0.25 ? 'cheer' : 'smile',
  })
  oval(g, HAIR, -6.2, chY - 8, 3.4)
  oval(g, HAIR, 4.2, chY - 8.5, 3.4)
  ribbon(g, -7.2, chY - 6.5, -1, 11, 1.6, '#c82e1e', t, 1.2, 1 + hype)
  ribbon(g, 4.8, chY - 7, 1, 9, 1.5, '#c82e1e', t, 2.4, 1 + hype)

  g.restore()
}

function powJump(x: number): number {
  return x * x * (1.4 - 0.4 * x)
}

/* ==========================================================================
   UPGRADED BAMBOO-RAFT FISHERMAN (Suoyi Straw Cloak + Animated Cormorant!)
   ========================================================================== */
export interface RaftState {
  x: number
  v: number
  y: number
}

export function drawRaftman(g: CanvasRenderingContext2D, raft: RaftState, t: number): void {
  const p = t * 0.42
  const q = p - floor(p)
  // 2-phase poling: strong forward body press (0..0.52), then lift & graceful recovery (0.52..1.0)
  const push = q < 0.52 ? ease(q / 0.52) : 1 - ease((q - 0.52) / 0.48)
  const liftPole = q >= 0.52 ? sin(((q - 0.52) / 0.48) * PI) : 0

  g.save()
  g.translate(raft.x, raft.y + sin(t * 1.25) * 0.85)
  g.scale(0.66, 0.66)

  // Bound curved bamboo raft with lashed cross-ties
  shape(g, '#726242', [-54, -9, -20, -1, 0, -2, 32, -2, 52, -7, 46, 3.5, 0, 4.5, -42, 4.5, -54, -9], INK, 1.1)
  for (const bx of [-34, -14, 8, 28]) line(g, '#3e3322', 1.2, bx, -2.5, bx - 2, 4)
  // Woven bamboo fish creel basket behind the fisherman
  oval(g, '#8d7548', 26, -10, 9.5, 7)
  line(g, INK_SOFT, 1.0, 18, -10, 34, -10)

  // Fisherman athletic wide-knee poling stance
  const kneeBend = push * 4.5
  const lean = lerp(-0.08, 0.36, push)
  const hx = 5
  const hy = -20 + kneeBend
  const sx = hx - sin(lean) * 29
  const sy = hy - cos(lean) * 25.5

  limb2(g, hx - 2, hy, 1, -2.5, 11, 11, -1, 5.2, '#4b4a3c', '#4b4a3c')
  limb2(g, hx + 4, hy, 12, -2.5, 11, 11, -1, 5.2, '#4b4a3c', '#4b4a3c')

  // Song-dynasty woven straw suoyi cloak with textured reed fringe!
  drawTorso(g, hx, hy, sx, sy, 8.2, '#868768', '#3e463a', '#a89a6a')
  for (let r = -3; r <= 3; r++) {
    line(g, '#666349', 1.1, lerp(sx, hx, 0.3) + r * 2.4, lerp(sy, hy, 0.3), hx + r * 3.1 - sin(t * 2 + r) * 0.8, hy + 6)
  }

  // Long bamboo punting pole + articulated two-handed grip
  const poleTopX = lerp(-28, -8, push)
  const poleTopY = -94 + push * 24 - liftPole * 10
  const poleBotX = lerp(4, 24, push)
  const poleBotY = 14 - liftPole * 16
  line(g, '#968252', 2.4, poleTopX, poleTopY, poleBotX, poleBotY)
  const h1x = lerp(poleTopX, poleBotX, 0.42)
  const h1y = lerp(poleTopY, poleBotY, 0.42)
  const h2x = lerp(poleTopX, poleBotX, 0.6)
  const h2y = lerp(poleTopY, poleBotY, 0.6)
  limb2(g, sx, sy + 1, h1x, h1y, 13.5, 13.5, 1, 4.8, '#868768', SKIN)
  limb2(g, sx + 1, sy + 2, h2x, h2y, 13.5, 13.5, -1, 4.8, '#868768', SKIN)

  // Head & woven conical bamboo Douli hat
  oval(g, SKIN, sx - 2.5, sy - 9, 5.8, 6.2)
  shape(
    g,
    '#bda262',
    [sx - 21, sy - 9, sx - 3, sy - 15.5, sx - 2.5, sy - 26, sx - 1.5, sy - 15.5, sx + 16, sy - 9, sx - 3, sy - 4.5, sx - 21, sy - 9],
    INK,
    0.9
  )

  // Animated perched ink cormorant on the bow (turns head & spreads wings periodically to dry!)
  const dryCycle = (t * 0.16) % 1
  const wingSpread = dryCycle > 0.62 && dryCycle < 0.88 ? sin(((dryCycle - 0.62) / 0.26) * PI) : 0
  const headTurn = sin(t * 2.2) * 2.2
  if (wingSpread > 0.05) {
    shape(g, '#282927', [-33, -15, -45, -24 - wingSpread * 9, -48, -11, -35, -10])
    shape(g, '#282927', [-31, -15, -19, -23 - wingSpread * 9, -17, -11, -29, -10])
  }
  oval(g, INK, -32, -14, 4.4, 6.4, 0.28)
  line(g, INK, 3.0, -33, -18, -35 + headTurn * 0.4, -23)
  oval(g, INK, -35.5 + headTurn * 0.6, -24, 2.7, 2.4)
  oval(g, '#dce8d0', -36.5 + headTurn * 0.6, -24.4, 0.7)
  line(g, '#cfa042', 1.5, -38 + headTurn * 0.6, -23.6, -44 + headTurn * 0.7, -22.2)

  g.restore()
}

/* ==========================================================================
   UPGRADED ARTICULATED RED-CROWNED CRANES (2-Joint Aerodynamic Wings!)
   ========================================================================== */
export interface CraneEntity {
  x: number
  y: number
  s: number
  p: number
}

export function drawCrane(g: CanvasRenderingContext2D, c: CraneEntity, t: number): void {
  const flapPh = t * 3.5 + c.p
  // Alternating smooth thermal soaring glides & powerful measured wingbeats!
  const glide = clamp(sin(t * 0.44 + c.p) * 2.3 + 1.45, 0.14, 1)
  const f1 = sin(flapPh) * glide
  const f2 = sin(flapPh - 0.92) * glide
  const bob = sin(t * 0.65 + c.p) * 9 - f1 * 4.4 * c.s

  g.save()
  g.translate(c.x, c.y + bob)
  g.scale(c.s, c.s)

  const drawWing = (dx: number, col: string, k: number) => {
    const ex = dx + 14
    const ey = -f1 * 23 * k - 4
    const tx = dx + 32
    const ty = ey - f2 * 28 * k + 3
    shape(
      g,
      col,
      [dx - 10, -2, dx - 3, ey - 3, ex - 10, ey - 2, ex + 3, ey - 3, tx, ty, ex + 13, lerp(ey, ty, 0.42) + 11, ex + 7, ey + 13, dx + 14, 3, dx + 10, 3],
      'rgba(40, 39, 35, 0.68)',
      0.85
    )
    // Splayed ink-black primary flight feathers
    for (let i = 0; i < 7; i++) {
      const u = i / 6
      const splay = max(0, -f2) * 3.2 * u
      line(
        g,
        '#252625',
        2.3,
        lerp(ex, tx, u * 0.78),
        lerp(ey, ty, u * 0.78) + 1,
        lerp(ex + 4, tx + 4, u) + splay,
        lerp(ey + 13.5, ty + 3, u) + splay * 0.5
      )
    }
  }

  // Far wing
  drawWing(2, '#dcdbd0', 0.92)

  // Slender trailing crane legs
  line(g, '#363630', 1.4, 16, 2, 35, 4, 52, 3 - f1 * 2.2)
  line(g, '#363630', 1.4, 16, 3.2, 35, 6.2, 51, 6.2 - f1 * 2.2)

  // Streamlined white body & black tail tuft
  shape(g, '#f8f6ec', [-15, -1, -4, -8.5, 10, -4, 23, 0, 25, 3, 8, 8.5, -8, 6.5, -15, -1], 'rgba(40, 39, 35, 0.7)', 0.85)
  oval(g, '#282927', 20, 2, 5.5, 3.4, 0.2)

  // Graceful outstretched neck with black throat band, red crown & pointed beak
  line(g, 'rgba(40, 39, 35, 0.7)', 4.7, -13, 0, -27, 3 + f1, -43, -3 + f1 * 1.65)
  line(g, '#f8f6ec', 3.5, -13, 0, -27, 3 + f1, -43, -3 + f1 * 1.65)
  line(g, '#262726', 2.3, -22, 2 + f1, -31, 2 + f1, -39, -2 + f1 * 1.5)
  oval(g, '#f8f6ec', -44, -4 + f1 * 1.65, 3.6, 2.9)
  oval(g, '#c2291c', -44, -6.4 + f1 * 1.65, 2.2, 1.3)
  line(g, '#6f6a4f', 1.6, -47, -3.6 + f1 * 1.65, -59, -1 + f1 * 1.75)

  // Near wing
  drawWing(-2, '#f8f6ec', 1)
  g.restore()
}
