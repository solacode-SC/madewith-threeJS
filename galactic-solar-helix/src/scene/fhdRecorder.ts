export interface FhdRecordingResult {
  blob: Blob
  url: string
  mimeType: string
  extension: 'mp4' | 'webm'
  codecLabel: string
  width: number
  height: number
  fps: number
  durationSec: number
  sizeMB: string
}

export interface FhdRecorderHandle {
  stop: () => void
  codecLabel: string
  width: number
  height: number
  fps: number
}

const FHD_WIDTH = 1920
const FHD_HEIGHT = 1080
const TARGET_FPS = 60
// 24 Mbps broadcast-grade bitrate keeps dense starfields, Saturn's rings & nebula gradients razor sharp
const TARGET_BITRATE = 24_000_000

interface CodecCandidate {
  mimeType: string
  extension: 'mp4' | 'webm'
  label: string
}

const CODEC_CANDIDATES: CodecCandidate[] = [
  // H.264 High Profile Level 4.2 (1080p60) in MP4 — highest universal player compatibility + crisp quality
  { mimeType: 'video/mp4;codecs=avc1.64002A', extension: 'mp4', label: 'MP4 H.264 High' },
  { mimeType: 'video/mp4;codecs=avc1.4D402A', extension: 'mp4', label: 'MP4 H.264 Main' },
  { mimeType: 'video/mp4;codecs=avc1.42E02A', extension: 'mp4', label: 'MP4 H.264' },
  { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
  // VP9 in WebM — ultra-sharp high-entropy starfield compression in Chromium / Firefox
  { mimeType: 'video/webm;codecs=vp9', extension: 'webm', label: 'WebM VP9' },
  { mimeType: 'video/webm;codecs=h264', extension: 'webm', label: 'WebM H.264' },
  { mimeType: 'video/webm;codecs=vp8', extension: 'webm', label: 'WebM VP8' },
  { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
]

function pickBestCodec(): CodecCandidate | null {
  if (typeof MediaRecorder === 'undefined') return null
  for (const cand of CODEC_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(cand.mimeType)) {
        return cand
      }
    } catch {
      // Ignore invalid mime probe on older engines
    }
  }
  return { mimeType: '', extension: 'webm', label: 'WebM' }
}

/**
 * Starts a true locked 1920x1080 Full HD (16:9) 60fps high-bitrate recording from a WebGL canvas.
 * Uses a dedicated offscreen 1920x1080 compositing surface with high-quality resampling so the
 * recorded video is always crisp 1080p even on smaller viewports or Retina displays.
 */
