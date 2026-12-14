import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/soel/Desktop/Projects/madewith-threeJS/starlit-dither-tree/node_modules/playwright-core')

const WIN_CHROME = '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe'
const LINUX_CHROME = '/home/soel/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome'

const mode = process.argv.includes('--short') ? 'short' : 'long'
const isShort = mode === 'short'

const FPS = 30
const DURATION_S = 80
const TOTAL_FRAMES = FPS * DURATION_S // 2400 frames
const FRAME_MS = 1000 / FPS

// TRUE NATIVE FULL HD (1080x1920 for Short-Form, 1920x1080 for Long-Form)
const OUT_W = isShort ? 1080 : 1920
const OUT_H = isShort ? 1920 : 1080

const URL = isShort
  ? 'http://localhost:5173/worlds/galactic-solar-helix/?film=1&bloom=0&aspect=short'
  : 'http://localhost:5173/worlds/galactic-solar-helix/?film=1&bloom=0'

const OUTPUT_MP4 = isShort
  ? '/home/soel/Desktop/Projects/madewith-threeJS/galactic-solar-helix/galactic-solar-helix-short-80s.mp4'
  : '/home/soel/Desktop/Projects/madewith-threeJS/galactic-solar-helix/galactic-solar-helix-long-fhd.mp4'

async function launchBrowser() {
  const port = isShort ? 9234 : 9235
  if (fs.existsSync(WIN_CHROME)) {
    try {
      const userData = `C:\\Temp\\pw-solar-film-${mode}`
      const proc = spawn(
        WIN_CHROME,
        [
          '--headless=new',
          `--remote-debugging-port=${port}`,
          `--user-data-dir=${userData}`,
          '--enable-webgl',
          '--ignore-gpu-blocklist',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
          `--window-size=${OUT_W},${OUT_H}`,
          'about:blank',
        ],
        { stdio: 'ignore' }
      )

      // Poll CDP endpoint until ready
      let browser = null
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 350))
        try {
          browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
          break
        } catch {
          // keep waiting
        }
      }

      if (browser) {
        const context = await browser.newContext({
          viewport: { width: OUT_W, height: OUT_H },
          deviceScaleFactor: 1,
        })
        const page = await context.newPage()
        const gpu = await page.evaluate(() => {
          const c = document.createElement('canvas')
          const gl = c.getContext('webgl2') || c.getContext('webgl')
          const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
        })
        console.log(`[Solar Film] Hardware GPU Chrome connected! Renderer: ${gpu}`)
        return {
          page,
          capW: OUT_W,
          capH: OUT_H,
          close: async () => {
            await context.close().catch(() => {})
            await browser.close().catch(() => {})
            proc.kill()
          },
        }
      }
      proc.kill()
    } catch (e) {
      console.warn('[Solar Film] Windows GPU Chrome unavailable, falling back to Linux Chromium:', e.message)
    }
  }

  // Fallback: Linux Playwright Chromium (SwiftShader) at 1/2 scale -> 2x Lanczos FHD
  const capW = Math.round(OUT_W / 2)
  const capH = Math.round(OUT_H / 2)
  const browser = await chromium.launch({
    executablePath: LINUX_CHROME,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      `--window-size=${capW},${capH}`,
    ],
  })
  const context = await browser.newContext({
    viewport: { width: capW, height: capH },
    deviceScaleFactor: 1,
  })
  const page = await context.newPage()
  return {
    page,
    capW,
    capH,
    close: async () => {
      await browser.close()
    },
  }
}

async function main() {
  console.log(
    `[Solar Film] Starting ${mode.toUpperCase()} render -> ${OUT_W}x${OUT_H} FHD @ ${FPS}fps, ${DURATION_S}s, NO BLOOM`
  )

  const session = await launchBrowser()
  const { page } = session

  // Deterministic virtual clock for exact 30.000fps frame stepping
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
  await page.waitForSelector('canvas', { timeout: 20000 })
  await page.waitForTimeout(1000)

  await page.evaluate(() => window.__enableVirtualClock())
  await page.evaluate((dt) => window.__stepFrame(dt), FRAME_MS)

  fs.mkdirSync(path.dirname(OUTPUT_MP4), { recursive: true })
  const scaleFilter =
    session.capW === OUT_W
      ? `fade=t=in:st=0:d=1.5:color=black,fade=t=out:st=${DURATION_S - 2.2}:d=2.2:color=black`
      : `scale=${OUT_W}:${OUT_H}:flags=lanczos,unsharp=3:3:0.35,fade=t=in:st=0:d=1.5:color=black,fade=t=out:st=${DURATION_S - 2.2}:d=2.2:color=black`

  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', '-',
      '-vf', scaleFilter,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '16',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      OUTPUT_MP4,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  )

  let ffmpegErr = ''
  ffmpeg.stderr.on('data', (chunk) => {
    ffmpegErr += chunk.toString()
  })

  const startWall = Date.now()
  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    await page.evaluate((dt) => window.__stepFrame(dt), FRAME_MS)
    const imgBuf = await page.screenshot({ type: 'jpeg', quality: 96 })

    const ok = ffmpeg.stdin.write(imgBuf)
    if (!ok) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve))
    }

    if (frame % 120 === 0 || frame === TOTAL_FRAMES - 1) {
      const pct = (((frame + 1) / TOTAL_FRAMES) * 100).toFixed(1)
      const elapsedS = ((Date.now() - startWall) / 1000).toFixed(1)
      console.log(`[${mode}] Frame ${frame + 1}/${TOTAL_FRAMES} (${pct}%) — ${elapsedS}s elapsed`)
    }
  }

  ffmpeg.stdin.end()

  const exitCode = await new Promise((resolve) => ffmpeg.on('close', resolve))
  await session.close()

  if (exitCode !== 0) {
    console.error(ffmpegErr)
    throw new Error(`ffmpeg exited with code ${exitCode}`)
  }

  const stat = fs.statSync(OUTPUT_MP4)
  console.log(
    `SUCCESS! Saved ${DURATION_S}s ${OUT_W}x${OUT_H} FHD film -> ${OUTPUT_MP4} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
