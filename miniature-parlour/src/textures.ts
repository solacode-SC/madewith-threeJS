import * as THREE from 'three'
import { PI, TAU, cos, floor, max, sin } from './geometry'

export interface ParlourMaterials {
  wall: THREE.MeshPhysicalMaterial
  card: THREE.MeshPhysicalMaterial
  wood: THREE.MeshPhysicalMaterial
  dark: THREE.MeshPhysicalMaterial
  floral: THREE.MeshPhysicalMaterial
  stripe: THREE.MeshPhysicalMaterial
  rug: THREE.MeshPhysicalMaterial
  fringe: THREE.MeshPhysicalMaterial
  black: THREE.MeshPhysicalMaterial
  soot: THREE.MeshPhysicalMaterial
  edge: THREE.MeshPhysicalMaterial
  tole: THREE.MeshPhysicalMaterial
  china: THREE.MeshPhysicalMaterial
  blue: THREE.MeshPhysicalMaterial
  silver: THREE.MeshPhysicalMaterial
  bronze: THREE.MeshPhysicalMaterial
  gold: THREE.MeshPhysicalMaterial
  glass: THREE.MeshPhysicalMaterial
  green: THREE.MeshPhysicalMaterial
  rosePetal: THREE.MeshPhysicalMaterial
  leafGreen: THREE.MeshPhysicalMaterial
  cake: THREE.MeshPhysicalMaterial
  icing: THREE.MeshPhysicalMaterial
  page: THREE.MeshPhysicalMaterial
  slat: THREE.MeshPhysicalMaterial
  log: THREE.MeshPhysicalMaterial
  ember: THREE.MeshStandardMaterial
  wax: THREE.MeshPhysicalMaterial
  botanical: THREE.MeshPhysicalMaterial
  p1: THREE.MeshPhysicalMaterial
  p2: THREE.MeshPhysicalMaterial
  ovalPic: THREE.MeshPhysicalMaterial
  vaseFloral: THREE.MeshPhysicalMaterial
  books: THREE.MeshPhysicalMaterial[]
  dispose: () => void
}

/**
 * Generates all bespoke hand-painted Victorian papers, rose chintz upholstery,
 * Aubusson rug, painted tole, aged wood grain & antique portraits on Canvas2D.
 * Tuned for ultra-fast startup (~160 ms) and crisp miniature detail with low VRAM.
 */
