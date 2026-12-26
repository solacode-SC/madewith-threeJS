import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng } from '../textures/random'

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
  setDaylightMix: (mix: number) => void
  dispose: () => void
}

/**
 * Generates the luminous nocturnal moonlight / soft daylight sky backdrop seen through
 * the translucent mulberry paper behind the Chinese ice-crack (binglie) lattice window.
 */
function createMoonlightBackdropTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!

  const sky = ctx.createLinearGradient(0, 0, 0, 512)
  sky.addColorStop(0, '#2c4166')
  sky.addColorStop(0.55, '#4c6d99')
  sky.addColorStop(1, '#263854')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 512, 512)

  // Glowing full moon halo & crisp pearl moon disc in upper-left quadrant
  const mx = 178
  const my = 148
  const halo = ctx.createRadialGradient(mx, my, 12, mx, my, 210)
  halo.addColorStop(0, 'rgba(240, 248, 255, 0.98)')
  halo.addColorStop(0.18, 'rgba(205, 228, 255, 0.72)')
  halo.addColorStop(0.52, 'rgba(130, 168, 218, 0.28)')
  halo.addColorStop(1, 'rgba(60, 92, 140, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, 512, 512)

  // Soft misty bamboo silhouette & clouds outside the window
  const rng = createRng(62411)
  for (let i = 0; i < 6; i++) {
    const cx = 80 + rng() * 350
    const cy = 220 + rng() * 190
    const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120)
    cg.addColorStop(0, 'rgba(215, 232, 252, 0.22)')
    cg.addColorStop(1, 'rgba(215, 232, 252, 0)')
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.ellipse(cx, cy, 130, 38, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

/**
 * Builds the traditional Chinese Ice-Crack (Binglie) Lattice Window on the left wall (x = -1.80).
 * Real 3D rosewood polygonal cracked-ice muntins cast crisp geometric moonlight shadows onto
 * the floor and rug!
 */
export function createIceCrackLatticeWindow(
  rosewoodMat: THREE.MeshPhysicalMaterial
): LatticeWindowHandle {
  const group = new THREE.Group()
  group.name = 'ice-crack-lattice-window'

  // Local coordinates of window: X = horizontal (along room +Z), Y = vertical, Z = depth (+Z into room)
  const w = WINDOW_W
  const h = WINDOW_H
  const hw = w * 0.5
  const hh = h * 0.5
  const frameDepth = 0.085
  const frameThick = 0.055

  const woodParts: THREE.BufferGeometry[] = []

  // Deep moulded outer window casing (top, bottom, left, right + recessed sill)
  const topF = new THREE.BoxGeometry(w + 0.08, frameThick, frameDepth)
  topF.translate(0, hh + frameThick * 0.35, 0.01)
  const botF = new THREE.BoxGeometry(w + 0.12, frameThick * 1.15, frameDepth + 0.03)
  botF.translate(0, -hh - frameThick * 0.35, 0.02)
  const leftF = new THREE.BoxGeometry(frameThick, h + 0.08, frameDepth)
  leftF.translate(-hw - frameThick * 0.35, 0, 0.01)
  const rightF = new THREE.BoxGeometry(frameThick, h + 0.08, frameDepth)
  rightF.translate(hw + frameThick * 0.35, 0, 0.01)
  woodParts.push(topF, botF, leftF, rightF)

  // Inner subtle rectangular sub-frame holding the ice-crack muntins
  const innerT = new THREE.BoxGeometry(w, 0.024, 0.032)
  innerT.translate(0, hh - 0.012, 0.005)
  const innerB = new THREE.BoxGeometry(w, 0.024, 0.032)
  innerB.translate(0, -hh + 0.012, 0.005)
  const innerL = new THREE.BoxGeometry(0.024, h, 0.032)
  innerL.translate(-hw + 0.012, 0, 0.005)
  const innerR = new THREE.BoxGeometry(0.024, h, 0.032)
  innerR.translate(hw - 0.012, 0, 0.005)
  woodParts.push(innerT, innerB, innerL, innerR)

  // Procedural Ice-Crack (Binglie) geometric fracture network using deterministic jittered polygon vertices
  // Each strut is a crisp rectangular rosewood muntin bar (width 15 mm, depth 24 mm) casting sharp shadows
  const rng = createRng(88421)
  const cols = 4
  const rows = 4
  const grid: Array<Array<[number, number]>> = []

  for (let r = 0; r <= rows; r++) {
    const rowArr: Array<[number, number]> = []
    for (let c = 0; c <= cols; c++) {
      let gx = -hw + 0.015 + (c / cols) * (w - 0.03)
      let gy = -hh + 0.015 + (r / rows) * (h - 0.03)
      if (c > 0 && c < cols) gx += (rng() - 0.5) * (w / cols) * 0.56
      if (r > 0 && r < rows) gy += (rng() - 0.5) * (h / rows) * 0.56
      rowArr.push([gx, gy])
    }
    grid.push(rowArr)
  }

  const addBar = (ax: number, ay: number, bx: number, by: number, barW = 0.015, barD = 0.024) => {
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    if (len < 0.015) return
    const bar = new THREE.BoxGeometry(len + barW * 0.45, barW, barD)
    bar.rotateZ(Math.atan2(dy, dx))
    bar.translate((ax + bx) * 0.5, (ay + by) * 0.5, 0.004)
    woodParts.push(bar)
  }

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const [x0, y0] = grid[r][c]
      if (c < cols) {
        const [x1, y1] = grid[r][c + 1]
        if (r > 0 && r < rows) addBar(x0, y0, x1, y1)
      }
      if (r < rows) {
        const [x2, y2] = grid[r + 1][c]
        if (c > 0 && c < cols) addBar(x0, y0, x2, y2)
      }
      // Classic triangular / pentagonal ice-crack diagonal fractures inside each cell
      if (r < rows && c < cols) {
        const p00 = grid[r][c]
        const p10 = grid[r][c + 1]
        const p01 = grid[r + 1][c]
        const p11 = grid[r + 1][c + 1]
        if ((r + c) % 2 === 0) {
          // Split across p00->p11 with a mid-branch to p10
          const mx = (p00[0] + p11[0]) * 0.5 + (rng() - 0.5) * 0.05
          const my = (p00[1] + p11[1]) * 0.5 + (rng() - 0.5) * 0.05
          addBar(p00[0], p00[1], mx, my, 0.013, 0.022)
          addBar(mx, my, p11[0], p11[1], 0.013, 0.022)
          addBar(mx, my, p10[0], p10[1], 0.012, 0.020)
        } else {
          // Split across p10->p01 with branch to p00
          const mx = (p10[0] + p01[0]) * 0.5 + (rng() - 0.5) * 0.05
          const my = (p10[1] + p01[1]) * 0.5 + (rng() - 0.5) * 0.05
          addBar(p10[0], p10[1], mx, my, 0.013, 0.022)
          addBar(mx, my, p01[0], p01[1], 0.013, 0.022)
          addBar(mx, my, p00[0], p00[1], 0.012, 0.020)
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

  // Translucent mulberry-paper (xuan) pane seated just behind the 3D lattice (castShadow = false so moonlight shines through!)
  const moonTex = createMoonlightBackdropTexture()
  const paneMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    emissiveMap: moonTex,
    color: new THREE.Color('#7a9bc6'),
    emissive: new THREE.Color('#8cb4e8'),
    emissiveIntensity: 0.92,
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  })
  const paneGeo = new THREE.PlaneGeometry(w + 0.02, h + 0.02)
  const paneMesh = new THREE.Mesh(paneGeo, paneMat)
  paneMesh.position.z = -0.026
  paneMesh.castShadow = false
  paneMesh.receiveShadow = false
  group.add(paneMesh)

  // Mount in the left wall opening at x = -1.798, facing +X into the room
  group.position.set(-1.798, WINDOW_CENTER_Y, WINDOW_CENTER_Z)
  group.rotation.y = Math.PI / 2

  const nightColor = new THREE.Color('#7a9bc6')
  const nightEmissive = new THREE.Color('#8cb4e8')
  const dayColor = new THREE.Color('#eef2f6')
  const dayEmissive = new THREE.Color('#fff5e4')

  return {
    group,
    setDaylightMix: (mix) => {
      paneMat.color.lerpColors(nightColor, dayColor, mix)
      paneMat.emissive.lerpColors(nightEmissive, dayEmissive, mix)
      paneMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 1.85, mix)
    },
    dispose: () => {
      latticeGeo.dispose()
      paneGeo.dispose()
      moonTex.dispose()
      paneMat.dispose()
    },
  }
}
