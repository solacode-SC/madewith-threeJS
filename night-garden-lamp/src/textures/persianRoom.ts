import * as THREE from 'three'
import { createCanvasTexture, createRng, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface PersianRoomSurfaceTextures {
  floorColorMap: THREE.CanvasTexture
  floorRoughnessMap: THREE.CanvasTexture
  floorNormalMap: THREE.DataTexture
  ceilingColorMap: THREE.CanvasTexture
  ceilingRoughnessMap: THREE.CanvasTexture
  ceilingNormalMap: THREE.DataTexture
  sideWallColorMap: THREE.CanvasTexture
  sideWallNormalMap: THREE.DataTexture
  sideWallRoughnessMap: THREE.CanvasTexture
  dispose: () => void
}

/**
 * Generates procedural 1024 px / 512 px textures for the full 360° Safavid reception room:
 * 1. Travertine stone flagstone floor with a central woven Isfahan silk-wool Persian carpet
 * 2. Coffered painted cedarwood & gilded girih star Persian ceiling/roof
 * 3. Side & rear wall carved ivory gach-bori stucco with arched eslimi panels
 */
export function generatePersianRoomTextures(size: number): PersianRoomSurfaceTextures {
  const rng = createRng(163408)

  // =========================================================================
  // 1. PERSIAN TRAVERTINE FLOOR + WOVEN ISFAHAN CARPET
  // =========================================================================
  const fColor = document.createElement('canvas')
  const fRough = document.createElement('canvas')
  const fHeight = document.createElement('canvas')
  for (const c of [fColor, fRough, fHeight]) {
    c.width = size
    c.height = size
  }
  const fcCtx = fColor.getContext('2d')!
  const frCtx = fRough.getContext('2d')!
  const fhCtx = fHeight.getContext('2d')!

  const fcImg = fcCtx.createImageData(size, size)
  const frImg = frCtx.createImageData(size, size)
  const fhImg = fhCtx.createImageData(size, size)

  // Base warm honed Persian travertine stone tiles (6×6 stone flagstones)
  const stoneCols = 6
  for (let y = 0; y < size; y++) {
    const v = y / size
    const gy = (v * stoneCols) % 1
    for (let x = 0; x < size; x++) {
      const u = x / size
      const gx = (u * stoneCols) % 1
      const isJoint = gx < 0.018 || gx > 0.982 || gy < 0.018 || gy > 0.982
      const n1 = periodicFbm2D(u, v, 6, 6, 4, 211)
      const n2 = periodicFbm2D(u, v, 24, 12, 3, 521)
      const stoneShade = isJoint ? 0.45 : 0.80 + n1 * 0.22 + (n2 - 0.5) * 0.08

      const idx = (y * size + x) * 4
      // Warm muted limestone-travertine
      fcImg.data[idx] = Math.round(132 * stoneShade)
      fcImg.data[idx + 1] = Math.round(118 * stoneShade)
      fcImg.data[idx + 2] = Math.round(100 * stoneShade)
      fcImg.data[idx + 3] = 255

      const rv = isJoint ? 235 : Math.round(108 + (0.5 - n1) * 32) // Honed stone ~0.42
      frImg.data[idx] = rv
      frImg.data[idx + 1] = rv
      frImg.data[idx + 2] = rv
      frImg.data[idx + 3] = 255

      const hv = isJoint ? 42 : Math.round(145 + (n2 - 0.5) * 36)
      fhImg.data[idx] = hv
      fhImg.data[idx + 1] = hv
      fhImg.data[idx + 2] = hv
      fhImg.data[idx + 3] = 255
    }
  }
  fcCtx.putImageData(fcImg, 0, 0)
  frCtx.putImageData(frImg, 0, 0)
  fhCtx.putImageData(fhImg, 0, 0)

  // Woven heirloom Isfahan Persian rug centred beneath the walnut table
  const rugX = size * 0.14
  const rugY = size * 0.14
  const rugW = size * 0.72
  const rugH = size * 0.72

  // Subtle woven rug elevation & matte wool roughness (~0.92)
  fhCtx.fillStyle = '#c8c8c8'
  fhCtx.fillRect(rugX, rugY, rugW, rugH)
  frCtx.fillStyle = '#eaeaea'
  frCtx.fillRect(rugX, rugY, rugW, rugH)

  // Fringe tassels on top & bottom edges of the Persian rug
  fcCtx.strokeStyle = '#cfc3a8'
  fcCtx.lineWidth = Math.max(1, size * 0.002)
  for (let i = 0; i < 84; i++) {
    const fx = rugX + (i / 83) * rugW
    fcCtx.beginPath()
    fcCtx.moveTo(fx, rugY)
    fcCtx.lineTo(fx + (rng() - 0.5) * 2, rugY - size * 0.024)
    fcCtx.moveTo(fx, rugY + rugH)
    fcCtx.lineTo(fx + (rng() - 0.5) * 2, rugY + rugH + size * 0.024)
    fcCtx.stroke()
  }

  // Deep lapis outer guard border -> saffron pinstripe -> madder crimson main field
  fcCtx.fillStyle = '#192a52'
  fcCtx.fillRect(rugX, rugY, rugW, rugH)

  const b1 = rugW * 0.085
  fcCtx.fillStyle = '#bd8e3c'
  fcCtx.fillRect(rugX + b1 * 0.35, rugY + b1 * 0.35, rugW - b1 * 0.7, rugH - b1 * 0.7)

  fcCtx.fillStyle = '#1b5f6c'
  fcCtx.fillRect(rugX + b1 * 0.52, rugY + b1 * 0.52, rugW - b1 * 1.04, rugH - b1 * 1.04)

  fcCtx.fillStyle = '#d9ccb0'
  fcCtx.fillRect(rugX + b1 * 0.92, rugY + b1 * 0.92, rugW - b1 * 1.84, rugH - b1 * 1.84)

  // Rich muted madder-crimson inner field
  fcCtx.fillStyle = '#6c2529'
  fcCtx.fillRect(rugX + b1 * 1.15, rugY + b1 * 1.15, rugW - b1 * 2.3, rugH - b1 * 2.3)

  // Geometric border rosettes running cleanly along all 4 carpet borders
  const borderSteps = 14
  for (let i = 0; i <= borderSteps; i++) {
    const t = i / borderSteps
    const pts: Array<[number, number]> = [
      [rugX + b1 * 0.72 + t * (rugW - b1 * 1.44), rugY + b1 * 0.72],
      [rugX + b1 * 0.72 + t * (rugW - b1 * 1.44), rugY + rugH - b1 * 0.72],
      [rugX + b1 * 0.72, rugY + b1 * 0.72 + t * (rugH - b1 * 1.44)],
      [rugX + rugW - b1 * 0.72, rugY + b1 * 0.72 + t * (rugH - b1 * 1.44)],
    ]
    for (const [px, py] of pts) {
      fcCtx.fillStyle = i % 2 === 0 ? '#e0d2b4' : '#c6933a'
      fcCtx.beginPath()
      fcCtx.arc(px, py, b1 * 0.18, 0, Math.PI * 2)
      fcCtx.fill()
      fcCtx.fillStyle = '#1f3a7a'
      fcCtx.beginPath()
      fcCtx.arc(px, py, b1 * 0.08, 0, Math.PI * 2)
      fcCtx.fill()
    }
  }

  // Four indigo & turquoise corner spandrels inside the crimson carpet field
  const cx = size * 0.5
  const cy = size * 0.5
  const inL = rugX + b1 * 1.15
  const inR = rugX + rugW - b1 * 1.15
  const inT = rugY + b1 * 1.15
  const inB = rugY + rugH - b1 * 1.15
  const cornerR = rugW * 0.14
  for (const [kx, ky] of [
    [inL, inT],
    [inR, inT],
    [inR, inB],
    [inL, inB],
  ]) {
    fcCtx.save()
    fcCtx.beginPath()
    fcCtx.rect(inL, inT, inR - inL, inB - inT)
    fcCtx.clip()
    fcCtx.fillStyle = '#1c3466'
    fcCtx.beginPath()
    fcCtx.arc(kx, ky, cornerR, 0, Math.PI * 2)
    fcCtx.fill()
    fcCtx.strokeStyle = '#d4c39f'
    fcCtx.lineWidth = size * 0.004
    fcCtx.stroke()
    fcCtx.restore()
  }

  // Central 16-lobed Isfahan rug medallion (Toranj)
  const drawRugMedallion = (rad: number, fill: string, stroke?: string) => {
    fcCtx.beginPath()
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2
      const lobe = 1 + 0.11 * Math.cos(a * 16)
      const rx = Math.cos(a) * rad * lobe * 0.92
      const ry = Math.sin(a) * rad * lobe * 1.15
      if (i === 0) fcCtx.moveTo(cx + rx, cy + ry)
      else fcCtx.lineTo(cx + rx, cy + ry)
    }
    fcCtx.closePath()
    fcCtx.fillStyle = fill
    fcCtx.fill()
    if (stroke) {
      fcCtx.strokeStyle = stroke
      fcCtx.lineWidth = size * 0.0035
      fcCtx.stroke()
    }
  }
  drawRugMedallion(rugW * 0.21, '#1c3568', '#d9caa8')
  drawRugMedallion(rugW * 0.14, '#1d7684', '#c9963a')
  drawRugMedallion(rugW * 0.075, '#c6933a', '#e6dac0')

  // Fine woven carpet knot micro-grain across the rug area
  const rugImg = fcCtx.getImageData(Math.floor(rugX), Math.floor(rugY), Math.floor(rugW), Math.floor(rugH))
  const rd = rugImg.data
  const rw = rugImg.width
  const rh = rugImg.height
  for (let y = 0; y < rh; y++) {
    const weft = Math.sin(y * 1.6) * 6
    for (let x = 0; x < rw; x++) {
      const knot = Math.sin(x * 1.7) * 5 + weft
      const i = (y * rw + x) * 4
      rd[i] = Math.min(255, Math.max(0, rd[i] + knot))
      rd[i + 1] = Math.min(255, Math.max(0, rd[i + 1] + knot))
      rd[i + 2] = Math.min(255, Math.max(0, rd[i + 2] + knot))
    }
  }
  fcCtx.putImageData(rugImg, Math.floor(rugX), Math.floor(rugY))

  // =========================================================================
  // 2. SAFAVID COFFERED CEDARWOOD & GILDED GIRIH CEILING / ROOF
  // =========================================================================
  const cColor = document.createElement('canvas')
  const cRough = document.createElement('canvas')
  const cHeight = document.createElement('canvas')
  for (const c of [cColor, cRough, cHeight]) {
    c.width = size
    c.height = size
  }
  const ccCtx = cColor.getContext('2d')!
  const crCtx = cRough.getContext('2d')!
  const chCtx = cHeight.getContext('2d')!

  // Warm dark aged cedarwood base
  ccCtx.fillStyle = '#362319'
  ccCtx.fillRect(0, 0, size, size)
  crCtx.fillStyle = '#a8a8a8'
  crCtx.fillRect(0, 0, size, size)
  chCtx.fillStyle = '#606060'
  chCtx.fillRect(0, 0, size, size)

  // Grid of recessed painted wood geometric star coffers (4×4 surrounding central dome rosette)
  const cGrid = 4
  const cCell = size / cGrid
  for (let gy = 0; gy < cGrid; gy++) {
    for (let gx = 0; gx < cGrid; gx++) {
      const x0 = gx * cCell
      const y0 = gy * cCell
      const pad = cCell * 0.1
      // Raised cedarwood beam border
      chCtx.strokeStyle = '#f0f0f0'
      chCtx.lineWidth = cCell * 0.12
      chCtx.strokeRect(x0, y0, cCell, cCell)

      ccCtx.fillStyle = (gx + gy) % 2 === 0 ? '#1b2f59' : '#1b5f6c'
      ccCtx.fillRect(x0 + pad, y0 + pad, cCell - pad * 2, cCell - pad * 2)

      ccCtx.strokeStyle = '#b99349'
      ccCtx.lineWidth = Math.max(2, size * 0.004)
      ccCtx.strokeRect(x0 + pad, y0 + pad, cCell - pad * 2, cCell - pad * 2)

      // 8-point gilded wood star inside each coffer
      const mcx = x0 + cCell * 0.5
      const mcy = y0 + cCell * 0.5
      const sr = cCell * 0.32
      ccCtx.beginPath()
      chCtx.beginPath()
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        const r = i % 2 === 0 ? sr : sr * 0.5
        const px = mcx + Math.cos(a) * r
        const py = mcy + Math.sin(a) * r
        if (i === 0) {
          ccCtx.moveTo(px, py)
          chCtx.moveTo(px, py)
        } else {
          ccCtx.lineTo(px, py)
          chCtx.lineTo(px, py)
        }
      }
      ccCtx.closePath()
      chCtx.closePath()
      ccCtx.fillStyle = '#5a2626'
      ccCtx.fill()
      ccCtx.strokeStyle = '#c8a052'
      ccCtx.lineWidth = Math.max(1.5, size * 0.003)
      ccCtx.stroke()
      chCtx.fillStyle = '#d8d8d8'
      chCtx.fill()
    }
  }

  // Grand central Karbandi 12-point octagonal starburst medallion right above the lamp!
  const mid = size * 0.5
  const medR = size * 0.28
  ccCtx.beginPath()
  ccCtx.arc(mid, mid, medR, 0, Math.PI * 2)
  ccCtx.fillStyle = '#241812'
  ccCtx.fill()
  ccCtx.strokeStyle = '#c8a052'
  ccCtx.lineWidth = size * 0.012
  ccCtx.stroke()

  chCtx.beginPath()
  chCtx.arc(mid, mid, medR, 0, Math.PI * 2)
  chCtx.fillStyle = '#b8b8b8'
  chCtx.fill()

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const aNext = ((i + 1) / 24) * Math.PI * 2
    ccCtx.beginPath()
    ccCtx.moveTo(mid, mid)
    ccCtx.lineTo(mid + Math.cos(a) * medR * 0.92, mid + Math.sin(a) * medR * 0.92)
    ccCtx.lineTo(mid + Math.cos(aNext) * medR * 0.92, mid + Math.sin(aNext) * medR * 0.92)
    ccCtx.closePath()
    ccCtx.fillStyle = i % 3 === 0 ? '#1e3a74' : i % 3 === 1 ? '#1e7482' : '#782d2d'
    ccCtx.fill()
    ccCtx.strokeStyle = '#caa252'
    ccCtx.lineWidth = Math.max(1.2, size * 0.0025)
    ccCtx.stroke()
  }

  ccCtx.beginPath()
  ccCtx.arc(mid, mid, medR * 0.24, 0, Math.PI * 2)
  ccCtx.fillStyle = '#c49a48'
  ccCtx.fill()

  // =========================================================================
  // 3. SIDE & REAR SAFAVID CARVED IVORY STUCCO WALLS (repeating blind arches + girih)
  // =========================================================================
  const sColor = document.createElement('canvas')
  const sRough = document.createElement('canvas')
  const sHeight = document.createElement('canvas')
  for (const c of [sColor, sRough, sHeight]) {
    c.width = size
    c.height = Math.round(size * 0.5)
  }
  const scCtx = sColor.getContext('2d')!
  const srCtx = sRough.getContext('2d')!
  const shCtx = sHeight.getContext('2d')!
  const sw = sColor.width
  const sh = sColor.height

  const scImg = scCtx.createImageData(sw, sh)
  const srImg = srCtx.createImageData(sw, sh)
  const shImg = shCtx.createImageData(sw, sh)
  for (let y = 0; y < sh; y++) {
    const v = y / sh
    for (let x = 0; x < sw; x++) {
      const u = x / sw
      const pl = periodicFbm2D(u, v, 8, 4, 4, 881)
      const s = 0.88 + pl * 0.14
      const i = (y * sw + x) * 4
      scImg.data[i] = Math.round(206 * s)
      scImg.data[i + 1] = Math.round(196 * s)
      scImg.data[i + 2] = Math.round(174 * s)
      scImg.data[i + 3] = 255
      const rv = Math.round(216 + (0.5 - pl) * 24)
      srImg.data[i] = rv
      srImg.data[i + 1] = rv
      srImg.data[i + 2] = rv
      srImg.data[i + 3] = 255
      const hv = Math.round(122 + (pl - 0.5) * 26)
      shImg.data[i] = hv
      shImg.data[i + 1] = hv
      shImg.data[i + 2] = hv
      shImg.data[i + 3] = 255
    }
  }
  scCtx.putImageData(scImg, 0, 0)
  srCtx.putImageData(srImg, 0, 0)
  shCtx.putImageData(shImg, 0, 0)

  // Three blind pointed Persian stucco arcades along each side/rear wall
  const bays = 3
  const bayW = sw / bays
  for (let b = 0; b < bays; b++) {
    const bx = b * bayW
    const bcx = bx + bayW * 0.5
    const padX = bayW * 0.14
    const topY = sh * 0.16
    const botY = sh * 0.94

    // Outer rectangular turquoise/ivory frame
    scCtx.strokeStyle = '#247b88'
    scCtx.lineWidth = Math.max(2, sw * 0.005)
    scCtx.strokeRect(bx + padX * 0.7, topY, bayW - padX * 1.4, botY - topY)

    shCtx.strokeStyle = '#ececec'
    shCtx.lineWidth = Math.max(2, sw * 0.006)
    shCtx.strokeRect(bx + padX * 0.7, topY, bayW - padX * 1.4, botY - topY)

    // Pointed arch outline inside each bay
    const traceArch = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath()
      ctx.moveTo(bx + padX * 1.15, botY)
      ctx.lineTo(bx + padX * 1.15, sh * 0.52)
      ctx.quadraticCurveTo(bx + padX * 1.15, sh * 0.28, bcx, sh * 0.22)
      ctx.quadraticCurveTo(bx + bayW - padX * 1.15, sh * 0.28, bx + bayW - padX * 1.15, sh * 0.52)
      ctx.lineTo(bx + bayW - padX * 1.15, botY)
      ctx.closePath()
    }
    traceArch(scCtx)
    scCtx.fillStyle = 'rgba(182, 169, 144, 0.35)'
    scCtx.fill()
    scCtx.strokeStyle = '#1f3a74'
    scCtx.lineWidth = Math.max(2, sw * 0.0045)
    scCtx.stroke()

    traceArch(shCtx)
    shCtx.fillStyle = '#929292'
    shCtx.fill()
    shCtx.strokeStyle = '#f2f2f2'
    shCtx.lineWidth = Math.max(2, sw * 0.0055)
    shCtx.stroke()

    // Small Shamseh rosette inside each side bay
    scCtx.beginPath()
    scCtx.arc(bcx, sh * 0.44, bayW * 0.11, 0, Math.PI * 2)
    scCtx.fillStyle = '#c2923c'
    scCtx.fill()
    scCtx.strokeStyle = '#e6dcc3'
    scCtx.lineWidth = Math.max(1.5, sw * 0.003)
    scCtx.stroke()

    scCtx.beginPath()
    scCtx.arc(bcx, sh * 0.44, bayW * 0.055, 0, Math.PI * 2)
    scCtx.fillStyle = '#1f3a74'
    scCtx.fill()

    shCtx.beginPath()
    shCtx.arc(bcx, sh * 0.44, bayW * 0.11, 0, Math.PI * 2)
    shCtx.fillStyle = '#e8e8e8'
    shCtx.fill()
  }

  const floorColorMap = createCanvasTexture(fColor, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const floorRoughnessMap = createCanvasTexture(fRough, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const floorNormalMap = heightCanvasToNormalTexture(fHeight, 1.5, false, false)

  const ceilingColorMap = createCanvasTexture(cColor, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const ceilingRoughnessMap = createCanvasTexture(cRough, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const ceilingNormalMap = heightCanvasToNormalTexture(cHeight, 2.0, false, false)

  const sideWallColorMap = createCanvasTexture(sColor, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const sideWallRoughnessMap = createCanvasTexture(sRough, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const sideWallNormalMap = heightCanvasToNormalTexture(sHeight, 1.8, false, false)

  return {
    floorColorMap,
    floorRoughnessMap,
    floorNormalMap,
    ceilingColorMap,
    ceilingRoughnessMap,
    ceilingNormalMap,
    sideWallColorMap,
    sideWallNormalMap,
    sideWallRoughnessMap,
    dispose: () => {
      floorColorMap.dispose()
      floorRoughnessMap.dispose()
      floorNormalMap.dispose()
      ceilingColorMap.dispose()
      ceilingRoughnessMap.dispose()
      ceilingNormalMap.dispose()
      sideWallColorMap.dispose()
      sideWallNormalMap.dispose()
      sideWallRoughnessMap.dispose()
    },
  }
}
