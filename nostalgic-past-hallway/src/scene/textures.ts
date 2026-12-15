import * as THREE from 'three'

function makeNearestTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Horizontal wooden wall paneling with subtle pixel grain and plank grooves
 */
export function createWallPanelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#9d5b6f'
  ctx.fillRect(0, 0, 128, 128)

  const plankHeight = 16
  for (let y = 0; y < 128; y += plankHeight) {
    const shade = ((y / plankHeight) % 3) * 4 - 4
    ctx.fillStyle = `rgb(${156 + shade}, ${91 + shade}, ${111 + shade})`
    ctx.fillRect(0, y, 128, plankHeight - 1)

    // Subtle horizontal wood grain streaks
    for (let g = 0; g < 6; g++) {
      const gy = y + 2 + ((g * 7 + y) % (plankHeight - 4))
      const gx = (g * 29 + y * 5) % 96
      const gw = 16 + ((g * 11) % 32)
      ctx.fillStyle = g % 2 === 0 ? 'rgba(255, 210, 220, 0.08)' : 'rgba(65, 25, 42, 0.14)'
      ctx.fillRect(gx, gy, gw, 1)
    }

    // Plank seam line
    ctx.fillStyle = 'rgba(64, 28, 46, 0.45)'
    ctx.fillRect(0, y + plankHeight - 1, 128, 1)
  }

  return makeNearestTexture(canvas, 10, 3)
}

/**
 * Gridded acoustic ceiling tiles with subtle weathered spots & faint bird silhouettes
 */
export function createCeilingTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#925367'
  ctx.fillRect(0, 0, 256, 256)

  const tile = 32
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      const jitter = (((x * 13 + y * 7) % 5) - 2) * 3
      ctx.fillStyle = `rgb(${146 + jitter}, ${83 + jitter}, ${103 + jitter})`
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2)

      // Tile border grid
      ctx.strokeStyle = 'rgba(72, 32, 50, 0.55)'
      ctx.lineWidth = 2
      ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1)
    }
  }

  // Subtle dark cracks / weathered stains & tiny bird-like ceiling marks from artwork
  ctx.fillStyle = 'rgba(68, 28, 46, 0.5)'
  const marks: [number, number][] = [
    [42, 50],
    [198, 72],
    [82, 188],
    [164, 214],
  ]
  for (const [mx, my] of marks) {
    ctx.fillRect(mx, my, 8, 2)
    ctx.fillRect(mx + 6, my - 3, 5, 2)
    ctx.fillRect(mx - 4, my + 2, 4, 2)
    ctx.fillRect(mx + 2, my + 2, 3, 4)
  }

  return makeNearestTexture(canvas, 2, 16)
}

/**
 * Child's crayon drawing taped to the right hallway wall (sun + stick figure + scribbles)
 */
