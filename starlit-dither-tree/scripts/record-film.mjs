import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = '/home/soel/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome'
const URL = 'http://localhost:5188/?cinema=1'
const OST_PATH = '/home/soel/Desktop/Projects/madewith-threeJS/starlit-dither-tree/video-out/ost.wav'
const OUTPUT_MP4 = '/home/soel/Desktop/Projects/madewith-threeJS/starlit-dither-tree/starlit-dither-tree-film.mp4'

const FPS = 30
const DURATION_S = 90
const TOTAL_FRAMES = FPS * DURATION_S // 2700 frames
const FRAME_MS = 1000 / FPS

// Ultra mode virtual pixel resolution is 640x360 (exact 1/3 of 1920x1080 Full HD)
// Upscaling 3x with nearest-neighbor in ffmpeg yields 100% pixel-identical 1920x1080!
const CAP_W = 640
const CAP_H = 360

async function main() {
  if (!fs.existsSync(OST_PATH)) {
    throw new Error(`OST file not found at ${OST_PATH}`)
  }

  console.log(`Launching headless Chromium (${CAP_W}x${CAP_H} -> 1920x1080 @ ${FPS}fps, ${DURATION_S}s)...`)
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      `--window-size=${CAP_W},${CAP_H}`,
    ],
  })

  const context = await browser.newContext({
    viewport: { width: CAP_W, height: CAP_H },
    deviceScaleFactor: 1,
  })
  const page = await context.newPage()

  // Inject deterministic virtual clock so every single frame renders at exact 30.000 fps
  await page.addInitScript(() => {
    const realPerfNow = performance.now.bind(performance)
    const realRAF = window.requestAnimationFrame.bind(window)
    const realCancelRAF = window.cancelAnimationFrame.bind(window)

    let virtualActive = false
    let virtualTime = 0
    let nextId = 1
    const pending = new Map()

    Object.defineProperty(performance, 'now', {
      configurable: true,
      value: () => (virtualActive ? virtualTime : realPerfNow()),
    })

    window.requestAnimationFrame = (cb) => {
      if (!virtualActive) return realRAF(cb)
      const id = nextId++
      pending.set(id, cb)
      return id
    }

    window.cancelAnimationFrame = (id) => {
      if (!virtualActive) return realCancelRAF(id)
      pending.delete(id)
    }

    window.__enableVirtualClock = () => {
      virtualTime = realPerfNow()
      virtualActive = true
    }

    window.__stepFrame = (dtMs) => {
      virtualTime += dtMs
      const callbacks = Array.from(pending.values())
      pending.clear()
      for (const cb of callbacks) {
        cb(virtualTime)
      }
    }
  })

  page.on('pageerror', (err) => console.error('Page error:', err.message))

  await page.goto(URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('canvas', { timeout: 15000 })
  // Let initial scene & shaders compile and render 3 warm-up frames
  await page.waitForTimeout(800)

  // Engage deterministic 30fps virtual clock
  await page.evaluate(() => window.__enableVirtualClock())
  await page.evaluate((dt) => window.__stepFrame(dt), FRAME_MS)

  // Spawn ffmpeg to receive PNG frames on stdin, nearest-neighbor upscale 3x to 1920x1080,
  // apply cinematic fade-in / fade-out, and mux with the 90s OST!
  fs.mkdirSync(path.dirname(OUTPUT_MP4), { recursive: true })
  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(FPS),
      '-i', '-',
      '-i', OST_PATH,
      '-vf', 'scale=1920:1080:flags=neighbor,fade=t=in:st=0:d=1.5:color=0x232A3D,fade=t=out:st=87.5:d=2.5:color=0x232A3D',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '16',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '256k',
      '-movflags', '+faststart',
      '-shortest',
      OUTPUT_MP4,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  )

  let ffmpegErr = ''
  ffmpeg.stderr.on('data', (chunk) => {
    ffmpegErr += chunk.toString()
  })

  const startWall = Date.now()
  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    await page.evaluate((dt) => window.__stepFrame(dt), FRAME_MS)
    const pngBuf = await page.screenshot({ type: 'png' })

    const ok = ffmpeg.stdin.write(pngBuf)
    if (!ok) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve))
    }

    if (frame % 150 === 0 || frame === TOTAL_FRAMES - 1) {
      const pct = (((frame + 1) / TOTAL_FRAMES) * 100).toFixed(1)
      const elapsedS = ((Date.now() - startWall) / 1000).toFixed(1)
      console.log(`Rendered frame ${frame + 1}/${TOTAL_FRAMES} (${pct}%) — ${elapsedS}s elapsed`)
    }
  }

  ffmpeg.stdin.end()

  const exitCode = await new Promise((resolve) => ffmpeg.on('close', resolve))
  await browser.close()

  if (exitCode !== 0) {
    console.error(ffmpegErr)
    throw new Error(`ffmpeg exited with code ${exitCode}`)
  }

  const stat = fs.statSync(OUTPUT_MP4)
  console.log(`SUCCESS! Saved 90s Full HD film to ${OUTPUT_MP4} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
