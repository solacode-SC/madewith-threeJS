import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = '/home/soel/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome'
const URL = 'http://localhost:5188/?cinema=1'
const OUT_DIR = '/home/soel/Desktop/Projects/madewith-threeJS/starlit-dither-tree/iconic-frames'
const ARTIFACT_DIR = '/mnt/c/Users/soel-code/.gemini/antigravity/brain/cd0998bc-07f1-4b9d-848e-7720e88dfcab/iconic-frames'

// Vertical 9:16 long-form capture: 360x640 -> 3x nearest-neighbor upscale -> razor-sharp 1080x1920!
const CAP_W = 360
const CAP_H = 640

// 8 hand-crafted iconic long-form frames (exact timestamp + tailored 9:16 portrait camera)
const SHOTS = [
  {
    name: '01-hero-starlit-tree.png',
    timeS: 2.0,
    pos: [0.05, 1.85, 13.8],
    target: [0.05, 1.45, 0.0],
  },
  {
    name: '02-lantern-pier-rowboat.png',
    timeS: 5.5,
    pos: [-4.9, 1.35, 6.2],
    target: [-1.4, 1.2, 0.3],
  },
  {
    name: '03-archipelago-jumping-fish.png',
    timeS: 1.15, // foreground-left fish right near apex!
    pos: [-2.8, 2.5, 11.4],
    target: [-2.4, 1.1, -0.5],
  },
  {
    name: '04-soaring-dragon-closeup.png',
    timeS: 12.2,
    pos: [5.4, 6.2, 6.6],
    target: [0.2, 4.6, -2.5],
    trackDragon: true,
  },
  {
    name: '05-blood-red-3d-moon.png',
    timeS: 18.0,
    pos: [-7.8, 17.5, -10.5],
    target: [-16.5, 21.5, -36.0],
  },
  {
    name: '06-towering-mountain-perch.png',
    timeS: 33.2, // Dragon seated proudly on the 5x mountain peak!
    pos: [9.2, 13.5, 4.5],
    target: [17.8, 16.5, -32.0],
  },
  {
    name: '07-dragon-red-fire-roar.png',
    timeS: 35.6, // Peak blazing red fire jet aimed across sky toward the 3D blood moon!
    pos: [12.5, 19.5, 6.5],
    target: [4.5, 22.8, -33.5],
  },
  {
    name: '08-lake-monster-breach-climax.png',
    timeS: 35.8, // Colossal Lake Monster arching out of water while dragon roars fire at moon!
    pos: [-0.8, 7.8, 24.5],
    target: [0.6, 11.5, -20.0],
  },
]

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true })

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

  await page.addInitScript(() => {
    const realPerfNow = performance.now.bind(performance)
    const realRAF = window.requestAnimationFrame.bind(window)
    const realCancelRAF = window.cancelAnimationFrame.bind(window)

    let virtualActive = false
    let virtualTime = 0
    let startTime = 0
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
      startTime = realPerfNow()
      virtualTime = startTime
      virtualActive = true
    }

    window.__setElapsedSeconds = (sec) => {
      // Step in 2 small increments so delta-driven animations settle cleanly
      virtualTime = startTime + Math.max(0, sec - 0.033) * 1000
      let cbs = Array.from(pending.values())
      pending.clear()
      for (const cb of cbs) cb(virtualTime)

      virtualTime = startTime + sec * 1000
      cbs = Array.from(pending.values())
      pending.clear()
      for (const cb of cbs) cb(virtualTime)
    }
  })

  await page.goto(URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('canvas', { timeout: 15000 })
  await page.waitForTimeout(900)
  await page.evaluate(() => window.__enableVirtualClock())

  for (const shot of SHOTS) {
    let pos = shot.pos
    let target = shot.target

    if (shot.trackDragon) {
      // Exact dragon flight position at t = shot.timeS (matching StarlitDragon.tsx)
      const a = (shot.timeS / 9.5) * Math.PI * 2
      const dx = Math.sin(a) * 8.4 + Math.sin(a * 2.0) * 1.3
      const dz = -2.2 + Math.cos(a) * 6.8 + Math.sin(a * 2.0) * 1.0
      const dy = 4.45 + Math.sin(a * 2.0 - 0.6) * 1.7 + Math.cos(a * 3.0) * 0.35
      pos = [dx + 4.4, dy + 1.1, dz + 5.2]
      target = [dx, dy, dz]
    }

    await page.evaluate(
      ({ p, tgt, sec }) => {
        window.__overrideCamera = { pos: p, target: tgt }
        window.__setElapsedSeconds(sec)
        window.__setElapsedSeconds(sec + 0.016)
      },
      { p: pos, tgt: target, sec: shot.timeS },
    )

    const rawPath = path.join(OUT_DIR, `raw-${shot.name}`)
    const finalPath = path.join(OUT_DIR, shot.name)
    const artPath = path.join(ARTIFACT_DIR, shot.name)

    await page.screenshot({ path: rawPath, type: 'png' })

    // Crisp 3x nearest-neighbor upscale to 1080x1920 Full HD vertical long-form poster!
    execFileSync('ffmpeg', [
      '-y',
      '-i', rawPath,
      '-vf', 'scale=1080:1920:flags=neighbor',
      finalPath,
    ], { stdio: 'ignore' })

    fs.unlinkSync(rawPath)
    fs.copyFileSync(finalPath, artPath)
    console.log(`Captured 1080x1920 -> ${shot.name}`)
  }

  await browser.close()
  console.log('ALL_8_FRAMES_DONE')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