export function createChildDrawingTexture(variant: 0 | 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 120
  const ctx = canvas.getContext('2d')!

  // Aged cream paper
  ctx.fillStyle = '#e5c9c2'
  ctx.fillRect(0, 0, 96, 120)

  // Slight aged paper edge shading
  ctx.strokeStyle = '#b98f8c'
  ctx.lineWidth = 3
  ctx.strokeRect(1.5, 1.5, 93, 117)

  // Crayon lines
  ctx.strokeStyle = '#472233'
  ctx.fillStyle = '#472233'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'

  if (variant === 0) {
    // Smiling sun in upper left
    ctx.beginPath()
    ctx.arc(28, 28, 10, 0, Math.PI * 2)
    ctx.stroke()
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(28 + Math.cos(ang) * 13, 28 + Math.sin(ang) * 13)
      ctx.lineTo(28 + Math.cos(ang) * 18, 28 + Math.sin(ang) * 18)
      ctx.stroke()
    }
    // Stick figure with outstretched arms
    ctx.beginPath()
    ctx.arc(52, 62, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillRect(48, 59, 3, 3)
    ctx.fillRect(55, 59, 3, 3)
    // Body & limbs
    ctx.beginPath()
    ctx.moveTo(52, 73)
    ctx.lineTo(52, 98)
    ctx.moveTo(34, 82)
    ctx.lineTo(72, 78)
    ctx.moveTo(52, 98)
    ctx.lineTo(39, 112)
    ctx.moveTo(52, 98)
    ctx.lineTo(66, 112)
    ctx.stroke()
    // Little crayon scribble flower
    ctx.strokeStyle = '#8f394c'
    ctx.beginPath()
    ctx.moveTo(24, 110)
    ctx.lineTo(24, 88)
    ctx.stroke()
    ctx.fillStyle = '#a33a50'
    ctx.fillRect(20, 82, 8, 8)
  } else {
    // Little house & tree crayon drawing
    ctx.beginPath()
    ctx.moveTo(22, 62)
    ctx.lineTo(48, 36)
    ctx.lineTo(74, 62)
    ctx.closePath()
    ctx.stroke()
    ctx.strokeRect(28, 62, 40, 38)
    ctx.strokeRect(42, 76, 12, 24)
    // Cloud
    ctx.beginPath()
    ctx.arc(28, 22, 8, 0, Math.PI * 2)
    ctx.arc(38, 20, 9, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Masking tape at top corners
  ctx.fillStyle = 'rgba(218, 178, 134, 0.85)'
  ctx.fillRect(6, 2, 16, 7)
  ctx.fillRect(74, 2, 16, 7)

  return makeNearestTexture(canvas, 1, 1)
}

/**
 * Faint nostalgic chalk/pencil doodles on the upper-left wall (smiley + tic-tac-toe #)
 */
export function createWallDoodleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  ctx.clearRect(0, 0, 128, 128)
  ctx.strokeStyle = 'rgba(62, 26, 44, 0.55)'
  ctx.lineWidth = 3

  // Little smiley face
  ctx.beginPath()
  ctx.arc(36, 36, 16, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(62, 26, 44, 0.6)'
  ctx.fillRect(29, 30, 3, 4)
  ctx.fillRect(40, 30, 3, 4)
  ctx.beginPath()
  ctx.arc(36, 37, 8, 0.2, Math.PI - 0.2)
  ctx.stroke()

  // Tic-tac-toe # grid
  ctx.beginPath()
  ctx.moveTo(78, 62)
  ctx.lineTo(74, 102)
  ctx.moveTo(96, 62)
  ctx.lineTo(92, 102)
  ctx.moveTo(64, 74)
  ctx.lineTo(106, 72)
  ctx.moveTo(64, 90)
  ctx.lineTo(106, 88)
  ctx.stroke()

  return makeNearestTexture(canvas, 1, 1)
}

/**
 * Wooden alphabet toy block face texture
 */
export function createToyBlockFaceTexture(bg: string, letter: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 64, 64)
  ctx.strokeStyle = '#3d1d2e'
  ctx.lineWidth = 5
  ctx.strokeRect(4, 4, 56, 56)

  ctx.fillStyle = '#3d1d2e'
  ctx.font = 'bold 34px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(letter, 32, 35)

  return makeNearestTexture(canvas, 1, 1)
}

/**
 * Crumpled lined notebook page on the floor
 */
export function createNotebookPageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#e7ccb8'
  ctx.fillRect(0, 0, 96, 128)

  ctx.strokeStyle = 'rgba(130, 74, 92, 0.35)'
  ctx.lineWidth = 2
  for (let y = 18; y < 118; y += 14) {
    ctx.beginPath()
    ctx.moveTo(10, y)
    ctx.lineTo(86, y)
    ctx.stroke()
  }

  // Little scribbled notes
  ctx.strokeStyle = '#4e2537'
  ctx.lineWidth = 2.5
  for (let i = 0; i < 4; i++) {
    const y = 24 + i * 14
    ctx.beginPath()
    ctx.moveTo(14, y)
    ctx.lineTo(44 + ((i * 19) % 32), y - 2 + (i % 2) * 3)
    ctx.stroke()
  }

  return makeNearestTexture(canvas, 1, 1)
}

/**
 * Vertical wooden wainscot dado paneling for lower school corridor walls
 */
export function createWainscotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#7e3f52'
  ctx.fillRect(0, 0, 128, 128)

  const slatW = 16
  for (let x = 0; x < 128; x += slatW) {
    const shade = ((x / slatW) % 3) * 5 - 5
    ctx.fillStyle = `rgb(${126 + shade}, ${63 + shade}, ${82 + shade})`
    ctx.fillRect(x, 0, slatW - 2, 128)

    // Subtle vertical wood grain
    for (let g = 0; g < 4; g++) {
      const gx = x + 2 + ((g * 3 + x) % (slatW - 4))
      ctx.fillStyle = g % 2 === 0 ? 'rgba(255, 200, 210, 0.08)' : 'rgba(42, 15, 28, 0.16)'
      ctx.fillRect(gx, 0, 1, 128)
    }

    // Beveled vertical groove
    ctx.fillStyle = 'rgba(46, 18, 32, 0.62)'
    ctx.fillRect(x + slatW - 2, 0, 2, 128)
    ctx.fillStyle = 'rgba(220, 155, 170, 0.14)'
    ctx.fillRect(x, 0, 1, 128)
  }

  return makeNearestTexture(canvas, 18, 1)
}

