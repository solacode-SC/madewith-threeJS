import * as THREE from 'three'

function setupTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Rich antique mahogany/walnut wood PBR set (albedo + bump + roughness)
 */
export function createMahoganyPBR(repeatX = 2, repeatY = 2) {
  const size = 512
  const colorCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  colorCanvas.width = bumpCanvas.width = size
  colorCanvas.height = bumpCanvas.height = size

  const cCtx = colorCanvas.getContext('2d')!
  const bCtx = bumpCanvas.getContext('2d')!

  cCtx.fillStyle = '#472c3a'
  cCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)

  // Fine organic wood grain fibers
  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * size
    const dark = i % 3 === 0
    cCtx.strokeStyle = dark ? 'rgba(30, 15, 28, 0.24)' : 'rgba(138, 86, 74, 0.14)'
    cCtx.lineWidth = 1 + (i % 3) * 0.7
    bCtx.strokeStyle = dark ? 'rgba(95, 95, 95, 0.35)' : 'rgba(165, 165, 165, 0.25)'
    bCtx.lineWidth = 1.2

    cCtx.beginPath()
    bCtx.beginPath()
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin(x * 0.018 + i * 0.17) * 5.5 + Math.cos(x * 0.045 - i * 0.09) * 2.2
      if (x === 0) {
        cCtx.moveTo(x, y + wave)
        bCtx.moveTo(x, y + wave)
      } else {
        cCtx.lineTo(x, y + wave)
        bCtx.lineTo(x, y + wave)
      }
    }
    cCtx.stroke()
    bCtx.stroke()
  }

  // Plank join seams
  for (let p = 0; p < 4; p++) {
    const py = p * 128
    cCtx.fillStyle = 'rgba(20, 10, 22, 0.55)'
    cCtx.fillRect(0, py, size, 3)
    bCtx.fillStyle = '#303030'
    bCtx.fillRect(0, py, size, 3)
  }

  return {
    map: setupTex(colorCanvas, repeatX, repeatY, true),
    bumpMap: setupTex(bumpCanvas, repeatX, repeatY, false),
  }
}

/**
 * Aged carved Gothic limestone ashlar PBR set (albedo + bump)
 */
export function createGothicStonePBR(repeatX = 3, repeatY = 3) {
  const size = 512
  const colorCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  colorCanvas.width = bumpCanvas.width = size
  colorCanvas.height = bumpCanvas.height = size

  const cCtx = colorCanvas.getContext('2d')!
  const bCtx = bumpCanvas.getContext('2d')!

  cCtx.fillStyle = '#503d5c'
  cCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#909090'
  bCtx.fillRect(0, 0, size, size)

  const rows = 8
  const rowH = size / rows
  const cols = 4
  const colW = size / cols

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5)
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset
      const y = r * rowH
      const shade = (((r * 17 + c * 31) & 15) - 7) * 2
      cCtx.fillStyle = `rgb(${82 + shade}, ${64 + shade}, ${94 + shade})`
      cCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4)

      bCtx.fillStyle = `rgb(${145 + shade}, ${145 + shade}, ${145 + shade})`
      bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4)

      // Subtle bevel highlight & mortar shadow
      cCtx.strokeStyle = 'rgba(26, 17, 36, 0.55)'
      cCtx.lineWidth = 3
      cCtx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2)
      bCtx.strokeStyle = '#383838'
      bCtx.lineWidth = 3
      bCtx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2)
    }
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 2400; i++) {
    const gx = (i * 97) % size
    const gy = (i * 53 + Math.floor(i / 5)) % size
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 195, 0.06)' : 'rgba(18, 12, 28, 0.09)'
    cCtx.fillRect(gx, gy, 2, 2)
  }

  return {
    map: setupTex(colorCanvas, repeatX, repeatY, true),
    bumpMap: setupTex(bumpCanvas, repeatX, repeatY, false),
  }
}

/**
 * Polished vintage herringbone/plank oak library floor PBR (albedo + roughness + bump)
 */
