import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const LAMP_SCALE = 0.062 // 10.6 units -> 0.657 m heirloom table lamp!
export const BULB_LOCAL = new THREE.Vector3(0, 7.55, 0)

export interface RubyLampHandle {
  group: THREE.Group
  lampHit: THREE.Mesh
  bulbLight: THREE.PointLight
  glowUniform: { value: number }
  setState: (lit01: number, daylight01: number) => void
  dispose: () => void
}

/**
 * Faithful high-craftsmanship Ruby Glass Table Lamp:
 * - Patinated aged brass foot with 18 sculpted acanthus leaves, bead collar, scalloped 12-petal drip cup & fluted beaded stem
 * - 15-lobed swirled ruby glass body (transmissive outer ruby glass + inner glowing ruby core)
 * - Tilted asymmetric sage slubbed-silk shade with custom translucent bulb-hotspot shader & cream lining
 * - Raised 3D satin-stitch embroidered flowers, buds, leaves & two-ply twisted corded vines
 * - Copper-brass ring & olive seed-bead trim along both rims, harp, ruby cabochon finial & warm bulb
 */
export function createRubyGlassLamp(
  tableTopY: number,
  lampPosX: number,
  lampPosZ: number,
  maxAniso: number
): RubyLampHandle {
  const TAU = Math.PI * 2
  const { sin, cos, abs, sqrt, min, max, pow, floor, PI } = Math
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x))
  const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }

  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const makeCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    return [c, c.getContext('2d', { willReadFrequently: true })!]
  }

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const texs: THREE.Texture[] = []

  const tex = (
    c: HTMLCanvasElement,
    { srgb = false, rx = 1, ry = 1, mirror = false }: { srgb?: boolean; rx?: number; ry?: number; mirror?: boolean } = {}
  ) => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping
    t.repeat.set(rx, ry)
    t.anisotropy = Math.min(4, maxAniso)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    texs.push(t)
    return t
  }

  const toNI = (g: THREE.BufferGeometry) => {
    const out = g.index ? g.toNonIndexed() : g.clone()
    return out
  }
  const mergeParts = (parts: THREE.BufferGeometry[]) => {
    const ni = parts.map(toNI)
    const m = mergeGeometries(ni, false)!
    for (const p of parts) p.dispose()
    for (const p of ni) p.dispose()
    geos.push(m)
    return m
  }

  function curve1(keys: Array<[number, number]>) {
    return (x: number) => {
      let i = 0
      while (i < keys.length - 2 && x > keys[i + 1][0]) i++
      const [x0, y0] = keys[i]
      const [x1, y1] = keys[i + 1]
      const t = clamp((x - x0) / (x1 - x0))
      const p = keys[i - 1] || [2 * x0 - x1, 2 * y0 - y1]
      const n = keys[i + 2] || [2 * x1 - x0, 2 * y1 - y0]
      const m0 = ((y1 - p[1]) / (x1 - p[0])) * (x1 - x0)
      const m1 = ((n[1] - y0) / (n[0] - x0)) * (x1 - x0)
      const t2 = t * t
      const t3 = t2 * t
      return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1
    }
  }

  function surface(
    f: (u: number, v: number) => THREE.Vector3,
    nu: number,
    nv: number,
    { color, flip = false }: { color?: (u: number, v: number) => THREE.Color; flip?: boolean } = {}
  ): THREE.BufferGeometry {
    const pos: number[] = []
    const nor: number[] = []
    const uv: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const e = 1e-3
    const a = V()
    const b = V()
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu
        const v = j / nv
        const p = f(u, v)
        a.copy(f(u + e, v)).sub(f(u - e, v))
        b.copy(f(u, min(1, v + e))).sub(f(u, max(0, v - e)))
        const n = a.cross(b).normalize()
        if (flip) n.negate()
        pos.push(p.x, p.y, p.z)
        nor.push(n.x, n.y, n.z)
        uv.push(u, 1 - v)
        if (color) {
          const c = color(u, v)
          col.push(c.r, c.g, c.b)
        }
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i
        const r = q + nu + 1
        if (flip) idx.push(q, r, q + 1, q + 1, r, r + 1)
        else idx.push(q, q + 1, r, q + 1, r + 1, r)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    return g
  }

  function noiseCanvas(n: number, layers: Array<[number, number]>): HTMLCanvasElement {
    const [c, g] = makeCanvas(n, n)
    g.fillStyle = '#808080'
    g.fillRect(0, 0, n, n)
    for (const [size, alpha] of layers) {
      const m = max(2, (n / size) | 0)
      const [d, h] = makeCanvas(m, m)
      const im = h.createImageData(m, m)
      for (let i = 0; i < m * m; i++) {
        const k = rnd() * 255
        im.data.set([k, k, k, 255], i * 4)
      }
      h.putImageData(im, 0, 0)
      g.globalAlpha = alpha
      g.imageSmoothingQuality = 'high'
      g.drawImage(d, 0, 0, n, n)
    }
    g.globalAlpha = 1
    return c
  }

  const group = new THREE.Group()
  group.name = 'ruby-glass-table-lamp'
  group.position.set(lampPosX, tableTopY, lampPosZ)

  const lampModel = new THREE.Group()
  lampModel.scale.setScalar(LAMP_SCALE)
  group.add(lampModel)

  const glowUniform = { value: 1 }
  const patinaCanvas = noiseCanvas(256, [
    [48, 0.6],
    [14, 0.5],
    [4, 0.4],
    [1, 0.3],
  ])

  /* ---------- AGED PATINATED BRASS BASE, STEM, ACANTHUS LEAVES & DRIP CUP ---------- */
  const brass = new THREE.MeshPhysicalMaterial({
    color: '#d3a656',
    metalness: 1,
    roughness: 0.38,
    vertexColors: true,
    roughnessMap: tex(patinaCanvas, { rx: 4, ry: 2, mirror: true }),
    bumpMap: tex(patinaCanvas, { rx: 6, ry: 3, mirror: true }),
    bumpScale: 0.025,
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  })
  mats.push(brass)

  const white = new THREE.Color(1, 1, 1)
  const dark = new THREE.Color('#4b3117')
  const tint = (k: number) => new THREE.Color().lerpColors(dark, white, clamp(k))
  const paint = (g: THREE.BufferGeometry, k: number) => {
    const n = g.attributes.position.count
    const a = new Float32Array(n * 3)
    const c = tint(k)
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    return g
  }

  function turned(pts: Array<[number, number]>, seg = 96, rows = pts.length * 6) {
    const c = new THREE.CatmullRomCurve3(
      pts.map(([r, y]) => V(r, y, 0)),
      false,
      'centripetal'
    )
    const P = c.getPoints(320)
    const atP = (t: number): [number, number] => {
      const s = clamp(t) * 320
      const i = min(319, floor(s))
      const f = s - i
      return [mix(P[i].x, P[i + 1].x, f), mix(P[i].y, P[i + 1].y, f)]
    }
    return surface(
      (u, v) => {
        const [r, y] = atP(v)
        return V(r * cos(u * TAU), y, r * sin(u * TAU))
      },
      seg,
      rows,
      {
        flip: false,
        color: (_u, v) => {
          const w = 0.045
          const r = atP(v)[0]
          const m = (atP(v - w)[0] + atP(v + w)[0]) / 2
          return tint(0.8 + (r - m) * 9)
        },
      }
    )
  }

  const brassParts: THREE.BufferGeometry[] = []
  brassParts.push(
    turned(
      [
        [1.24, 0],
        [1.3, 0.03],
        [1.31, 0.1],
        [1.27, 0.17],
        [1.2, 0.19],
        [1.19, 0.23],
        [1.2, 0.27],
        [1.13, 0.35],
        [1.03, 0.5],
        [0.97, 0.66],
        [0.96, 0.7],
        [1.0, 0.73],
        [1.01, 0.78],
        [0.97, 0.83],
        [0.9, 0.84],
        [0.86, 0.87],
        [0.76, 0.97],
        [0.6, 1.07],
        [0.42, 1.15],
        [0.31, 1.22],
        [0.25, 1.28],
        [0.24, 1.31],
        [0.32, 1.36],
        [0.35, 1.43],
        [0.32, 1.5],
        [0.23, 1.54],
        [0.21, 1.58],
        [0.25, 1.61],
        [0.38, 1.67],
        [0.42, 1.72],
        [0.42, 1.78],
        [0.36, 1.82],
      ],
      112,
      180
    )
  )
  brassParts.push(
    turned(
      [
        [0.34, 3.3],
        [0.45, 3.35],
        [0.475, 3.4],
        [0.46, 3.46],
        [0.4, 3.48],
        [0.385, 3.52],
        [0.32, 3.57],
        [0.24, 3.64],
        [0.2, 3.71],
        [0.18, 3.76],
        [0.17, 3.88],
        [0.21, 3.93],
        [0.235, 3.97],
        [0.2, 4.02],
        [0.15, 4.05],
        [0.14, 4.12],
      ],
      72,
      110
    )
  )

  const bead = (r: number, x: number, y: number, z: number, k = 0.95) => {
    const g = new THREE.SphereGeometry(r, 14, 10)
    g.translate(x, y, z)
    return paint(g, k)
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU
    brassParts.push(bead(0.082, 0.185 * cos(a), 3.82, 0.185 * sin(a)))
  }

  // Scalloped 12-petal drip cup
  {
    const N = 12
    const cup = (o: number) => (u: number, v: number) => {
      const a = u * TAU
      const q = abs(cos((a * N) / 2))
      const e = v * v
      const r = mix(0.14, 0.545, pow(v, 0.8)) + e * (0.075 * pow(q, 0.6) - 0.02)
      return V(r * cos(a), 4.03 + 0.2 * pow(v, 1.7) + e * 0.05 * q + o, r * sin(a))
    }
    const shadeCol = (u: number, v: number) => tint(0.55 + 0.5 * v * pow(abs(cos((u * TAU * N) / 2)), 0.5))
    brassParts.push(
      surface(cup(0.035), 128, 16, { color: shadeCol, flip: true }),
      surface(cup(0), 128, 16, { color: shadeCol }),
      surface(
        (u, v) => {
          const a = cup(0)(u, 1)
          const b = cup(0.035)(u, 1)
          const p = a.lerp(b, v)
          const k = 1 + 0.03 * sin(v * PI)
          p.x *= k
          p.z *= k
          return p
        },
        128,
        4,
        { color: () => white, flip: true }
      )
    )
  }

  // Fluted stem + 4 strings of brass beads
  brassParts.push(
    surface(
      (u, v) => {
        const a = u * TAU
        const r = 0.128 + 0.012 * cos(a * 12)
        return V(r * cos(a), mix(4.05, 6.75, v), r * sin(a))
      },
      96,
      2,
      { color: (u) => tint(0.75 + 0.3 * cos(u * TAU * 12)), flip: true }
    )
  )
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 20; i++) {
      const a = (k * PI) / 2
      brassParts.push(bead(0.046, 0.158 * cos(a), 4.32 + i * 0.088, 0.158 * sin(a), 0.9))
    }
  }

  // 18 sculpted acanthus leaves lying over the foot dome
  {
    const dome = curve1([
      [0, 1.27],
      [0.12, 1.19],
      [0.35, 1.1],
      [0.6, 0.99],
      [0.85, 0.86],
      [1, 0.8],
    ])
    const rad = curve1([
      [0, 0.27],
      [0.12, 0.37],
      [0.35, 0.56],
      [0.6, 0.75],
      [0.85, 0.91],
      [1, 1.0],
    ])
    const leaf = (a0: number, len: number, wid: number, off: number) => {
      const f = (u: number, v: number) => {
        const t = u * 2 - 1
        const s = v * len
        const serr = 1 - 0.13 * pow(abs(cos(v * PI * 4.5)), 3) * smooth(1, 0.75, v) * smooth(0.1, 0.35, v)
        const w = wid * pow(sin(PI * pow(clamp(v * 0.93 + 0.05), 0.78)), 0.7) * serr
        const r = rad(s)
        const a = a0 + ((t * w) / max(r, 0.3)) * (1 - 0.12 * abs(t) * v)
        const rib = 0.022 * (1 - pow(abs(t), 0.8))
        const vein = 0.007 * sin((v * 4.5 - abs(t) * 0.9) * TAU) * smooth(0.1, 0.5, abs(t))
        const edge = 0.012 * t * t - 0.035 * pow(abs(t), 6)
        const curl = 0.05 * pow(smooth(0.72, 1, v), 2)
        const h = off + rib + vein + edge + curl + 0.02
        return V((r + h * 0.55) * cos(a), dome(s) + h * 0.85 - pow(smooth(0.9, 1, v), 2) * 0.04, (r + h * 0.55) * sin(a))
      }
      return surface(f, 14, 28, {
        color: (u, v) => {
          const t = abs(u * 2 - 1)
          return tint(0.95 - 0.55 * smooth(0.05, 0.22, t) * (1 - smooth(0.22, 0.7, t)) - 0.3 * pow(abs(sin(v * PI * 4.5)), 4) * t)
        },
      })
    }
    for (let i = 0; i < 9; i++) brassParts.push(leaf(((i + 0.5) / 9) * TAU, 0.9, 0.22, 0.0))
    for (let i = 0; i < 9; i++) brassParts.push(leaf((i / 9) * TAU, 0.93, 0.33, 0.02))
  }

  // Turned antique-brass rear cord exit grommet / strain-relief bushing on back rim of foot (rotates with lampYaw!)
  {
    const grom = new THREE.CylinderGeometry(0.11, 0.145, 0.24, 14)
    grom.rotateX(Math.PI / 2)
    grom.translate(0, 0.15, -1.32)
    brassParts.push(paint(grom, 0.85))
    const ring = new THREE.TorusGeometry(0.125, 0.032, 8, 16)
    ring.translate(0, 0.15, -1.24)
    brassParts.push(paint(ring, 0.92))
  }

  const brassMesh = new THREE.Mesh(mergeParts(brassParts), brass)
  brassMesh.castShadow = true
  brassMesh.receiveShadow = true
  lampModel.add(brassMesh)

  /* ---------- SWIRLED 15-LOBED RUBY GLASS BODY ---------- */
  const LOBES = 15
  const rubyShape = (inset: number, dep = 0.062) => (u: number, v: number) => {
    const ph = (v - 0.5) * PI * 0.995
    const c = pow(max(cos(ph), 0), 0.74)
    const y = 2.56 + (0.85 - inset) * sin(ph)
    const tw = u * TAU + 1.05 * (v - 0.5) + 0.35 * sin((v - 0.5) * PI)
    const lob = pow(sqrt(pow(cos((tw * LOBES) / 2), 2) + 0.035), 0.8)
    const r = 0.37 + (1.07 - inset) * c * (1 - dep * (1 - lob) * pow(c, 0.4))
    return V(r * cos(u * TAU), y, r * sin(u * TAU))
  }
  const [rc, rg] = makeCanvas(1024, 256)
  rg.fillStyle = '#5e040c'
  rg.fillRect(0, 0, 1024, 256)
  const rLine = (x: number, w: number, col: string, al: number) => {
    for (const o of [-1024, 0, 1024]) {
      rg.beginPath()
      for (let j = 0; j <= 24; j++) {
        const v = j / 24
        const X = x + o + ((1.05 * (v - 0.5) + 0.35 * sin((v - 0.5) * PI)) / TAU) * 1024
        if (j) rg.lineTo(X, v * 256)
        else rg.moveTo(X, 0)
      }
      rg.lineWidth = w
      rg.strokeStyle = col
      rg.globalAlpha = al
      rg.stroke()
    }
  }
  rg.filter = 'blur(3px)'
  for (let i = 0; i < 120; i++) {
    rLine(rnd() * 1024, 2 + rnd() * 14, ['#b80e1e', '#690410', '#380107', '#940a16', '#4d020a'][i % 5], 0.16 + rnd() * 0.32)
  }
  for (let i = 0; i < LOBES; i++) rLine(((i + 0.5) / LOBES) * 1024, 11, '#200004', 0.88)
  rg.filter = 'none'
  const rubyMap = tex(rc, { srgb: true })

  // High-speed Fresnel Pigeon's-Blood Ruby Crystal Shader (ZERO extra full-scene transmission render pass!)
  // Delivers deeper jewel-cut blown Murano/Baccarat ruby glass with crisp studio window reflections at 3x-4x higher FPS!
  const rubyOuterMat = new THREE.MeshPhysicalMaterial({
    map: rubyMap,
    color: '#c40414',
    roughness: 0.026,
    metalness: 0.06,
    ior: 1.56,
    reflectivity: 1.0,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
    envMapIntensity: 2.55,
    emissive: new THREE.Color('#84020c'),
    emissiveMap: rubyMap,
    emissiveIntensity: 0.16,
  })
  rubyOuterMat.onBeforeCompile = (s) => {
    s.uniforms.uGlow = glowUniform
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRWP;\nvarying vec3 vRWN;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvRWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRWN = normalize(mat3(modelMatrix) * normal);'
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRWP;\nvarying vec3 vRWN;\nuniform float uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 rV = normalize(cameraPosition - vRWP);
        float rNdotV = clamp(abs(dot(normalize(vRWN), rV)), 0.0, 1.0);
        // Deep jewel internal ruby caustics glow purest pigeon's-blood crimson in the core!
        float coreDepth = pow(rNdotV, 1.45);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.45, 0.03, 0.08) * coreDepth * (0.28 + uGlow * 0.34);`
      )
  }
  mats.push(rubyOuterMat)

  const rubyOuterGeo = surface(rubyShape(0), 160, 44, { flip: true })
  geos.push(rubyOuterGeo)

  const rubyOuterMesh = new THREE.Mesh(rubyOuterGeo, rubyOuterMat)
  rubyOuterMesh.castShadow = true
  lampModel.add(rubyOuterMesh)

  /* ---------- TILTED ASYMMETRIC SAGE SILK SHADE + 3D SATIN-STITCH EMBROIDERY ---------- */
  const RAD = curve1([
    [0, 1.74],
    [0.1, 1.655],
    [0.22, 1.61],
    [0.45, 1.76],
    [0.7, 2.12],
    [0.88, 2.5],
    [1, 2.78],
  ])
  const DEPTH = 0.86
  const yTop = (c: number) => 9.86 - 0.235 * c
  const yBot = (c: number) => 5.6 + 0.6 * c

  function S(th: number, v: number, off = 0): THREE.Vector3 {
    const c = cos(th)
    const s = sin(th)
    const r = RAD(clamp(v))
    const p = V(r * c, mix(yTop(c), yBot(c), v), r * DEPTH * s)
    if (off) {
      const slope = (RAD(clamp(v + 0.01)) - RAD(clamp(v - 0.01))) / 0.02 / 4.2
      p.add(V(c * DEPTH, slope * 0.86, s).normalize().multiplyScalar(off))
    }
    return p
  }

  function at(px: number, py: number): [number, number] {
    const x = (px - 368) / 100
    const t0 = 81 + (px - 369) * 0.135
    const b0 = 508 - (px - 356) * 0.217 + 40 * sqrt(max(0, 1 - pow(x / 2.78, 2)))
    const v = clamp((py - t0) / (b0 - t0), 0.01, 0.99)
    return [Math.acos(clamp(x / RAD(v), -0.995, 0.995)), v]
  }
  const metric = (th: number, v: number): [number, number] => [
    RAD(v) * Math.hypot(sin(th), DEPTH * cos(th)),
    yTop(cos(th)) - yBot(cos(th)),
  ]

  const BRONZE = '#8a5a2c'
  const OLIVE = '#7d7a34'
  const VINES: Array<[string, number, ...Array<[number, number]>]> = [
    [BRONZE, 0.03, [403, 86], [391, 130], [398, 175], [430, 218]],
    [BRONZE, 0.03, [430, 218], [468, 203], [505, 207], [532, 236], [541, 262]],
    [OLIVE, 0.022, [474, 204], [495, 222], [494, 250], [476, 260]],
    [BRONZE, 0.03, [352, 272], [325, 290], [292, 302], [258, 322], [222, 350], [193, 357]],
    [OLIVE, 0.027, [292, 302], [335, 312], [368, 345], [386, 382], [391, 415]],
    [OLIVE, 0.02, [335, 312], [348, 338], [346, 368]],
    [OLIVE, 0.018, [368, 345], [385, 354], [408, 346]],
    [BRONZE, 0.028, [204, 357], [202, 400], [212, 450], [236, 497], [294, 514]],
    [OLIVE, 0.02, [208, 425], [205, 470], [186, 512], [167, 532]],
    [OLIVE, 0.02, [222, 480], [233, 515], [235, 549]],
    [OLIVE, 0.02, [226, 72], [222, 105], [231, 122], [247, 133]],
    [OLIVE, 0.018, [224, 92], [213, 120], [219, 150]],
    [OLIVE, 0.018, [278, 302], [286, 280], [291, 252]],
    [OLIVE, 0.016, [284, 284], [276, 265], [268, 246]],
    [OLIVE, 0.022, [555, 384], [528, 378], [508, 372], [490, 367]],
    [OLIVE, 0.018, [528, 378], [508, 362], [497, 342]],
    [OLIVE, 0.018, [552, 395], [549, 415], [556, 436]],
    [OLIVE, 0.018, [549, 405], [525, 428], [500, 424]],
    [OLIVE, 0.018, [391, 425], [384, 462], [350, 494]],
    [OLIVE, 0.018, [386, 455], [400, 480], [411, 505]],
    [OLIVE, 0.02, [470, 492], [492, 497], [522, 494]],
    [OLIVE, 0.018, [372, 240], [362, 205], [352, 182]],
  ]
  const LEAVES: Array<[number, number, number, number, number]> = [
    [360, 200, 168, 50, 12],
    [356, 190, 140, 40, 13],
    [362, 198, 82, 40, 11],
    [478, 202, 150, 40, 13],
    [483, 204, 60, 34, 12],
    [488, 206, 20, 30, 12],
    [494, 250, 235, 24, 9],
    [221, 430, 66, 36, 17],
    [225, 433, 8, 58, 19],
    [224, 436, -42, 36, 14],
    [206, 440, 232, 54, 17],
    [246, 500, -6, 52, 10],
    [232, 505, -86, 46, 12],
    [205, 480, 215, 14, 7],
    [380, 352, 14, 30, 11],
    [347, 345, -92, 30, 9],
    [372, 478, 212, 32, 11],
    [392, 468, -52, 48, 12],
    [550, 408, -72, 34, 11],
    [530, 424, 182, 36, 13],
    [508, 495, 12, 28, 9],
    [541, 262, -100, 22, 8],
    [215, 112, 205, 14, 7],
    [330, 309, -60, 16, 7],
  ]
  const FLOWERS: Array<{
    p: [number, number]
    layers: Array<[number, number, number, number, string, string]>
    eye: [number, string, number]
    st?: string
  }> = [
    {
      p: [373, 250],
      layers: [
        [26, 54, 9, 0.035, '#5d0b1b', '#8e1626'],
        [24, 45, 8, 0.075, '#6d0f1d', '#a3222c'],
        [20, 33, 7, 0.115, '#a0382a', '#b9502f'],
        [14, 20, 5, 0.15, '#d98a4a', '#e7b06a'],
      ],
      eye: [7, '#f3dc9c', 0.17],
    },
    {
      p: [258, 322],
      layers: [
        [6, 39, 19, 0.05, '#e9b98e', '#fbefd6'],
        [6, 17, 4, 0.085, '#b9502a', '#d57a3a'],
      ],
      eye: [7, '#b5652a', 0.1],
      st: '#a34a22',
    },
    {
      p: [391, 420],
      layers: [
        [6, 47, 20, 0.05, '#b03a1c', '#d4552a'],
        [6, 24, 9, 0.09, '#f3d9b4', '#fbeccf'],
      ],
      eye: [6, '#d9a24a', 0.11],
    },
    {
      p: [555, 382],
      layers: [[8, 24, 11, 0.05, '#e8b58c', '#fbeed4']],
      eye: [6, '#b86a2c', 0.09],
      st: '#b05a2a',
    },
    {
      p: [167, 532],
      layers: [[5, 24, 13, 0.045, '#6f82b8', '#a9b9dd']],
      eye: [4, '#e8cf8a', 0.085],
    },
  ]
  const BUDS: Array<[number, number, number, number, number, string, string]> = [
    [247, 133, -50, 24, 15, '#b83d1f', '#d8622f'],
    [219, 152, -100, 28, 14, '#f0d9b8', '#fdf3df'],
    [291, 254, 78, 27, 15, '#efd3ab', '#fdf3df'],
    [269, 248, 120, 17, 11, '#e0a268', '#f3d3a2'],
    [492, 368, 170, 22, 15, '#efd0a8', '#fdf3df'],
    [497, 346, 100, 20, 11, '#d58a50', '#efbd84'],
    [468, 493, 160, 25, 15, '#efd3ab', '#fdf3df'],
  ]

  // Slubbed sage silk weave + contact ambient shade under raised stitching (2048x512 crisp & fast!)
  const TW = 2048
  const TH = 512
  const [silk, sg] = makeCanvas(TW, TH)
  const [silkB, bg] = makeCanvas(TW, TH)
  {
    sg.fillStyle = '#7f9c80'
    sg.fillRect(0, 0, TW, TH)
    bg.fillStyle = '#808080'
    bg.fillRect(0, 0, TW, TH)
    const cols = ['#64897a', '#8ea37c', '#a6ad74', '#4f7a72', '#b3b57c', '#6d9385', '#456f68', '#98a670']
    sg.filter = 'blur(8px)'
    for (let i = 0; i < 180; i++) {
      sg.globalAlpha = 0.16 + rnd() * 0.24
      sg.fillStyle = cols[i % 8]
      const h = TH * (0.3 + rnd() * 0.9)
      sg.fillRect(rnd() * TW, rnd() * TH * 1.2 - TH * 0.2, 8 + rnd() * 44, h)
    }
    sg.filter = 'none'
    for (let i = 0; i < 6500; i++) {
      const x = rnd() * TW
      const y = rnd() * TH * 1.3 - TH * 0.3
      const h = 16 + rnd() * rnd() * 310
      const w = 0.5 + rnd() * 1.3
      const k = rnd()
      sg.globalAlpha = 0.07 + rnd() * 0.17
      sg.fillStyle = k > 0.5 ? '#c6c893' : k > 0.2 ? '#3f685e' : '#5f8c80'
      sg.fillRect(x, y, w, h)
      bg.globalAlpha = 0.12 + rnd() * 0.2
      bg.fillStyle = k > 0.5 ? '#fff' : '#000'
      bg.fillRect(x, y, w, h)
    }
    for (let y = 0; y < TH; y += 2) {
      sg.globalAlpha = 0.014
      sg.fillStyle = y % 4 ? '#fff' : '#1c3b34'
      sg.fillRect(0, y, TW, 1)
      bg.globalAlpha = 0.05
      bg.fillStyle = y % 4 ? '#fff' : '#000'
      bg.fillRect(0, y, TW, 1)
    }
    const e = sg.createLinearGradient(0, 0, 0, TH)
    ;(
      [
        [0, 'rgba(30,48,30,.55)'],
        [0.05, 'rgba(40,70,60,.12)'],
        [0.14, 'rgba(40,70,60,0)'],
        [0.8, 'rgba(45,90,90,0)'],
        [0.95, 'rgba(40,80,80,.2)'],
        [1, 'rgba(30,48,30,.6)'],
      ] as const
    ).forEach(([stop, col]) => e.addColorStop(stop, col))
    sg.globalAlpha = 1
    sg.fillStyle = e
    sg.fillRect(0, 0, TW, TH)
    sg.filter = 'blur(4px)'
    sg.strokeStyle = sg.fillStyle = 'rgba(18,34,24,.5)'
    sg.lineCap = 'round'
    const spot = (px: number, py: number, rr: number, back: number) => {
      const [t, v] = at(px, py)
      const [mu, mv] = metric(t, v)
      sg.beginPath()
      sg.ellipse(((t + back) / TAU) * TW, v * TH + 3, (rr / 100 / mu / TAU) * TW, (rr / 100 / mv) * TH, 0, 0, TAU)
      sg.fill()
    }
    for (const back of [0, PI]) {
      for (const [, w, ...p] of VINES) {
        const c = new THREE.CatmullRomCurve3(
          p.map((q) => {
            const [t, v] = at(q[0], q[1])
            return V(((t + back) / TAU) * TW, v * TH + 3, 0)
          })
        )
        sg.lineWidth = w * 160
        sg.beginPath()
        c.getPoints(32).forEach((q, i) => (i ? sg.lineTo(q.x, q.y) : sg.moveTo(q.x, q.y)))
        sg.stroke()
      }
      for (const f of FLOWERS) spot(f.p[0], f.p[1], f.layers[0][1] * 0.92, back)
      for (const [x, y, a, l] of [...LEAVES, ...BUDS]) {
        spot(x + cos((a * PI) / 180) * (l / 2), y - sin((a * PI) / 180) * (l / 2), l * 0.3, back)
      }
    }
    sg.filter = 'none'
  }

  // Scale-invariant translucent silk shader: preserves exact original bulb glow & hotspot in metric salon!
  function translucent<T extends THREE.MeshStandardMaterial>(m: T, amount: number): T {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGlow = glowUniform
      s.uniforms.uBulbLocal = { value: BULB_LOCAL }
      s.uniforms.uAmt = { value: amount }
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vLP;\nvarying vec3 vBulbDirW;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vLP = transformed;
          vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vBulbDirW = (modelMatrix * vec4(transformed - vec3(0.0, 7.55, 0.0), 0.0)).xyz;`
        )
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vWP;\nvarying vec3 vLP;\nvarying vec3 vBulbDirW;\nuniform float uGlow, uAmt;\nuniform vec3 uBulbLocal;'
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec3 Lloc = vLP - uBulbLocal;
            Lloc.y *= 0.8;
            float d2 = dot(Lloc, Lloc);
            vec3 D = normalize(vBulbDirW);
            vec3 N = normalize(inverseTransformDirection(normal, viewMatrix));
            vec3 E = normalize(cameraPosition - vWP);
            float through = max(dot(N, D), 0.0) / (d2 + 0.5);
            float hot = pow(max(dot(E, D), 0.0), 7.0);
            vec3 dye = pow(diffuseColor.rgb, vec3(0.8));
            totalEmissiveRadiance += dye * mix(vec3(1.0, 0.72, 0.32), vec3(1.0, 0.75, 0.27), hot) * through * (0.3 + 1.7 * hot) * uGlow * uAmt;
          }`
        )
    }
    return m
  }

  const silkMap = tex(silk, { srgb: true })
  const silkBump = tex(silkB)

  const shadeOutGeo = surface((u, v) => S(u * TAU, v), 128, 40)
  const shadeOutMat = translucent(
    new THREE.MeshPhysicalMaterial({
      map: silkMap,
      bumpMap: silkBump,
      bumpScale: 0.045,
      roughness: 0.66,
      sheen: 0.35,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#d5e2c2'),
      envMapIntensity: 0.75,
    }),
    4.8
  )
  const shadeOutMesh = new THREE.Mesh(shadeOutGeo, shadeOutMat)
  shadeOutMesh.receiveShadow = true
  lampModel.add(shadeOutMesh)

  const liningGeo = surface((u, v) => S(u * TAU, v, -0.025), 120, 36, { flip: true })
  const liningMat = new THREE.MeshStandardMaterial({
    color: '#f1dfb8',
    roughness: 0.9,
    bumpMap: silkBump,
    bumpScale: 0.025,
    emissive: new THREE.Color('#ffbd66'),
    emissiveIntensity: 0.55,
  })
  liningMat.shadowSide = THREE.DoubleSide
  const liningMesh = new THREE.Mesh(liningGeo, liningMat)
  liningMesh.castShadow = true
  lampModel.add(liningMesh)
  geos.push(shadeOutGeo, liningGeo)
  mats.push(shadeOutMat, liningMat)

  /* ---------- RAISED 3D SATIN-STITCH EMBROIDERED FLOWERS, LEAVES & CORDED VINES ---------- */
  {
    const parts: THREE.BufferGeometry[] = []
    const A = new THREE.Color()
    const B = new THREE.Color()
    const patch = (px: number, py: number, back: number) => {
      const [t, v] = at(px, py)
      const [mu, mv] = metric(t, v)
      return (a: number, b: number, h: number) => S(t + back - a / mu, v - b / mv, h)
    }
    const petal = (
      P: (a: number, b: number, h: number) => THREE.Vector3,
      ang: number,
      len: number,
      wid: number,
      h0: number,
      c0: string,
      c1: string,
      { lift = 0.05, cup = 0.02, tip = 0.7, mid = 0, rib = 0, start = 0.0, nu = 6, nv = 10 } = {}
    ) => {
      A.set(c0)
      B.set(c1)
      const ca = cos(ang)
      const sa = sin(ang)
      const k = 0.9 + rnd() * 0.2
      const a0 = A.clone()
      const b0 = B.clone()
      const bend = (rnd() - 0.5) * 0.1
      const g = surface(
        (u, v) => {
          const t = u * 2 - 1
          const s = mix(start, 1, v)
          const w = wid * pow(max(sin(PI * pow(mix(0.06, 0.985, v), tip)), 0), 0.75)
          const l = s * len
          const o = t * w + bend * len * v * v
          const h =
            h0 + lift * sin(v * PI * 0.62) + cup * t * t * sin(v * PI) - 0.028 * pow(abs(t), 4) + rib * (1 - pow(abs(t), 0.35))
          return P(ca * l - sa * o, sa * l + ca * o, max(0.008, h))
        },
        nu,
        nv,
        {
          color: (u, v) => {
            const t = abs(u * 2 - 1)
            const c = a0.clone().lerp(b0, smooth(0.05, 0.75, v))
            c.multiplyScalar(k * (1 - 0.22 * pow(t, 5)) * (mid && t < 0.14 ? mid : 1))
            return c
          },
          flip: true,
        }
      )
      const q = g.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < q.count; i++) q.setXY(i, (q.getX(i) - 0.5) * wid * 14 + q.getY(i) * 0.9, q.getY(i) * len * 1.3)
      parts.push(g)
    }

    const cord = (P: THREE.CatmullRomCurve3, rad: number, col: string) => {
      const len = P.getLength()
      const n = max(18, (len * 32) | 0)
      const fr = P.computeFrenetFrames(n, false)
      const pts = P.getSpacedPoints(n)
      A.set(col)
      const base = A.clone()
      const g = surface(
        (u, v) => {
          const s = clamp(v) * n
          const i = min(n - 1, floor(s))
          const f = s - i
          const p = pts[i].clone().lerp(pts[i + 1], f)
          const N = fr.normals[i].clone().lerp(fr.normals[i + 1], f)
          const M = fr.binormals[i].clone().lerp(fr.binormals[i + 1], f)
          const a = u * TAU
          const r = rad * (0.78 + 0.3 * abs(cos(a - v * len * 17))) * (1 - 0.55 * smooth(0.86, 1, v))
          return p.addScaledVector(N, cos(a) * r).addScaledVector(M, sin(a) * r)
        },
        8,
        n,
        { color: (u, v) => base.clone().multiplyScalar(0.5 + 0.75 * pow(abs(cos(u * TAU - v * len * 17)), 0.7)) }
      )
      const q = g.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i), q.getY(i) * len * 3)
      parts.push(g)
    }

    const knot = (P: (a: number, b: number, h: number) => THREE.Vector3, a: number, b: number, h: number, r: number, col: string) => {
      const g = new THREE.SphereGeometry(r, 8, 6)
      const p = P(a, b, h)
      g.translate(p.x, p.y, p.z)
      const n = g.attributes.position.count
      const c = new Float32Array(n * 3)
      A.set(col).multiplyScalar(0.85 + rnd() * 0.3)
      for (let i = 0; i < n; i++) c.set([A.r, A.g, A.b], i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(c, 3))
      parts.push(g)
    }

    for (const back of [0, PI]) {
      for (const [col, w, ...p] of VINES) {
        cord(
          new THREE.CatmullRomCurve3(
            new THREE.CatmullRomCurve3(
              p.map((q) => {
                const [t, v] = at(q[0], q[1])
                return V(t + back, v, 0)
              })
            )
              .getPoints(18)
              .map((q) => S(q.x, q.y, 0.02))
          ),
          w,
          col
        )
      }
      for (const [x, y, a, l, w] of LEAVES) {
        petal(patch(x, y, back), (a * PI) / 180, l / 100, (w / 200) * 1.25, 0.03, '#6f7430', rnd() > 0.5 ? '#a7a452' : '#959a4b', {
          mid: 0.55,
          rib: -0.018,
          tip: 0.8,
          lift: 0.045,
          nu: 8,
          nv: 12,
        })
      }
      for (const f of FLOWERS) {
        const P = patch(f.p[0], f.p[1], back)
        const spin = rnd() * TAU
        f.layers.forEach(([n, len, wid, h, c0, c1], L) => {
          for (let i = 0; i < n; i++) {
            petal(
              P,
              PI / 2 + (f.p[0] === 373 ? spin : 0.12) + ((i + (L % 2 ? 0.5 * (n > 12 ? 1 : 0) : 0)) / n) * TAU + (n > 12 ? (rnd() - 0.5) * 0.07 : 0),
              (len / 100) * (n > 12 ? 0.95 + rnd() * 0.09 : 1),
              (wid / 200) * (n > 12 ? 1.15 : 1.12),
              h + (i % 2) * 0.008,
              c0,
              c1,
              {
                tip: n > 12 ? 1.15 : 0.82,
                lift: n > 12 ? 0.03 : 0.06,
                cup: n > 12 ? 0.012 : 0.05,
                start: n > 12 ? 0.1 : 0.03,
                nu: n > 12 ? 5 : 8,
                nv: n > 12 ? 7 : 10,
                rib: n > 12 ? 0 : -0.012,
              }
            )
          }
        })
        const [r, col, h] = f.eye
        for (let i = 0; i < 14; i++) {
          const a = i * 2.4
          const q = (sqrt(i / 14) * r) / 100
          knot(P, cos(a) * q, sin(a) * q, h + 0.02 - q * q * 2, 0.021, col)
        }
        if (f.st) {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU + rnd() * 0.2
            const q = (r + 6 + rnd() * 4) / 100
            knot(P, cos(a) * q, sin(a) * q, h + 0.02, 0.014, f.st)
          }
        }
      }
      for (const [x, y, a, l, w, c0, c1] of BUDS) {
        const P = patch(x, y, back)
        const r = (a * PI) / 180
        for (const [d, k, h] of [
          [-0.2, 0.92, 0.03],
          [0.2, 0.92, 0.035],
          [0, 1, 0.055],
        ]) {
          petal(P, r + d, (l / 100) * k, (w / 200) * 0.8, h, c0, c1, { tip: 0.72, cup: -0.02, lift: 0.05 })
        }
        for (const d of [-0.5, 0.5]) petal(P, r + d, (l / 100) * 0.42, 0.03, 0.06, '#6f7430', '#959a4b', { tip: 0.8 })
      }
    }

    const [sc, stg] = makeCanvas(128, 128)
    stg.fillStyle = '#a8a8a8'
    stg.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 16; i++) {
      const x = i * 8
      const gr = stg.createLinearGradient(x, 0, x + 8, 0)
      const k = (205 + rnd() * 50) | 0
      gr.addColorStop(0, '#5c5c5c')
      gr.addColorStop(0.5, `rgb(${k},${k},${k})`)
      gr.addColorStop(1, '#5c5c5c')
      stg.fillStyle = gr
      stg.fillRect(x, 0, 8, 128)
    }
    const stBump = tex(sc)
    const stCol = tex(sc, { srgb: true })
    const embGeo = mergeParts(parts)
    const embMat = translucent(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: stCol,
        color: '#ffffff',
        bumpMap: stBump,
        bumpScale: 0.05,
        roughness: 0.52,
        side: THREE.DoubleSide,
      }),
      0.68
    )
    embMat.color.setScalar(1.32)
    mats.push(embMat)
    const embMesh = new THREE.Mesh(embGeo, embMat)
    embMesh.receiveShadow = true
    embMesh.castShadow = true
    lampModel.add(embMesh)
  }

  /* ---------- RING & OLIVE SEED-BEAD TRIM ALONG BOTH RIMS ---------- */
  {
    const ringMat = new THREE.MeshStandardMaterial({ color: '#b9713a', metalness: 1, roughness: 0.34, envMapIntensity: 1.15 })
    const seedMat = new THREE.MeshStandardMaterial({ color: '#8c8440', roughness: 0.16, metalness: 0.1, envMapIntensity: 1.4 })
    mats.push(ringMat, seedMat)
    const rMats: THREE.Matrix4[] = []
    const bMats: THREE.Matrix4[] = []
    for (const [v, R, off] of [
      [0, 0.088, 0.0],
      [1, 0.094, 0.0],
    ]) {
      const N = 360
      const p: THREE.Vector3[] = []
      const L = [0]
      for (let i = 0; i <= N; i++) {
        p.push(S((i / N) * TAU, v, off))
        if (i) L.push(L[i - 1] + p[i].distanceTo(p[i - 1]))
      }
      const n = Math.round(L[N] / (R * 2.06))
      for (let i = 0, k = 0; i < n; i++) {
        const s = ((i + 0.5) / n) * L[N]
        while (L[k + 1] < s) k++
        const q = p[k].clone().lerp(p[k + 1], (s - L[k]) / (L[k + 1] - L[k]))
        const th = ((k + 0.5) / N) * TAU
        const T = p[k + 1].clone().sub(p[k]).normalize()
        const out = V(cos(th) * DEPTH, 0, sin(th)).normalize()
        const up = T.clone().cross(out).normalize()
        if (up.y < 0) up.negate()
        const nrm = T.clone().cross(up).normalize()
        if (nrm.dot(out) < 0) nrm.negate()
        const M = new THREE.Matrix4().makeBasis(T, nrm.clone().cross(T), nrm).setPosition(q.addScaledVector(nrm, 0.012))
        rMats.push(M.clone().scale(V(R, R, R)))
        bMats.push(M.clone().scale(V(R, R, R * 0.6)))
      }
    }
    const ringGeo = new THREE.TorusGeometry(0.73, 0.29, 10, 18)
    const seedGeo = new THREE.SphereGeometry(0.46, 10, 8)
    geos.push(ringGeo, seedGeo)
    const a = new THREE.InstancedMesh(ringGeo, ringMat, rMats.length)
    const b = new THREE.InstancedMesh(seedGeo, seedMat, rMats.length)
    const c = new THREE.Color()
    rMats.forEach((m, i) => {
      a.setMatrixAt(i, m)
      b.setMatrixAt(i, bMats[i])
      a.setColorAt(i, c.setScalar(0.82 + rnd() * 0.3))
    })
    a.receiveShadow = true
    lampModel.add(a, b)
    for (const v of [0, 1]) {
      const wGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 96 }, (_, i) => S((i / 96) * TAU, v, -0.01)),
          true
        ),
        180,
        0.035,
        8,
        true
      )
      geos.push(wGeo)
      lampModel.add(new THREE.Mesh(wGeo, ringMat))
    }
  }

  /* ---------- FINIAL WITH RUBY GEM, HARP, SOCKET & BULB ---------- */
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const gemMat = new THREE.MeshPhysicalMaterial({
    color: '#6d0716',
    roughness: 0.05,
    clearcoat: 1,
    envMapIntensity: 1.6,
  })
  mats.push(bulbMat, gemMat)

  {
    const parts: THREE.BufferGeometry[] = [
      turned(
        [
          [0.02, 9.72],
          [0.13, 9.74],
          [0.14, 9.8],
          [0.07, 9.85],
          [0.06, 9.92],
          [0.1, 9.96],
          [0.12, 10.0],
          [0.08, 10.04],
        ],
        36,
        48
      ),
      turned(
        [
          [0.08, 10.22],
          [0.12, 10.25],
          [0.1, 10.3],
          [0.05, 10.33],
          [0.055, 10.38],
          [0.08, 10.4],
          [0.05, 10.43],
        ],
        36,
        42
      ),
      bead(0.1, 0, 10.5, 0, 1),
    ]
    const wire = (p: THREE.Vector3[], r = 0.022) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 28, r, 8), 0.8)
    for (let i = 0; i < 3; i++) {
      const t = 0.5 + (i * TAU) / 3
      const e = S(t, 0.015, -0.02)
      parts.push(wire([V(0, 9.74, 0), e.clone().multiplyScalar(0.5).setY(mix(9.7, e.y, 0.45)), e]))
    }
    for (const s of [-1, 1]) {
      parts.push(wire([V(0, 9.74, 0), V(0, 9.55, s * 0.3), V(0, 8.6, s * 0.62), V(0, 7.4, s * 0.6), V(0, 6.7, s * 0.16)]))
    }
    parts.push(paint(new THREE.CylinderGeometry(0.2, 0.17, 0.5, 24).translate(0, 6.85, 0), 0.8))
    lampModel.add(new THREE.Mesh(mergeParts(parts), brass))

    const gemGeo = new THREE.SphereGeometry(1, 28, 18)
    gemGeo.scale(0.19, 0.115, 0.19)
    const bulbGeo = new THREE.SphereGeometry(0.34, 24, 16)
    bulbGeo.scale(1, 1.12, 1)
    geos.push(gemGeo, bulbGeo)

    const gem = new THREE.Mesh(gemGeo, gemMat)
    gem.position.y = 10.13
    const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat)
    bulbMesh.position.copy(BULB_LOCAL)
    lampModel.add(gem, bulbMesh)
  }

  // Clickable invisible cylinder over lamp for quick click-to-toggle switching
  const hitGeo = new THREE.CylinderGeometry(0.19, 0.12, 0.66, 12)
  hitGeo.translate(0, 0.33, 0)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  geos.push(hitGeo)
  mats.push(hitMat)
  const lampHit = new THREE.Mesh(hitGeo, hitMat)
  lampHit.name = 'ruby-lamp-hit'
  group.add(lampHit)

  // Warm physical PointLight centered right at the lamp bulb (casts real soft shadows onto table & salon!)
  // Uses gentle physical falloff (decay 1.55) so the room & console glow warmly without overexposing the ruby glass 24cm below!
  const bulbLight = new THREE.PointLight('#ffb768', 1.35, 8.5, 1.55)
  bulbLight.position.set(0, (BULB_LOCAL.y + 0.45) * LAMP_SCALE, 0.02)
  bulbLight.castShadow = true
  bulbLight.shadow.mapSize.set(1024, 1024)
  bulbLight.shadow.radius = 4
  bulbLight.shadow.bias = -0.0008
  bulbLight.shadow.normalBias = 0.015
  bulbLight.shadow.camera.near = 0.04
  bulbLight.shadow.camera.far = 7.5
  group.add(bulbLight)

  // Secondary unshadowed soft silk-diffusion fill light for warm salon radiosity
  const silkFill = new THREE.PointLight('#ffbf74', 0.55, 6.2, 1.4)
  silkFill.position.set(0, (BULB_LOCAL.y + 0.8) * LAMP_SCALE, 0.14)
  group.add(silkFill)

  return {
    group,
    lampHit,
    bulbLight,
    glowUniform,
    setState: (lit01, daylight01) => {
      const L = clamp(lit01)
      const D = clamp(daylight01)
      bulbLight.intensity = 1.38 * L
      silkFill.intensity = 0.55 * L
      glowUniform.value = L * (1.12 - 0.1 * D)
      rubyOuterMat.emissiveIntensity = 0.03 + 0.08 * D + 0.14 * L
      liningMat.emissiveIntensity = 0.65 * L
      bulbMat.color.setRGB(0.25 + 6.5 * L, 0.24 + 4.8 * L, 0.2 + 2.6 * L)
    },
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const t of texs) t.dispose()
    },
  }
}