/**
 * Classroom nameplate plaque texture (e.g. "3-B", "2-A", "ART")
 */
export function createClassPlaqueTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 40
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#f2dec8'
  ctx.fillRect(0, 0, 96, 40)
  ctx.strokeStyle = '#3c1b2c'
  ctx.lineWidth = 4
  ctx.strokeRect(2, 2, 92, 36)

  ctx.fillStyle = '#3c1b2c'
  ctx.font = 'bold 20px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 48, 21)

  return makeNearestTexture(canvas, 1, 1)
}

/**
 * Vintage school wall clock frozen at golden hour (4:45)
 */
export function createWallClockTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  ctx.clearRect(0, 0, 128, 128)
  // Dark wooden rim
  ctx.fillStyle = '#3d1c2d'
  ctx.beginPath()
  ctx.arc(64, 64, 60, 0, Math.PI * 2)
  ctx.fill()

  // Warm cream dial
  ctx.fillStyle = '#f5e4cd'
  ctx.beginPath()
  ctx.arc(64, 64, 51, 0, Math.PI * 2)
  ctx.fill()

  // Hour ticks
  ctx.strokeStyle = '#3d1c2d'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const inner = i % 3 === 0 ? 37 : 42
    ctx.lineWidth = i % 3 === 0 ? 4 : 2
    ctx.beginPath()
    ctx.moveTo(64 + Math.cos(a) * inner, 64 + Math.sin(a) * inner)
    ctx.lineTo(64 + Math.cos(a) * 47, 64 + Math.sin(a) * 47)
    ctx.stroke()
  }

  // Hour hand (pointing near 4:45)
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(64, 64)
  ctx.lineTo(64 + Math.cos(0.75) * 26, 64 + Math.sin(0.75) * 26)
  ctx.stroke()

  // Minute hand (pointing at 9)
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(64, 64)
  ctx.lineTo(26, 64)
  ctx.stroke()

  // Center pin
  ctx.fillStyle = '#a83c4c'
  ctx.beginPath()
  ctx.arc(64, 64, 4.5, 0, Math.PI * 2)
  ctx.fill()

  return makeNearestTexture(canvas, 1, 1)
}

/**
 * School hallway cork bulletin board with pinned notices & calendar
 */
export function createBulletinBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 104
  const ctx = canvas.getContext('2d')!

  // Cork background
  ctx.fillStyle = '#8b5752'
  ctx.fillRect(0, 0, 160, 104)
  for (let i = 0; i < 180; i++) {
    const x = (i * 47) % 160
    const y = (i * 31) % 104
    ctx.fillStyle = i % 2 === 0 ? 'rgba(55, 24, 34, 0.25)' : 'rgba(220, 168, 132, 0.2)'
    ctx.fillRect(x, y, 2, 2)
  }

  // Pinned notices
  const notes = [
    { x: 14, y: 14, w: 38, h: 48, col: '#f2dec8', pin: '#c94a53' },
    { x: 60, y: 12, w: 44, h: 56, col: '#e8d7be', pin: '#89b842' },
    { x: 112, y: 18, w: 34, h: 42, col: '#f5e4cd', pin: '#e5b25d' },
    { x: 22, y: 68, w: 48, h: 24, col: '#edd0c5', pin: '#5b7aa6' },
    { x: 84, y: 74, w: 54, h: 20, col: '#f4e5c8', pin: '#c94a53' },
  ]
  for (const n of notes) {
    ctx.fillStyle = 'rgba(42, 16, 28, 0.35)'
    ctx.fillRect(n.x + 2, n.y + 2, n.w, n.h)
    ctx.fillStyle = n.col
    ctx.fillRect(n.x, n.y, n.w, n.h)
    ctx.fillStyle = 'rgba(72, 34, 50, 0.45)'
    for (let ly = n.y + 10; ly < n.y + n.h - 6; ly += 7) {
      ctx.fillRect(n.x + 5, ly, n.w - 12, 2)
    }
    ctx.fillStyle = n.pin
    ctx.fillRect(n.x + n.w * 0.5 - 2, n.y + 2, 4, 4)
  }

  return makeNearestTexture(canvas, 1, 1)
}

