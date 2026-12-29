import './styles.css'
import { FestivalAudio } from './audio'
import { SEATS, createBoatLanes, drawBoatWake, drawDragonBoat, drawFlag, getLanternHaloSprite } from './boats'
import {
  CUJU_PLAYERS,
  CraneEntity,
  RaftState,
  createCujuState,
  drawCrane,
  drawCujuBall,
  drawCujuGoal,
  drawCujuPlayer,
  drawFamily,
  drawRaftman,
  sampleCujuBall,
  triggerCujuShot,
  updateCuju,
} from './characters'
import {
  H,
  HOR,
  INK,
  PI,
  TAU,
  W,
  abs,
  clamp,
  cos,
  dabs,
  ease,
  floor,
  lerp,
  line,
  max,
  min,
  mkCanvas,
  oval,
  pick,
  rnd,
  rock,
  rr,
  shape,
  shore,
  sin,
  sqrt,
} from './math'
import { FINAL_FS, PAINT_FS } from './shaders'

type Mood = 'morning' | 'dusk' | 'night'

interface StillLayer {
  c: HTMLCanvasElement
  x: number
  y: number
  w: number
  h: number
}

function bootstrap(): void {
  const params = new URLSearchParams(window.location.search)
  const isClean = params.has('clean') || params.has('record')
  if (isClean) document.body.classList.add('is-clean')

  const view = document.getElementById('view') as HTMLCanvasElement
  const rawGl = view.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'default',
  })
  if (!rawGl) {
    const fail = document.getElementById('fail')
    if (fail) fail.style.display = 'grid'
    return
  }
  const gl: WebGLRenderingContext = rawGl

  /* ---------- WebGL Program & Texture Setup ---------- */
  const compileProg = (fs: string) => {
    const p = gl.createProgram()!
    for (const [ty, src] of [
      [gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(ty)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, 'a')
    gl.linkProgram(p)
    const u: Record<string, WebGLUniformLocation | null> = {}
    return { p, u: (n: string) => (u[n] ??= gl.getUniformLocation(p, n)) }
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const newTex = () => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return t
  }

  const bgTex = newTex()
  const objTex = newTex()
  const rflTex = newTex()
  const finalProg = compileProg(FINAL_FS)

  // Paint crisp 1920x1080 karst mountain Shan Shui backdrop once into bgTex (44% less VRAM & faster startup!)
  {
    const w = 1920
    const h = 1080
    const pr = compileProg(PAINT_FS)
    const fb = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, bgTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bgTex, 0)
    gl.viewport(0, 0, w, h)
    gl.useProgram(pr.p)
    gl.uniform2f(pr.u('res'), w, h)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(fb)
    gl.deleteProgram(pr.p)
  }

  /* ---------- Pre-Painted Crisp Still Layers (Moved Smoothly by Wind) ---------- */
  const K = min(1.5, max(1.0, max(window.innerWidth / W, window.innerHeight / H) * min(window.devicePixelRatio || 1, 1.5)))
  const GREEN = ['#4d5b41', '#3d4a38', '#6d7750', '#848a5c', '#2f3a2f'] as const

  const still = (x: number, y: number, w: number, h: number, paintFn: (g: CanvasRenderingContext2D) => void): StillLayer => {
    const [c, g] = mkCanvas(w, h, K)
    g.translate(-x, -y)
    paintFn(g)
    return { c, x, y, w, h }
  }
  const put = (g: CanvasRenderingContext2D, l: StillLayer, dx = 0) => g.drawImage(l.c, l.x + dx, l.y, l.w, l.h)

  function sway(g: CanvasRenderingContext2D, l: StillLayer, t: number, amp: number, ph: number, slices = 20): void {
    const H0 = l.c.height
    const m = g.getTransform()
    const snap = (y: number) => (Math.round(y * m.d + m.f) - m.f) / m.d
    let a = 0
    let ya = snap(l.y)
    for (let i = 1; i <= slices; i++) {
      const b = Math.round((i / slices) * H0)
      const yb = snap(l.y + (b / H0) * l.h)
      const u = 1 - (i - 0.5) / slices
      const o = (sin(t * 0.9 + ph + u * 1.4) + 0.45 * sin(t * 2.1 + ph * 2 + u * 3)) * amp * u * u
      g.drawImage(l.c, 0, a, l.c.width, b - a, l.x + o, ya, l.w, yb - ya)
      a = b
      ya = yb
    }
  }

  // Distant hilltop 3-tier misty ink pagoda crowning the main karst peak (x = 744, y = 218)
  const pagoda = still(704, 168, 86, 90, (g) => {
    const cx = 745
    const baseY = 236
    g.globalAlpha = 0.72
    line(g, '#2f3832', 1.6, cx, baseY - 50, cx, baseY - 62)
    for (let tier = 0; tier < 3; tier++) {
      const ty = baseY - tier * 15
      const tw = 22 - tier * 4.2
      g.fillStyle = '#d7d3be'
      g.fillRect(cx - tw * 0.58, ty - 11, tw * 1.16, 11)
      shape(g, '#313a34', [
        cx - tw,
        ty - 10,
        cx - tw * 0.5,
        ty - 12.5,
        cx - tw * 0.42,
        ty - 17,
        cx,
        ty - 18.5,
        cx + tw * 0.42,
        ty - 17,
        cx + tw * 0.5,
        ty - 12.5,
        cx + tw,
        ty - 10,
        cx,
        ty - 11.5,
        cx - tw,
        ty - 10,
      ])
    }
    g.globalAlpha = 1
  })

  // Far riverside village & misty treeline
  const foot = still(540, 470, 460, 100, (g) => {
    g.globalAlpha = 0.74
    shore(g, (x) => 553 - 5 * sin(x * 0.03) - 9 * Math.exp(-(((x - 740) / 130) ** 2)), 565, 975, 563, ['#7f8767', '#6b7459', '#8e937c'])
    for (let i = 0; i < 36; i++) {
      const x = rr(580, 965)
      const s = rr(8, 20) * (1 - abs(x - 770) / 330)
      if (x > 655 && x < 745) continue
      dabs(g, x, 548 - s * 0.8, s, s * 0.8, 34, GREEN, 1.4, 4, 0.52)
      line(g, '#3a3a30', 1, x, 553, x, 547 - s * 0.4)
    }
    for (const [x, y, s] of [
      [672, 551, 1],
      [701, 553, 1.18],
      [730, 550, 0.92],
    ]) {
      g.fillStyle = '#e5e0cc'
      g.fillRect(x - 11 * s, y - 11 * s, 22 * s, 12 * s)
      g.fillStyle = '#4d463b'
      g.fillRect(x - 2 * s, y - 7 * s, 5 * s, 8 * s)
      shape(g, '#45463d', [
        x - 17.5 * s,
        y - 10 * s,
        x - 8 * s,
        y - 13 * s,
        x - 7 * s,
        y - 20.5 * s,
        x,
        y - 21.5 * s,
        x + 7 * s,
        y - 20.5 * s,
        x + 8 * s,
        y - 13 * s,
        x + 17.5 * s,
        y - 10 * s,
        x,
        y - 12 * s,
        x - 17.5 * s,
        y - 10 * s,
      ])
    }
    dabs(g, 652, 545, 11, 12, 60, GREEN, 1.5, 4, 0.55)
    dabs(g, 752, 543, 13, 14, 70, GREEN, 1.5, 4, 0.55)
  })

  const bankTop = (x: number) =>
    594 - 16 * ease(clamp((x - 1120) / 170)) - 12 * ease(clamp((x - 1450) / 150)) + 2.5 * sin(x * 0.05) + (x < 1150 ? (1150 - x) * 0.5 : 0)

  const bank = still(1070, 520, 560, 130, (g) => {
    shore(g, bankTop, 1092, 1630, 632, ['#8f9268', '#6f7752', '#59604a'])
    for (let i = 0; i < 16; i++) rock(g, rr(1105, 1610), rr(628, 634), rr(8, 24), rr(6, 14))
  })

  const willow = still(1430, 350, 230, 250, (g) => {
    for (const [x, b, s] of [
      [1552, 582, 1],
      [1478, 584, 0.64],
    ]) {
      line(g, '#3a352b', 9 * s, x, b, x - 10 * s, b - 60 * s, x + 8 * s, b - 120 * s, x - 4 * s, b - 160 * s)
      line(g, '#3a352b', 5 * s, x, b - 90 * s, x + 30 * s, b - 140 * s, x + 46 * s, b - 150 * s)
      line(g, '#3a352b', 4 * s, x - 2 * s, b - 110 * s, x - 34 * s, b - 150 * s, x - 50 * s, b - 156 * s)
      for (let i = 0; i < 160 * s; i++) {
        const a = rr(-PI, 0)
        const q = rr(0.4, 1)
        const X = x + cos(a) * 62 * s * q
        const Y = b - 158 * s + sin(a) * 42 * s * q
        const l = rr(42, 128) * s * (1.1 - q * 0.3)
        g.globalAlpha = rr(0.26, 0.78)
        const e = X + cos(a) * rr(4, 20) * s
        line(g, pick(['#5c6b42', '#76824f', '#46553a', '#8b935c']), rr(0.7, 1.6), X, Y, X + cos(a) * 14 * s, Y + l * 0.4, e, Y + l)
        for (let k = 0; k < 5; k++) {
          oval(g, pick(['#5c6b42', '#76824f', '#8b935c']), lerp(X, e, k / 5) + rr(-3, 3), Y + l * (0.3 + k * 0.14), 1.25, 3.5, rr(-0.6, 0.6))
        }
      }
      g.globalAlpha = 1
    }
  })

  const isleTop = (x: number) => 664 - 34 * Math.exp(-(((x - 130) / 150) ** 2)) - 8 * sin(x * 0.021) + (x > 360 ? (x - 360) * 0.24 : 0)
  const isle = still(-20, 600, 560, 120, (g) => {
    shore(g, isleTop, -20, 496, 700, ['#7d8460', '#5f6749', '#4b4c3a'])
    for (let i = 0; i < 17; i++) rock(g, rr(-10, 470), rr(694, 701), rr(10, 32), rr(8, 22))
    for (let i = 0; i < 11; i++) dabs(g, rr(0, 400), rr(650, 680), rr(10, 26), rr(6, 13), 30, GREEN, 1.5, 4, 0.5)
  })

  // Gnarled flowering plum tree with rich 5-petal mineral-pigment blossoms & hanging silk lanterns/sachets
  const tips: Array<[number, number]> = []
  const hang: Array<[number, number]> = []
  const plum = still(-60, 250, 600, 420, (g) => {
    const limb = (x: number, y: number, a: number, len: number, w: number, d: number) => {
      const n = 6
      let px = x
      let py = y
      for (let i = 1; i <= n; i++) {
        a += rr(-0.27, 0.27)
        const nx = px + (cos(a) * len) / n
        const ny = py + (sin(a) * len) / n
        const ww = w * lerp(1, 0.62, i / n)
        line(g, '#392d27', ww, px, py, nx, ny)
        g.globalAlpha = 0.42
        line(g, '#84705e', ww * 0.28, px - ww * 0.24, py, nx - ww * 0.24, ny)
        g.globalAlpha = 1
        if (w > 9 && rnd() > 0.5) {
          g.globalAlpha = 0.6
          oval(g, '#251d19', nx, ny, ww * 0.3, ww * 0.2, a)
          g.globalAlpha = 1
        }
        px = nx
        py = ny
        if (d < 4 && i > 2 && rnd() < 0.34) limb(px, py, a + pick([-1, 1]) * rr(0.5, 1.1), len * rr(0.4, 0.62), ww * 0.5, d + 2)
        if (d >= 2) tips.push([px + rr(-4, 4), py + rr(-4, 4)])
      }
      if (d < 4) {
        const k = d ? 2 : 3
        for (let i = 0; i < k; i++) {
          limb(px, py, a + lerp(-0.75, 0.75, k > 1 ? i / (k - 1) : 0.5) + rr(-0.18, 0.18), len * rr(0.62, 0.84), w * 0.62, d + 1)
        }
      }
    }
    limb(168, 650, -1.75, 105, 30, 0)
    for (const s of [-1, 1]) line(g, '#392d27', 13, 168 + s * 4, 642, 168 + s * 22, 656, 168 + s * 52, 662)

    const flower = (x: number, y: number, r: number, c: string) => {
      const o = rnd() * TAU
      const sq = rr(0.62, 1)
      for (let i = 0; i < 5; i++) {
        const a = o + (i * TAU) / 5
        oval(g, c, x + cos(a) * r * 0.62, y + sin(a) * r * 0.62 * sq, r * 0.54, r * 0.45 * sq, a)
      }
      oval(g, '#7c2f3a', x, y, r * 0.22)
      g.globalAlpha *= 0.9
      for (let i = 0; i < 4; i++) oval(g, '#efd07d', x + rr(-1, 1) * r * 0.36, y + rr(-1, 1) * r * 0.36, 0.75)
    }
    for (const [x, y] of tips) {
      g.globalAlpha = 0.14
      oval(g, '#c8808a', x, y, rr(6, 14), rr(5, 11))
    }
    for (const [x, y] of tips) {
      for (let i = 0; i < 3; i++) {
        g.globalAlpha = rr(0.68, 1)
        flower(x + rr(-10, 10), y + rr(-9, 9), rr(3.1, 6.6), pick(['#dc979e', '#ecbfbe', '#c66f7b', '#f4d6d1', '#b4525f', '#e5abae']))
      }
    }
    g.globalAlpha = 1
    tips
      .filter((p) => p[1] < 520 && p[1] > 330 && p[0] > 10 && p[0] < 430)
      .sort((a, b) => a[0] - b[0])
      .forEach((p, i, A) => {
        const stride = max(1, floor(A.length / 7))
        if (i % stride === min(9, stride - 1)) hang.push(p)
      })
  })

  const perch = still(250, 790, 330, 115, (g) => {
    rock(g, 350, 884, 88, 40)
    rock(g, 436, 886, 72, 30)
    rock(g, 290, 888, 44, 26)
    rock(g, 392, 890, 120, 22)
    dabs(g, 300, 862, 24, 8, 40, GREEN, 1.5, 4, 0.52)
    for (let i = 0; i < 28; i++) {
      const x = rr(262, 480)
      line(g, pick(GREEN), 1, x, 882, x + rr(-4, 4), 872, x + rr(-9, 9), rr(850, 868))
    }
  })

  const reeds = still(-10, 700, 260, 210, (g) => {
    for (let i = 0; i < 58; i++) {
      const x = rr(-5, 212) * rr(0.5, 1)
      const h = rr(52, 152)
      g.globalAlpha = rr(0.46, 0.92)
      line(g, pick(['#4b5236', '#6d6b42', '#3d4431']), rr(1, 2.1), x, 905, x + 4, 905 - h * 0.6, x + rr(-8, 26), 905 - h)
      if (i % 3 === 0) line(g, '#5b3f2b', 4.5, x + rr(6, 12), 905 - h * 0.95, x + rr(8, 16), 905 - h * 0.95 - 15)
    }
    g.globalAlpha = 1
  })

  // Foreground lily pads + blooming lotus blossoms!
  const pads: Array<[number, number, number, number, boolean]> = []
  for (let i = 0; i < 16; i++) pads.push([rr(475, 700), rr(844, 892), rr(8.5, 20), rnd() * TAU, i % 4 === 0])

  /* ---------- Living Scene Entities ---------- */
  const lanes = createBoatLanes()
  const cuju = createCujuState()
  const raft: RaftState = { x: 1010, v: 13.5, y: 586 }
  const cranes: CraneEntity[] = [
    { x: 760, y: 120, s: 1, p: 0 },
    { x: 880, y: 178, s: 0.82, p: 1.3 },
    { x: 1010, y: 112, s: 0.66, p: 2.4 },
  ]
  const flock = Array.from({ length: 26 }, () => ({ x: rr(0, 230), y: rr(0, 90), s: rr(2.4, 4.8), p: rnd() * TAU }))
  const flocks = [
    { x: 470, y: 300, v: 17, a: 0, n: 15 },
    { x: 1120, y: 335, v: 14, a: 11, n: 26 },
  ]
  const clouds = [
    { x: 420, y: 168, s: 1, v: 7 },
    { x: 1290, y: 232, s: 0.85, v: 9 },
    { x: 930, y: 392, s: 0.6, v: 11 },
  ]
  // Floating golden Kongming sky lanterns (appear magically during Dusk & Lantern Night!)
  const skyLanterns = Array.from({ length: 14 }, (_, i) => ({
    x: rr(120, 1500),
    y: rr(40, 490),
    s: rr(0.55, 1.15),
    vy: rr(7, 15),
    vx: rr(-5, -12),
    ph: i * 1.47,
  }))

  const rings: Array<{ x: number; y: number; s: number; a: number; t: number }> = []
  const drops: Array<{ x: number; y: number; vx: number; vy: number; g: number; r: number }> = []
  const petals: Array<{ x: number; y: number; vx: number; vy: number; a: number; w: number; r: number; c: string; land: number; life: number; down?: number }> = []

  const addRing = (x: number, y: number, s: number, a = 0.5) => {
    if (rings.length < 260) rings.push({ x, y, s, a, t: 0 })
  }
  const addSplash = (x: number, y: number, s: number, n: number) => {
    for (let i = 0; i < n && drops.length < 280; i++) {
      drops.push({ x, y, vx: rr(-24, 44) * s, vy: rr(-88, -28) * s, g: y + rr(0, 4) * s, r: rr(0.75, 2.0) * s })
    }
  }
  const addPetal = (burst = false) => {
    const p = tips[floor(Math.random() * tips.length)]
    petals.push({
      x: p[0] + (burst ? Math.random() * 520 : 0),
      y: burst ? p[1] - Math.random() * 210 : p[1],
      vx: -8 - Math.random() * 22,
      vy: 14 + Math.random() * 16,
      a: Math.random() * 6,
      w: 1 + Math.random() * 2.1,
      r: 2.5 + Math.random() * 2.7,
      c: ['#d88f98', '#eec6c4', '#c26c78'][floor(Math.random() * 3)],
      land: 690 + Math.random() * 200,
      life: 9,
    })
  }

  /* ---------- Atmospheric Moods & Audio ---------- */
  const audio = new FestivalAudio()
  let targetMood: Mood = 'morning'
  let duskW = 0
  let nightW = 0

  const setMood = (m: Mood) => {
    targetMood = m
    document.body.classList.toggle('mood-night', m === 'night')
    document.querySelectorAll<HTMLButtonElement>('[data-mood]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.mood === m)
    })
  }

  /* ---------- Sky, Water Laps, Charms & Lotus Drawing ---------- */
  const drawBirds = (g: CanvasRenderingContext2D, t: number) => {
    g.globalAlpha = 0.68
    g.strokeStyle = INK
    g.lineWidth = 1.15
    g.beginPath()
    for (const F of flocks) {
      for (let i = F.a; i < F.n; i++) {
        const b = flock[i]
        const f = sin(t * 7 + b.p) * b.s * 0.75
        const x = F.x + b.x + sin(t * 0.5 + b.p) * 9
        const y = F.y + b.y + cos(t * 0.4 + b.p) * 7
        g.moveTo(x - b.s * 1.6, y - f)
        g.quadraticCurveTo(x - b.s * 0.6, y - f * 0.6 - 1, x, y + 1)
        g.quadraticCurveTo(x + b.s * 0.6, y - f * 0.6 - 1, x + b.s * 1.6, y - f)
      }
    }
    g.stroke()
    g.globalAlpha = 1
  }

  const drawCloud = (g: CanvasRenderingContext2D, c: { x: number; y: number; s: number }, t: number) => {
    g.save()
    g.translate(c.x, c.y + sin(t * 0.3 + c.x * 0.001) * 4)
    g.scale(c.s, c.s)
    g.globalAlpha = 0.64
    const curl = (x: number, y: number, r: number, d: number) => {
      g.beginPath()
      for (let i = 0; i <= 30; i++) {
        const u = i / 30
        const a = u * TAU * 1.35
        const q = r * (1 - u * 0.82)
        const X = x + cos(a) * q * d
        const Y = y - sin(a) * q * 0.66
        if (i) g.lineTo(X, Y)
        else g.moveTo(X, Y)
      }
      g.stroke()
    }
    g.strokeStyle = '#a3754a'
    g.lineWidth = 3.1
    curl(-34, -4, 15, 1)
    curl(2, -9, 20, -1)
    curl(38, -2, 13, -1)
    g.lineWidth = 2.3
    g.beginPath()
    g.moveTo(-74, 10)
    g.quadraticCurveTo(-46, 3, -19, 6)
    g.quadraticCurveTo(6, 13, 30, 7)
    g.quadraticCurveTo(60, 1, 112, 11)
    g.moveTo(-44, 15)
    g.quadraticCurveTo(10, 20, 66, 14)
    g.stroke()
    g.restore()
  }

  const drawSkyLanterns = (g: CanvasRenderingContext2D, t: number, glowAmt: number) => {
    if (glowAmt < 0.04) return
    const halo = getLanternHaloSprite()
    for (const L of skyLanterns) {
      const swayX = sin(t * 0.9 + L.ph) * 6
      const x = L.x + swayX
      const y = L.y
      const r = 10 * L.s
      const hr = r * 3.4
      g.globalAlpha = 0.8 * glowAmt
      g.drawImage(halo, x - hr, y - hr, hr * 2, hr * 2)
      g.globalAlpha = 0.92 * glowAmt
      shape(g, '#e87834', [x - r * 0.55, y - r * 0.75, x + r * 0.55, y - r * 0.75, x + r * 0.38, y + r * 0.68, x - r * 0.38, y + r * 0.68])
      oval(g, '#fff0b8', x, y + r * 0.35, r * 0.3, r * 0.42)
    }
    g.globalAlpha = 1
  }

  const LAP: ReadonlyArray<readonly [number, number, number, number]> = [
    [6, 488, 699, 0.8],
    [1096, 1610, 632, 0.6],
    [572, 972, 562, 0.35],
    [262, 520, 890, 1.1],
  ]

  const drawLaps = (g: CanvasRenderingContext2D, t: number, [a, b, y, s]: readonly [number, number, number, number]) => {
    const count = floor((b - a) / 18)
    g.lineWidth = 1.3 * s
    // Batch all light water laps into 1 single stroke path, and dark laps into 1 single stroke path!
    g.globalAlpha = 0.35
    g.strokeStyle = '#faf8ec'
    g.beginPath()
    for (let i = 0; i < count; i++) {
      if (i % 4 === 0) continue
      const u = (i * 0.618) % 1
      const x = lerp(a, b, u)
      const o = sin(t * 1.3 + i * 2.4)
      const l = (14 + 18 * ((i * 0.37) % 1)) * s
      const Y = y + (1 + ((i * 0.73) % 1) * 7 + o * 1.6) * s
      g.moveTo(x - l + o * 5, Y)
      g.quadraticCurveTo(x, Y + 1.6 * s, x + l + o * 5, Y)
    }
    g.stroke()
    g.strokeStyle = '#4c5c54'
    g.beginPath()
    for (let i = 0; i < count; i += 4) {
      const u = (i * 0.618) % 1
      const x = lerp(a, b, u)
      const o = sin(t * 1.3 + i * 2.4)
      const l = (14 + 18 * ((i * 0.37) % 1)) * s
      const Y = y + (1 + ((i * 0.73) % 1) * 7 + o * 1.6) * s
      g.moveTo(x - l + o * 5, Y)
      g.quadraticCurveTo(x, Y + 1.6 * s, x + l + o * 5, Y)
    }
    g.stroke()
    g.globalAlpha = 1
  }

  const drawSmoke = (g: CanvasRenderingContext2D, t: number) => {
    for (let i = 0; i < 14; i++) {
      const u = (t * 0.11 + i / 14) % 1
      const x = 703 - u * 66 + sin(u * 7 + t * 0.8) * 6 * u
      const y = 533 - u * 78
      g.globalAlpha = 0.2 * sin(u * PI)
      oval(g, '#f4f2e6', x, y, 3 + u * 15, 2 + u * 9)
    }
    g.globalAlpha = 1
  }

  const drawCharms = (g: CanvasRenderingContext2D, t: number, lanternGlow: number) => {
    const halo = lanternGlow > 0.04 ? getLanternHaloSprite() : null
    hang.forEach(([x, y], i) => {
      const a = sin(t * 1.7 + i * 1.9) * 0.17 + sin(t * 0.8 + i) * 0.08
      g.save()
      g.translate(x, y)
      g.rotate(a)
      line(g, '#5b2b22', 1.1, 0, 0, 0, 17)
      if (i % 2) {
        if (halo) {
          g.globalAlpha = 0.72 * lanternGlow
          g.drawImage(halo, -34, 27 - 34, 68, 68)
          g.globalAlpha = 1
        }
        oval(g, lanternGlow > 0.25 ? '#df4222' : '#b8301f', 0, 27, 8.8, 10.4)
        if (lanternGlow > 0.12) {
          g.globalAlpha = 0.68 * lanternGlow
          oval(g, '#ffe69c', 0, 27, 4.4, 6.2)
          g.globalAlpha = 1
        }
        line(g, '#e4b656', 1, -4, 18, -6, 27, -4, 36)
        line(g, '#e4b656', 1, 4, 18, 6, 27, 4, 36)
        g.fillStyle = '#dba94a'
        g.fillRect(-5, 16, 10, 3)
        g.fillRect(-5, 35, 10, 3)
      } else {
        shape(g, '#a62c1d', [0, 16, 9, 24, 8, 32, 0, 38, -8, 32, -9, 24, 0, 16], '#e2b454', 1.2)
      }
      for (let k = -1; k < 2; k++) line(g, '#c4452f', 1, k * 2, 38, k * 2 - a * 8, 46, k * 2.6 - a * 22, 54)
      g.restore()
    })
  }

  const drawLotusFlower = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    for (let i = -2; i <= 2; i++) {
      const a = -PI * 0.5 + i * 0.36
      oval(g, i % 2 === 0 ? '#eab8be' : '#f7dcdf', x + cos(a) * r * 0.5, y - r * 0.25 + sin(a) * r * 0.22, r * 0.48, r * 0.24, a + PI * 0.5)
    }
    oval(g, '#e8c45e', x, y - r * 0.28, r * 0.22, r * 0.14)
  }

  /* ---------- Frame Compositing & Layout ---------- */
  const S = mkCanvas(4, 4, 1)
  const R = mkCanvas(4, 4, 1)
  let sc = 1
  let ox = 0
  let oy = 0
  let panX = 0
  let dpr = 1
  let time = 0
  let sprint = 0
  let sprintSmooth = 0
  let frameCount = 0
  let rflDirty = true
  const RFL_DIV = 3 // 1/3 scale reflection canvas (55% fewer pixels; indistinguishable after shader water ripples!)
  const plaques = [...document.querySelectorAll<HTMLButtonElement>('.plaque')]

  // Pre-bind static uniform sampler slots once!
  gl.useProgram(finalProg.p)
  gl.uniform1i(finalProg.u('bg'), 0)
  gl.uniform1i(finalProg.u('obj'), 1)
  gl.uniform1i(finalProg.u('rfl'), 2)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)

  function layout(): void {
    // Cap pixel budget cleanly (~2.1M px max, dpr <= 1.5) for silky 60fps & low GPU/CPU power draw!
    dpr = min(window.devicePixelRatio || 1, 1.5, sqrt(2.1e6 / Math.max(1, window.innerWidth * window.innerHeight)))
    const w = Math.round(window.innerWidth * dpr)
    const h = Math.round(window.innerHeight * dpr)
    const rw = max(1, Math.round(w / RFL_DIV))
    const rh = max(1, Math.round(h / RFL_DIV))
    if (view.width !== w || view.height !== h) {
      view.width = w
      view.height = h
      S[0].width = w
      S[0].height = h
      R[0].width = rw
      R[0].height = rh
      // Allocate GPU texture storage ONCE on resize so per-frame updates use fast zero-alloc texSubImage2D!
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, objTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, rflTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    }
    rflDirty = true

    sc = max(w / W, h / H)
    const m = max(0, (W - w / sc) / 2)
    panX = clamp(panX, -m, m)
    ox = m + panX
    oy = max(0, H - h / sc) * 0.62
    for (const p of plaques) {
      const px = Number(p.dataset.x)
      const py = Number(p.dataset.y)
      const X = ((px - ox) * sc) / dpr
      const Y = ((py - oy) * sc) / dpr
      const k = clamp((sc / dpr) * 1.05, 0.72, 1.25)
      p.style.transform = `translate(calc(${X}px - 50%),${Y}px) scale(${k})`
      p.style.visibility = X < 24 || X > window.innerWidth - 24 ? 'hidden' : 'visible'
    }
  }

  const mirror = (g: CanvasRenderingContext2D, y: number, fn: () => void) => {
    g.save()
    g.translate(0, 2 * y)
    g.scale(1, -1)
    fn()
    g.restore()
  }

  function paint(t: number, updateReflection: boolean): void {
    const [cs, g] = S
    const [cr, r] = R
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, cs.width, cs.height)
    g.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc)
    g.lineCap = g.lineJoin = 'round'

    const ballSample = sampleCujuBall(cuju, t, bankTop)
    const [far, mid, near] = lanes
    const lanternGlow = clamp(duskW * 0.72 + nightW * 1.1)

    let boatExcitement = 0
    let nearestX = 900
    for (const b of lanes) {
      if (b.id > 0) {
        const q = Math.exp(-(((b.x - 430) / 330) ** 2))
        if (q > boatExcitement) {
          boatExcitement = q
          nearestX = b.x
        }
      }
    }

    // Blurred water reflection canvas updated at 30 Hz (cuts 50% reflection CPU + GPU uploads; water ripples stay 60fps!)
    if (updateReflection) {
      r.setTransform(1, 0, 0, 1, 0, 0)
      r.clearRect(0, 0, cr.width, cr.height)
      r.setTransform(sc / RFL_DIV, 0, 0, sc / RFL_DIV, (-ox * sc) / RFL_DIV, (-oy * sc) / RFL_DIV)
      r.lineCap = r.lineJoin = 'round'

      mirror(r, 563, () => put(r, foot))
      mirror(r, raft.y, () => drawRaftman(r, raft, t))
      mirror(r, 630, () => {
        sway(r, willow, t, 5, 2, 10)
        put(r, bank)
        drawCujuGoal(r, t, cuju, bankTop, drawFlag)
        CUJU_PLAYERS.forEach((p, i) => drawCujuPlayer(r, p, i, t, ballSample, cuju, bankTop))
      })
      mirror(r, far.y, () => drawDragonBoat(r, far, t, sprintSmooth, lanternGlow, true))
      mirror(r, 697, () => {
        sway(r, plum, t, 6, 0, 10)
        drawCharms(r, t, lanternGlow)
        put(r, isle)
      })
      mirror(r, mid.y, () => drawDragonBoat(r, mid, t, sprintSmooth, lanternGlow, true))
      mirror(r, near.y, () => drawDragonBoat(r, near, t, sprintSmooth, lanternGlow, true))
      mirror(r, 888, () => {
        put(r, perch)
        drawFamily(r, t, nearestX, boatExcitement, cuju.cheer)
      })
    }

    // Foreground scene (far to near)
    put(g, pagoda)
    drawSkyLanterns(g, t, clamp(duskW * 0.32 + nightW))
    clouds.forEach((c) => drawCloud(g, c, t))
    drawBirds(g, t)
    put(g, foot)
    drawLaps(g, t, LAP[2])
    drawSmoke(g, t)
    drawRaftman(g, raft, t)

    sway(g, willow, t, 5, 2, 20)
    put(g, bank)
    drawLaps(g, t, LAP[1])
    drawCujuGoal(g, t, cuju, bankTop, drawFlag)
    CUJU_PLAYERS.forEach((p, i) => drawCujuPlayer(g, p, i, t, ballSample, cuju, bankTop))
    drawCujuBall(g, ballSample, cuju, t)

    const drawRingsBand = (a: number, z: number) => {
      for (const q of rings) {
        if (q.y >= a && q.y < z) {
          const u = q.t / 2.1
          g.globalAlpha = (1 - u) * q.a
          g.strokeStyle = '#faf8ec'
          g.lineWidth = 1.5 * q.s
          g.beginPath()
          g.ellipse(q.x, q.y, (5 + u * 42) * q.s, (1.4 + u * 10.5) * q.s, 0, 0, TAU)
          g.stroke()
          g.globalAlpha *= 0.45
          g.strokeStyle = '#46564e'
          g.lineWidth = 0.9 * q.s
          g.beginPath()
          g.ellipse(q.x, q.y + 1.4 * q.s, (3 + u * 36) * q.s, (1 + u * 9) * q.s, 0, 0, TAU)
          g.stroke()
        }
      }
      g.globalAlpha = 1
    }

    drawRingsBand(0, 680)
    drawBoatWake(g, far, t, sprintSmooth)
    drawDragonBoat(g, far, t, sprintSmooth, lanternGlow, false)

    put(g, isle)
    drawLaps(g, t, LAP[0])
    sway(g, plum, t, 6, 0, 20)
    drawCharms(g, t, lanternGlow)

    drawRingsBand(680, 760)
    drawBoatWake(g, mid, t, sprintSmooth)
    drawDragonBoat(g, mid, t, sprintSmooth, lanternGlow, false)

    drawRingsBand(760, 840)
    drawBoatWake(g, near, t, sprintSmooth)
    drawDragonBoat(g, near, t, sprintSmooth, lanternGlow, false)

    drawRingsBand(840, 999)
    for (const d of drops) {
      g.globalAlpha = 0.86
      oval(g, '#fcfaf0', d.x, d.y, d.r)
    }
    g.globalAlpha = 1

    // Swaying lotus pads + blooming festival lotus blossoms!
    for (const [x, y, q, a, hasFlower] of pads) {
      const Y = y + sin(t * 1.2 + a) * 1.2
      const X = x + sin(t * 0.7 + a) * 2
      g.globalAlpha = 0.92
      g.fillStyle = q > 13 ? '#7c8d5a' : '#929f69'
      g.beginPath()
      g.moveTo(X, Y)
      g.ellipse(X, Y, q, q * 0.36, 0, a, a + 5.7)
      g.closePath()
      g.fill()
      g.strokeStyle = '#4e5d3b'
      g.lineWidth = 0.85
      g.stroke()
      if (hasFlower) drawLotusFlower(g, X + 2, Y - 1, q * 0.56)
    }
    g.globalAlpha = 1

    put(g, perch)
    drawLaps(g, t, LAP[3])
    drawFamily(g, t, nearestX, boatExcitement, cuju.cheer)
    sway(g, reeds, t, 13, 1, 18)

    for (const p of petals) {
      g.globalAlpha = clamp(p.life)
      oval(g, p.c, p.x, p.y, p.r, p.down ? p.r * 0.42 : p.r * (0.25 + 0.6 * abs(sin(p.a))), p.a * 0.5)
    }
    g.globalAlpha = 1

    cranes.forEach((c) => drawCrane(g, c, t))
  }

  function step(dt: number): void {
    time += dt
    sprint = max(0, sprint - dt)
    sprintSmooth = lerp(sprintSmooth, sprint > 0 ? 1 : 0, 1 - Math.exp(-dt * 2.8))

    // Smooth atmospheric transitions (Morning Mist / Golden Dusk / Lantern Night)
    const td = targetMood === 'dusk' ? 1 : 0
    const tn = targetMood === 'night' ? 1 : 0
    const mRate = 1 - Math.exp(-dt * 2.4)
    duskW += (td - duskW) * mRate
    nightW += (tn - nightW) * mRate

    updateCuju(cuju, dt, time, bankTop, () => audio.playGoalFanfare())

    const loop = (o: { x: number }, pad: number) => {
      if (o.x < -pad) o.x = W + pad
    }
    for (const b of lanes) {
      b.k = lerp(b.k, sprint > 0 ? 1.78 : 1, 1 - Math.exp(-dt * 1.8))
      const before = b.ph
      b.ph += dt * 0.84 * (0.55 + 0.45 * b.k) * (1 + b.id * 0.02)
      b.x -= b.v * b.k * (1 + 0.32 * sin((b.ph - 0.02) * TAU)) * dt
      loop(b, 370 * b.s)

      const pass = (k: number) => floor(before - k) !== floor(b.ph - k)
      const at = (x: number, o: number) => b.x + (x + o) * b.s
      if (pass(0.03)) {
        if (b.id === 2 && b.x > -100 && b.x < W + 100) audio.playDrum(0.75 + sprintSmooth * 0.4)
        SEATS.forEach((x, i) => {
          addSplash(at(x, -58), b.y, b.s, 2)
          if (i % 2 === 0) addRing(at(x, -58), b.y + 4 * b.s, b.s * 0.72, 0.56)
        })
      }
      if (pass(0.5)) {
        if (b.id === 2 && sprintSmooth > 0.25 && b.x > -100 && b.x < W + 100) audio.playDrum(0.6)
      }
      if (pass(0.46)) {
        if (b.id === 2 && b.x > 0 && b.x < W) audio.playSplash(0.35 + sprintSmooth * 0.3)
        SEATS.forEach((x, i) => {
          addSplash(at(x, -4), b.y, b.s * 0.82, 1)
          if (i % 2) addRing(at(x, -4), b.y + 6 * b.s, b.s * 0.92, 0.52)
        })
      }
    }

    raft.x -= raft.v * dt
    loop(raft, 60)
    cranes.forEach((c, i) => {
      c.x -= (36 + i * 1.6) * dt
      loop(c, 95)
    })
    flocks.forEach((f) => {
      f.x -= f.v * dt
      if (f.x < -280) f.x = W + 40
    })
    clouds.forEach((c) => {
      c.x -= c.v * dt
      loop(c, 130)
    })
    for (const L of skyLanterns) {
      L.x += L.vx * dt
      L.y -= L.vy * dt
      if (L.y < -30) {
        L.y = 510
        L.x = rr(150, 1520)
      }
      if (L.x < -40) L.x = W + 40
    }

    for (let i = rings.length; i--; ) {
      if ((rings[i].t += dt) > 2.1) rings.splice(i, 1)
    }
    for (let i = drops.length; i--; ) {
      const d = drops[i]
      d.vy += 192 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      if (d.y > d.g + 1 && d.vy > 0) drops.splice(i, 1)
    }
    if (petals.length < 48 && Math.random() < dt * 4.2) addPetal(false)
    for (let i = petals.length; i--; ) {
      const p = petals[i]
      if (p.down) {
        p.x -= 7 * dt
        p.life -= dt
      } else {
        p.a += p.w * dt * 2
        p.x += (p.vx + sin(p.a) * 20) * dt
        p.y += (p.vy + cos(p.a * 1.3) * 9) * dt
        if (p.y > p.land) {
          p.down = 1
          p.life = 4
          addRing(p.x, p.y, 0.3, 0.42)
        }
      }
      if (p.life <= 0 || p.x < -20) petals.splice(i, 1)
    }
  }

  function show(uploadReflection: boolean): void {
    gl.viewport(0, 0, view.width, view.height)
    gl.useProgram(finalProg.p)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, bgTex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, objTex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, S[0])
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, rflTex)
    if (uploadReflection) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, R[0])
    }
    gl.uniform2f(finalProg.u('res'), view.width, view.height)
    gl.uniform2f(finalProg.u('off'), ox, oy)
    gl.uniform1f(finalProg.u('sc'), sc)
    gl.uniform1f(finalProg.u('t'), time)
    gl.uniform1f(finalProg.u('uDusk'), duskW)
    gl.uniform1f(finalProg.u('uNight'), nightW)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const draw = (forceRfl = false) => {
    const doRfl = forceRfl || rflDirty || (frameCount & 1) === 0
    frameCount++
    rflDirty = false
    paint(time, doRfl)
    show(doRfl)
  }

  /* ---------- Interactive Controls & Direct Canvas Clicks ---------- */
  const hint = document.getElementById('hint')
  const dismissHint = () => hint?.classList.add('is-hidden')
  window.setTimeout(dismissHint, 8000)

  let playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let rafId = 0
  let last = 0
  const playBtn = document.getElementById('play') as HTMLButtonElement
  const syncPlayLabel = () => {
    playBtn.textContent = playing ? 'Pause' : 'Play'
  }
  syncPlayLabel()

  const scheduleLoop = () => {
    if (!playing || document.hidden || rafId) return
    last = 0
    rafId = requestAnimationFrame(tick)
  }
  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    last = 0
  }

  playBtn.onclick = () => {
    playing = !playing
    syncPlayLabel()
    if (playing) scheduleLoop()
    else stopLoop()
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop()
    else if (playing) scheduleLoop()
  })

  const soundBtn = document.getElementById('sound-btn') as HTMLButtonElement
  soundBtn.onclick = () => {
    dismissHint()
    const on = audio.toggle()
    soundBtn.classList.toggle('is-active', on)
    soundBtn.setAttribute('aria-pressed', String(on))
    soundBtn.textContent = on ? 'Sound On' : 'Sound Off'
  }

  document.querySelectorAll<HTMLButtonElement>('[data-mood]').forEach((b) => {
    b.onclick = () => {
      dismissHint()
      setMood((b.dataset.mood as Mood) || 'morning')
      rflDirty = true
      if (!playing) draw(true)
    }
  })

  const ACT: Record<string, () => void> = {
    sprint() {
      sprint = 5.5
      audio.playDrum(1.1)
    },
    goal() {
      triggerCujuShot(cuju, time)
    },
    petals() {
      for (let i = 0; i < 160; i++) addPetal(true)
      audio.playPetalCascade()
    },
  }

  plaques.forEach((p) => {
    p.onclick = () => {
      dismissHint()
      const act = p.dataset.do
      if (act && ACT[act]) ACT[act]()
      p.classList.add('is-triggered')
      window.setTimeout(() => p.classList.remove('is-triggered'), 650)
      if (!playing) {
        playing = true
        syncPlayLabel()
        scheduleLoop()
      }
    }
  })

  let grab: [number, number] | null = null
  view.onpointerdown = (e) => {
    dismissHint()
    grab = [e.clientX, panX]
    view.setPointerCapture(e.pointerId)
    const x = (e.clientX * dpr) / sc + ox
    const y = (e.clientY * dpr) / sc + oy
    // Clicking the plum tree shakes down fresh petals; clicking Cuju shoots; clicking river spawns ink ripples!
    if (x < 420 && y > 260 && y < 640) {
      for (let i = 0; i < 65; i++) addPetal(true)
      audio.playPetalCascade()
    } else if (x > 1180 && x < 1540 && y > 470 && y < 630) {
      triggerCujuShot(cuju, time)
    } else if (y > HOR + 12) {
      const s = 0.4 + (y - HOR) / 340
      addRing(x, y, s * 1.5, 0.9)
      addRing(x, y, s * 0.85, 0.9)
      addSplash(x, y, s, 8)
      audio.playSplash(0.6)
    }
  }
  view.onpointermove = (e) => {
    if (grab) {
      panX = grab[1] - ((e.clientX - grab[0]) * dpr) / sc
      layout()
      if (!playing) draw(true)
    }
  }
  view.onpointerup = view.onpointercancel = () => {
    grab = null
  }
  window.addEventListener('resize', () => {
    layout()
    draw(true)
  })

  layout()
  for (let i = 0; i < 165; i++) step(1 / 30)
  draw(true)

  function tick(now: number): void {
    rafId = 0
    if (!playing || document.hidden) return
    const dt = last ? min(0.05, (now - last) / 1000) : 1 / 60
    last = now
    step(dt)
    draw(false)
    rafId = requestAnimationFrame(tick)
  }
  scheduleLoop()

  ;(window as unknown as { river?: unknown }).river = {
    step,
    draw: () => draw(true),
    lanes,
    setMood,
    trigger: (k: string) => ACT[k]?.(),
    pause: () => {
      playing = false
      stopLoop()
      syncPlayLabel()
    },
  }
}

bootstrap()
