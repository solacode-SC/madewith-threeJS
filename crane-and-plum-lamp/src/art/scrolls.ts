import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

type ScrollTheme = 'plum-orchid' | 'chrysanthemum-bamboo'

/**
 * Generates a traditional Chinese ink-and-colour painting on aged silk with
 * layered washes, soft bleeding edges, dry-brush strokes, silk grain, and brocade borders.
 * Strictly zero characters, calligraphy, or red seals.
 */
function paintSilkScrollCanvas(theme: ScrollTheme, width: number, height: number): HTMLCanvasElement {
  const rng = createRng(theme === 'plum-orchid' ? 40119 : 71983)
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!

  // 1. Celadon-gold woven brocade mounting outer border
  ctx.fillStyle = '#8b836b'
  ctx.fillRect(0, 0, width, height)

  // Subtle geometric brocade weave diamonds on the mounting
  ctx.strokeStyle = 'rgba(218, 204, 166, 0.22)'
  ctx.lineWidth = Math.max(1, width * 0.0022)
  const step = Math.max(12, Math.round(width * 0.045))
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      ctx.beginPath()
      ctx.moveTo(x + step * 0.5, y + 2)
      ctx.lineTo(x + step - 2, y + step * 0.5)
      ctx.lineTo(x + step * 0.5, y + step - 2)
      ctx.lineTo(x + 2, y + step * 0.5)
      ctx.closePath()
      ctx.stroke()
    }
  }

  // Inner painting silk window (generous top/bottom traditional brocade heavens & earth)
  const padX = Math.round(width * 0.105)
  const padTop = Math.round(height * 0.145)
  const padBot = Math.round(height * 0.115)
  const px = padX
  const py = padTop
  const pw = width - padX * 2
  const ph = height - padTop - padBot

  // Thin indigo-gold silk inner edging (jingtiao)
  ctx.fillStyle = '#36434d'
  ctx.fillRect(px - 6, py - 6, pw + 12, ph + 12)
  ctx.strokeStyle = '#c9b078'
  ctx.lineWidth = 2
  ctx.strokeRect(px - 3, py - 3, pw + 6, ph + 6)

  // Aged cream-ivory painting silk ground with subtle tea-wash mottling
  const silkGrad = ctx.createLinearGradient(px, py, px, py + ph)
  silkGrad.addColorStop(0, '#dfd4ba')
  silkGrad.addColorStop(0.5, '#e5dcc4')
  silkGrad.addColorStop(1, '#d7cab0')
  ctx.fillStyle = silkGrad
  ctx.fillRect(px, py, pw, ph)

  // Clip artwork strictly inside the silk painting panel
  ctx.save()
  ctx.beginPath()
  ctx.rect(px, py, pw, ph)
  ctx.clip()

  // Soft ink-wash atmosphere & paper-bleed blotches
  for (let i = 0; i < 10; i++) {
    const wx = px + rng() * pw
    const wy = py + (0.2 + rng() * 0.7) * ph
    const wr = (0.14 + rng() * 0.24) * pw
    const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, wr)
    g.addColorStop(0, 'rgba(130, 118, 98, 0.08)')
    g.addColorStop(1, 'rgba(130, 118, 98, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(wx, wy, wr, 0, Math.PI * 2)
    ctx.fill()
  }

  // Helper: layered dry-brush stroke with bristles and ink bleed
  const dryBrushCurve = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    w0: number,
    w1: number,
    baseColor: string
  ) => {
    const steps = 36
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps
      const t1 = (i + 1.15) / steps
      const bx0 = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx + t0 * t0 * x1
      const by0 = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy + t0 * t0 * y1
      const bx1 = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx + t1 * t1 * x1
      const by1 = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy + t1 * t1 * y1
      const w = w0 + (w1 - w0) * t0

      // Soft bleeding halo
      ctx.strokeStyle = 'rgba(42, 38, 34, 0.14)'
      ctx.lineWidth = w * 1.45
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(bx0, by0)
      ctx.lineTo(bx1, by1)
      ctx.stroke()

      // Main calligraphic ink core
      ctx.strokeStyle = baseColor
      ctx.lineWidth = Math.max(1, w)
      ctx.beginPath()
      ctx.moveTo(bx0, by0)
      ctx.lineTo(bx1, by1)
      ctx.stroke()

      // Dry-brush pale silk streaks (feibai)
      if (w > 4 && rng() > 0.38) {
        ctx.strokeStyle = 'rgba(226, 216, 192, 0.35)'
        ctx.lineWidth = Math.max(0.8, w * 0.22)
        const off = (rng() - 0.5) * w * 0.45
        ctx.beginPath()
        ctx.moveTo(bx0 + off, by0)
        ctx.lineTo(bx1 + off, by1)
        ctx.stroke()
      }
    }
  }

  // Helper: ink-wash mossy scholar's rock at bottom
  const drawScholarRock = (rx: number, ry: number, rw: number, rh: number) => {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(rx - rw * 0.5, ry + rh * 0.45)
    ctx.bezierCurveTo(rx - rw * 0.58, ry - rh * 0.1, rx - rw * 0.22, ry - rh * 0.52, rx + rw * 0.08, ry - rh * 0.46)
    ctx.bezierCurveTo(rx + rw * 0.48, ry - rh * 0.38, rx + rw * 0.56, ry + rh * 0.1, rx + rw * 0.45, ry + rh * 0.48)
    ctx.closePath()
    const rg = ctx.createLinearGradient(rx, ry - rh * 0.5, rx, ry + rh * 0.5)
    rg.addColorStop(0, 'rgba(66, 63, 57, 0.52)')
    rg.addColorStop(0.55, 'rgba(92, 86, 76, 0.35)')
    rg.addColorStop(1, 'rgba(160, 150, 134, 0.06)')
    ctx.fillStyle = rg
    ctx.fill()
    ctx.strokeStyle = 'rgba(42, 39, 34, 0.62)'
    ctx.lineWidth = Math.max(1.5, pw * 0.006)
    ctx.stroke()

    // Dry-brush moss dots (taidian)
    for (let d = 0; d < 18; d++) {
      const a = rng() * Math.PI * 1.4 - Math.PI * 1.15
      const rad = 0.28 + rng() * 0.24
      ctx.fillStyle = `rgba(34, 38, 30, ${0.35 + rng() * 0.45})`
      ctx.beginPath()
      ctx.ellipse(
        rx + Math.cos(a) * rw * rad,
        ry + Math.sin(a) * rh * rad,
        pw * (0.008 + rng() * 0.01),
        pw * (0.005 + rng() * 0.006),
        rng() * Math.PI,
        0,
        Math.PI * 2
      )
      ctx.fill()
    }
    ctx.restore()
  }

  if (theme === 'plum-orchid') {
    // --- SCROLL 1: PLUM BLOSSOM (MEIHUA) & WILD ORCHID (LAN) ---
    drawScholarRock(px + pw * 0.30, py + ph * 0.88, pw * 0.58, ph * 0.18)

    // Sweeping wild orchid (lanhua) arching blades rising gracefully from bottom left
    const orchidBlades: Array<[number, number, number, number, number, number]> = [
      [0.24, 0.87, 0.10, 0.72, 0.06, 0.62],
      [0.26, 0.88, 0.38, 0.70, 0.66, 0.64],
      [0.29, 0.88, 0.44, 0.74, 0.78, 0.72],
      [0.22, 0.86, 0.30, 0.68, 0.46, 0.56],
      [0.32, 0.89, 0.50, 0.80, 0.85, 0.84],
      [0.25, 0.89, 0.18, 0.78, 0.12, 0.74],
    ]
    for (const [x0, y0, cx, cy, x1, y1] of orchidBlades) {
      dryBrushCurve(
        px + pw * x0,
        py + ph * y0,
        px + pw * cx,
        py + ph * cy,
        px + pw * x1,
        py + ph * y1,
        pw * 0.015,
        pw * 0.0025,
        'rgba(36, 46, 38, 0.84)'
      )
    }

    // Delicate pale-ink & celadon orchid flowers along thin stems
    const orchidBlooms: Array<[number, number, number]> = [
      [0.44, 0.67, 1.0],
      [0.56, 0.71, 0.9],
      [0.35, 0.74, 0.85],
    ]
    for (const [ox, oy, sc] of orchidBlooms) {
      const bx = px + pw * ox
      const by = py + ph * oy
      const r = pw * 0.048 * sc
      for (let p = 0; p < 5; p++) {
        const a = -Math.PI * 0.5 + (p - 2) * 0.62
        ctx.save()
        ctx.translate(bx, by)
        ctx.rotate(a)
        ctx.fillStyle = 'rgba(130, 146, 128, 0.55)'
        ctx.strokeStyle = 'rgba(42, 52, 44, 0.62)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.ellipse(0, -r * 0.55, r * 0.17, r * 0.56, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      ctx.fillStyle = '#8b323a'
      ctx.beginPath()
      ctx.arc(bx, by, r * 0.11, 0, Math.PI * 2)
      ctx.fill()
    }

    // Old gnarled winter plum trunk arching down from upper right across the composition
    dryBrushCurve(
      px + pw * 0.96,
      py + ph * 0.12,
      px + pw * 0.58,
      py + ph * 0.24,
      px + pw * 0.26,
      py + ph * 0.44,
      pw * 0.056,
      pw * 0.018,
      'rgba(44, 35, 30, 0.9)'
    )
    dryBrushCurve(
      px + pw * 0.52,
      py + ph * 0.28,
      px + pw * 0.62,
      py + ph * 0.42,
      px + pw * 0.76,
      py + ph * 0.52,
      pw * 0.024,
      pw * 0.005,
      'rgba(48, 38, 32, 0.86)'
    )
    dryBrushCurve(
      px + pw * 0.38,
      py + ph * 0.36,
      px + pw * 0.20,
      py + ph * 0.24,
      px + pw * 0.12,
      py + ph * 0.13,
      pw * 0.020,
      pw * 0.004,
      'rgba(46, 36, 30, 0.84)'
    )
    dryBrushCurve(
      px + pw * 0.66,
      py + ph * 0.20,
      px + pw * 0.52,
      py + ph * 0.12,
      px + pw * 0.34,
      py + ph * 0.08,
      pw * 0.016,
      pw * 0.004,
      'rgba(50, 40, 34, 0.82)'
    )

    // Crimson & pale blush plum blossoms clustered organically on twigs
    const blossoms: Array<[number, number, number]> = [
      [0.24, 0.43, 1.0],
      [0.31, 0.38, 0.85],
      [0.42, 0.33, 1.05],
      [0.49, 0.28, 0.82],
      [0.60, 0.36, 0.95],
      [0.70, 0.45, 0.86],
      [0.76, 0.51, 0.72],
      [0.22, 0.25, 0.92],
      [0.15, 0.16, 0.78],
      [0.48, 0.14, 0.84],
      [0.37, 0.10, 0.72],
      [0.74, 0.19, 0.90],
      [0.57, 0.22, 0.76],
      [0.29, 0.31, 0.68],
    ]
    for (const [bxn, byn, sc] of blossoms) {
      const bx = px + pw * bxn
      const by = py + ph * byn
      const br = pw * 0.032 * sc
      const deep = rng() > 0.45
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + bxn * 5
        const ox = bx + Math.cos(a) * br * 0.52
        const oy = by + Math.sin(a) * br * 0.52
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, br * 0.56)
        g.addColorStop(0, deep ? 'rgba(176, 54, 66, 0.84)' : 'rgba(218, 126, 132, 0.78)')
        g.addColorStop(1, 'rgba(168, 52, 62, 0.12)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(ox, oy, br * 0.54, 0, Math.PI * 2)
        ctx.fill()
      }
      // Fine ink stamens
      ctx.strokeStyle = 'rgba(54, 34, 30, 0.75)'
      ctx.lineWidth = 0.9
      for (let st = 0; st < 5; st++) {
        const a = (st / 5) * Math.PI * 2 + 0.3
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.lineTo(bx + Math.cos(a) * br * 0.42, by + Math.sin(a) * br * 0.42)
        ctx.stroke()
      }
    }
  } else {
    // --- SCROLL 2: CHRYSANTHEMUM (JU) & BAMBOO (ZHU) ---
    drawScholarRock(px + pw * 0.70, py + ph * 0.88, pw * 0.56, ph * 0.17)

    // Tall jointed ink bamboo culms rising gracefully on left-centre
    const stalks: Array<[number, number, number, string]> = [
      [0.26, 0.94, 0.022, 'rgba(38, 44, 38, 0.88)'],
      [0.36, 0.95, 0.017, 'rgba(64, 72, 64, 0.72)'],
      [0.18, 0.92, 0.014, 'rgba(98, 104, 94, 0.48)'],
    ]
    for (const [sx0, sy0, swFrac, col] of stalks) {
      let cx = px + pw * sx0
      let cy = py + ph * sy0
      const segs = 7
      for (let s = 0; s < segs; s++) {
        const nx = cx + pw * (0.015 + (s % 2 === 0 ? 0.008 : -0.004))
        const ny = cy - ph * (0.115 + (s === 0 ? 0.02 : 0))
        const lw = pw * swFrac * (1 - s * 0.07)
        ctx.strokeStyle = col
        ctx.lineWidth = lw
        ctx.lineCap = 'butt'
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(nx, ny)
        ctx.stroke()

        // Crisp ink bamboo node joint bar
        ctx.strokeStyle = 'rgba(24, 28, 24, 0.85)'
        ctx.lineWidth = Math.max(1.5, lw * 0.24)
        ctx.beginPath()
        ctx.moveTo(nx - lw * 0.72, ny)
        ctx.lineTo(nx + lw * 0.72, ny)
        ctx.stroke()

        // Feathery bamboo twigs & pointed leaves (ge / jie strokes) from upper nodes
        if (s >= 2) {
          const dir = s % 2 === 0 ? 1 : -1
          const tx = nx + dir * pw * (0.12 + rng() * 0.16)
          const ty = ny - ph * (0.04 + rng() * 0.05)
          ctx.strokeStyle = col
          ctx.lineWidth = Math.max(1, lw * 0.22)
          ctx.beginPath()
          ctx.moveTo(nx, ny)
          ctx.quadraticCurveTo((nx + tx) * 0.5, ny - ph * 0.01, tx, ty)
          ctx.stroke()

          // Cluster of 4–6 calligraphic bamboo leaves
          for (let lf = 0; lf < 5; lf++) {
            const lx = nx + (tx - nx) * (0.35 + lf * 0.16)
            const ly = ny + (ty - ny) * (0.35 + lf * 0.16)
            const ang = (dir > 0 ? 0.35 : Math.PI - 0.35) + (lf - 2) * 0.34
            const llen = pw * (0.11 + rng() * 0.06)
            ctx.save()
            ctx.translate(lx, ly)
            ctx.rotate(ang)
            ctx.fillStyle = col
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.quadraticCurveTo(llen * 0.4, -llen * 0.11, llen, 0)
            ctx.quadraticCurveTo(llen * 0.4, llen * 0.11, 0, 0)
            ctx.fill()
            ctx.restore()
          }
        }
        cx = nx
        cy = ny
      }
    }

    // Autumn Chrysanthemums (juhua) emerging beside the scholar's rock at lower right
    const stems: Array<[number, number, number, number, string, string]> = [
      [0.64, 0.85, 0.56, 0.62, '#c89a3d', '#ecd28c'],
      [0.72, 0.84, 0.74, 0.56, '#b85b3d', '#e4a27d'],
      [0.68, 0.86, 0.46, 0.72, '#d5c7a2', '#f7f1de'],
      [0.76, 0.85, 0.80, 0.70, '#c89a3d', '#ebd290'],
    ]
    for (const [x0, y0, x1, y1, dark, light] of stems) {
      dryBrushCurve(
        px + pw * x0,
        py + ph * y0,
        px + pw * ((x0 + x1) * 0.5 + 0.03),
        py + ph * ((y0 + y1) * 0.5),
        px + pw * x1,
        py + ph * y1,
        pw * 0.012,
        pw * 0.006,
        'rgba(48, 56, 44, 0.78)'
      )
      // Lobed ink chrysanthemum foliage along stem
      for (let lf = 0; lf < 2; lf++) {
        const lx = px + pw * (x0 + (x1 - x0) * (0.35 + lf * 0.3))
        const ly = py + ph * (y0 + (y1 - y0) * (0.35 + lf * 0.3))
        ctx.fillStyle = 'rgba(54, 68, 52, 0.62)'
        for (let lb = 0; lb < 3; lb++) {
          ctx.beginPath()
          ctx.ellipse(
            lx + (lb - 1) * pw * 0.025,
            ly + (lb % 2) * pw * 0.015,
            pw * 0.032,
            pw * 0.018,
            (lb - 1) * 0.5,
            0,
            Math.PI * 2
          )
          ctx.fill()
        }
      }

      // Layered slender chrysanthemum petals radiating in 2 concentric rings
      const fx = px + pw * x1
      const fy = py + ph * y1
      const fr = pw * 0.068
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 18 : 12
        const rLen = ring === 0 ? fr : fr * 0.62
        for (let p = 0; p < count; p++) {
          const a = (p / count) * Math.PI * 2 + ring * 0.18
          ctx.save()
          ctx.translate(fx, fy)
          ctx.rotate(a)
          ctx.fillStyle = ring === 0 ? light : dark
          ctx.strokeStyle = 'rgba(84, 58, 36, 0.48)'
          ctx.lineWidth = 0.85
          ctx.beginPath()
          ctx.ellipse(rLen * 0.52, 0, rLen * 0.48, rLen * 0.12, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
      }
      ctx.fillStyle = '#7c5124'
      ctx.beginPath()
      ctx.arc(fx, fy, fr * 0.16, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()

  // Subtle woven silk fiber grain over the entire hanging scroll
  const img = ctx.getImageData(0, 0, width, height)
  for (let y = 0; y < height; y++) {
    const weft = Math.sin(y * 1.9) * 3.5
    for (let x = 0; x < width; x++) {
      const warp = Math.sin(x * 2.1) * 3.0
      const age = (periodicFbm2D(x / width, y / height, 5, 10, 2, theme === 'plum-orchid' ? 91 : 173) - 0.5) * 9
      const d = weft + warp + age
      const i = (y * width + x) * 4
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + d))
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + d))
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + d))
    }
  }
  ctx.putImageData(img, 0, 0)

  return c
}

