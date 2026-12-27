import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

export const WINDOW_Z_MIN = -1.16
export const WINDOW_Z_MAX = 0.20
export const WINDOW_Y_MIN = 0.96
export const WINDOW_Y_MAX = 2.20
export const WINDOW_CENTER_Z = (WINDOW_Z_MIN + WINDOW_Z_MAX) * 0.5 // -0.48
export const WINDOW_CENTER_Y = (WINDOW_Y_MIN + WINDOW_Y_MAX) * 0.5 // 1.58
export const WINDOW_W = WINDOW_Z_MAX - WINDOW_Z_MIN // 1.36 m
export const WINDOW_H = WINDOW_Y_MAX - WINDOW_Y_MIN // 1.24 m

export interface LatticeWindowHandle {
  group: THREE.Group
  setRoomLighting: (nightW: number, eveningW: number, daylightW: number) => void
  dispose: () => void
}

/**
 * Paints a richly detailed 1024×1024 Suzhou moonlit courtyard garden vista seen through
 * translucent mulberry (xuan) window paper behind the carved ice-crack lattice:
 * - Textured pearlescent full moon with soft silver atmospheric corona
 * - Layered misty indigo mountain ridges & a distant silhouetted hillside pagoda
 * - Foreground courtyard weeping bamboo groves & a gnarled blossoming plum bough
 * - Subtle xuan mulberry-paper fiber grain
 */
