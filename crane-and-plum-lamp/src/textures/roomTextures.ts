import * as THREE from 'three'
import { createCanvasTexture, createRng, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface RoomTextureSuite {
  floorColorMap: THREE.CanvasTexture
  floorRoughnessMap: THREE.CanvasTexture
  floorNormalMap: THREE.DataTexture
  rugColorMap: THREE.CanvasTexture
  rugRoughnessMap: THREE.CanvasTexture
  rugNormalMap: THREE.DataTexture
  plasterColorMap: THREE.CanvasTexture
  plasterNormalMap: THREE.DataTexture
  dadoColorMap: THREE.CanvasTexture
  dadoNormalMap: THREE.DataTexture
  dispose: () => void
}

/**
 * Generates procedural room surfaces:
 * - Dark timber floor planks with varied grain & satin reflections
 * - Woven Chinese wool rug with cloud-scroll (xiangyun) border
 * - Warm mineral plaster walls + carved rosewood dado panelling
 */
export function generateRoomTextures(size: number): RoomTextureSuite {
  const rng = createRng(172911)

  // =========================================================================
  // 1. DARK TIMBER FLOOR PLANKS (varied grain per plank, subtle satin reflection)
  // =========================================================================
  const fC = document.createElement('canvas')
  const fR = document.createElement('canvas')
  const fH = document.createElement('canvas')
  for (const c of [fC, fR, fH]) {
    c.width = size
    c.height = size
  }
  const fc = fC.getContext('2d')!
  const fr = fR.getContext('2d')!
  const fh = fH.getContext('2d')!
  const fCi = fc.createImageData(size, size)
  const fRi = fr.createImageData(size, size)
  const fHi = fh.createImageData(size, size)

  const plankRows = 12
  const plankTones = Array.from({ length: plankRows * 3 }, () => 0.78 + rng() * 0.34)
  const plankOffsets = Array.from({ length: plankRows }, () => rng())

  for (let y = 0; y < size; y++) {
    const v = y / size
    const row = Math.min(plankRows - 1, Math.floor(v * plankRows))
    const rowLocalY = (v * plankRows) % 1
    const isHSeam = rowLocalY < 0.028 || rowLocalY > 0.972

    for (let x = 0; x < size; x++) {
      const u = x / size
      const staggeredU = (u + plankOffsets[row]) % 1
      const col = Math.floor(staggeredU * 2)
      const colLocalX = (staggeredU * 2) % 1
      const isVSeam = colLocalX < 0.008 || colLocalX > 0.992
      const isSeam = isHSeam || isVSeam

      const plankId = row * 3 + col
      const tone = plankTones[plankId]
      const warp = periodicFbm2D(u + plankId * 0.13, v, 3, 8, 3, 211 + plankId * 7)
      const rings = Math.sin((rowLocalY * 8 + warp * 2.8) * Math.PI * 2) * 0.5 + 0.5
      const shade = isSeam ? 0.25 : tone * (0.68 + rings * 0.36)

      const idx = (y * size + x) * 4
      // Rich dark smoked walnut/teak floor planks
      fCi.data[idx] = Math.round(64 * shade)
      fCi.data[idx + 1] = Math.round(42 * shade)
      fCi.data[idx + 2] = Math.round(29 * shade)
      fCi.data[idx + 3] = 255

      // Soft satin floor reflections (~0.32..0.44), matte inside plank seams
      const rv = isSeam ? 235 : Math.round((0.30 + (1 - rings) * 0.14) * 255)
      fRi.data[idx] = rv
      fRi.data[idx + 1] = rv
      fRi.data[idx + 2] = rv
      fRi.data[idx + 3] = 255

      const hv = isSeam ? 28 : Math.round(145 + (rings - 0.5) * 32)
      fHi.data[idx] = hv
      fHi.data[idx + 1] = hv
      fHi.data[idx + 2] = hv
      fHi.data[idx + 3] = 255
    }
  }
  fc.putImageData(fCi, 0, 0)
  fr.putImageData(fRi, 0, 0)
  fh.putImageData(fHi, 0, 0)

  // =========================================================================
  // 2. WOVEN CHINESE WOOL RUG WITH CLOUD-SCROLL (XIANGYUN) BORDER
  // =========================================================================
  const rC = document.createElement('canvas')
  const rR = document.createElement('canvas')
  const rH = document.createElement('canvas')
  for (const c of [rC, rR, rH]) {
    c.width = size
    c.height = size
  }
  const rc = rC.getContext('2d')!
  const rr = rR.getContext('2d')!
  const rh = rH.getContext('2d')!

  // Deep Peking-blue wool outer border -> ochre key-line -> warm parchment-taupe centre field
  rc.fillStyle = '#20314b'
  rc.fillRect(0, 0, size, size)
  rr.fillStyle = '#e8e8e8' // Matte woven wool (~0.91 roughness)
  rr.fillRect(0, 0, size, size)
  rh.fillStyle = '#909090'
  rh.fillRect(0, 0, size, size)

  const b = size * 0.135
  rc.strokeStyle = '#c49d56'
  rc.lineWidth = size * 0.008
  rc.strokeRect(b * 0.22, b * 0.22, size - b * 0.44, size - b * 0.44)

  // Cream-taupe inner wool field with soft celadon undertone
  rc.fillStyle = '#bfb39b'
  rc.fillRect(b, b, size - b * 2, size - b * 2)
  rc.strokeStyle = '#253c5d'
  rc.lineWidth = size * 0.012
  rc.strokeRect(b, b, size - b * 2, size - b * 2)

  // Classic Chinese Cloud-Scroll (Xiangyun) repeating border motif around all 4 sides
  const drawBorderCloud = (cx: number, cy: number, rad: number, rot: number) => {
    rc.save()
    rc.translate(cx, cy)
    rc.rotate(rot)
    rc.strokeStyle = '#dfd2b4'
    rc.fillStyle = 'rgba(196, 157, 86, 0.35)'
    rc.lineWidth = Math.max(1.5, size * 0.0045)
    rc.beginPath()
    rc.arc(0, 0, rad * 0.44, Math.PI * 0.85, Math.PI * 2.15)
    rc.arc(rad * 0.46, 0.06 * rad, rad * 0.32, Math.PI * 1.1, Math.PI * 2.35)
    rc.arc(-rad * 0.46, 0.06 * rad, rad * 0.32, Math.PI * 0.65, Math.PI * 1.9)
    rc.fill()
    rc.stroke()
    rc.restore()
  }

  const cloudsPerSide = 8
  for (let i = 0; i < cloudsPerSide; i++) {
    const f = (i + 0.5) / cloudsPerSide
    const pos = b + f * (size - b * 2)
    drawBorderCloud(pos, b * 0.58, b * 0.32, 0)
    drawBorderCloud(pos, size - b * 0.58, b * 0.32, Math.PI)
    drawBorderCloud(b * 0.58, pos, b * 0.32, -Math.PI / 2)
    drawBorderCloud(size - b * 0.58, pos, b * 0.32, Math.PI / 2)
  }

  // Subtle central roundel medallion & 4 cloud corner frets in Peking blue & muted cinnabar
  const mid = size * 0.5
  rc.strokeStyle = '#253c5d'
  rc.lineWidth = size * 0.007
  rc.beginPath()
  rc.arc(mid, mid, size * 0.16, 0, Math.PI * 2)
  rc.stroke()
  rc.beginPath()
  rc.arc(mid, mid, size * 0.12, 0, Math.PI * 2)
  rc.fillStyle = 'rgba(37, 60, 93, 0.16)'
  rc.fill()
  rc.stroke()

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    drawBorderCloud(mid + Math.cos(a) * size * 0.11, mid + Math.sin(a) * size * 0.11, size * 0.032, a + Math.PI / 2)
  }

  // Woven wool pile knot micro-texture
  const rImg = rc.getImageData(0, 0, size, size)
  const rhImg = rh.getImageData(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    const rowK = Math.sin(y * 1.45) * 7
    for (let x = 0; x < size; x++) {
      const k = Math.sin(x * 1.65) * 6 + rowK
      const i = (y * size + x) * 4
      rImg.data[i] = Math.min(255, Math.max(0, rImg.data[i] + k))
      rImg.data[i + 1] = Math.min(255, Math.max(0, rImg.data[i + 1] + k))
      rImg.data[i + 2] = Math.min(255, Math.max(0, rImg.data[i + 2] + k))
      const hv = Math.min(255, Math.max(0, 128 + k * 4))
      rhImg.data[i] = hv
      rhImg.data[i + 1] = hv
      rhImg.data[i + 2] = hv
    }
  }
  rc.putImageData(rImg, 0, 0)
  rh.putImageData(rhImg, 0, 0)

  // =========================================================================
  // 3. WARM MINERAL PLASTER WALL & CARVED ROSEWOOD DADO PANEL
  // =========================================================================
  const pSize = Math.round(size * 0.5)
  const pC = document.createElement('canvas')
  const pH = document.createElement('canvas')
  pC.width = pSize
  pC.height = pSize
  pH.width = pSize
  pH.height = pSize
  const pc = pC.getContext('2d')!
  const ph = pH.getContext('2d')!
  const pCi = pc.createImageData(pSize, pSize)
  const pHi = ph.createImageData(pSize, pSize)
  for (let y = 0; y < pSize; y++) {
    const v = y / pSize
    for (let x = 0; x < pSize; x++) {
      const u = x / pSize
      const lime = periodicFbm2D(u, v, 5, 5, 4, 389)
      const grain = periodicFbm2D(u, v, 28, 28, 2, 719)
      const s = 0.88 + lime * 0.15 + (grain - 0.5) * 0.05
      const i = (y * pSize + x) * 4
      // Warm mineral lime plaster (muted creamy oat-stone)
      pCi.data[i] = Math.round(196 * s)
      pCi.data[i + 1] = Math.round(186 * s)
      pCi.data[i + 2] = Math.round(168 * s)
      pCi.data[i + 3] = 255
      const hv = Math.round(128 + (lime - 0.5) * 36 + (grain - 0.5) * 32)
      pHi.data[i] = hv
      pHi.data[i + 1] = hv
      pHi.data[i + 2] = hv
      pHi.data[i + 3] = 255
    }
  }
  pc.putImageData(pCi, 0, 0)
  ph.putImageData(pHi, 0, 0)

  // Carved Rosewood Dado Wainscoting Panels (512 × 256)
  const dC = document.createElement('canvas')
  const dH = document.createElement('canvas')
  dC.width = 512
  dC.height = 256
  dH.width = 512
  dH.height = 256
  const dc = dC.getContext('2d')!
  const dh = dH.getContext('2d')!
  dc.fillStyle = '#381b15'
  dc.fillRect(0, 0, 512, 256)
  dh.fillStyle = '#808080'
  dh.fillRect(0, 0, 512, 256)

  // Two recessed Ming-style rosewood frames per repeat with corner fret brackets
  for (let p = 0; p < 2; p++) {
    const px = p * 256 + 18
    const py = 24
    const pw = 220
    const phh = 208
    dc.fillStyle = '#2d1410'
    dc.fillRect(px, py, pw, phh)
    dc.strokeStyle = '#572d22'
    dc.lineWidth = 8
    dc.strokeRect(px, py, pw, phh)
    dc.strokeStyle = '#683929'
    dc.lineWidth = 2.5
    dc.strokeRect(px + 14, py + 14, pw - 28, phh - 28)

    dh.fillStyle = '#505050'
    dh.fillRect(px, py, pw, phh)
    dh.strokeStyle = '#e2e2e2'
    dh.lineWidth = 9
    dh.strokeRect(px, py, pw, phh)
    dh.strokeStyle = '#c8c8c8'
    dh.lineWidth = 3
    dh.strokeRect(px + 14, py + 14, pw - 28, phh - 28)
  }

  const floorColorMap = createCanvasTexture(fC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  floorColorMap.repeat.set(2, 2)
  const floorRoughnessMap = createCanvasTexture(fR, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  floorRoughnessMap.repeat.set(2, 2)
  const floorNormalMap = heightCanvasToNormalTexture(fH, 1.3, true, true)
  floorNormalMap.repeat.set(2, 2)

  const rugColorMap = createCanvasTexture(rC, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const rugRoughnessMap = createCanvasTexture(rR, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
  const rugNormalMap = heightCanvasToNormalTexture(rH, 1.1, false, false)

  const plasterColorMap = createCanvasTexture(pC, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  plasterColorMap.repeat.set(3, 2)
  const plasterNormalMap = heightCanvasToNormalTexture(pH, 0.75, true, true)
  plasterNormalMap.repeat.set(3, 2)

  const dadoColorMap = createCanvasTexture(dC, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  dadoColorMap.repeat.set(3, 1)
  const dadoNormalMap = heightCanvasToNormalTexture(dH, 2.0, true, false)
  dadoNormalMap.repeat.set(3, 1)

  const all = [
    floorColorMap,
    floorRoughnessMap,
    floorNormalMap,
    rugColorMap,
    rugRoughnessMap,
    rugNormalMap,
    plasterColorMap,
    plasterNormalMap,
    dadoColorMap,
    dadoNormalMap,
  ]

  return {
    floorColorMap,
    floorRoughnessMap,
    floorNormalMap,
    rugColorMap,
    rugRoughnessMap,
    rugNormalMap,
    plasterColorMap,
    plasterNormalMap,
    dadoColorMap,
    dadoNormalMap,
    dispose: () => {
      for (const t of all) t.dispose()
    },
  }
}