/**
 * Builds the two hanging silk scrolls flanking the mirror on the back wall (z = -1.786):
 * - Left scroll (x = -1.16): Plum & Orchid
 * - Right scroll (x = +1.18): Chrysanthemum & Bamboo
 * Each has brocade borders, turned wooden rollers, hanging cord, and a slight 3D curl casting shadow.
 */
export function createHangingScrolls(
  texRes: number,
  rosewoodMat: THREE.MeshPhysicalMaterial,
  brassMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'chinese-hanging-scrolls'

  const w = 0.46
  const h = 1.14
  const texW = Math.round(texRes * 0.5)
  const texH = Math.round(texRes * 1.12)

  // Shared gently curled scroll sheet geometry (slight natural bow + bottom curl off the wall)
  const buildCurledSheet = (): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(w, h, 16, 36)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const ny = (y + h * 0.5) / h // 0 bottom .. 1 top
      const nx = Math.abs(x) / (w * 0.5) // 0 centre .. 1 outer edge
      // Gentle catenary drape + natural forward curl at edges & lower roller
      const edgeCurl = nx * nx * 0.0075 * (1 - ny * 0.45)
      const lowerLift = Math.pow(1 - ny, 2.4) * 0.011
      const midBow = Math.sin(ny * Math.PI) * 0.005
      pos.setZ(i, edgeCurl + lowerLift + midBow)
    }
    geo.computeVertexNormals()
    return geo
  }

  const sheetGeo = buildCurledSheet()

  // Shared wooden rollers + brass roller knobs + top hanging cord
  const woodParts: THREE.BufferGeometry[] = []
  const topStave = new THREE.CylinderGeometry(0.008, 0.008, w + 0.03, 14)
  topStave.rotateZ(Math.PI / 2)
  topStave.translate(0, h * 0.5 + 0.003, 0.006)
  woodParts.push(topStave)

  const botRoller = new THREE.CylinderGeometry(0.013, 0.013, w + 0.065, 18)
  botRoller.rotateZ(Math.PI / 2)
  botRoller.translate(0, -h * 0.5 - 0.003, 0.013)
  woodParts.push(botRoller)

  const wNonIdx = woodParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const rollerGeo = mergeGeometries(wNonIdx, false)!
  for (const g of woodParts) g.dispose()
  for (const g of wNonIdx) g.dispose()

  // Brass endcaps + triangular hanging cord + wall pin
  const brassParts: THREE.BufferGeometry[] = []
  for (const side of [-1, 1]) {
    const cap = new THREE.CylinderGeometry(0.0145, 0.0145, 0.018, 16)
    cap.rotateZ(Math.PI / 2)
    cap.translate(side * (w * 0.5 + 0.036), -h * 0.5 - 0.003, 0.013)
    brassParts.push(cap)

    const cordCurve = new THREE.LineCurve3(
      new THREE.Vector3(side * (w * 0.38), h * 0.5 + 0.006, 0.005),
      new THREE.Vector3(0, h * 0.5 + 0.115, 0.002)
    )
    brassParts.push(new THREE.TubeGeometry(cordCurve, 4, 0.0014, 6, false))
  }
  const pin = new THREE.CylinderGeometry(0.005, 0.005, 0.008, 12)
  pin.rotateX(Math.PI / 2)
  pin.translate(0, h * 0.5 + 0.115, 0.002)
  brassParts.push(pin)

  const bNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const hardwareGeo = mergeGeometries(bNonIdx, false)!
  for (const g of brassParts) g.dispose()
  for (const g of bNonIdx) g.dispose()

  const textures: THREE.Texture[] = []
  const mats: THREE.Material[] = []

  const specs: Array<{ theme: ScrollTheme; x: number; y: number }> = [
    { theme: 'plum-orchid', x: -1.16, y: 1.62 },
    { theme: 'chrysanthemum-bamboo', x: 1.18, y: 1.62 },
  ]

  for (const sp of specs) {
    const canvas = paintSilkScrollCanvas(sp.theme, texW, texH)
    const tex = createCanvasTexture(canvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
    textures.push(tex)
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color('#ebe2cd'),
      side: THREE.DoubleSide,
    })
    mats.push(mat)

    const sg = new THREE.Group()
    sg.name = `scroll-${sp.theme}`
    sg.position.set(sp.x, sp.y, -1.786)

    const sheetMesh = new THREE.Mesh(sheetGeo, mat)
    sheetMesh.castShadow = true
    sheetMesh.receiveShadow = true
    sg.add(sheetMesh)

    const rollerMesh = new THREE.Mesh(rollerGeo, rosewoodMat)
    rollerMesh.castShadow = true
    rollerMesh.receiveShadow = true
    sg.add(rollerMesh)

    const hwMesh = new THREE.Mesh(hardwareGeo, brassMat)
    hwMesh.castShadow = true
    sg.add(hwMesh)

    group.add(sg)
  }

  return {
    group,
    dispose: () => {
      sheetGeo.dispose()
      rollerGeo.dispose()
      hardwareGeo.dispose()
      for (const t of textures) t.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
