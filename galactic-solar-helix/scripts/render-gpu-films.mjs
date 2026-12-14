import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const WIN_CHROME = '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe'
const UPLOAD_PORT = 5179
const DURATION_S = 80

const JOBS = [
  {
    name: 'short',
    width: 1080,
    height: 1920,
    url: `http://localhost:5173/worlds/galactic-solar-helix/?film=1&bloom=0&aspect=short&autorecord=${DURATION_S}&upload=http://localhost:${UPLOAD_PORT}/upload/short`,
    outMp4: '/home/soel/Desktop/Projects/madewith-threeJS/galactic-solar-helix/galactic-solar-helix-short-80s.mp4',
  },
  {
    name: 'long',
    width: 1920,
    height: 1080,
    url: `http://localhost:5173/worlds/galactic-solar-helix/?film=1&bloom=0&autorecord=${DURATION_S}&upload=http://localhost:${UPLOAD_PORT}/upload/long`,
    outMp4: '/home/soel/Desktop/Projects/madewith-threeJS/galactic-solar-helix/galactic-solar-helix-long-fhd.mp4',
  },
]

function transcodeToFhdMp4(webmPath, outMp4, width, height) {
  return new Promise((resolve, reject) => {
    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-i', webmPath,
        '-t', String(DURATION_S),
        '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,fade=t=in:st=0:d=1.5:color=black,fade=t=out:st=${DURATION_S - 2.2}:d=2.2:color=black`,
        '-r', '30',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        outMp4,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] }
    )
    let err = ''
    ff.stderr.on('data', (d) => (err += d.toString()))
    ff.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`ffmpeg exited ${code}: ${err.slice(-400)}`))
    })
  })
}

async function runJob(job) {
  console.log(`\n[GPU Film] Starting ${job.name.toUpperCase()} (${job.width}x${job.height} FHD, ${DURATION_S}s, NO BLOOM)...`)
  const tmpWebm = `/tmp/solar-helix-${job.name}.webm`
  if (fs.existsSync(tmpWebm)) fs.unlinkSync(tmpWebm)

  let chromeProc = null

  await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
      }

      if (req.method === 'POST' && req.url === `/upload/${job.name}`) {
        const chunks = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          const buf = Buffer.concat(chunks)
          fs.writeFileSync(tmpWebm, buf)
          console.log(`[GPU Film] Received ${job.name} WebM (${(buf.length / (1024 * 1024)).toFixed(2)} MB)`)
          res.writeHead(200, { 'Content-Type': 'text/plain' })
          res.end('ok')
          server.close()
          if (chromeProc) chromeProc.kill()
          resolve()
        })
        return
      }

      res.writeHead(404)
      res.end('not found')
    })

    server.listen(UPLOAD_PORT, '0.0.0.0', () => {
      const userData = `C:\\Temp\\gpu-solar-rec-${job.name}`
      chromeProc = spawn(
        WIN_CHROME,
        [
          '--headless=new',
          `--user-data-dir=${userData}`,
          '--enable-webgl',
          '--ignore-gpu-blocklist',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
          '--autoplay-policy=no-user-gesture-required',
          `--window-size=${job.width},${job.height}`,
          '--force-device-scale-factor=1',
          job.url,
        ],
        { stdio: 'ignore' }
      )
    })

    // Safety timeout (duration + 40s buffer)
    setTimeout(() => {
      server.close()
      if (chromeProc) chromeProc.kill()
      reject(new Error(`Timeout waiting for ${job.name} recording upload`))
    }, (DURATION_S + 45) * 1000).unref()
  })

  console.log(`[GPU Film] Encoding ${job.outMp4} (${job.width}x${job.height} H.264 CRF 16)...`)
  fs.mkdirSync(path.dirname(job.outMp4), { recursive: true })
  await transcodeToFhdMp4(tmpWebm, job.outMp4, job.width, job.height)
  fs.unlinkSync(tmpWebm)

  const stat = fs.statSync(job.outMp4)
  console.log(`✔ SAVED ${job.name.toUpperCase()} FHD: ${job.outMp4} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`)
}

async function main() {
  for (const job of JOBS) {
    await runJob(job)
  }
  console.log('\n✦ ALL SOLAR SYSTEM FHD FILMS COMPLETED!')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
