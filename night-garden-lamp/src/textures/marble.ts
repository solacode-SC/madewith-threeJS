import * as THREE from 'three'
import { createCanvasTexture, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface MarbleTextureBundle {
  colorMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  normalMap: THREE.DataTexture
  dispose: () => void
}

/**
 * Generates deep Verde Antico / Connemara green marble (#1F3B34) with pale calcite veins.
 */
export function generateMarbleTextures(size: number): MarbleTextureBundle {
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = size
  colorCanvas.height = size
  const cCtx = colorCanvas.getContext('2d')!

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')!

  const heightCanvas = document.createElement('canvas')
  heightCanvas.width = size
  heightCanvas.height = size
  const hCtx = heightCanvas.getContext('2d')!

  const cImg = cCtx.createImageData(size, size)
  const rImg = rCtx.createImageData(size, size)
  const hImg = hCtx.createImageData(size, size)
  const cData = cImg.data
  const rData = rImg.data
  const hData = hImg.data

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const warpX = periodicFbm2D(u, v, 4, 4, 4, 301)
      const warpY = periodicFbm2D(u, v, 4, 4, 4, 619)
      const cloud = periodicFbm2D(u + warpX * 0.25, v + warpY * 0.25, 5, 5, 4, 733)

      // Sharp ridged domain-warped calcite veins
      const veinField1 = Math.sin((u * 3.0 + v * 2.0 + warpX * 2.4 + warpY * 1.4) * Math.PI * 2)
      const vein1 = Math.pow(1 - Math.abs(veinField1), 16)

      const veinField2 = Math.sin((u * 5.0 - v * 4.0 + warpY * 2.8) * Math.PI * 2)
      const vein2 = Math.pow(1 - Math.abs(veinField2), 22) * 0.65

      const microGrain = periodicFbm2D(u, v, 24, 24, 2, 887)

      // Base deep green marble (#1F3B34 -> 31, 59, 52) modulated by dark serpentinite & lighter jade
      let r = 16 + cloud * 28 + microGrain * 8
      let g = 36 + cloud * 42 + microGrain * 10
      let b = 32 + cloud * 34 + microGrain * 9

      const veinAmt = Math.min(1, vein1 * 0.85 + vein2)
      // Pale celadon-ivory veins
      r = r * (1 - veinAmt) + 206 * veinAmt
      g = g * (1 - veinAmt) + 220 * veinAmt
      b = b * (1 - veinAmt) + 210 * veinAmt

      const idx = (y * size + x) * 4
      cData[idx] = Math.min(255, Math.max(0, Math.round(r)))
      cData[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      cData[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      cData[idx + 3] = 255

      // Polished stone roughness ~0.15 (38/255), slightly rougher along mineral veins
      const rough = Math.round(34 + veinAmt * 32 + microGrain * 10)
      rData[idx] = rough
      rData[idx + 1] = rough
      rData[idx + 2] = rough
      rData[idx + 3] = 255

      const hVal = Math.round(128 - veinAmt * 22 + microGrain * 12)
      hData[idx] = hVal
      hData[idx + 1] = hVal
      hData[idx + 2] = hVal
      hData[idx + 3] = 255
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)
  hCtx.putImageData(hImg, 0, 0)

  const colorMap = createCanvasTexture(colorCanvas, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const roughnessMap = createCanvasTexture(roughCanvas, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const normalMap = heightCanvasToNormalTexture(heightCanvas, 0.8, true, true)

  return {
    colorMap,
    roughnessMap,
    normalMap,
    dispose: () => {
      colorMap.dispose()
      roughnessMap.dispose()
      normalMap.dispose()
    },
  }
}
