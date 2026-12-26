import * as THREE from 'three'
import { createCanvasTexture, heightCanvasToNormalTexture, periodicFbm2D } from './random'

export interface PatinaTextureBundle {
  bronzeColorMap: THREE.CanvasTexture
  bronzeRoughnessMap: THREE.CanvasTexture
  bronzeNormalMap: THREE.DataTexture
  braidColorMap: THREE.CanvasTexture
  braidRoughnessMap: THREE.CanvasTexture
  braidNormalMap: THREE.DataTexture
  dispose: () => void
}

/**
 * Generates:
 * 1. Aged verdigris bronze (#4F6B5C in recesses over warm antique brown #5A4630)
 * 2. Woven antique silver braid (repeating herringbone weave normal + darkened tarnish crevices)
 */
export function generatePatinaAndBraidTextures(size: number): PatinaTextureBundle {
  // --- 1. VERDIGRIS BRONZE ---
  const bColor = document.createElement('canvas')
  bColor.width = size
  bColor.height = size
  const bcCtx = bColor.getContext('2d')!

  const bRough = document.createElement('canvas')
  bRough.width = size
  bRough.height = size
  const brCtx = bRough.getContext('2d')!

  const bHeight = document.createElement('canvas')
  bHeight.width = size
  bHeight.height = size
  const bhCtx = bHeight.getContext('2d')!

  const bcImg = bcCtx.createImageData(size, size)
  const brImg = brCtx.createImageData(size, size)
  const bhImg = bhCtx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const nMacro = periodicFbm2D(u, v, 6, 8, 4, 151)
      const nMicro = periodicFbm2D(u, v, 24, 24, 3, 419)
      const turnLines = Math.sin(v * Math.PI * 2 * 96) * 0.04

      // Verdigris (#4F6B5C -> 79,107,92) settles in recesses (low nMacro) & subtle horizontal turned bands
      const bandRecess = Math.pow(Math.sin(v * Math.PI * 2 * 6) * 0.5 + 0.5, 3) * 0.35
      const patinaMask = Math.min(1, Math.max(0, (0.52 - nMacro) * 2.2 + bandRecess + (nMicro - 0.5) * 0.35))

      // Warm brown bronze (#5A4630 -> 90, 70, 48) with bright burnished bronze highlights
      const burnish = 0.85 + nMicro * 0.3 + turnLines
      const br = 90 * burnish
      const bg = 70 * burnish
      const bb = 48 * burnish

      const r = br * (1 - patinaMask) + 79 * patinaMask
      const g = bg * (1 - patinaMask) + 107 * patinaMask
      const b = bb * (1 - patinaMask) + 92 * patinaMask

      const idx = (y * size + x) * 4
      bcImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)))
      bcImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)))
      bcImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)))
      bcImg.data[idx + 3] = 255

      // Bronze ~0.42 roughness, powdery verdigris recesses rougher (~0.76)
      const rough = Math.min(255, Math.max(0, Math.round((0.40 + patinaMask * 0.36 + (nMicro - 0.5) * 0.08) * 255)))
      brImg.data[idx] = rough
      brImg.data[idx + 1] = rough
      brImg.data[idx + 2] = rough
      brImg.data[idx + 3] = 255

      const hVal = Math.min(255, Math.max(0, Math.round(128 + (nMicro - 0.5) * 60 + turnLines * 180 - patinaMask * 18)))
      bhImg.data[idx] = hVal
      bhImg.data[idx + 1] = hVal
      bhImg.data[idx + 2] = hVal
      bhImg.data[idx + 3] = 255
    }
  }

  bcCtx.putImageData(bcImg, 0, 0)
  brCtx.putImageData(brImg, 0, 0)
  bhCtx.putImageData(bhImg, 0, 0)

  // --- 2. WOVEN ANTIQUE SILVER BRAID ---
  const braidW = Math.round(size * 0.5)
  const braidH = Math.round(size * 0.25)

  const sColor = document.createElement('canvas')
  sColor.width = braidW
  sColor.height = braidH
  const scCtx = sColor.getContext('2d')!

  const sRough = document.createElement('canvas')
  sRough.width = braidW
  sRough.height = braidH
  const srCtx = sRough.getContext('2d')!

  const sHeight = document.createElement('canvas')
  sHeight.width = braidW
  sHeight.height = braidH
  const shCtx = sHeight.getContext('2d')!

  const scImg = scCtx.createImageData(braidW, braidH)
  const srImg = srCtx.createImageData(braidW, braidH)
  const shImg = shCtx.createImageData(braidW, braidH)

  for (let y = 0; y < braidH; y++) {
    const v = y / braidH
    const edgeDist = Math.abs(v - 0.5) * 2 // 0 center, 1 edge
    for (let x = 0; x < braidW; x++) {
      const u = x / braidW
      // Herringbone woven metallic gimp braid with corded top/bottom borders
      const chevronDir = v < 0.5 ? 1 : -1
      const plait = Math.sin((u * 12 + chevronDir * v * 4) * Math.PI * 2) * 0.5 + 0.5
      const cross = Math.sin((u * 24 - chevronDir * v * 6) * Math.PI * 2) * 0.5 + 0.5
      const borderCord = edgeDist > 0.78 ? Math.sin(u * 28 * Math.PI * 2) * 0.5 + 0.5 : 0

      const weaveH = edgeDist > 0.78 ? 0.55 + borderCord * 0.45 : plait * 0.65 + cross * 0.35
      // Darkened antique silver tarnish deep inside braid crevices
      const silver = 72 + weaveH * 158
      const warmTint = 1.0 - (1 - weaveH) * 0.08

      const idx = (y * braidW + x) * 4
      scImg.data[idx] = Math.min(255, Math.round(silver * warmTint))
      scImg.data[idx + 1] = Math.min(255, Math.round(silver * 0.98 * warmTint))
      scImg.data[idx + 2] = Math.min(255, Math.round(silver * 0.93 * warmTint))
      scImg.data[idx + 3] = 255

      // Specular silver highlights (~0.28) vs tarnished crevices (~0.62)
      const rough = Math.round((0.62 - weaveH * 0.34) * 255)
      srImg.data[idx] = rough
      srImg.data[idx + 1] = rough
      srImg.data[idx + 2] = rough
      srImg.data[idx + 3] = 255

      const hv = Math.round(weaveH * 255)
      shImg.data[idx] = hv
      shImg.data[idx + 1] = hv
      shImg.data[idx + 2] = hv
      shImg.data[idx + 3] = 255
    }
  }

  scCtx.putImageData(scImg, 0, 0)
  srCtx.putImageData(srImg, 0, 0)
  shCtx.putImageData(shImg, 0, 0)

  const bronzeColorMap = createCanvasTexture(bColor, true, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const bronzeRoughnessMap = createCanvasTexture(bRough, false, THREE.RepeatWrapping, THREE.RepeatWrapping)
  const bronzeNormalMap = heightCanvasToNormalTexture(bHeight, 1.5, true, true)

  const braidColorMap = createCanvasTexture(sColor, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const braidRoughnessMap = createCanvasTexture(sRough, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const braidNormalMap = heightCanvasToNormalTexture(sHeight, 2.5, true, false)

  return {
    bronzeColorMap,
    bronzeRoughnessMap,
    bronzeNormalMap,
    braidColorMap,
    braidRoughnessMap,
    braidNormalMap,
    dispose: () => {
      bronzeColorMap.dispose()
      bronzeRoughnessMap.dispose()
      bronzeNormalMap.dispose()
      braidColorMap.dispose()
      braidRoughnessMap.dispose()
      braidNormalMap.dispose()
    },
  }
}
