import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  PI,
  TAU,
  V,
  abs,
  box,
  boxUV,
  clamp,
  cos,
  cyl,
  extrude,
  lathe,
  lerp,
  max,
  min,
  plate,
  pow,
  sin,
  soft,
  sqrt,
  sweep,
} from './geometry'
import { ParlourMaterials } from './textures'

export interface PartMeta {
  name: string
  desc: string
  home: THREE.Vector3
  away: THREE.Vector3
  mid: THREE.Vector3
  size: number
}

export interface ParlourBuild {
  parts: THREE.Group[]
  fireplace: THREE.Group
  candleAnchor: THREE.Vector3
  silverPortrait: THREE.Group
  dispose: () => void
}

type AddFn = (
  m: THREE.Material,
  g: THREE.BufferGeometry,
  opt?: { p?: [number, number, number]; r?: [number, number, number]; keep?: boolean }
) => void

export function buildMiniatureParlour(scene: THREE.Scene, mat: ParlourMaterials): ParlourBuild {
  const parts: THREE.Group[] = []
  const mergedGeos: THREE.BufferGeometry[] = []

  function part(
    name: string,
    desc: string,
    at: [number, number, number],
    yaw: number,
    away: [number, number, number],
    build: (add: AddFn) => void
  ): THREE.Group {
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
    const grp = new THREE.Group()
    const add: AddFn = (m, g, { p = [0, 0, 0], r = [0, 0, 0], keep = false } = {}) => {
      let c = g.clone()
      c.applyMatrix4(
        new THREE.Matrix4().compose(V(p[0], p[1], p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), V(1, 1, 1))
      )
      c = keep ? (c.index ? c.toNonIndexed() : c) : boxUV(c, (m.userData.k as number) || 1)
      if (!c.attributes.normal) c.computeVertexNormals()
      for (const a of Object.keys(c.attributes)) {
        if (a !== 'position' && a !== 'normal' && a !== 'uv') c.deleteAttribute(a)
      }
      c.morphAttributes = {}
      let list = buckets.get(m)
      if (!list) {
        list = []
        buckets.set(m, list)
      }
      list.push(c)
    }

    build(add)

    for (const [m, gs] of buckets) {
      const merged = mergeGeometries(gs, false)!
      for (const g of gs) g.dispose()
      mergedGeos.push(merged)
      const o = new THREE.Mesh(merged, m)
      o.castShadow = !m.transparent
      o.receiveShadow = true
      o.userData.part = grp
      grp.add(o)
    }

    grp.position.set(at[0], at[1], at[2])
    grp.rotation.y = yaw
    grp.updateMatrixWorld(true)
    const b = new THREE.Box3().setFromObject(grp)
    const meta: PartMeta = {
      name,
      desc,
      home: V(at[0], at[1], at[2]),
      away: V(away[0], away[1], away[2]),
      mid: b.getCenter(V()).sub(grp.position),
      size: b.getSize(V()).length(),
    }
    grp.userData = meta
    scene.add(grp)
    parts.push(grp)
    return grp
  }

  /* 1. Baseboard plinth, rose Aubusson rug & braided silk rug fringe */
  part(
    'Rug and base',
    'Bevelled mahogany display plinth overlaid with a hand-painted rose-pink parlour rug and cream woven fringe.',
    [0, 0, 0],
    0,
    [0, -1.1, 0],
    (add) => {
      add(mat.wood, extrude(plate(3.36, -0.92, 3.66, 0.32), 0.1, 0.012), { r: [-PI / 2, 0, 0], p: [0, -0.12, 0] })
      // Subtle dark mahogany inlay fillet along the plinth step
      add(mat.dark, extrude(plate(3.38, -0.93, 3.68, 0.33), 0.025, 0.005), { r: [-PI / 2, 0, 0], p: [0, -0.122, 0] })
      const s = new THREE.Shape()
      s.moveTo(-3.26, -0.02)
      s.lineTo(3.26, -0.02)
      s.lineTo(3.24, -3.28)
      s.quadraticCurveTo(3.2, -3.42, 3.02, -3.46)
      s.quadraticCurveTo(0, -3.62, -3.02, -3.46)
      s.quadraticCurveTo(-3.2, -3.42, -3.24, -3.28)
      s.closePath()
      const g = extrude(s, 0.022, 0.006)
      const uv = g.attributes.uv as THREE.BufferAttribute
      const p = g.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 6.6 + 0.5, p.getY(i) / 3.7)
      add(mat.rug, g, { r: [-PI / 2, 0, 0], p: [0, -0.02, 0], keep: true })
      // Miniature woven cream fringe tassels along the left and right rug ends
      for (const sx of [-3.28, 3.28]) {
        for (let f = 0; f < 22; f++) {
          const fz = 0.14 + (f / 21) * 3.1
          add(mat.fringe, box(0.065, 0.008, 0.028, 0.003), { p: [sx, -0.013, fz] })
        }
      }
    }
  )

  /* 2. Papered wall & twin corner arched cupboards */
  const NX = 2.13
  const NR = 0.57
  const NT = 3.83
  const ND = 0.72

  part(
    'Papered wall',
    'Archival-card dollhouse room backdrop dressed in seamless coral-rose Victorian botanical wallpaper with easel struts behind.',
    [0, 0, 0],
    0,
    [0, 0, -1.5],
    (add) => {
      const s = new THREE.Shape()
      const w = 3.22
      const h = 4.4
      const c = 0.68
      const b = 1.12
      s.moveTo(-w, 0)
      s.lineTo(-w, h - c)
      s.quadraticCurveTo(-w, h, -w + c * 1.05, h)
      s.lineTo(-b, h)
      s.absellipse(0, h, b, 0.98, PI, 0, true)
      s.lineTo(w - c * 1.05, h)
      s.quadraticCurveTo(w, h, w, h - c)
      s.lineTo(w, 0)
      for (const k of [1, -1]) {
        const x = k * NX
        s.lineTo(x + NR, 0)
        s.lineTo(x + NR, NT - NR)
        s.absarc(x, NT - NR, NR, 0, PI, false)
        s.lineTo(x - NR, 0)
      }
      s.closePath()
      add(mat.card, extrude(s, 0.085, 0.008, 52), { p: [0, 0, -0.085] })
      const f = new THREE.ShapeGeometry(s, 52)
      add(mat.wall, f, { p: [0, 0, 0.0015] })
      // Heavy card easel struts supporting the wall from the reverse
      for (const x of [-1.15, 1.15]) {
        const t = new THREE.Shape()
        t.moveTo(0, 0)
        t.lineTo(0.85, 0)
        t.lineTo(0, 2.9)
        t.closePath()
        add(mat.card, extrude(t, 0.05, 0.006), { r: [0, PI / 2, 0], p: [x - 0.025, 0, -0.085] })
      }
    }
  )

  function cupboard(cx: number, shelves: number[], name: string, desc: string, away: [number, number, number]): void {
    part(name, desc, [cx, 0, 0], 0, away, (add) => {
      const top = (x: number) => NT - NR + sqrt(max(0, NR * NR - x * x))
      const dep = (x: number) => -0.05 - ND * (1 - abs(x) / NR)
      const skin = (f: (u: number, v: number) => number[], nu: number, nv: number, m: THREE.Material) => {
        const pos: number[] = []
        const uv: number[] = []
        const idx: number[] = []
        const k = (m.userData.k as number) || 1
        for (let j = 0; j <= nv; j++) {
          for (let i = 0; i <= nu; i++) {
            const q = f(i / nu, j / nv)
            pos.push(q[0], q[1], q[2])
            uv.push((q[3] ?? q[0]) * k, q[1] * k)
          }
        }
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i
            idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1)
          }
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
        g.setIndex(idx)
        g.computeVertexNormals()
        add(m, g, { keep: true })
      }
      for (const s of [-1, 1]) {
        skin(
          (u, v) => {
            const x = s < 0 ? -NR + u * NR : u * NR
            return [x, lerp(0, top(x), v), dep(x), cx + x * 1.35 + s * 0.4]
          },
          16,
          24,
          mat.wall
        )
      }
      for (const s of [-1, 1]) {
        skin(
          (u, v) => {
            const x = (s < 0 ? -u : 1 - u) * (NR + 0.03)
            return [x, lerp(0, top(x) + 0.03, v), dep(clamp(x, -NR, NR)) - 0.035]
          },
          16,
          24,
          mat.card
        )
      }
      const vault = (o: number, m: THREE.Material, fl: boolean) =>
        skin(
          (u, v) => {
            const a = (fl ? u : 1 - u) * PI
            const x = cos(a) * NR
            const r = NR + o
            return [cos(a) * r, NT - NR + sin(a) * r, lerp(-0.02, dep(x) - o, v), cx + x]
          },
          36,
          3,
          m
        )
      vault(0, mat.wall, false)
      vault(0.035, mat.card, true)
      for (const y of shelves) {
        const s = new THREE.Shape()
        s.moveTo(-NR + 0.004, 0.03)
        s.quadraticCurveTo(0, -0.1, NR - 0.004, 0.03)
        s.lineTo(NR - 0.03, 0.1)
        s.lineTo(0, ND + 0.06)
        s.lineTo(-NR + 0.03, 0.1)
        s.closePath()
        add(mat.card, extrude(s, 0.045, 0.006), { r: [-PI / 2, 0, 0], p: [0, y - 0.05, 0] })
        add(mat.wall, new THREE.ShapeGeometry(s, 24), { r: [-PI / 2, 0, 0], p: [0, y - 0.0035, 0] })
      }
    })
  }
  cupboard(
    -NX,
    [2.45, 1.4],
    'Left corner shelves',
    'Recessed arched alcove lined in rose wallpaper with scalloped papercraft display shelves.',
    [-0.35, 0, -2.7]
  )
  cupboard(
    NX,
    [2.74, 2.2, 1.42],
    'Right corner shelves',
    'Three-tier arched parlour niche housing antique miniature volumes and blue porcelain.',
    [0.35, 0, -2.7]
  )

  /* 3. Round Botanical Plate */
  part(
    'Botanical plate',
    'Hand-painted celadon & gold chrysanthemum medallion set inside a turned mahogany shadow-box frame.',
    [-0.02, 3.65, 0.0],
    0,
    [0, 1.15, 0.3],
    (add) => {
      add(
        mat.wood,
        lathe(
          [
            [0.485, 0.02],
            [0.49, 0.055],
            [0.53, 0.085],
            [0.585, 0.075],
            [0.61, 0.045],
            [0.612, 0.004],
          ],
          64
        ),
        { r: [PI / 2, 0, 0] }
      )
      add(
        mat.dark,
        lathe(
          [
            [0.494, 0.056],
            [0.484, 0.05],
            [0.474, 0.028],
          ],
          64
        ),
        { r: [PI / 2, 0, 0] }
      )
      add(mat.botanical, new THREE.CircleGeometry(0.485, 64), { p: [0, 0, 0.03], keep: true })
      add(mat.card, cyl(0.6, 0.012, 0.6, 48), { r: [PI / 2, 0, 0], p: [0, 0, 0.008] })
    }
  )

  /* 4. Carved Red-Brown Fireplace with Painted Tole Arch, Slatted Basket & Glowing Ember Bed */
  const fireplace = part(
    'Fireplace',
    'Fluted mahogany Victorian mantelpiece with carved wreath frieze, painted floral tole arch, slatted hearth basket, and glowing birch logs.',
    [-0.02, 0, 0],
    0,
    [0, 0, 0.35],
    (add) => {
      const W = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.01, m: THREE.Material = mat.wood) =>
        add(m, box(w, h, d, r), { p: [x, y, z] })
      W(2.36, 0.17, 0.8, 0, 0.085, 0.4)
      W(2.2, 0.03, 0.76, 0, 0.185, 0.38)
      for (const s of [-1, 1]) {
        const x = s * 0.93
        W(0.36, 1.56, 0.62, x, 0.97, 0.31)
        W(0.42, 0.13, 0.69, x, 0.265, 0.345)
        W(0.4, 0.05, 0.67, x, 0.355, 0.335)
        for (let i = 0; i < 4; i++) {
          add(
            mat.wood,
            sweep(
              [
                [x - 0.105 + i * 0.07, 0.42, 0.622],
                [x - 0.105 + i * 0.07, 1.62, 0.622],
              ],
              0.024,
              { sq: 2, n: 2, sides: 10 }
            )
          )
        }
        for (const o of [-0.15, 0.15]) W(0.03, 1.26, 0.03, x + o, 1.02, 0.622, 0.008)
        W(0.33, 0.03, 0.03, x, 0.395, 0.622, 0.008)
        W(0.33, 0.03, 0.03, x, 1.65, 0.622, 0.008)
      }
      W(2.24, 0.06, 0.7, 0, 1.77, 0.35)
      W(2.3, 0.035, 0.735, 0, 1.815, 0.367)
      W(2.18, 0.5, 0.62, 0, 2.07, 0.31)
      for (const s of [-1, 1]) {
        W(0.33, 0.46, 0.05, s * 0.92, 2.07, 0.63, 0.008)
        for (let i = 0; i < 5; i++) W(0.03, 0.34, 0.03, s * 0.92 - 0.1 + i * 0.05, 2.07, 0.66, 0.012)
        const cx = s * 0.475
        for (const [w, h, x, y] of [
          [0.56, 0.025, cx, 2.26],
          [0.56, 0.025, cx, 1.885],
          [0.025, 0.4, cx - 0.28, 2.07],
          [0.025, 0.4, cx + 0.28, 2.07],
        ]) {
          W(w, h, 0.035, x, y, 0.632, 0.008)
        }
        for (let i = 0; i < 5; i++) {
          add(mat.wood, box(0.53, 0.062, 0.022, 0.008), { p: [cx, 1.925 + i * 0.072, 0.632], r: [-0.5, 0, 0] })
        }
      }
      // Carved laurel wreath relief
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * TAU
        add(mat.dark, new THREE.SphereGeometry(1, 8, 6).scale(0.036, 0.02, 0.018), {
          p: [cos(a) * 0.115, 2.075 + sin(a) * 0.082, 0.635],
          r: [0, 0, a * 2 + 0.8],
        })
      }
      add(mat.dark, new THREE.TorusGeometry(0.1, 0.014, 8, 24).scale(1.12, 0.78, 1), { p: [0, 2.075, 0.628] })
      for (let i = -2; i < 3; i++) add(mat.dark, new THREE.SphereGeometry(0.018, 8, 6), { p: [i * 0.027, 2.175 - abs(i) * 0.012, 0.635] })
      W(2.3, 0.05, 0.7, 0, 2.35, 0.35)
      W(2.4, 0.045, 0.78, 0, 2.395, 0.39)
      W(2.5, 0.085, 0.86, 0, 2.46, 0.43, 0.02)

      // Iron surround & painted floral tole arch built as clean single-contour U-arches (never sealed by coincident-edge holes!)
      const ironU = new THREE.Shape()
      ironU.moveTo(-0.76, 0.2)
      ironU.lineTo(-0.37, 0.2)
      ironU.lineTo(-0.37, 1.34 - 0.37)
      ironU.absarc(0, 1.34 - 0.37, 0.37, PI, 0, true)
      ironU.lineTo(0.37, 0.2)
      ironU.lineTo(0.76, 0.2)
      ironU.lineTo(0.76, 1.75)
      ironU.lineTo(-0.76, 1.75)
      ironU.closePath()
      add(mat.black, extrude(ironU, 0.05, 0.004), { p: [0, 0, 0.4] })

      for (const [w, h, x, y] of [
        [1.36, 0.018, 0, 1.66],
        [0.018, 1.44, -0.69, 0.93],
        [0.018, 1.44, 0.69, 0.93],
      ]) {
        W(w, h, 0.02, x, y, 0.456, 0.006, mat.edge)
      }

      const toleU = new THREE.Shape()
      toleU.moveTo(-0.6, 0.2)
      toleU.lineTo(-0.375, 0.2)
      toleU.lineTo(-0.375, 1.345 - 0.375)
      toleU.absarc(0, 1.345 - 0.375, 0.375, PI, 0, true)
      toleU.lineTo(0.375, 0.2)
      toleU.lineTo(0.6, 0.2)
      toleU.lineTo(0.6, 1.6 - 0.6)
      toleU.absarc(0, 1.6 - 0.6, 0.6, 0, PI, false)
      toleU.closePath()
      add(mat.tole, extrude(toleU, 0.045, 0.006), { p: [0, 0, 0.45] })

      const rim = (hw: number, t: number) => {
        const p: Array<[number, number, number]> = []
        p.push([-hw, 0.2, 0.495])
        p.push([-hw, (t - hw) * 0.5, 0.495])
        for (let i = 0; i <= 18; i++) {
          const b = PI - (i / 18) * PI
          p.push([cos(b) * hw, t - hw + sin(b) * hw, 0.495])
        }
        p.push([hw, (t - hw) * 0.5, 0.495])
        p.push([hw, 0.2, 0.495])
        return new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            p.map((v) => V(v[0], v[1], v[2])),
            false,
            'centripetal'
          ),
          72,
          0.009,
          6
        )
      }
      add(mat.edge, rim(0.6, 1.6))
      add(mat.edge, rim(0.375, 1.345))
      W(0.92, 1.35, 0.02, 0, 0.87, 0.03, 0.004, mat.soot)
      for (const s of [-1, 1]) W(0.02, 1.35, 0.38, s * 0.45, 0.87, 0.21, 0.004, mat.soot)
      W(0.92, 0.02, 0.38, 0, 1.54, 0.21, 0.004, mat.soot)
      W(0.92, 0.02, 0.42, 0, 0.205, 0.22, 0.004, mat.soot)

      // Slatted fire basket, split firewood logs & glowing coal ember mound!
      for (let i = 0; i < 6; i++) {
        W(0.4, 0.05, 0.022, -0.03, 0.285 + i * 0.082, 0.36 - i * 0.006, 0.01, mat.slat)
        W(0.4, 0.034, 0.016, -0.03, 0.326 + i * 0.082, 0.352 - i * 0.006, 0.004, mat.bronze)
      }
      for (const x of [-0.235, 0.175]) W(0.02, 0.52, 0.035, x, 0.47, 0.345, 0.006, mat.bronze)
      for (const x of [-0.235, 0.175]) W(0.02, 0.4, 0.02, x, 0.41, 0.13, 0.006, mat.bronze)
      for (const [x, y, z, l, r, t] of [
        [-0.03, 0.29, 0.26, 0.4, 0.05, 0.06],
        [-0.05, 0.29, 0.16, 0.38, 0.048, -0.08],
        [-0.02, 0.38, 0.21, 0.36, 0.046, 0.3],
        [-0.05, 0.46, 0.2, 0.3, 0.04, -0.35],
      ]) {
        add(mat.log, cyl(r, l, r * 0.9, 12), { p: [x, y, z], r: [0, t, PI / 2] })
      }
      // Sculpted incandescent ember bed nested beneath the logs (glows warmly when fire is lit!)
      add(mat.ember, new THREE.SphereGeometry(0.18, 14, 10).scale(1.15, 0.34, 0.72), { p: [-0.03, 0.255, 0.22] })
    }
  )

  /* 5. Carved Cabriole Seating: Rose Loveseat, Striped Loveseat & Pierced Side Chair */
  function cabriole(add: AddFn, m: THREE.Material, x: number, z: number, h: number, sx: number, sz: number, r = 0.05): void {
    add(
      m,
      sweep(
        [
          [x + sx * 0.075, 0.015, z + sz * 0.075],
          [x + sx * 0.045, 0.05, z + sz * 0.045],
          [x + sx * 0.005, h * 0.4, z + sz * 0.005],
          [x + sx * 0.035, h * 0.78, z + sz * 0.035],
          [x, h, z],
        ],
        [r * 0.85, r * 0.62, r * 0.66, r * 1.12, r * 1.15]
      )
    )
    add(m, soft(r * 2.3, 0.032, r * 2.3, 0.014, 0, 2), { p: [x + sx * 0.08, 0.016, z + sz * 0.08] })
  }

  function backShape(w: number, h: number, hump: number, scal = false): THREE.Shape {
    const s = new THREE.Shape()
    const t = (u: number) =>
      h +
      hump * (1 - u * u) +
      (scal ? 0.05 * pow(abs(cos(u * PI * 1.5)), 1.5) * (1 - abs(u) * 0.3) : 0) -
      (abs(u) > 0.84 ? pow((abs(u) - 0.84) / 0.16, 2) * 0.13 : 0)
    s.moveTo((-w / 2) * 0.94, 0)
    s.lineTo((w / 2) * 0.94, 0)
    s.quadraticCurveTo((w / 2) * 0.9, h * 0.45, w / 2, h * 0.75)
    for (let i = 0; i <= 36; i++) {
      const u = 1 - i / 18
      s.lineTo((u * w) / 2, t(u))
    }
    s.lineTo(-w / 2, h * 0.75)
    s.quadraticCurveTo((-w / 2) * 0.9, h * 0.45, (-w / 2) * 0.94, 0)
    return s
  }

  function humped(g: THREE.BufferGeometry, w: number, hump: number): THREE.BufferGeometry {
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2)
      const y = p.getY(i)
      if (y > 0) p.setY(i, y + hump * (1 - x * x) * min(1, y * 4))
    }
    g.computeVertexNormals()
    return g
  }

  function loveseat(add: AddFn, w: number, d: number, back: THREE.Material, seat: THREE.Material, hump: number): void {
    const f = d / 2
    const rake = -0.17
    add(mat.wood, box(w - 0.12, 0.105, 0.06, 0.018), { p: [0, 0.4, f - 0.04] })
    add(mat.wood, box(w - 0.1, 0.1, 0.06, 0.018), { p: [0, 0.4, -f + 0.06] })
    for (const s of [-1, 1]) add(mat.wood, box(0.06, 0.1, d - 0.08, 0.018), { p: [s * (w / 2 - 0.07), 0.4, 0] })
    add(seat, soft(w - 0.26, 0.17, d - 0.08, 0.055, 0.012), { p: [0, 0.53, 0.01] })
    add(seat, soft(w - 0.36, 0.13, d - 0.16, 0.055, 0.03), { p: [0, 0.665, 0.045] })
    const bh = 0.98
    add(mat.wood, extrude(backShape(w - 0.04, bh, hump), 0.055, 0.014), { p: [0, 0.42, -f + 0.015], r: [rake, 0, 0] })
    add(back, extrude(backShape(w - 0.2, bh - 0.1, hump), 0.02, 0.006), { p: [0, 0.47, -f], r: [rake, 0, 0] })
    add(back, humped(soft(w - 0.26, bh - 0.18, 0.17, 0.075, 0.035, 10), w - 0.26, hump), { p: [0, 0.95, -f + 0.05], r: [rake, 0, 0] })
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.13)
      add(seat, soft(0.17, 0.36, d - 0.17, 0.05, 0), { p: [x, 0.6, 0] })
      const roll = soft(0.29, 0.21, d - 0.06, 0.1, 0.02, 10)
      const p = roll.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i) / d + 0.5
        p.setY(i, p.getY(i) + 0.05 * sin(z * PI) + 0.05 * (1 - z))
      }
      roll.computeVertexNormals()
      add(seat, roll, { p: [x + s * 0.03, 0.83, 0.015] })
      add(
        mat.wood,
        sweep(
          [
            [x + s * 0.05, 0.015, f + 0.05],
            [x + s * 0.035, 0.06, f + 0.02],
            [x + s * 0.02, 0.22, f - 0.03],
            [x + s * 0.03, 0.42, f - 0.005],
            [x + s * 0.035, 0.6, f - 0.03],
            [x + s * 0.01, 0.74, f + 0.005],
            [x + s * 0.035, 0.86, f + 0.012],
          ],
          [0.044, 0.034, 0.04, 0.058, 0.044, 0.05, 0.03]
        )
      )
      add(mat.wood, cyl(0.085, 0.06, 0.085, 22), { p: [x + s * 0.035, 0.835, f - 0.005], r: [PI / 2, 0, 0] })
      add(mat.wood, new THREE.TorusGeometry(0.055, 0.012, 8, 20), { p: [x + s * 0.035, 0.835, f + 0.027] })
      add(mat.wood, new THREE.SphereGeometry(0.02, 10, 8), { p: [x + s * 0.035, 0.835, f + 0.027] })
      cabriole(add, mat.wood, s * (w / 2 - 0.1), -f + 0.07, 0.42, s * 0.7, -1, 0.045)
    }
  }

  part(
    'Rose loveseat',
    'Mahogany camelback settee with hand-carved scrolled arms, rose-chintz upholstered back, and Regency-striped cushion.',
    [-1.93, 0, 1.0],
    0.5,
    [-1.0, 0.2, 0.1],
    (add) => loveseat(add, 1.84, 0.88, mat.floral, mat.stripe, 0.17)
  )
  part(
    'Striped loveseat',
    'Companion parlour settee upholstered throughout in cream and antique-gold Regency floral stripe.',
    [2.18, 0, 1.2],
    -0.56,
    [1.1, 0.2, 0.2],
    (add) => loveseat(add, 1.66, 0.88, mat.stripe, mat.stripe, 0.07)
  )
  part(
    'Side chair',
    'Victorian parlour nursing chair with pierced crest rail, puffed rose-chintz seat, and swept cabriole legs.',
    [-1.98, 0, 2.5],
    PI / 2 + 0.68,
    [-0.9, 0.2, 1.25],
    (add) => {
      const w = 1.04
      const d = 0.86
      const f = d / 2
      const rake = -0.3
      add(mat.wood, box(w - 0.12, 0.09, 0.06, 0.018), { p: [0, 0.42, f - 0.05] })
      for (const s of [-1, 1]) add(mat.wood, box(0.06, 0.09, d - 0.1, 0.018), { p: [s * (w / 2 - 0.08), 0.42, 0] })
      add(mat.wood, box(w - 0.1, 0.09, 0.06, 0.018), { p: [0, 0.42, -f + 0.06] })
      add(mat.floral, soft(w - 0.12, 0.24, d - 0.1, 0.095, 0.035, 10), { p: [0, 0.56, 0.03] })
      add(mat.floral, soft(w - 0.2, 0.15, 0.3, 0.07, 0.03), { p: [0, 0.67, f - 0.2] })
      const o = backShape(w, 1.14, 0.1, true)
      const h = new THREE.Path()
      h.absellipse(0, 1.135, 0.1, 0.028, 0, TAU, true)
      o.holes.push(h)
      add(mat.wood, extrude(o, 0.075, 0.018), { p: [0, 0.4, -f + 0.02], r: [rake, 0, 0] })
      add(mat.floral, extrude(backShape(w - 0.18, 0.93, 0.06), 0.105, 0.012), { p: [0, 0.47, -f - 0.02], r: [rake, 0, 0] })
      add(mat.floral, humped(soft(w - 0.22, 0.86, 0.15, 0.07, 0.035, 10), w - 0.22, 0.06), { p: [0, 0.92, -f], r: [rake, 0, 0] })
      for (const s of [-1, 1]) {
        cabriole(add, mat.wood, s * (w / 2 - 0.09), f - 0.07, 0.42, s * 0.5, 0.8, 0.055)
        cabriole(add, mat.wood, s * (w / 2 - 0.09), -f + 0.07, 0.42, s * 0.4, -1.2, 0.05)
      }
    }
  )

  /* 6. Tables: Drum Side Table & Scalloped Painted-Tole Tea Table */
  const cloth = (r: number, n: number, amp: number) => {
    const s = new THREE.Shape()
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * TAU
      const q = r + amp * pow(abs(cos((a * n) / 2)), 0.6)
      if (i) s.lineTo(cos(a) * q, sin(a) * q)
      else s.moveTo(q, 0)
    }
    return s
  }

  part(
    'Drum side table',
    'Turned mahogany and walnut Victorian drum table with inlaid bead rings and four splayed cabriole legs.',
    [-2.9, 0, 1.72],
    0,
    [-1.15, 0.1, 0.2],
    (add) => {
      add(
        mat.wood,
        lathe([
          [0.001, 0.8],
          [0.29, 0.8],
          [0.325, 0.79],
          [0.335, 0.77],
          [0.32, 0.75],
          [0.29, 0.745],
        ])
      )
      add(
        mat.dark,
        lathe([
          [0.27, 0.75],
          [0.3, 0.72],
          [0.315, 0.62],
          [0.31, 0.5],
          [0.275, 0.42],
          [0.29, 0.4],
          [0.28, 0.37],
          [0.001, 0.36],
        ])
      )
      for (const y of [0.7, 0.6, 0.5]) {
        add(mat.wood, new THREE.TorusGeometry(y === 0.6 ? 0.316 : 0.309, 0.008, 6, 48), { p: [0, y, 0], r: [PI / 2, 0, 0] })
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2 + PI / 4
        cabriole(add, mat.dark, cos(a) * 0.2, sin(a) * 0.2, 0.4, cos(a) * 1.1, sin(a) * 1.1, 0.042)
      }
    }
  )

  part(
    'Tea table',
    'Hand-painted dark-green floral tole tea table with a scalloped twelve-lobe apron and five delicate curved legs.',
    [0.07, 0, 1.95],
    0,
    [0.05, 0.15, 1.7],
    (add) => {
      add(mat.tole, extrude(cloth(0.66, 1, 0), 0.05, 0.016), { r: [-PI / 2, 0, 0], p: [0, 0.565, 0] })
      add(
        mat.dark,
        lathe(
          [
            [0.6, 0.565],
            [0.665, 0.56],
            [0.675, 0.575],
            [0.668, 0.59],
          ],
          64
        )
      )
      const pos: number[] = []
      const idx: number[] = []
      const uv: number[] = []
      const N = 144
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU
        const d = 0.075 + 0.055 * abs(sin(a * 6))
        for (const [y, r] of [
          [0.57, 0.58],
          [0.57 - d * 0.55, 0.6],
          [0.57 - d, 0.585],
          [0.57 - d, 0.565],
          [0.57, 0.56],
        ] as const) {
          pos.push(cos(a) * r, y, sin(a) * r)
          uv.push(a * 0.6, y)
        }
      }
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < 4; j++) {
          const a = i * 5 + j
          idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6)
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.setIndex(idx)
      g.computeVertexNormals()
      add(mat.tole, g, { keep: true })
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + PI / 2 + 0.35
        const c = cos(a)
        const s = sin(a)
        add(
          mat.dark,
          sweep(
            [
              [c * 0.6, 0.012, s * 0.6],
              [c * 0.555, 0.06, s * 0.555],
              [c * 0.5, 0.25, s * 0.5],
              [c * 0.53, 0.42, s * 0.53],
              [c * 0.52, 0.54, s * 0.52],
            ],
            [0.024, 0.02, 0.026, 0.044, 0.05]
          )
        )
      }
    }
  )

  /* 7. China, Books, Portraits & Ornaments */
  const jug = (add: AddFn, m: THREE.Material, s: number, [x, y, z]: [number, number, number], yaw = 0) => {
    const q = (a: [number, number, number]) => ({
      p: [x + (a[0] * cos(yaw) + a[2] * sin(yaw)) * s, y + a[1] * s, z + (a[2] * cos(yaw) - a[0] * sin(yaw)) * s] as [number, number, number],
      r: [0, yaw, 0] as [number, number, number],
    })
    add(
      m,
      lathe(
        (
          [
            [0.001, 0],
            [0.075, 0.0],
            [0.08, 0.012],
            [0.1, 0.05],
            [0.115, 0.1],
            [0.1, 0.16],
            [0.06, 0.21],
            [0.048, 0.25],
            [0.058, 0.3],
            [0.066, 0.32],
            [0.056, 0.318],
            [0.04, 0.25],
          ] as Array<[number, number]>
        ).map((p) => [p[0] * s, p[1] * s]),
        28
      ),
      q([0, 0, 0])
    )
    add(
      m,
      sweep(
        (
          [
            [-0.055, 0.29, 0],
            [-0.13, 0.28, 0],
            [-0.155, 0.2, 0],
            [-0.1, 0.09, 0],
          ] as Array<[number, number, number]>
        ).map((p) => [p[0] * s, p[1] * s, p[2] * s]),
        0.012 * s,
        { sq: 2 }
      ),
      q([0, 0, 0])
    )
    add(
      m,
      sweep(
        (
          [
            [0.045, 0.29, 0],
            [0.075, 0.315, 0],
            [0.095, 0.335, 0],
          ] as Array<[number, number, number]>
        ).map((p) => [p[0] * s, p[1] * s, p[2] * s]),
        [0.026 * s, 0.018 * s, 0.008 * s],
        { sq: 2 }
      ),
      q([0, 0, 0])
    )
  }

  const cup = (add: AddFn, m: THREE.Material, [x, y, z]: [number, number, number], s = 1, giltRim = false) => {
    add(
      m,
      lathe(
        (
          [
            [0.001, 0.004],
            [0.05, 0.004],
            [0.1, 0.016],
            [0.104, 0.021],
            [0.05, 0.011],
            [0.001, 0.011],
          ] as Array<[number, number]>
        ).map((p) => [p[0] * s, p[1] * s]),
        24
      ),
      { p: [x, y, z] }
    )
    add(
      m,
      lathe(
        (
          [
            [0.001, 0.012],
            [0.026, 0.012],
            [0.03, 0.02],
            [0.052, 0.05],
            [0.058, 0.082],
            [0.054, 0.082],
            [0.045, 0.05],
            [0.001, 0.024],
          ] as Array<[number, number]>
        ).map((p) => [p[0] * s, p[1] * s]),
        24
      ),
      { p: [x, y, z] }
    )
    add(m, new THREE.TorusGeometry(0.02 * s, 0.005 * s, 6, 16), { p: [x + 0.066 * s, y + 0.053 * s, z] })
    if (giltRim) {
      add(mat.gold, new THREE.TorusGeometry(0.056 * s, 0.0028 * s, 6, 22), { p: [x, y + 0.082 * s, z], r: [PI / 2, 0, 0] })
    }
  }

  part(
    'Tea service',
    'Bone-china tea tray, teapot, creamer, glass bowl, mahogany caddy, piped sponge cake on a pedestal, gilt teacups & silver server.',
    [0.02, 0.63, 1.95],
    0,
    [0.05, 1.1, 1.75],
    (add) => {
      add(mat.china, extrude(plate(0.21, -0.16, 0.16, 0.05), 0.018, 0.006), { r: [-PI / 2, 0, 0], p: [-0.13, 0, 0] })
      jug(add, mat.china, 0.95, [-0.1, 0.02, 0.0], PI)
      add(
        mat.china,
        sweep(
          [
            [-0.24, 0.03, 0.05],
            [-0.25, 0.09, 0.05],
            [-0.215, 0.13, 0.05],
            [-0.24, 0.17, 0.05],
            [-0.275, 0.15, 0.05],
          ],
          [0.034, 0.03, 0.018, 0.016, 0.008],
          { sq: 2 }
        )
      )
      add(
        mat.glass,
        lathe(
          [
            [0.001, 0],
            [0.055, 0],
            [0.075, 0.04],
            [0.08, 0.075],
          ],
          24
        ),
        { p: [0.09, 0.004, 0.07] }
      )
      add(mat.wood, box(0.14, 0.1, 0.1, 0.01), { p: [0.17, 0.05, -0.14], r: [0, 0.3, 0] })
      // Upgraded delicate gilt-rimmed parlour teacup & miniature silver cake server!
      cup(add, mat.china, [-0.05, 0, 0.28], 0.85, true)
      add(
        mat.silver,
        sweep(
          [
            [0.18, 0.01, 0.24],
            [0.28, 0.016, 0.21],
            [0.37, 0.01, 0.19],
          ],
          [0.01, 0.006, 0.022],
          { sq: 2, flat: 0.35 }
        )
      )
      add(
        mat.china,
        lathe(
          [
            [0.001, 0],
            [0.06, 0],
            [0.02, 0.012],
            [0.014, 0.05],
            [0.1, 0.06],
            [0.125, 0.068],
            [0.12, 0.074],
            [0.001, 0.066],
          ],
          28
        ),
        { p: [0.35, 0, 0.02] }
      )
      add(
        mat.cake,
        lathe(
          [
            [0.001, 0.07],
            [0.085, 0.07],
            [0.088, 0.12],
            [0.08, 0.165],
            [0.066, 0.175],
            [0.001, 0.176],
          ],
          24
        ),
        { p: [0.35, 0, 0.02] }
      )
      add(
        mat.icing,
        lathe(
          [
            [0.09, 0.12],
            [0.086, 0.16],
            [0.07, 0.182],
            [0.001, 0.186],
          ],
          24
        ),
        { p: [0.35, 0, 0.02] }
      )
      for (let i = 0; i < 9; i++) {
        add(mat.icing, new THREE.SphereGeometry(0.018, 8, 6), { p: [0.35 + cos(i * 0.7) * 0.09, 0.11 - (i % 3) * 0.012, 0.02 + sin(i * 0.7) * 0.09] })
      }
      add(mat.cake, new THREE.SphereGeometry(0.028, 10, 8), { p: [0.35, 0.2, 0.02] })
    }
  )

  const frame = (
    add: AddFn,
    m: THREE.Material,
    pic: THREE.Material,
    w: number,
    h: number,
    [x, y, z]: [number, number, number],
    yaw: number,
    tilt = -0.2
  ) => {
    const e = new THREE.Euler(tilt, yaw, 0, 'YXZ')
    const qt = new THREE.Quaternion().setFromEuler(e)
    const E = new THREE.Euler().setFromQuaternion(qt)
    const r: [number, number, number] = [E.x, E.y, E.z]
    const at = (a: number, b: number, c: number): [number, number, number] => {
      const v = V(a, b, c).applyQuaternion(qt)
      return [x + v.x, y + v.y, z + v.z]
    }
    const s = new THREE.Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2, h)
    s.lineTo(-w / 2, h)
    s.closePath()
    const b = w * 0.17
    const k = new THREE.Path()
    k.moveTo(-w / 2 + b, b)
    k.lineTo(-w / 2 + b, h - b)
    k.lineTo(w / 2 - b, h - b)
    k.lineTo(w / 2 - b, b)
    k.closePath()
    s.holes.push(k)
    add(m, extrude(s, 0.04, 0.012), { p: at(0, 0, 0), r })
    add(pic, new THREE.PlaneGeometry(w - b * 1.9, h - b * 1.9), { p: at(0, h / 2, 0.016), r, keep: true })
    add(mat.dark, box(w * 0.96, h * 0.96, 0.014, 0.004), { p: at(0, h / 2, 0.004), r })
    const l = V(0, h * 0.72, 0).applyQuaternion(qt)
    const back = V(0, 0, -h * 0.45).applyEuler(new THREE.Euler(0, yaw, 0))
    add(
      mat.dark,
      sweep(
        [
          [x + l.x, y + l.y, z + l.z],
          [x + back.x, y + 0.008, z + back.z],
        ],
        0.014,
        { n: 2 }
      )
    )
  }

  part(
    'Mantel vase',
    'Lidded Victorian porcelain baluster urn decorated with chintz rose decals and three burnished gold collars.',
    [-0.02, 2.505, 0.42],
    0,
    [0, 1.0, 1.0],
    (add) => {
      const g = lathe(
        [
          [0.001, 0],
          [0.085, 0],
          [0.09, 0.02],
          [0.06, 0.04],
          [0.09, 0.1],
          [0.145, 0.23],
          [0.155, 0.33],
          [0.125, 0.4],
          [0.075, 0.43],
          [0.07, 0.46],
          [0.09, 0.475],
          [0.001, 0.48],
        ],
        48
      )
      const uv = g.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 0.5 + 0.1)
      add(mat.vaseFloral, g, { keep: true })
      for (const [y, r] of [
        [0.03, 0.075],
        [0.415, 0.115],
        [0.465, 0.085],
      ] as const) {
        add(mat.gold, new THREE.TorusGeometry(r, 0.007, 8, 36), { p: [0, y, 0], r: [PI / 2, 0, 0] })
      }
      add(
        mat.china,
        lathe(
          [
            [0.09, 0.478],
            [0.085, 0.5],
            [0.05, 0.53],
            [0.02, 0.54],
            [0.018, 0.555],
            [0.028, 0.575],
            [0.001, 0.59],
          ],
          32
        ),
        {}
      )
    }
  )

  const candleAnchor = V(-0.17, 0.365, 0.06)
  const silverPortrait = part(
    'Silver portrait',
    'Sterling silver easel cabinet portrait paired with a turned mahogany candlestick, beeswax taper, and silver goblet.',
    [-0.77, 2.505, 0.42],
    0,
    [-0.75, 0.9, 0.9],
    (add) => {
      frame(add, mat.silver, mat.p1, 0.27, 0.37, [0.04, 0, 0.03], 0.28, -0.2)
      add(
        mat.wood,
        lathe(
          [
            [0.001, 0],
            [0.055, 0],
            [0.05, 0.02],
            [0.025, 0.04],
            [0.03, 0.1],
            [0.022, 0.16],
            [0.034, 0.21],
            [0.04, 0.25],
            [0.001, 0.26],
          ],
          24
        ),
        { p: [-0.17, 0, 0.06] }
      )
      // Miniature ivory beeswax taper candle seated neatly in the mahogany candlestick!
      add(mat.wax, cyl(0.013, 0.105, 0.011, 14), { p: [-0.17, 0.305, 0.06] })
      add(
        mat.silver,
        lathe(
          [
            [0.001, 0],
            [0.05, 0],
            [0.056, 0.02],
            [0.03, 0.03],
            [0.024, 0.07],
            [0.001, 0.08],
          ],
          24
        ),
        { p: [-0.12, 0, 0.2] }
      )
    }
  )

  part(
    'Bronze portrait',
    'Aged bronze easel portrait beside a bronze pin tray and miniature lacquered trinket box.',
    [0.72, 2.505, 0.42],
    0,
    [0.75, 0.9, 0.9],
    (add) => {
      frame(add, mat.bronze, mat.p2, 0.29, 0.33, [0.02, 0, 0.05], -0.34, -0.22)
      add(mat.bronze, box(0.2, 0.02, 0.14, 0.006), { p: [0.1, 0.01, 0.0] })
      add(mat.dark, box(0.1, 0.16, 0.12, 0.01), { p: [0.19, 0.08, -0.02], r: [0, 0.2, 0] })
    }
  )

  part(
    'Mantel cups',
    'Pair of gilded bone-china mantel demitasse cups on a scalloped porcelain plate beside an emerald glass scent flask.',
    [0, 2.505, 0.6],
    0,
    [0, 0.55, 1.35],
    (add) => {
      cup(add, mat.china, [-0.26, 0, 0], 1.05, true)
      cup(add, mat.china, [0.24, 0, -0.02], 1, true)
      add(mat.china, extrude(plate(0.13, -0.07, 0.07, 0.02), 0.012, 0.004), { r: [-PI / 2, 0, 0], p: [-0.3, -0.001, 0.0] })
      add(
        mat.green,
        lathe(
          [
            [0.001, 0],
            [0.035, 0],
            [0.05, 0.05],
            [0.04, 0.1],
            [0.018, 0.13],
            [0.02, 0.16],
            [0.001, 0.165],
          ],
          24
        ),
        { p: [0.28, 0, -0.17] }
      )
    }
  )

  const book = (add: AddFn, x: number, y: number, z: number, w: number, h: number, d: number, lean: number, i: number) => {
    const c = mat.books[i % mat.books.length]
    const r: [number, number, number] = [0, 0, lean]
    const q = (a: number, b: number, e: number) => ({
      p: [x + a * cos(lean) - b * sin(lean), y + a * sin(lean) + b * cos(lean), z + e] as [number, number, number],
      r,
    })
    add(c, box(w, h, 0.014, 0.005), q(0, h / 2, d / 2))
    for (const s of [-1, 1]) add(c, box(0.009, h, d, 0.003), q(s * (w / 2 - 0.0045), h / 2, 0))
    add(mat.page, box(w - 0.018, h - 0.03, d - 0.02, 0.002), q(0, h / 2, -0.004))
    for (const t of [0.18, 0.8]) add(mat.gold, box(w * 1.02, 0.011, 0.006, 0.002), q(0, h * t, d / 2 + 0.007))
  }

  part(
    'Bookshelf books',
    'Nine leather-bound miniature Victorian volumes with gilt spine bands flanking a propped cabinet photograph.',
    [NX, 2.74, -0.2],
    0,
    [0.9, 0.9, 1.2],
    (add) => {
      let x = -0.4
      const leftBooks: Array<[number, number]> = [
        [0.055, 0.37],
        [0.05, 0.39],
        [0.06, 0.36],
        [0.05, 0.38],
      ]
      leftBooks.forEach(([w, h], i) => {
        book(add, x, 0, 0.075 - i * 0.02, w, h, 0.18, 0, [0, 1, 3, 2][i])
        x += w + 0.004
      })
      add(mat.p1, new THREE.PlaneGeometry(0.2, 0.34), { p: [-0.08, 0.17, -0.05], r: [-0.12, 0.1, 0], keep: true })
      add(mat.page, box(0.2, 0.34, 0.02, 0.004), { p: [-0.08, 0.17, -0.064], r: [-0.12, 0.1, 0] })
      x = 0.13
      const rightBooks: Array<[number, number]> = [
        [0.06, 0.32],
        [0.055, 0.36],
        [0.06, 0.38],
        [0.055, 0.37],
        [0.05, 0.38],
      ]
      rightBooks.forEach(([w, h], i) => {
        book(add, x, 0.004, 0.03 + i * 0.012, w, h, 0.16, i < 1 ? 0.09 : 0.03, [3, 6, 0, 7, 4][i])
        x += w + 0.007
      })
    }
  )

  part(
    'Blue coffee pot',
    'Powder-blue glazed porcelain coffee pot with white-enamel collars and three pocket-sized classics.',
    [NX - 0.08, 1.42, -0.18],
    0,
    [0.6, 0.4, 1.5],
    (add) => {
      add(
        mat.blue,
        lathe(
          [
            [0.001, 0],
            [0.13, 0],
            [0.135, 0.02],
            [0.115, 0.04],
            [0.14, 0.1],
            [0.135, 0.22],
            [0.115, 0.31],
            [0.12, 0.33],
            [0.11, 0.35],
            [0.06, 0.4],
            [0.03, 0.41],
            [0.026, 0.425],
            [0.036, 0.45],
            [0.001, 0.475],
          ],
          36
        )
      )
      for (const y of [0.035, 0.32]) add(mat.china, new THREE.TorusGeometry(0.12, 0.009, 8, 36), { p: [0, y, 0], r: [PI / 2, 0, 0] })
      add(
        mat.blue,
        sweep(
          [
            [-0.11, 0.29, 0],
            [-0.2, 0.28, 0],
            [-0.21, 0.17, 0],
            [-0.125, 0.09, 0],
          ],
          0.016,
          { sq: 2 }
        )
      )
      add(
        mat.blue,
        sweep(
          [
            [0.12, 0.09, 0],
            [0.19, 0.13, 0],
            [0.2, 0.21, 0],
            [0.26, 0.26, 0],
          ],
          [0.034, 0.026, 0.018, 0.014],
          { sq: 2 }
        )
      )
      let x = 0.24
      for (let i = 0; i < 3; i++) {
        book(add, x, 0, -0.06, 0.055, 0.32 - i * 0.02, 0.18, 0, [8, 5, 4][i])
        x += 0.06
      }
    }
  )

  part(
    'Shelf glassware',
    'Emerald apothecary decanter with silver stopper, blown glass pitcher, porcelain bud vase, and reading volume.',
    [-NX, 1.4, -0.16],
    0,
    [-0.6, 0.4, 1.5],
    (add) => {
      book(add, -0.42, 0, 0.06, 0.07, 0.26, 0.14, 0, 1)
      add(
        mat.green,
        lathe(
          [
            [0.001, 0],
            [0.06, 0],
            [0.068, 0.03],
            [0.066, 0.17],
            [0.03, 0.22],
            [0.024, 0.27],
            [0.03, 0.28],
            [0.001, 0.285],
          ],
          28
        ),
        { p: [-0.24, 0, 0] }
      )
      add(
        mat.silver,
        lathe(
          [
            [0.028, 0.28],
            [0.03, 0.31],
            [0.012, 0.34],
            [0.018, 0.36],
            [0.001, 0.375],
          ],
          20
        ),
        { p: [-0.24, 0, 0] }
      )
      jug(add, mat.glass, 0.85, [0.05, 0, 0.0], 0)
      add(
        mat.china,
        lathe(
          [
            [0.001, 0.01],
            [0.05, 0.02],
            [0.075, 0.08],
            [0.06, 0.13],
            [0.001, 0.135],
          ],
          24
        ),
        { p: [0.05, 0, 0] }
      )
      add(
        mat.china,
        lathe(
          [
            [0.001, 0],
            [0.045, 0],
            [0.02, 0.02],
            [0.03, 0.08],
            [0.02, 0.12],
            [0.03, 0.15],
            [0.001, 0.19],
          ],
          24
        ),
        { p: [-0.08, 0, 0.09] }
      )
    }
  )

  const sofaFrame = [-1.93, 1.0, 0.5]
  const onSofa = (x: number, y: number, z: number): [number, number, number] => [
    sofaFrame[0] + x * cos(sofaFrame[2]) + z * sin(sofaFrame[2]),
    y,
    sofaFrame[1] - x * sin(sofaFrame[2]) + z * cos(sofaFrame[2]),
  ]

  part(
    'Keepsakes',
    'Oval botanical miniature portrait, leather-bound journals, wooden tray, domed porcelain butter dish, and silver spoon.',
    onSofa(-0.12, 0.745, 0.06),
    0.5,
    [-1.0, 1.25, 0.5],
    (add) => {
      const r: [number, number, number] = [-0.2, 0.12, 0]
      add(mat.dark, box(0.36, 0.45, 0.05, 0.01), { p: [0, 0.225, 0], r })
      add(mat.ovalPic, new THREE.PlaneGeometry(0.35, 0.44), { p: [0.004, 0.231, 0.028], r, keep: true })
      book(add, -0.2, 0, -0.03, 0.08, 0.38, 0.24, 0.06, 5)
      add(mat.green, box(0.05, 0.34, 0.22, 0.01), { p: [-0.27, 0.17, -0.03], r: [0, 0, 0.05] })
      add(mat.wood, box(0.3, 0.025, 0.2, 0.008), { p: [0.05, 0.012, 0.2] })
      add(
        mat.china,
        lathe(
          [
            [0.001, 0.004],
            [0.07, 0.004],
            [0.13, 0.02],
            [0.132, 0.026],
            [0.06, 0.014],
            [0.001, 0.014],
          ],
          24
        ),
        { p: [0.32, 0.0, 0.12] }
      )
      add(mat.china, new THREE.SphereGeometry(0.095, 22, 14, 0, TAU, 0, PI / 2).scale(1.1, 0.85, 1), { p: [0.32, 0.018, 0.12] })
      add(mat.china, new THREE.SphereGeometry(0.018, 10, 8), { p: [0.32, 0.105, 0.12] })
      add(
        mat.silver,
        sweep(
          [
            [0.24, 0.012, 0.24],
            [0.34, 0.02, 0.27],
            [0.42, 0.012, 0.25],
          ],
          [0.012, 0.006, 0.018],
          { sq: 2, flat: 0.5 }
        )
      )
    }
  )

  part(
    'Glass decanter',
    'Clear blown-glass cordial jug, gilt porcelain teacup, and a delicate miniature rosebud arrangement on the drum table.',
    [-2.86, 0.8, 1.74],
    0,
    [-1.15, 0.75, 0.3],
    (add) => {
      jug(add, mat.glass, 0.78, [0.06, 0, 0.04], 0.4)
      add(
        mat.china,
        lathe(
          [
            [0.001, 0.0],
            [0.05, 0],
            [0.06, 0.05],
            [0.05, 0.1],
            [0.001, 0.1],
          ],
          22
        ),
        { p: [0.06, 0.005, 0.04] }
      )
      cup(add, mat.china, [-0.12, 0, -0.04], 0.9, true)
      // Miniature sculpted pink rosebuds & green foliage nestled in the bud vase!
      for (const [rx, ry, rz] of [
        [0.055, 0.275, 0.035],
        [0.088, 0.255, 0.065],
        [0.028, 0.248, 0.055],
      ] as const) {
        add(mat.leafGreen, cyl(0.004, 0.15, 0.003, 6), { p: [rx * 0.7 + 0.018, 0.19, rz * 0.7 + 0.012], r: [0.1, 0, (rx - 0.06) * 2.5] })
        add(mat.rosePetal, new THREE.SphereGeometry(0.024, 10, 8).scale(1.1, 0.85, 1.1), { p: [rx, ry, rz] })
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4
        add(mat.leafGreen, new THREE.SphereGeometry(0.024, 8, 6).scale(1.6, 0.25, 0.7), {
          p: [0.06 + cos(a) * 0.042, 0.215, 0.04 + sin(a) * 0.042],
          r: [0, -a, 0.35],
        })
      }
    }
  )

  return {
    parts,
    fireplace,
    candleAnchor,
    silverPortrait,
    dispose: () => {
      for (const g of mergedGeos) g.dispose()
    },
  }
}
