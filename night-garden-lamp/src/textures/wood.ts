import * as THREE from 'three'
import { createCanvasTexture, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface RoomTextureBundle {
  woodColorMap: THREE.CanvasTexture
  woodRoughnessMap: THREE.CanvasTexture
  woodNormalMap: THREE.DataTexture
  wallColorMap: THREE.CanvasTexture
  wallNormalMap: THREE.DataTexture
  dispose: () => void
}

/**
 * Generates antique dark American walnut table wood grain and a subtle blue-grey matte plaster wall.
 */
export function generateWoodAndWallTextures(size: number): RoomTextureBundle {
  // --- 1. WALNUT TABLE ---
  const wColor = document.createElement('canvas')
  wColor.width = size
  wColor.height = size
  const wcCtx = wColor.getContext('2d')!

  const wRough = document.createElement('canvas')
  wRough.width = size
  wRough.height = size
  const wrCtx = wRough.getContext('2d')!

  const wHeight = document.createElement('canvas')
  wHeight.width = size
  wHeight.height = size
  const whCtx = wHeight.getContext('2d')!

  const wcImg = wcCtx.createImageData(size, size)
  const wrImg = wrCtx.createImageData(size, size)
  const whImg = whCtx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const warp = periodicFbm2D(u, v, 3, 2, 4, 211)
      const pores = periodicFbm2D(u, v, 42, 8, 2, 541)

      // Flowing walnut annual rings elongated along X
      const ringCoord = (v * 10.5 + warp * 2.6 + Math.sin(u * Math.PI * 2) * 0.25) * Math.PI * 2
      const ring = Math.sin(ringCoord) * 0.5 + 0.5
      const sharpRing = Math.pow(ring, 1.7)

      const poreDip = pores < 0.24 ? (0.24 - pores) * 2.2 : 0
      const tone = 0.58 + sharpRing * 0.42 - poreDip * 0.28

      // Rich warm dark walnut brown
      const r = 74 * tone
      const g = 46 * tone
      const b = 30 * tone

      const idx = (y * size + x) * 4
      wcImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)))
      wcImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      wcImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      wcImg.data[idx + 3] = 255

      // Hand-rubbed oil finish roughness ~0.34..0.52 (slightly matte in wood pores)
      const rough = Math.min(255, Math.max(0, Math.round((0.34 + (1 - sharpRing) * 0.1 + poreDip * 0.25) * 255)))
      wrImg.data[idx] = rough
      wrImg.data[idx + 1] = rough
      wrImg.data[idx + 2] = rough
      wrImg.data[idx + 3] = 255

      const hv = Math.min(255, Math.max(0, Math.round(138 - poreDip * 65 + (sharpRing - 0.5) * 18)))
      whImg.data[idx] = hv
      whImg.data[idx + 1] = hv
      whImg.data[idx + 2] = hv
      whImg.data[idx + 3] = 255
    }
  }

  wcCtx.putImageData(wcImg, 0, 0)
  wrCtx.putImageData(wrImg, 0, 0)
  whCtx.putImageData(whImg, 0, 0)

  // --- 2. DIM BLUE-GREY PLASTER WALL ---
  const wallSize = Math.round(size * 0.5)
  const wallColor = document.createElement('canvas')
  wallColor.width = wallSize
  wallColor.height = wallSize
  const plCtx = wallColor.getContext('2d')!

  const wallHeight = document.createElement('canvas')
  wallHeight.width = wallSize
  wallHeight.height = wallSize
  const phCtx = wallHeight.getContext('2d')!

  const plImg = plCtx.createImageData(wallSize, wallSize)
  const phImg = phCtx.createImageData(wallSize, wallSize)

  for (let y = 0; y < wallSize; y++) {
    const v = y / wallSize
    for (let x = 0; x < wallSize; x++) {
      const u = x / wallSize
      const lime = periodicFbm2D(u, v, 4, 4, 4, 709)
      const grain = periodicFbm2D(u, v, 28, 28, 2, 811)
      const s = 0.88 + lime * 0.18 + (grain - 0.5) * 0.06
      // Muted slate blue-grey interior wall
      const idx = (y * wallSize + x) * 4
      plImg.data[idx] = Math.round(46 * s)
      plImg.data[idx + 1] = Math.round(54 * s)
      plImg.data[idx + 2] = Math.round(68 * s)
      plImg.data[idx + 3] = 255

      const hv = Math.round(128 + (grain - 0.5) * 48 + (lime - 0.5) * 28)
      phImg.data[idx] = hv
      phImg.data[idx + 1] = hv
      phImg.data[idx + 2] = hv
      phImg.data[idx + 3] = 255
    }
  }

  plCtx.putImageData(plImg, 0, 0)
  phCtx.putImageData(phImg, 0, 0)

  const woodColorMap = createCanvasTexture(wColor, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  woodColorMap.repeat.set(2, 2)
  const woodRoughnessMap = createCanvasTexture(wRough, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  woodRoughnessMap.repeat.set(2, 2)
  const woodNormalMap = heightCanvasToNormalTexture(wHeight, 1.0, true, true)
  woodNormalMap.repeat.set(2, 2)

  const wallColorMap = createCanvasTexture(wallColor, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  wallColorMap.repeat.set(2, 2)
  const wallNormalMap = heightCanvasToNormalTexture(wallHeight, 0.55, true, true)
  wallNormalMap.repeat.set(2, 2)

  return {
    woodColorMap,
    woodRoughnessMap,
    woodNormalMap,
    wallColorMap,
    wallNormalMap,
    dispose: () => {
      woodColorMap.dispose()
      woodRoughnessMap.dispose()
      woodNormalMap.dispose()
      wallColorMap.dispose()
      wallNormalMap.dispose()
    },
  }
}