function createMoonlitGardenVistaTexture(): THREE.CanvasTexture {
  const size = 1024
  const rng = createRng(62411)
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!

  // 1. Deep nocturnal cobalt-to-silver sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, size)
  sky.addColorStop(0, '#182844')
  sky.addColorStop(0.38, '#2d4972')
  sky.addColorStop(0.72, '#4a6e98')
  sky.addColorStop(1, '#20334f')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, size, size)

  // 2. Soft luminous moonlight atmospheric corona & richly textured full moon
  const mx = size * 0.36
  const my = size * 0.30
  const moonR = size * 0.115

  const corona = ctx.createRadialGradient(mx, my, moonR * 0.4, mx, my, size * 0.62)
  corona.addColorStop(0, 'rgba(248, 252, 255, 0.96)')
  corona.addColorStop(0.18, 'rgba(218, 236, 255, 0.68)')
  corona.addColorStop(0.45, 'rgba(136, 176, 224, 0.28)')
  corona.addColorStop(1, 'rgba(42, 72, 114, 0)')
  ctx.fillStyle = corona
  ctx.fillRect(0, 0, size, size)

  // Moon disc with delicate lunar maria cloud mottling
  ctx.save()
  ctx.beginPath()
  ctx.arc(mx, my, moonR, 0, Math.PI * 2)
  ctx.clip()
  const moonDisc = ctx.createRadialGradient(mx - moonR * 0.2, my - moonR * 0.2, 4, mx, my, moonR)
  moonDisc.addColorStop(0, '#ffffff')
  moonDisc.addColorStop(0.75, '#eaf2fa')
  moonDisc.addColorStop(1, '#c8d9ed')
  ctx.fillStyle = moonDisc
  ctx.fillRect(mx - moonR, my - moonR, moonR * 2, moonR * 2)

  for (let m = 0; m < 9; m++) {
    const lx = mx + (rng() - 0.5) * moonR * 1.25
    const ly = my + (rng() - 0.5) * moonR * 1.25
    const lr = moonR * (0.18 + rng() * 0.26)
    const mg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr)
    mg.addColorStop(0, 'rgba(145, 165, 192, 0.26)')
    mg.addColorStop(1, 'rgba(145, 165, 192, 0)')
    ctx.fillStyle = mg
    ctx.beginPath()
    ctx.arc(lx, ly, lr, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // 3. Drifting silver-lit nocturnal clouds across the sky
  for (let i = 0; i < 14; i++) {
    const cx = rng() * size
    const cy = size * (0.14 + rng() * 0.48)
    const rx = size * (0.12 + rng() * 0.22)
    const ry = size * (0.025 + rng() * 0.045)
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx)
    cg.addColorStop(0, 'rgba(224, 238, 255, 0.24)')
    cg.addColorStop(0.6, 'rgba(176, 204, 236, 0.11)')
    cg.addColorStop(1, 'rgba(110, 148, 194, 0)')
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 0.16, 0, Math.PI * 2)
    ctx.fill()
  }

  // 4. Layered distant misty Suzhou mountain ridges
  const drawMistyRidge = (baseY: number, amp: number, seed: number, topCol: string, botCol: string) => {
    ctx.beginPath()
    ctx.moveTo(0, size)
    for (let x = 0; x <= size; x += 8) {
      const u = x / size
      const h =
        Math.sin(u * Math.PI * 2.2 + seed) * amp * 0.45 +
        (periodicFbm2D(u, seed * 0.1, 5, 2, 3, seed) - 0.5) * amp
      ctx.lineTo(x, size * baseY - h)
    }
    ctx.lineTo(size, size)
    ctx.closePath()
    const g = ctx.createLinearGradient(0, size * (baseY - 0.22), 0, size * (baseY + 0.22))
    g.addColorStop(0, topCol)
    g.addColorStop(1, botCol)
    ctx.fillStyle = g
    ctx.fill()
  }

  drawMistyRidge(0.68, size * 0.18, 13, 'rgba(42, 66, 98, 0.62)', 'rgba(84, 118, 156, 0.14)')
  drawMistyRidge(0.76, size * 0.14, 37, 'rgba(26, 44, 70, 0.78)', 'rgba(48, 76, 108, 0.22)')

  // 5. Distant silhouetted 3-tier Chinese garden pagoda on right hillcrest
  const px = size * 0.73
  const py = size * 0.67
  ctx.fillStyle = 'rgba(22, 36, 58, 0.82)'
  for (let tier = 0; tier < 3; tier++) {
    const tw = size * (0.068 - tier * 0.013)
    const th = size * 0.036
    const ty = py - tier * th * 1.15
    ctx.fillRect(px - tw * 0.34, ty - th, tw * 0.68, th)
    // Upturned flying eaves
    ctx.beginPath()
    ctx.moveTo(px - tw * 0.72, ty - th * 0.82)
    ctx.quadraticCurveTo(px - tw * 0.35, ty - th * 0.95, px, ty - th * 1.42)
    ctx.quadraticCurveTo(px + tw * 0.35, ty - th * 0.95, px + tw * 0.72, ty - th * 0.82)
    ctx.quadraticCurveTo(px, ty - th * 0.68, px - tw * 0.72, ty - th * 0.82)
    ctx.closePath()
    ctx.fill()
  }
  // Pagoda spire finial
  ctx.fillRect(px - 1.5, py - size * 0.165, 3, size * 0.035)

  // Low courtyard mist band above garden wall
  const lowMist = ctx.createLinearGradient(0, size * 0.66, 0, size * 0.92)
  lowMist.addColorStop(0, 'rgba(182, 210, 240, 0)')
  lowMist.addColorStop(0.5, 'rgba(182, 210, 240, 0.36)')
  lowMist.addColorStop(1, 'rgba(24, 38, 58, 0.55)')
  ctx.fillStyle = lowMist
  ctx.fillRect(0, size * 0.66, size, size * 0.28)

  // 6. Silhouetted courtyard bamboo grove rising gracefully on left & lower right
  const drawBambooSilhouette = (bx: number, lean: number, thick: number, alpha: number) => {
    let x = bx
    let y = size * 1.02
    const segs = 9
    for (let s = 0; s < segs; s++) {
      const nx = x + lean * size * 0.032 + (s * s) * lean * 0.5
      const ny = y - size * (0.095 + rng() * 0.025)
      ctx.strokeStyle = `rgba(14, 24, 38, ${alpha})`
      ctx.lineWidth = Math.max(2, thick * (1 - s * 0.07))
      ctx.lineCap = 'butt'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(nx, ny)
      ctx.stroke()

      // Node collar
      ctx.fillStyle = `rgba(10, 18, 30, ${alpha})`
      ctx.fillRect(nx - thick * 0.7, ny - 2, thick * 1.4, 4)

      if (s >= 2) {
        const dir = s % 2 === 0 ? 1 : -1
        for (let b = 0; b < 2; b++) {
          const tx = nx + dir * size * (0.06 + rng() * 0.09)
          const ty = ny - size * (0.02 + rng() * 0.05)
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(nx, ny)
          ctx.lineTo(tx, ty)
          ctx.stroke()

          // Lush overlapping bamboo leaf fan
          for (let lf = 0; lf < 6; lf++) {
            const lx = nx + (tx - nx) * (0.3 + lf * 0.14)
            const ly = ny + (ty - ny) * (0.3 + lf * 0.14)
            const ang = (dir > 0 ? 0.35 : Math.PI - 0.35) + (lf - 2.5) * 0.28
            const llen = size * (0.055 + rng() * 0.038)
            ctx.save()
            ctx.translate(lx, ly)
            ctx.rotate(ang)
            ctx.fillStyle = `rgba(16, 28, 44, ${alpha * (0.78 + rng() * 0.22)})`
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.quadraticCurveTo(llen * 0.42, -llen * 0.11, llen, 0)
            ctx.quadraticCurveTo(llen * 0.42, llen * 0.11, 0, 0)
            ctx.fill()
            ctx.restore()
          }
        }
      }
      x = nx
      y = ny
    }
  }

  drawBambooSilhouette(size * 0.10, 0.55, 11, 0.78)
  drawBambooSilhouette(size * 0.18, 0.32, 8, 0.54)
  drawBambooSilhouette(size * 0.88, -0.48, 10, 0.72)

  // 7. Gnarled blossoming courtyard plum bough reaching gracefully across the upper right toward the moon
  const drawBranch = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number) => {
    const steps = 26
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps
      const t1 = (i + 1.1) / steps
      const ax = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx + t0 * t0 * x1
      const ay = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy + t0 * t0 * y1
      const bx = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx + t1 * t1 * x1
      const by = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy + t1 * t1 * y1
      ctx.strokeStyle = 'rgba(18, 22, 34, 0.86)'
      ctx.lineWidth = w0 + (w1 - w0) * t0
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.stroke()
    }
  }

  drawBranch(size * 1.02, size * 0.18, size * 0.72, size * 0.24, size * 0.48, size * 0.36, 18, 5)
  drawBranch(size * 0.74, size * 0.24, size * 0.62, size * 0.14, size * 0.50, size * 0.10, 9, 2.5)
  drawBranch(size * 0.62, size * 0.30, size * 0.56, size * 0.42, size * 0.42, size * 0.47, 8, 2.5)

  // Soft moonlit translucent plum blossoms silhouetted along the courtyard bough
  const bloomSpots: Array<[number, number, number]> = [
    [0.52, 0.34, 1.0],
    [0.58, 0.29, 0.88],
    [0.66, 0.25, 1.05],
    [0.78, 0.22, 0.92],
    [0.55, 0.13, 0.82],
    [0.63, 0.18, 0.76],
    [0.48, 0.44, 0.90],
    [0.57, 0.38, 0.82],
    [0.86, 0.20, 0.88],
  ]
  for (const [bxn, byn, sc] of bloomSpots) {
    const bx = size * bxn
    const by = size * byn
    const br = size * 0.018 * sc
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + bxn * 6
      ctx.fillStyle = 'rgba(232, 240, 252, 0.72)'
      ctx.beginPath()
      ctx.arc(bx + Math.cos(a) * br * 0.55, by + Math.sin(a) * br * 0.55, br * 0.48, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(130, 82, 102, 0.65)'
    ctx.beginPath()
    ctx.arc(bx, by, br * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }

  // 8. Fine handmade mulberry (xuan) window-paper fiber grain
  const img = ctx.getImageData(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const f = (periodicFbm2D(x / size, y / size, 28, 28, 2, 709) - 0.5) * 9
      const i = (y * size + x) * 4
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + f))
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + f))
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + f))
    }
  }
  ctx.putImageData(img, 0, 0)

  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

