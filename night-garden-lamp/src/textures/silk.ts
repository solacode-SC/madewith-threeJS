import { createRng, periodicFbm2D } from './random'

export interface SilkBaseCanvases {
  colorCanvas: HTMLCanvasElement
  heightCanvas: HTMLCanvasElement
  roughnessCanvas: HTMLCanvasElement
  thicknessCanvas: HTMLCanvasElement
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Generates the base hand-dyed silk dome canvases:
 * - Vertical dye gradient: apricot (#E8A36A) at hem (v=0, bottom) -> plum (#6B3A63) -> indigo (#1E2A5A) at crown (v=1, top)
 * - Subtle organic dye mottling, fine warp & weft dupioni weave, faint antique age foxing
 * - Matching initial weave height, roughness (0.70 base), and backlit silk thickness map
 */
export function generateSilkBaseCanvases(size: number): SilkBaseCanvases {
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = size
  colorCanvas.height = size
  const colorCtx = colorCanvas.getContext('2d')!

  const heightCanvas = document.createElement('canvas')
  heightCanvas.width = size
  heightCanvas.height = size
  const heightCtx = heightCanvas.getContext('2d')!

  const roughnessCanvas = document.createElement('canvas')
  roughnessCanvas.width = size
  roughnessCanvas.height = size
  const roughCtx = roughnessCanvas.getContext('2d')!

  const thicknessCanvas = document.createElement('canvas')
  thicknessCanvas.width = size
  thicknessCanvas.height = size
  const thickCtx = thicknessCanvas.getContext('2d')!

  const cImg = colorCtx.createImageData(size, size)
  const hImg = heightCtx.createImageData(size, size)
  const rImg = roughCtx.createImageData(size, size)
  const tImg = thickCtx.createImageData(size, size)

  const cData = cImg.data
  const hData = hImg.data
  const rData = rImg.data
  const tData = tImg.data

  // Target palette stops (v = 0 hem -> 0.52 mid -> 1.0 crown)
  // Apricot #E8A36A = (232, 163, 106)
  // Plum    #6B3A63 = (107, 58, 99)
  // Indigo  #1E2A5A = (30, 42, 90)
  const warpFreq = size * 0.42 // Fine silk threads visible up close
  const weftFreq = size * 0.38

  // Precompute subtle horizontal dupioni silk slub variations per row
  const rng = createRng(189701)
  const slubRow = new Float32Array(size)
  for (let y = 0; y < size; y++) {
    slubRow[y] = rng() > 0.91 ? (rng() - 0.35) * 0.14 : (rng() - 0.5) * 0.03
  }

  for (let y = 0; y < size; y++) {
    // Canvas y=0 is top (crown, v=1), y=size-1 is bottom (hem, v=0)
    const v = 1 - y / (size - 1)
    const slub = slubRow[y]
    const weftWave = Math.sin((y / size) * Math.PI * 2 * weftFreq)

    for (let x = 0; x < size; x++) {
      const u = x / size
      const mottle = periodicFbm2D(u, v, 6, 4, 4, 412)
      const fineMottle = periodicFbm2D(u, v, 18, 12, 3, 991)

      // Smoothly modulate vertical gradient boundary with hand-dyed blotching
      const vDyed = Math.min(1, Math.max(0, v + (mottle - 0.5) * 0.14 + (fineMottle - 0.5) * 0.04))

      let r: number
      let g: number
      let b: number
      if (vDyed < 0.52) {
        const k = vDyed / 0.52
        const s = k * k * (3 - 2 * k)
        r = lerp(232, 107, s)
        g = lerp(163, 58, s)
        b = lerp(106, 99, s)
      } else {
        const k = (vDyed - 0.52) / 0.48
        const s = k * k * (3 - 2 * k)
        r = lerp(107, 30, s)
        g = lerp(58, 42, s)
        b = lerp(99, 90, s)
      }

      // Subtle warm dye wash variation + warp/weft woven micro-contrast
      const warpWave = Math.sin(u * Math.PI * 2 * warpFreq)
      const weaveCross = (warpWave * 0.5 + 0.5) * 0.5 + (weftWave * 0.5 + 0.5) * 0.5
      const weaveDetail = (weaveCross - 0.5) * 0.11 + slub * 0.55

      const shadeMult = 0.93 + mottle * 0.14 + weaveDetail
      r = Math.min(255, Math.max(0, r * shadeMult))
      g = Math.min(255, Math.max(0, g * shadeMult))
      b = Math.min(255, Math.max(0, b * shadeMult))

      // Subtle seam darkening along the 6 panel ribs (u = k/6)
      const ribDist = Math.abs(((u * 6 + 0.5) % 1) - 0.5)
      const ribShade = ribDist < 0.012 ? 0.72 + (ribDist / 0.012) * 0.28 : 1.0

      const idx = (y * size + x) * 4
      cData[idx] = Math.round(r * ribShade)
      cData[idx + 1] = Math.round(g * ribShade)
      cData[idx + 2] = Math.round(b * ribShade)
      cData[idx + 3] = 255

      // Weave height centered at 128 (so embroidery raises clearly above silk)
      const hVal = Math.min(255, Math.max(0, Math.round(128 + weaveDetail * 145)))
      hData[idx] = hVal
      hData[idx + 1] = hVal
      hData[idx + 2] = hVal
      hData[idx + 3] = 255

      // Base silk roughness ~0.70 (178/255) with subtle weave micro-roughness
      const roughVal = Math.min(255, Math.max(0, Math.round(178 + (0.5 - weaveCross) * 18)))
      rData[idx] = roughVal
      rData[idx + 1] = roughVal
      rData[idx + 2] = roughVal
      rData[idx + 3] = 255

      // Thickness map (translucency for glow):
      // White (~242) where silk is thin & bare, darker under hem/crown braids and 6 wire ribs!
      let trans = 0.94 - Math.abs(slub) * 0.65 - (1 - weaveCross) * 0.08
      // 6 dark structural wire ribs & corded seams at u = k/6
      const ribPin = Math.exp(-Math.pow(ribDist / 0.0085, 2))
      trans *= 1 - ribPin * 0.84
      // Grey/darker behind 12mm woven silver braid at hem (v < 0.065) and crown (v > 0.925)
      if (v < 0.065) {
        const edge = 1 - v / 0.065
        trans *= 1 - edge * 0.62
      } else if (v > 0.925) {
        const edge = (v - 0.925) / 0.075
        trans *= 1 - edge * 0.68
      }
      // Subtle translucent glow attenuation behind the 25mm openwork lace band near hem (0.04..0.16)
      const tByte = Math.min(255, Math.max(0, Math.round(trans * 255)))
      tData[idx] = tByte
      tData[idx + 1] = tByte
      tData[idx + 2] = tByte
      tData[idx + 3] = 255
    }
  }

  colorCtx.putImageData(cImg, 0, 0)
  heightCtx.putImageData(hImg, 0, 0)
  roughCtx.putImageData(rImg, 0, 0)
  thickCtx.putImageData(tImg, 0, 0)

  // Add faint authentic antique age foxing (warm sepia micro-specks near hem & upper crown)
  const foxCount = Math.round(size * 0.28)
  for (let i = 0; i < foxCount; i++) {
    const fx = rng() * size
    const fy = rng() < 0.65 ? size * (0.68 + rng() * 0.3) : size * rng() * 0.25
    const fr = (0.0012 + rng() * 0.0045) * size
    const alpha = 0.025 + rng() * 0.045
    const grad = colorCtx.createRadialGradient(fx, fy, 0, fx, fy, fr)
    grad.addColorStop(0, `rgba(116, 74, 42, ${alpha})`)
    grad.addColorStop(1, 'rgba(116, 74, 42, 0)')
    colorCtx.fillStyle = grad
    colorCtx.beginPath()
    colorCtx.arc(fx, fy, fr, 0, Math.PI * 2)
    colorCtx.fill()
  }

  return { colorCanvas, heightCanvas, roughnessCanvas, thicknessCanvas }
}