export function createLibraryFloorPBR(repeatX = 6, repeatY = 6) {
  const size = 512
  const cCanvas = document.createElement('canvas')
  const rCanvas = document.createElement('canvas')
  const bCanvas = document.createElement('canvas')
  cCanvas.width = rCanvas.width = bCanvas.width = size
  cCanvas.height = rCanvas.height = bCanvas.height = size

  const cCtx = cCanvas.getContext('2d')!
  const rCtx = rCanvas.getContext('2d')!
  const bCtx = bCanvas.getContext('2d')!

  cCtx.fillStyle = '#483b5d'
  cCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = '#5a5a5a' // Satin varnished wood
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#888888'
  bCtx.fillRect(0, 0, size, size)

  const rows = 12
  const rowH = size / rows
  for (let r = 0; r < rows; r++) {
    const y = r * rowH
    const stagger = ((r * 73) % 3) * 170
    for (let c = -1; c < 3; c++) {
      const x = c * 256 + (stagger % 256)
      const jitter = (((r * 13 + c * 29) & 15) - 7) * 2.2
      cCtx.fillStyle = `rgb(${78 + jitter}, ${62 + jitter}, ${96 + jitter})`
      cCtx.fillRect(x + 2, y + 2, 252, rowH - 3)

      // Glossy center, slightly rougher edges
      const rough = Math.max(48, Math.min(135, 76 + jitter * 3))
      rCtx.fillStyle = `rgb(${rough}, ${rough}, ${rough})`
      rCtx.fillRect(x + 2, y + 2, 252, rowH - 3)

      // Wood grain streaks
      for (let g = 0; g < 8; g++) {
        const gy = y + 4 + ((g * 5 + r) % Math.max(4, rowH - 7))
        cCtx.fillStyle = g % 2 === 0 ? 'rgba(255, 220, 185, 0.06)' : 'rgba(22, 14, 34, 0.14)'
        cCtx.fillRect(x + 4, gy, 248, 1.5)
      }

      // Dark plank grooves (matte roughness in grooves)
      cCtx.strokeStyle = 'rgba(20, 14, 32, 0.7)'
      cCtx.lineWidth = 2.5
      cCtx.strokeRect(x + 1, y + 1, 254, rowH - 1)
      rCtx.strokeStyle = '#e5e5e5'
      rCtx.lineWidth = 3
      rCtx.strokeRect(x + 1, y + 1, 254, rowH - 1)
      bCtx.strokeStyle = '#262626'
      bCtx.lineWidth = 3
      bCtx.strokeRect(x + 1, y + 1, 254, rowH - 1)
    }
  }

  return {
    map: setupTex(cCanvas, repeatX, repeatY, true),
    roughnessMap: setupTex(rCanvas, repeatX, repeatY, false),
    bumpMap: setupTex(bCanvas, repeatX, repeatY, false),
  }
}

/**
 * Ornate woven Persian library rug under the reader's desk
 */
export function createPersianRugTexture(): THREE.CanvasTexture {
  const w = 512
  const h = 384
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Deep royal burgundy base
  ctx.fillStyle = '#5c2233'
  ctx.fillRect(0, 0, w, h)

  // Ornate multi-band gold & indigo borders
  const borders: [number, string, number][] = [
    [14, '#c9974c', 8],
    [28, '#2b2447', 16],
    [46, '#d9a95b', 4],
    [56, '#7a2f40', 8],
  ]
  for (const [inset, col, lw] of borders) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2)
  }

  // Border floral diamonds
  ctx.fillStyle = '#e5bc73'
  for (let x = 36; x < w - 32; x += 22) {
    ctx.fillRect(x, 25, 6, 6)
    ctx.fillRect(x, h - 31, 6, 6)
  }
  for (let y = 36; y < h - 32; y += 22) {
    ctx.fillRect(25, y, 6, 6)
    ctx.fillRect(w - 31, y, 6, 6)
  }

  // Center antique medallion
  ctx.save()
  ctx.translate(w * 0.5, h * 0.5)
  ctx.fillStyle = '#2d244a'
  ctx.beginPath()
  ctx.moveTo(0, -86)
  ctx.lineTo(126, 0)
  ctx.lineTo(0, 86)
  ctx.lineTo(-126, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#dfa954'
  ctx.lineWidth = 5
  ctx.stroke()

  ctx.fillStyle = '#8c3547'
  ctx.beginPath()
  ctx.arc(0, 0, 38, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#f2cc7e'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()

  return setupTex(canvas, 1, 1, true)
}