export function createParlourMaterials(anisotropy: number): ParlourMaterials {
  let seed = 5
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const rr = (a: number, b: number) => a + (b - a) * rnd()
  const pick = <T,>(a: readonly T[]): T => a[floor(rnd() * a.length)]

  const textures: THREE.Texture[] = []
  const materials: THREE.Material[] = []

  const mk = (w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.lineCap = g.lineJoin = 'round'
    return [c, g]
  }

  const tex = (c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = Math.min(8, anisotropy)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    textures.push(t)
    return t
  }

  // Tile a botanical painting over all 9 wraparound neighbours for seamless wallpaper & chintz
  function tiled(n: number, s: number, fn: (g: CanvasRenderingContext2D, n: number) => void): HTMLCanvasElement {
    const [c, g] = mk(n)
    for (let i = -1; i < 2; i++) {
      for (let j = -1; j < 2; j++) {
        seed = s
        g.save()
        g.translate(i * n, j * n)
        fn(g, n)
        g.restore()
      }
    }
    g.globalAlpha = 1
    return c
  }

  function rose(g: CanvasRenderingContext2D, x: number, y: number, r: number, [deep, mid, pale]: readonly [string, string, string]): void {
    const a0 = rr(0, TAU)
    for (const [q, n, s] of [
      [0.66, 7, 0.44],
      [0.42, 6, 0.36],
      [0.2, 4, 0.27],
    ] as const) {
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * TAU + q * 3 + rr(-0.2, 0.2)
        const px = x + cos(a) * r * q
        const py = y + sin(a) * r * q * 0.92
        const R = r * s * rr(0.85, 1.15)
        const gr = g.createRadialGradient(px + cos(a) * R * 0.5, py + sin(a) * R * 0.5, R * 0.1, px, py, R * 1.1)
        gr.addColorStop(0, pale)
        gr.addColorStop(0.55, mid)
        gr.addColorStop(1, deep)
        g.globalAlpha = rr(0.62, 0.9)
        g.fillStyle = gr
        g.beginPath()
        for (let k = 0; k <= 12; k++) {
          const b = (k / 12) * TAU
          const w = R * (1 + 0.13 * sin(b * 3 + i) + 0.08 * sin(b * 5 + a))
          g.lineTo(px + cos(b) * w, py + sin(b) * w * 0.88)
        }
        g.fill()
        g.globalAlpha = 0.42
        g.strokeStyle = deep
        g.lineWidth = r * 0.028
        g.beginPath()
        g.arc(px, py, R * 0.86, a + PI * 0.62, a + PI * 1.38)
        g.stroke()
        g.globalAlpha = 0.5
        g.strokeStyle = pale
        g.lineWidth = r * 0.045
        g.beginPath()
        g.arc(px, py, R * 0.84, a - 0.75, a + 0.75)
        g.stroke()
      }
    }
    g.globalAlpha = 0.75
    g.strokeStyle = deep
    g.lineWidth = r * 0.05
    g.beginPath()
    for (let k = 0; k < 20; k++) {
      const b = k * 0.5
      const q = r * 0.02 + k * r * 0.0085
      g.lineTo(x + cos(b) * q, y + sin(b) * q)
    }
    g.stroke()
    g.globalAlpha = 1
  }

  function leaf(g: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, w: number, [dk, lt]: readonly [string, string]): void {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    const gr = g.createLinearGradient(0, -w, 0, w)
    gr.addColorStop(0, lt)
    gr.addColorStop(0.52, lt)
    gr.addColorStop(0.56, dk)
    gr.addColorStop(1, dk)
    g.fillStyle = gr
    g.globalAlpha = rr(0.72, 0.95)
    const k = rr(-0.25, 0.25) * w
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(l * 0.25, -w * 1.1, l * 0.7, -w * 0.9 + k, l, k)
    g.bezierCurveTo(l * 0.7, w * 0.8 + k, l * 0.25, w * 1.05, 0, 0)
    g.fill()
    g.globalAlpha = 0.5
    g.strokeStyle = '#36513f'
    g.lineWidth = max(0.6, l * 0.016)
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(l * 0.5, 0, l * 0.96, k)
    for (let i = 1; i < 5; i++) {
      const u = i / 5.4
      g.moveTo(l * u, k * u * u)
      g.lineTo(l * (u + 0.13), -w * 0.55 * sin(PI * u))
      g.moveTo(l * u, k * u * u)
      g.lineTo(l * (u + 0.13), w * 0.55 * sin(PI * u))
    }
    g.stroke()
    g.restore()
    g.globalAlpha = 1
  }

  const CORAL: ReadonlyArray<readonly [string, string, string]> = [
    ['#c65f50', '#e39a86', '#f6d3c4'],
    ['#c9705f', '#e8a795', '#f8ddd0'],
    ['#bd5a5c', '#dc9090', '#f3cdc8'],
  ]
  const PEACH: readonly [string, string, string] = ['#d18f58', '#ecc08f', '#faead0']
  const GREENS: ReadonlyArray<readonly [string, string]> = [
    ['#48694f', '#7f9f78'],
    ['#3d6350', '#6b9079'],
    ['#6f7f45', '#a9b377'],
    ['#587a55', '#93ad83'],
  ]

  function bloom(g: CanvasRenderingContext2D, x: number, y: number, r: number, pal: readonly [string, string, string]): void {
    const n = 6 + floor(rnd() * 4)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU * 0.62 + PI * 1.19 + rr(-0.2, 0.2)
      leaf(g, x + cos(a) * r * 0.7, y + sin(a) * r * 0.7, a, r * rr(0.7, 1.1), r * 0.26, pick(GREENS))
    }
    rose(g, x, y, r, pal)
  }

  function sprig(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    a: number,
    l: number,
    s: number,
    pal: readonly [string, string, string] | null
  ): void {
    let px = x
    let py = y
    const n = 8
    for (let i = 1; i <= n; i++) {
      a += rr(-0.34, 0.34)
      const nx = px + (cos(a) * l) / n
      const ny = py + (sin(a) * l) / n
      g.globalAlpha = 0.85
      g.strokeStyle = '#56704c'
      g.lineWidth = s * 0.085 * (1.25 - (i / n) * 0.7)
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(nx, ny)
      g.stroke()
      if (i > 1) {
        for (const d of i % 2 ? [-1] : [1, -1]) {
          if (rnd() < 0.82) leaf(g, nx, ny, a + d * rr(0.5, 1.1), s * rr(0.7, 1.25), s * rr(0.2, 0.32), pick(GREENS))
        }
      }
      px = nx
      py = ny
    }
    if (pal) {
      leaf(g, px, py, a - 0.4, s * 0.5, s * 0.13, GREENS[1])
      leaf(g, px, py, a + 0.4, s * 0.5, s * 0.13, GREENS[1])
      rose(g, px + cos(a) * s * 0.25, py + sin(a) * s * 0.25, s * 0.36, pal)
    }
  }

  // Hand-painted Victorian rose wallpaper (1024px seamless tile — crisp close up & 4x faster boot!)
  const wallpaper = tiled(1024, 41, (g, n) => {
    const sc = n / 2048
    g.fillStyle = '#f6f2e8'
    g.fillRect(0, 0, n, n)
    const P: Array<[number, number, number, number]> = [
      [250, 300, 150, 0],
      [930, 170, 118, 1],
      [1560, 330, 160, 2],
      [620, 760, 150, 1],
      [1230, 820, 126, 3],
      [1850, 900, 140, 0],
      [270, 1240, 130, 3],
      [880, 1390, 165, 0],
      [1500, 1330, 142, 1],
      [540, 1800, 140, 2],
      [1210, 1850, 150, 3],
      [1880, 1700, 155, 1],
    ]
    for (const [x, y] of P) {
      for (let i = 0; i < 3; i++) {
        sprig(g, x * sc, y * sc, (i * TAU) / 3 + rr(-0.7, 0.7) + x, rr(280, 480) * sc, rr(72, 116) * sc, rnd() < 0.6 ? pick([...CORAL, PEACH]) : null)
      }
    }
    for (let i = 0; i < 20; i++) {
      const x = ((i % 5) + 0.5 + rr(-0.4, 0.4)) * (n / 5)
      const y = (floor(i / 5) + 0.5 + rr(-0.4, 0.4)) * (n / 5)
      sprig(g, x, y, rr(0, TAU), rr(180, 300) * sc, rr(60, 84) * sc, pick([...CORAL, PEACH]))
    }
    for (const [x, y, r, k] of P) {
      bloom(g, x * sc, y * sc, r * 0.94 * sc, k === 3 ? PEACH : CORAL[k])
      if (rnd() < 0.75) {
        rose(g, (x + r * rr(0.7, 1) * pick([-1, 1])) * sc, (y + r * rr(0.5, 0.85)) * sc, r * 0.5 * sc, pick([...CORAL, PEACH]))
      }
    }
  })

  // Rose chintz upholstery fabric (512px)
  const floral = tiled(512, 17, (g, n) => {
    const sc = n / 1024
    g.fillStyle = '#f3ecdb'
    g.fillRect(0, 0, n, n)
    for (let i = 0; i < 36; i++) {
      sprig(g, rr(0, n), rr(0, n), rr(0, TAU), rr(110, 190) * sc, rr(24, 36) * sc, rnd() < 0.5 ? pick(CORAL) : null)
    }
    for (let i = 0; i < 25; i++) {
      bloom(
        g,
        ((i % 5) + 0.5 + rr(-0.3, 0.3)) * (n / 5),
        (floor(i / 5) + 0.5 + rr(-0.3, 0.3)) * (n / 5),
        rr(24, 42) * sc,
        pick([
          ['#b9606d', '#d9939c', '#f2cfd0'] as const,
          ['#c0635a', '#de9a8c', '#f5d6ca'] as const,
          PEACH,
        ])
      )
    }
  })

  // Cream & antique-gold Regency stripe upholstery (512px)
  const stripe = tiled(512, 23, (g, n) => {
    const sc = n / 1024
    g.fillStyle = '#f0e8d4'
    g.fillRect(0, 0, n, n)
    for (let i = 0; i < 11; i++) {
      const x = ((i + 0.5) * n) / 11
      g.globalAlpha = 0.34
      g.fillStyle = '#d9cda6'
      g.fillRect(x - 15 * sc, 0, 30 * sc, n)
      for (const [d, c, w, a] of [
        [-15, '#8f7a45', 5, 0.8],
        [14, '#a98672', 4, 0.75],
        [0, '#bba768', 3, 0.55],
      ] as const) {
        g.globalAlpha = a
        g.fillStyle = c
        g.fillRect(x + (d - w / 2) * sc, 0, w * sc, n)
      }
    }
    g.globalAlpha = 1
    for (let i = 0; i < 15; i++) {
      const x = ((i % 4) + 0.5) * (n / 4) + rr(-34, 34) * sc
      const y = (floor(i / 4) + 0.5) * (n / 4) + rr(-34, 34) * sc
      sprig(g, x, y, rr(0, TAU), rr(70, 120) * sc, 27 * sc, null)
      if (i % 2) rose(g, x, y, rr(13, 20) * sc, pick([CORAL[0], PEACH]))
    }
  })

  // Pink woven rose parlour rug (1024x576)
  const rugCanvas = (() => {
    const W = 1024
    const H = 576
    const [c, g] = mk(W, H)
    seed = 77
    g.fillStyle = '#e8c2b2'
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 600; i++) {
      g.globalAlpha = rr(0.03, 0.12)
      g.fillStyle = pick(['#f8dfd0', '#dc9c8e', '#e6b0a2', '#f3d2c2'])
      g.beginPath()
      g.ellipse(rr(0, W), rr(0, H), rr(12, 78), rr(4, 18), rr(-0.2, 0.2), 0, TAU)
      g.fill()
    }
    for (let k = 0; k < 160; k++) {
      const x = rr(0, W)
      const y = rr(0, H)
      const rw = rr(36, 115)
      const rh = rr(9, 28)
      for (let i = 0; i < 45; i++) {
        g.globalAlpha = rr(0.08, 0.42)
        g.strokeStyle = pick(['#b5605a', '#c47369', '#d08c80', '#a9544f'])
        g.lineWidth = rr(0.6, 2.8)
        const a = x + (rnd() + rnd() - 1) * rw
        const b = y + (rnd() + rnd() - 1) * rh
        const l = rr(4, 26)
        g.beginPath()
        g.moveTo(a, b)
        g.quadraticCurveTo(a + l * 0.5, b + rr(-5, 5), a + l, b + rr(-4, 4))
        g.stroke()
      }
    }
    for (let k = 0; k < 44; k++) {
      const x = rr(0, W)
      const y = rr(0, H)
      const r = rr(10, 21)
      g.save()
      g.translate(x, y)
      g.scale(1, 0.62)
      rose(g, 0, 0, r, ['#b85a58', '#d58c82', '#efc5b8'])
      g.restore()
    }
    // Delicate Victorian woven border framing the pink rug
    g.globalAlpha = 0.45
    g.strokeStyle = '#a8534e'
    g.lineWidth = 4
    g.strokeRect(26, 22, W - 52, H - 44)
    g.lineWidth = 1.5
    g.strokeRect(36, 31, W - 72, H - 62)
    g.globalAlpha = 1
    return c
  })()

  function wood(base: string, streaks: readonly string[], n = 512, a = 0.3): HTMLCanvasElement {
    const [c, g] = mk(n)
    seed = 9
    g.fillStyle = base
    g.fillRect(0, 0, n, n)
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = rr(0.04, a)
      g.strokeStyle = pick(streaks)
      g.lineWidth = rr(0.5, 2.6)
      const x = rr(0, n)
      const y = rr(-n * 0.2, n)
      const l = rr(35, 240)
      g.beginPath()
      g.moveTo(x, y)
      g.bezierCurveTo(x + rr(-5, 5), y + l * 0.3, x + rr(-5, 5), y + l * 0.6, x + rr(-3, 3), y + l)
      g.stroke()
    }
    g.globalAlpha = 1
    return c
  }

  // Painted black-green Victorian floral toleware (512px)
  const tole = tiled(512, 63, (g, n) => {
    const sc = n / 1024
    g.fillStyle = '#2d352b'
    g.fillRect(0, 0, n, n)
    for (let i = 0; i < 65; i++) {
      const x = rr(0, n)
      const y = rr(0, n)
      for (let k = 0; k < 3; k++) {
        leaf(
          g,
          x,
          y,
          rr(0, TAU),
          rr(30, 54) * sc,
          rr(7, 12) * sc,
          pick([
            ['#4d5a38', '#7f8450'] as const,
            ['#6e5c33', '#a18a52'] as const,
            ['#39503f', '#667a58'] as const,
          ])
        )
      }
    }
    for (let i = 0; i < 32; i++) rose(g, rr(0, n), rr(0, n), rr(11, 19) * sc, ['#8d3f33', '#c9745c', '#ecc0a0'])
    for (let i = 0; i < 16; i++) {
      rose(
        g,
        ((i % 4) + 0.5) * (n / 4) + rr(-40, 40) * sc,
        (floor(i / 4) + 0.5) * (n / 4) + rr(-40, 40) * sc,
        rr(40, 60) * sc,
        pick([
          ['#93352f', '#cf6d5e', '#f0b9a4'] as const,
          ['#a24a38', '#d98a6e', '#f4cfb2'] as const,
        ])
      )
    }
  })

  // Woven linen grain bump (256px)
  const grainCanvas = (() => {
    const [c, g] = mk(256)
    const im = g.createImageData(256, 256)
    seed = 3
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const w = 0.5 + 0.25 * sin((x * TAU) / 4) * ((y >> 1) & 1 ? 1 : -1) + 0.2 * (rnd() - 0.5)
        const k = w * 255
        im.data.set([k, k, k, 255], (y * 256 + x) * 4)
      }
    }
    g.putImageData(im, 0, 0)
    return c
  })()

  // Archival cotton paper fiber bump (256px)
  const paperCanvas = (() => {
    const [c, g] = mk(256)
    seed = 3
    const im = g.createImageData(256, 256)
    for (let i = 0; i < 256 * 256; i++) {
      const k = 110 + rnd() * 36
      im.data.set([k, k, k, 255], i * 4)
    }
    g.putImageData(im, 0, 0)
    for (let i = 0; i < 400; i++) {
      g.globalAlpha = 0.16
      g.strokeStyle = rnd() > 0.5 ? '#fff' : '#000'
      g.lineWidth = rr(0.5, 1.5)
      const x = rr(0, 256)
      const y = rr(0, 256)
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + rr(-14, 14), y + rr(-14, 14), x + rr(-24, 24), y + rr(-24, 24))
      g.stroke()
    }
    return c
  })()

  const picture = (w: number, h: number, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const [c, g] = mk(w, h)
    fn(g, w, h)
    g.globalAlpha = 1
    const m = new THREE.MeshPhysicalMaterial({ map: tex(c), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.2 })
    materials.push(m)
    return m
  }

  const bumpP = tex(paperCanvas, false)
  const bumpF = tex(grainCanvas, false)
  bumpF.repeat.set(5, 5)

  const M = (o: THREE.MeshPhysicalMaterialParameters, k = 1): THREE.MeshPhysicalMaterial => {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.8, ...o })
    m.userData.k = k
    materials.push(m)
    return m
  }

  const wTex = tex(wallpaper)
  const woodTex = tex(wood('#93503d', ['#74392b', '#a5614c', '#81442f', '#ad6c57'], 512, 0.22))
  const floralTex = tex(floral)

  const botanical = picture(512, 512, (g, n) => {
    const sc = n / 1024
    g.fillStyle = '#c4d2c6'
    g.fillRect(0, 0, n, n)
    seed = 8
    for (let i = 0; i < 3600; i++) {
      g.globalAlpha = 0.16
      g.fillStyle = rnd() > 0.5 ? '#fff' : '#7f988c'
      g.fillRect(rr(0, n), rr(0, n), rr(1.5, 4), 1.5)
    }
    g.globalAlpha = 1
    g.save()
    g.translate(n / 2, n / 2)
    g.scale(0.84, 1)
    const gr = g.createRadialGradient(0, -60 * sc, 40 * sc, 0, 0, 390 * sc)
    gr.addColorStop(0, '#eef1f4')
    gr.addColorStop(1, '#d7dfe6')
    g.fillStyle = gr
    g.beginPath()
    g.arc(0, 0, 385 * sc, 0, TAU)
    g.fill()
    for (const [r, w] of [
      [385, 5],
      [362, 2],
      [430, 3],
    ] as const) {
      g.strokeStyle = '#8fa59a'
      g.lineWidth = w * sc
      g.beginPath()
      g.arc(0, 0, r * sc, 0, TAU)
      g.stroke()
    }
    g.restore()
    g.translate(n / 2, n / 2)
    for (let i = 0; i < 13; i++) {
      const a = -PI / 2 + (i - 6) * 0.17
      g.strokeStyle = '#5d7a55'
      g.lineWidth = 5 * sc
      g.globalAlpha = 0.85
      g.beginPath()
      g.moveTo(0, 250 * sc)
      g.quadraticCurveTo(0, 40 * sc, cos(a) * 170 * sc, sin(a) * 190 * sc)
      g.stroke()
    }
    for (let i = 0; i < 16; i++) {
      leaf(g, rr(-14, 14) * sc, rr(20, 180) * sc, i % 2 ? rr(-0.7, 0.6) : PI + rr(-0.6, 0.7), rr(110, 185) * sc, rr(13, 22) * sc, pick(GREENS))
    }
    for (let i = 0; i < 8; i++) leaf(g, 0, 250 * sc, PI / 2 + rr(-1.5, 1.5), rr(40, 80) * sc, 9 * sc, GREENS[1])
    for (let i = 0; i < 8; i++) {
      const a = -PI / 2 + (i - 3.5) * 0.3
      const R = (i % 2 ? 205 : 145) * sc
      const x = cos(a) * R
      const y = sin(a) * R
      for (let k = 0; k < 12; k++) {
        leaf(
          g,
          x,
          y,
          (k * TAU) / 12 + rr(-0.1, 0.1),
          rr(46, 66) * sc,
          rr(9, 14) * sc,
          pick([
            ['#cfa95f', '#f1e0b0'] as const,
            ['#d9bd80', '#f8efcf'] as const,
          ])
        )
      }
      g.fillStyle = '#a87b35'
      g.beginPath()
      g.arc(x, y, 9 * sc, 0, TAU)
      g.fill()
    }
  })

  const portrait = (bg: string, ink: string) =>
    picture(256, 340, (g, w, h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      seed = 6
      for (let i = 0; i < 900; i++) {
        g.globalAlpha = 0.09
        g.fillStyle = rnd() > 0.5 ? '#fff' : '#000'
        g.fillRect(rr(0, w), rr(0, h), rr(2, 16), rr(1, 6))
      }
      g.globalAlpha = 0.85
      g.fillStyle = '#d5d1c6'
      g.beginPath()
      g.ellipse(w / 2, h / 2, w * 0.36, h * 0.38, 0, 0, TAU)
      g.fill()
      g.fillStyle = ink
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.4, w * 0.1, h * 0.095, 0, 0, TAU)
      g.fill()
      g.beginPath()
      g.moveTo(w * 0.24, h * 0.78)
      g.quadraticCurveTo(w * 0.3, h * 0.54, w * 0.46, h * 0.52)
      g.lineTo(w * 0.56, h * 0.52)
      g.quadraticCurveTo(w * 0.72, h * 0.55, w * 0.76, h * 0.78)
      g.quadraticCurveTo(w * 0.5, h * 0.93, w * 0.24, h * 0.78)
      g.fill()
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.33, w * 0.12, h * 0.06, 0, 0, TAU)
      g.fill()
    })

  const ovalPic = picture(256, 320, (g, w, h) => {
    seed = 12
    g.fillStyle = '#4a2621'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 110; i++) {
      g.globalAlpha = 0.4
      g.strokeStyle = pick(['#7d4a3c', '#2c1310', '#8f5b48'])
      g.lineWidth = 2.2
      const x = rr(0, w)
      const y = rr(0, h)
      const r = rr(4, 14)
      g.beginPath()
      g.arc(x, y, r, rr(0, 6), rr(0, 6))
      g.stroke()
    }
    g.globalAlpha = 1
    g.fillStyle = '#20120f'
    g.beginPath()
    g.ellipse(w / 2, h * 0.55, w * 0.33, h * 0.34, 0, 0, TAU)
    g.fill()
    g.fillStyle = '#e4e6e6'
    g.beginPath()
    g.ellipse(w / 2, h * 0.55, w * 0.29, h * 0.305, 0, 0, TAU)
    g.fill()
    g.translate(w / 2, h * 0.55)
    for (let i = 0; i < 7; i++) leaf(g, 0, 36, -PI / 2 + (i - 3) * 0.42, rr(48, 72), 8, ['#4c5254', '#8b9294'])
    rose(g, 0, -18, 24, ['#4d5254', '#9aa0a2', '#dfe2e2'])
  })

  const ember = new THREE.MeshStandardMaterial({
    color: '#2b1008',
    emissive: new THREE.Color('#ff5514'),
    emissiveIntensity: 0,
    roughness: 0.92,
  })
  materials.push(ember)

  const books = ['#8d3b2c', '#c9823f', '#a9552f', '#d8b98a', '#6d2a22', '#46503f', '#e0cda3', '#b5683d', '#3c4a4f'].map((c) =>
    M({ color: c, roughness: 0.65, bumpMap: bumpP, bumpScale: 0.4 })
  )

  return {
    wall: M({ map: wTex, bumpMap: bumpP, bumpScale: 0.35, roughness: 0.86 }, 1 / 2.9),
    card: M({ color: '#ece4d3', side: THREE.DoubleSide, bumpMap: bumpP, bumpScale: 0.6, roughness: 0.92 }, 1),
    wood: M({ map: woodTex, roughness: 0.52, bumpMap: woodTex, bumpScale: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 }, 0.8),
    dark: M({ map: tex(wood('#3d211b', ['#26120e', '#553026', '#1d0f0c'])), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 }, 0.9),
    floral: M({ map: floralTex, bumpMap: bumpF, bumpScale: 0.7, roughness: 0.95, sheen: 0.3, sheenRoughness: 0.6, sheenColor: '#fff3e0' }, 0.85),
    stripe: M({ map: tex(stripe), bumpMap: bumpF, bumpScale: 0.7, roughness: 0.95, sheen: 0.3, sheenRoughness: 0.6, sheenColor: '#fff3e0' }, 0.9),
    rug: M({ map: tex(rugCanvas), bumpMap: bumpF, bumpScale: 0.8, roughness: 1 }),
    fringe: M({ color: '#f2e4d4', roughness: 0.94 }),
    black: M({ color: '#1b2224', roughness: 0.62, bumpMap: bumpP, bumpScale: 0.4 }),
    soot: M({ color: '#101314', roughness: 0.95 }),
    edge: M({ color: '#5b6462', roughness: 0.6 }),
    tole: M({ map: tex(tole), roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3 }, 1 / 1.1),
    china: M({ color: '#f3f1ec', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    blue: M({ color: '#cdd6df', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
    silver: M({ color: '#b9b6ae', metalness: 0.9, roughness: 0.32 }),
    bronze: M({ color: '#4d3d31', metalness: 0.55, roughness: 0.42 }),
    gold: M({ color: '#b18a4a', metalness: 0.85, roughness: 0.38 }),
    glass: M({ color: '#e8efec', roughness: 0.05, transparent: true, opacity: 0.38, clearcoat: 1, depthWrite: false }),
    green: M({ color: '#38483a', roughness: 0.2, clearcoat: 0.8 }),
    rosePetal: M({ color: '#cf6f72', roughness: 0.55, sheen: 0.4 }),
    leafGreen: M({ color: '#4a6b48', roughness: 0.68 }),
    cake: M({ color: '#dcb878', roughness: 0.85, bumpMap: bumpP, bumpScale: 2 }),
    icing: M({ color: '#f4e6c6', roughness: 0.55 }),
    page: M({ color: '#e6d9b9', roughness: 0.95 }),
    slat: M({ color: '#c9c4b2', roughness: 0.8, bumpMap: bumpP, bumpScale: 0.6 }),
    log: M({ map: tex(wood('#4b3525', ['#2a1b12', '#6d5038', '#8a6a4a'], 256, 0.6)), roughness: 1 }, 1.6),
    ember,
    wax: M({ color: '#f7efd9', roughness: 0.42, clearcoat: 0.15 }),
    botanical,
    p1: portrait('#a7a79d', '#5d5a52'),
    p2: portrait('#6e6252', '#352c25'),
    ovalPic,
    vaseFloral: M({ map: floralTex, color: '#f7ecd6', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
    books,
    dispose: () => {
      for (const t of textures) t.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
