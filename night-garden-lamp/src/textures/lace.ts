import * as THREE from 'three'
import { createCanvasTexture, heightCanvasToNormalTexture } from './random'

export interface LaceTextureBundle {
  colorMap: THREE.CanvasTexture
  alphaMap: THREE.CanvasTexture
  normalMap: THREE.DataTexture
  roughnessMap: THREE.CanvasTexture
  dispose: () => void
}

/**
 * Generates an original scrolling metallic filigree vine openwork lace texture
 * with a clean alpha cutout channel so warm bulb light pours directly through the mesh holes.
 */
export function generateLaceTextures(size: number): LaceTextureBundle {
  const width = size
  const height = Math.round(size * 0.25)

  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = width
  colorCanvas.height = height
  const cCtx = colorCanvas.getContext('2d')!

  const alphaCanvas = document.createElement('canvas')
  alphaCanvas.width = width
  alphaCanvas.height = height
  const aCtx = alphaCanvas.getContext('2d')!

  const heightCanvas = document.createElement('canvas')
  heightCanvas.width = width
  heightCanvas.height = height
  const hCtx = heightCanvas.getContext('2d')!

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = width
  roughCanvas.height = height
  const rCtx = roughCanvas.getContext('2d')!

  // Transparent openwork background (black in alphaMap = cut out)
  aCtx.fillStyle = '#000000'
  aCtx.fillRect(0, 0, width, height)
  hCtx.fillStyle = '#000000'
  hCtx.fillRect(0, 0, width, height)
  rCtx.fillStyle = '#707070'
  rCtx.fillRect(0, 0, width, height)

  // Aged antique silver metallic base tint with subtle tarnish gradients
  const bgGrad = cCtx.createLinearGradient(0, 0, 0, height)
  bgGrad.addColorStop(0, '#a8a293')
  bgGrad.addColorStop(0.5, '#cec9bc')
  bgGrad.addColorStop(1, '#989283')
  cCtx.fillStyle = bgGrad
  cCtx.fillRect(0, 0, width, height)

  const strokeOnAll = (
    draw: (ctx: CanvasRenderingContext2D) => void,
    lineW: number,
    silverHex: string,
    heightHex: string,
    roughHex: string
  ) => {
    for (const [ctx, col, wScale] of [
      [cCtx, silverHex, 1.0],
      [aCtx, '#ffffff', 1.0],
      [hCtx, heightHex, 0.92],
      [rCtx, roughHex, 1.0],
    ] as const) {
      ctx.save()
      ctx.strokeStyle = col
      ctx.lineWidth = Math.max(1.2, lineW * wScale)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      draw(ctx)
      ctx.stroke()
      ctx.restore()
    }
  }

  // 1. Fine diagonal bobbinet diamond openwork mesh (lets warm silk light blaze through!)
  const meshStep = height * 0.16
  strokeOnAll(
    (ctx) => {
      for (let x = -height; x <= width + height; x += meshStep) {
        ctx.moveTo(x, height * 0.1)
        ctx.lineTo(x + height * 0.8, height * 0.9)
        ctx.moveTo(x + height * 0.8, height * 0.1)
        ctx.lineTo(x, height * 0.9)
      }
    },
    height * 0.018,
    '#7c7669',
    '#888888',
    '#787878'
  )

  // 2. Repeating scrolling baroque vine & floral medallion motif (6 clean repeats -> seamlessly tiled)
  const motifs = 6
  const cellW = width / motifs
  for (let m = -1; m <= motifs; m++) {
    const x0 = m * cellW
    const cx = x0 + cellW * 0.5
    const cy = height * 0.5

    // Main S-scroll filigree vine
    strokeOnAll(
      (ctx) => {
        ctx.moveTo(x0, cy)
        ctx.bezierCurveTo(
          x0 + cellW * 0.18,
          height * 0.12,
          x0 + cellW * 0.34,
          height * 0.88,
          cx,
          cy
        )
        ctx.bezierCurveTo(
          x0 + cellW * 0.66,
          height * 0.12,
          x0 + cellW * 0.82,
          height * 0.88,
          x0 + cellW,
          cy
        )
      },
      height * 0.056,
      '#d4cfc2',
      '#e0e0e0',
      '#585858'
    )

    // Curled volutes & small fleur-de-lis crest in each medallion
    strokeOnAll(
      (ctx) => {
        for (const side of [-1, 1]) {
          const sx = cx + side * cellW * 0.24
          ctx.moveTo(sx, cy)
          ctx.arc(sx, cy - height * 0.06 * side, height * 0.15, 0, Math.PI * 1.65)
        }
      },
      height * 0.044,
      '#c6c0b2',
      '#d0d0d0',
      '#626262'
    )

    // Central open-heart floral boss
    strokeOnAll(
      (ctx) => {
        ctx.ellipse(cx, cy, cellW * 0.075, height * 0.21, 0, 0, Math.PI * 2)
        ctx.moveTo(cx, height * 0.18)
        ctx.lineTo(cx, height * 0.82)
      },
      height * 0.048,
      '#e2ddd0',
      '#f2f2f2',
      '#4c4c4c'
    )
  }

  // 3. Top and bottom scalloped picot selvedge borders
  strokeOnAll(
    (ctx) => {
      ctx.moveTo(0, height * 0.1)
      ctx.lineTo(width, height * 0.1)
      ctx.moveTo(0, height * 0.9)
      ctx.lineTo(width, height * 0.9)
      const loops = 48
      for (let i = 0; i < loops; i++) {
        const lx = ((i + 0.5) / loops) * width
        ctx.moveTo(lx - width / (loops * 2), height * 0.1)
        ctx.arc(lx, height * 0.1, height * 0.055, Math.PI, 0)
      }
    },
    height * 0.042,
    '#cfc9bb',
    '#dedede',
    '#5c5c5c'
  )

  const colorMap = createCanvasTexture(colorCanvas, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const alphaMap = createCanvasTexture(alphaCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)
  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.2, true, false)
  const roughnessMap = createCanvasTexture(roughCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping)

  return {
    colorMap,
    alphaMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      colorMap.dispose()
      alphaMap.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
    },
  }
}