/**
 * Builds the architectural Suzhou Scholar's Garden Ice-Crack (Binglie) Lattice Window
 * on the left wall (x = -1.80) with:
 * - Deep moulded rosewood surround, carved sill brackets, and corner fret spandrels
 * - Central circular Moon-Window Medallion ring integrated into 3D cracked-ice muntins (castShadow = true)
 * - Antique-brass corner joinery pins
 * - High-resolution painterly moonlit garden vista glowing behind translucent xuan paper
 * - Subtle slanting volumetric moonlight veil entering the room
 */
export function createIceCrackLatticeWindow(
  rosewoodMat: THREE.MeshPhysicalMaterial,
  brassMat?: THREE.MeshStandardMaterial
): LatticeWindowHandle {
  const group = new THREE.Group()
  group.name = 'ice-crack-lattice-window'

  const w = WINDOW_W
  const h = WINDOW_H
  const hw = w * 0.5
  const hh = h * 0.5
  const frameDepth = 0.095
  const frameThick = 0.062

  const woodParts: THREE.BufferGeometry[] = []
  const brassParts: THREE.BufferGeometry[] = []

  // 1. Deep stepped outer rosewood window casing & wide carved projecting sill
  const topF = new THREE.BoxGeometry(w + 0.10, frameThick, frameDepth)
  topF.translate(0, hh + frameThick * 0.35, 0.015)
  const topCrown = new THREE.BoxGeometry(w + 0.16, 0.026, frameDepth + 0.032)
  topCrown.translate(0, hh + frameThick * 0.85, 0.025)

  const botF = new THREE.BoxGeometry(w + 0.16, frameThick * 1.15, frameDepth + 0.055)
  botF.translate(0, -hh - frameThick * 0.35, 0.032)

  const leftF = new THREE.BoxGeometry(frameThick, h + 0.08, frameDepth)
  leftF.translate(-hw - frameThick * 0.35, 0, 0.015)
  const rightF = new THREE.BoxGeometry(frameThick, h + 0.08, frameDepth)
  rightF.translate(hw + frameThick * 0.35, 0, 0.015)
  woodParts.push(topF, topCrown, botF, leftF, rightF)

  // Two carved under-sill corbel brackets
  for (const sx of [-0.46, 0.46]) {
    const corbel = new THREE.BoxGeometry(0.048, 0.078, 0.055)
    corbel.translate(sx, -hh - frameThick * 1.25, 0.026)
    woodParts.push(corbel)
  }

  // Stepped inner sub-frame + ornate corner fret spandrels
  const innerT = new THREE.BoxGeometry(w, 0.028, 0.036)
  innerT.translate(0, hh - 0.014, 0.008)
  const innerB = new THREE.BoxGeometry(w, 0.028, 0.036)
  innerB.translate(0, -hh + 0.014, 0.008)
  const innerL = new THREE.BoxGeometry(0.028, h, 0.036)
  innerL.translate(-hw + 0.014, 0, 0.008)
  const innerR = new THREE.BoxGeometry(0.028, h, 0.036)
  innerR.translate(hw - 0.014, 0, 0.008)
  woodParts.push(innerT, innerB, innerL, innerR)

  // Four stepped Chinese corner fret brackets & antique-brass corner joinery studs
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const cx = sx * (hw - 0.085)
      const cy = sy * (hh - 0.085)
      const armX = new THREE.BoxGeometry(0.115, 0.015, 0.026)
      armX.translate(cx, sy * (hh - 0.058), 0.006)
      const armY = new THREE.BoxGeometry(0.015, 0.115, 0.026)
      armY.translate(sx * (hw - 0.058), cy, 0.006)
      const stepInner = new THREE.BoxGeometry(0.046, 0.046, 0.022)
      stepInner.translate(sx * (hw - 0.045), sy * (hh - 0.045), 0.005)
      woodParts.push(armX, armY, stepInner)

      const pin = new THREE.CylinderGeometry(0.009, 0.009, 0.010, 12)
      pin.rotateX(Math.PI / 2)
      pin.translate(sx * (hw + 0.022), sy * (hh + 0.022), 0.062)
      brassParts.push(pin)
    }
  }

  // 2. Central Carved Circular Moon-Window Medallion Ring (r = 0.30 m) framing the luminous moon & plum bough!
  const moonRingR = 0.305
  const ringSegs = 40
  const ringTorus = new THREE.TorusGeometry(moonRingR, 0.012, 10, ringSegs)
  ringTorus.scale(1, 1, 1.15)
  ringTorus.translate(0, 0.02, 0.008)
  woodParts.push(ringTorus)

  // Thin outer concentric halo ring
  const outerHalo = new THREE.TorusGeometry(moonRingR + 0.042, 0.007, 8, ringSegs)
  outerHalo.translate(0, 0.02, 0.007)
  woodParts.push(outerHalo)

  // 8 radial struts linking inner moon medallion to outer halo ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const strut = new THREE.BoxGeometry(0.044, 0.011, 0.020)
    strut.rotateZ(a)
    strut.translate(
      Math.cos(a) * (moonRingR + 0.021),
      0.02 + Math.sin(a) * (moonRingR + 0.021),
      0.007
    )
    woodParts.push(strut)
  }

  // 3. Procedural Ice-Crack (Binglie) polygonal fracture muntins filling the surrounding field
  //    (cleanly trimmed outside the central moon medallion so the moonlit vista stays crystal-clear!)
  const rng = createRng(88421)
  const cols = 4
  const rows = 4
  const grid: Array<Array<[number, number]>> = []

  for (let r = 0; r <= rows; r++) {
    const rowArr: Array<[number, number]> = []
    for (let c = 0; c <= cols; c++) {
      let gx = -hw + 0.018 + (c / cols) * (w - 0.036)
      let gy = -hh + 0.018 + (r / rows) * (h - 0.036)
      if (c > 0 && c < cols) gx += (rng() - 0.5) * (w / cols) * 0.52
      if (r > 0 && r < rows) gy += (rng() - 0.5) * (h / rows) * 0.52
      // Push interior lattice nodes smoothly onto the outer medallion perimeter if they fall inside
      const dx = gx
      const dy = gy - 0.02
      const rad = Math.hypot(dx, dy)
      if (rad < moonRingR + 0.045) {
        const ang = Math.atan2(dy, dx)
        gx = Math.cos(ang) * (moonRingR + 0.044)
        gy = 0.02 + Math.sin(ang) * (moonRingR + 0.044)
      }
      rowArr.push([gx, gy])
    }
    grid.push(rowArr)
  }

  const addBar = (ax: number, ay: number, bx: number, by: number, barW = 0.014, barD = 0.024) => {
    const mx = (ax + bx) * 0.5
    const my = (ay + by) * 0.5
    // Keep the central moon medallion clear so the moon & plum blossoms shine through cleanly!
    if (Math.hypot(mx, my - 0.02) < moonRingR + 0.012) return
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    if (len < 0.022) return
    const bar = new THREE.BoxGeometry(len + barW * 0.35, barW, barD)
    bar.rotateZ(Math.atan2(dy, dx))
    bar.translate(mx, my, 0.005)
    woodParts.push(bar)
  }

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const [x0, y0] = grid[r][c]
      if (c < cols && r > 0 && r < rows) addBar(x0, y0, grid[r][c + 1][0], grid[r][c + 1][1])
      if (r < rows && c > 0 && c < cols) addBar(x0, y0, grid[r + 1][c][0], grid[r + 1][c][1])

      if (r < rows && c < cols) {
        const p00 = grid[r][c]
        const p10 = grid[r][c + 1]
        const p01 = grid[r + 1][c]
        const p11 = grid[r + 1][c + 1]
        const mx = (p00[0] + p10[0] + p01[0] + p11[0]) * 0.25 + (rng() - 0.5) * 0.04
        const my = (p00[1] + p10[1] + p01[1] + p11[1]) * 0.25 + (rng() - 0.5) * 0.04
        if (Math.hypot(mx, my - 0.02) > moonRingR + 0.045) {
          if ((r + c) % 2 === 0) {
            addBar(p00[0], p00[1], mx, my, 0.012, 0.021)
            addBar(mx, my, p11[0], p11[1], 0.012, 0.021)
            addBar(mx, my, p10[0], p10[1], 0.011, 0.019)
          } else {
            addBar(p10[0], p10[1], mx, my, 0.012, 0.021)
            addBar(mx, my, p01[0], p01[1], 0.012, 0.021)
            addBar(mx, my, p00[0], p00[1], 0.011, 0.019)
          }
        }
      }
    }
  }

  const wNonIdx = woodParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const latticeGeo = mergeGeometries(wNonIdx, false)!
  for (const g of woodParts) g.dispose()
  for (const g of wNonIdx) g.dispose()
  latticeGeo.computeVertexNormals()

  const latticeMesh = new THREE.Mesh(latticeGeo, rosewoodMat)
  latticeMesh.name = 'ice-crack-muntins'
  latticeMesh.castShadow = true
  latticeMesh.receiveShadow = true
  group.add(latticeMesh)

  let brassGeo: THREE.BufferGeometry | null = null
  let fallbackBrassMat: THREE.MeshStandardMaterial | null = null
  if (brassParts.length > 0) {
    const bNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
    brassGeo = mergeGeometries(bNonIdx, false)!
    for (const g of brassParts) g.dispose()
    for (const g of bNonIdx) g.dispose()
    const useBrass =
      brassMat ??
      (fallbackBrassMat = new THREE.MeshStandardMaterial({
        color: '#c9a659',
        metalness: 0.95,
        roughness: 0.3,
      }))
    group.add(new THREE.Mesh(brassGeo, useBrass))
  }

  // 4. Luminous painterly Suzhou moonlit garden vista pane behind lattice (castShadow = false so moonlight shines through!)
  const moonTex = createMoonlitGardenVistaTexture()
  const paneMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    emissiveMap: moonTex,
    color: new THREE.Color('#98b4d8'),
    emissive: new THREE.Color('#a4c4ee'),
    emissiveIntensity: 1.08,
    roughness: 0.84,
    metalness: 0.0,
  })
  const paneGeo = new THREE.PlaneGeometry(w + 0.02, h + 0.02)
  const paneMesh = new THREE.Mesh(paneGeo, paneMat)
  paneMesh.position.z = -0.028
  paneMesh.castShadow = false
  paneMesh.receiveShadow = false
  group.add(paneMesh)

  // 5. Delicate translucent volumetric moonlight beam slanting softly down into the room
  const rayCanvas = document.createElement('canvas')
  rayCanvas.width = 128
  rayCanvas.height = 256
  const rctx = rayCanvas.getContext('2d')!
  const rg = rctx.createLinearGradient(0, 0, 0, 256)
  rg.addColorStop(0, 'rgba(185, 216, 255, 0.22)')
  rg.addColorStop(0.55, 'rgba(150, 192, 244, 0.07)')
  rg.addColorStop(1, 'rgba(120, 165, 230, 0)')
  rctx.fillStyle = rg
  rctx.fillRect(0, 0, 128, 256)
  const rayTex = createCanvasTexture(rayCanvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)

  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    color: new THREE.Color('#9ec4f4'),
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
  const rayGeo = new THREE.PlaneGeometry(w * 0.92, 1.95)
  rayGeo.translate(0, -0.95, 0)
  rayGeo.rotateX(-0.78)
  const rayMesh = new THREE.Mesh(rayGeo, rayMat)
  rayMesh.position.set(0, 0.14, 0.02)
  rayMesh.renderOrder = 4
  group.add(rayMesh)

  // Mount in the left wall opening at x = -1.798, facing +X into the room
  group.position.set(-1.798, WINDOW_CENTER_Y, WINDOW_CENTER_Z)
  group.rotation.y = Math.PI / 2

  const blackoutColor = new THREE.Color('#000000')
  const nightColor = new THREE.Color('#98b4d8')
  const nightEmissive = new THREE.Color('#a4c4ee')
  const dayColor = new THREE.Color('#f6efe2')
  const dayEmissive = new THREE.Color('#fff1d4')
  const nightRay = new THREE.Color('#9ec4f4')
  const dayRay = new THREE.Color('#ffe5b4')

  return {
    group,
    setRoomLighting: (nightW, eveningW, daylightW) => {
      // In true Night blackout mode (nightW = 1), exterior light & window glow drop cleanly to 0!
      paneMat.color.setRGB(
        blackoutColor.r * nightW + nightColor.r * eveningW + dayColor.r * daylightW,
        blackoutColor.g * nightW + nightColor.g * eveningW + dayColor.g * daylightW,
        blackoutColor.b * nightW + nightColor.b * eveningW + dayColor.b * daylightW
      )
      paneMat.emissive.setRGB(
        nightEmissive.r * eveningW + dayEmissive.r * daylightW,
        nightEmissive.g * eveningW + dayEmissive.g * daylightW,
        nightEmissive.b * eveningW + dayEmissive.b * daylightW
      )
      paneMat.emissiveIntensity = 0.0 * nightW + 1.08 * eveningW + 1.95 * daylightW

      rayMat.color.setRGB(
        nightRay.r * eveningW + dayRay.r * daylightW,
        nightRay.g * eveningW + dayRay.g * daylightW,
        nightRay.b * eveningW + dayRay.b * daylightW
      )
      const rayOpacity = 0.0 * nightW + 0.24 * eveningW + 0.34 * daylightW
      rayMat.opacity = rayOpacity
      rayMesh.visible = rayOpacity > 0.004
    },
    dispose: () => {
      latticeGeo.dispose()
      brassGeo?.dispose()
      fallbackBrassMat?.dispose()
      paneGeo.dispose()
      moonTex.dispose()
      paneMat.dispose()
      rayGeo.dispose()
      rayTex.dispose()
      rayMat.dispose()
    },
  }
}