export function startFhdCanvasRecording(
  getSourceCanvas: () => HTMLCanvasElement | null,
  callbacks: {
    onComplete: (result: FhdRecordingResult) => void
    onError: (message: string) => void
  }
): FhdRecorderHandle | null {
  const source0 = getSourceCanvas()
  if (!source0) {
    callbacks.onError('3D canvas is not ready yet.')
    return null
  }
  if (typeof MediaRecorder === 'undefined') {
    callbacks.onError('Video recording is not supported in this browser.')
    return null
  }

  const recCanvas = document.createElement('canvas')
  recCanvas.width = FHD_WIDTH
  recCanvas.height = FHD_HEIGHT

  const ctx = recCanvas.getContext('2d', {
    alpha: false,
    desynchronized: true,
  })
  if (!ctx) {
    callbacks.onError('Could not initialize 1920×1080 video compositor.')
    return null
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // Draw one frame immediately so the capture stream starts on a valid rendered space frame
  const blitFrame = () => {
    const src = getSourceCanvas()
    if (!src || src.width === 0 || src.height === 0) return

    const srcW = src.width
    const srcH = src.height
    const srcAspect = srcW / srcH
    const dstAspect = FHD_WIDTH / FHD_HEIGHT

    ctx.fillStyle = '#010205'
    ctx.fillRect(0, 0, FHD_WIDTH, FHD_HEIGHT)

    if (Math.abs(srcAspect - dstAspect) < 0.015) {
      ctx.drawImage(src, 0, 0, srcW, srcH, 0, 0, FHD_WIDTH, FHD_HEIGHT)
    } else if (srcAspect > dstAspect) {
      // Source wider than 16:9 -> centered horizontal cover crop (zero distortion)
      const cropW = srcH * dstAspect
      const cropX = (srcW - cropW) * 0.5
      ctx.drawImage(src, cropX, 0, cropW, srcH, 0, 0, FHD_WIDTH, FHD_HEIGHT)
    } else {
      // Source taller than 16:9 -> centered vertical cover crop (zero distortion)
      const cropH = srcW / dstAspect
      const cropY = (srcH - cropH) * 0.5
      ctx.drawImage(src, 0, cropY, srcW, cropH, 0, 0, FHD_WIDTH, FHD_HEIGHT)
    }
  }

  blitFrame()

  const stream = recCanvas.captureStream(TARGET_FPS)
  const chosen = pickBestCodec()
  if (!chosen) {
    stream.getTracks().forEach((t) => t.stop())
    callbacks.onError('No supported video encoder found in this browser.')
    return null
  }

  // Try preferred codec first; if runtime constructor rejects options, cascade cleanly
  let recorder: MediaRecorder | null = null
  let activeCodec = chosen

  const fallbackOrder = [
    chosen,
    ...CODEC_CANDIDATES.filter((c) => c.mimeType !== chosen.mimeType),
  ]

  for (const cand of fallbackOrder) {
    if (cand.mimeType && !MediaRecorder.isTypeSupported(cand.mimeType)) continue
    try {
      const opts: MediaRecorderOptions = {
        videoBitsPerSecond: TARGET_BITRATE,
      }
      if (cand.mimeType) opts.mimeType = cand.mimeType
      recorder = new MediaRecorder(stream, opts)
      activeCodec = cand
      break
    } catch {
      // Try next codec
    }
  }

  if (!recorder) {
    try {
      recorder = new MediaRecorder(stream)
      activeCodec = { mimeType: recorder.mimeType || 'video/webm', extension: 'webm', label: 'WebM' }
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop())
      callbacks.onError(`Unable to start MediaRecorder: ${String(err)}`)
      return null
    }
  }

  const chunks: Blob[] = []
  const startedAt = performance.now()
  let rafId = 0
  let stopped = false

  const pump = () => {
    if (stopped) return
    blitFrame()
    rafId = window.requestAnimationFrame(pump)
  }

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data)
    }
  }

  recorder.onerror = (e) => {
    stopped = true
    window.cancelAnimationFrame(rafId)
    stream.getTracks().forEach((t) => t.stop())
    console.error('FHD MediaRecorder error:', e)
    callbacks.onError('Recording encountered an encoder error.')
  }

  recorder.onstop = () => {
    stopped = true
    window.cancelAnimationFrame(rafId)
    stream.getTracks().forEach((t) => t.stop())

    const finalMime = recorder?.mimeType || activeCodec.mimeType || 'video/webm'
    const isMp4 = finalMime.toLowerCase().includes('mp4')
    const blob = new Blob(chunks, { type: finalMime })
    if (blob.size === 0) {
      callbacks.onError('Recorded video was empty — please record for at least 1 second.')
      return
    }
    const url = URL.createObjectURL(blob)
    const durationSec = Math.max(1, Math.round((performance.now() - startedAt) / 1000))
    const sizeMB = (blob.size / (1024 * 1024)).toFixed(1)

    callbacks.onComplete({
      blob,
      url,
      mimeType: finalMime,
      extension: isMp4 ? 'mp4' : 'webm',
      codecLabel: isMp4 ? activeCodec.label : finalMime.includes('vp9') ? 'WebM VP9' : activeCodec.label,
      width: FHD_WIDTH,
      height: FHD_HEIGHT,
      fps: TARGET_FPS,
      durationSec,
      sizeMB,
    })
  }

  // Pump frames synchronized with display refresh & capture in 250ms slices for low memory spikes
  rafId = window.requestAnimationFrame(pump)
  recorder.start(250)

  return {
    stop: () => {
      if (stopped) return
      stopped = true
      window.cancelAnimationFrame(rafId)
      try {
        if (recorder && recorder.state !== 'inactive') {
          recorder.stop()
        }
      } catch {
        stream.getTracks().forEach((t) => t.stop())
      }
    },
    codecLabel: activeCodec.label,
    width: FHD_WIDTH,
    height: FHD_HEIGHT,
    fps: TARGET_FPS,
  }
}
