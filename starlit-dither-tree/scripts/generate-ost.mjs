import fs from 'node:fs'
import path from 'node:path'

const SAMPLE_RATE = 44100
const DURATION = 90.0
const NUM_SAMPLES = Math.floor(SAMPLE_RATE * DURATION)

function midiToHz(m) {
  return 440.0 * Math.pow(2.0, (m - 69.0) / 12.0)
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)))
  return t * t * (3 - 2 * t)
}

function addNote(bufL, bufR, startS, durS, freq, amp, pan = 0, instrument = 'piano') {
  const i0 = Math.floor(startS * SAMPLE_RATE)
  const n = Math.floor(durS * SAMPLE_RATE)
  if (i0 >= NUM_SAMPLES || n <= 0) return
  const i1 = Math.min(NUM_SAMPLES, i0 + n)
  const gL = amp * Math.sqrt(Math.max(0, 0.5 * (1 - pan)))
  const gR = amp * Math.sqrt(Math.max(0, 0.5 * (1 + pan)))
  const twoPi = Math.PI * 2
  const w = twoPi * freq

  if (instrument === 'piano') {
    const decayRate = 1.85 / Math.max(0.6, durS * 0.45)
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE
      const env = (1 - Math.exp(-t * 140)) * Math.exp(-t * decayRate)
      const sig =
        (Math.sin(w * t) +
          0.32 * Math.sin(w * 2 * t) * Math.exp(-t * 2.2) +
          0.11 * Math.sin(w * 3 * t) * Math.exp(-t * 4.5) +
          0.04 * Math.sin(w * 4 * t) * Math.exp(-t * 7.0)) *
        env
      bufL[i] += sig * gL
      bufR[i] += sig * gR
    }
  } else if (instrument === 'celesta') {
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE
      const env = (1 - Math.exp(-t * 220)) * Math.exp(-t * 2.1)
      const sig =
        (Math.sin(w * t) +
          0.24 * Math.sin(w * 2.002 * t) * Math.exp(-t * 3.0) +
          0.09 * Math.sin(w * 3.98 * t) * Math.exp(-t * 6.0)) *
        env
      bufL[i] += sig * gL
      bufR[i] += sig * gR
    }
  } else if (instrument === 'string') {
    const att = Math.min(1.2, durS * 0.28)
    const rel = Math.min(1.5, durS * 0.32)
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE
      const env = smoothstep(0, att, t) * (1 - smoothstep(durS - rel, durS, t))
      const vib = 0.0032 * Math.sin(twoPi * 4.6 * t)
      const p1 = w * (1 - 0.0025 + vib) * t
      const p2 = w * (1 + 0.0025 - vib) * t
      const sig =
        (0.55 * Math.sin(p1) +
          0.55 * Math.sin(p2) +
          0.22 * Math.sin(2 * p1) +
          0.18 * Math.sin(2 * p2) +
          0.09 * Math.sin(3 * p1)) *
        env
      bufL[i] += sig * gL
      bufR[i] += sig * gR
    }
  } else if (instrument === 'brass') {
    const att = Math.min(0.9, durS * 0.25)
    const rel = Math.min(1.1, durS * 0.28)
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE
      const env = smoothstep(0, att, t) * (1 - smoothstep(durS - rel, durS, t))
      const p = w * t
      const sig =
        (0.9 * Math.sin(p) +
          0.52 * Math.sin(2 * p) +
          0.28 * Math.sin(3 * p) +
          0.14 * Math.sin(4 * p) +
          0.06 * Math.sin(5 * p)) *
        env *
        0.65
      bufL[i] += sig * gL
      bufR[i] += sig * gR
    }
  } else {
    // Deep cinematic taiko drum
    let phase = 0
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SAMPLE_RATE
      const env = (1 - Math.exp(-t * 180)) * Math.exp(-t * 2.4)
      const f = freq * (1 + 0.35 * Math.exp(-t * 18))
      phase += (twoPi * f) / SAMPLE_RATE
      const sig = (Math.sin(phase) + 0.25 * Math.sin(phase * 1.52)) * env
      bufL[i] += sig * gL
      bufR[i] += sig * gR
    }
  }
}

function writeWav(filePath, bufL, bufR) {
  const dataSize = NUM_SAMPLES * 4 // 2 channels * 16-bit
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + dataSize, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(2, 22) // stereo
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(SAMPLE_RATE * 4, 28)
  header.writeUInt16LE(4, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(dataSize, 40)

  const pcm = Buffer.allocUnsafe(dataSize)
  for (let i = 0; i < NUM_SAMPLES; i++) {
    const l = Math.max(-32768, Math.min(32767, Math.round(bufL[i] * 32767)))
    const r = Math.max(-32768, Math.min(32767, Math.round(bufR[i] * 32767)))
    pcm.writeInt16LE(l, i * 4)
    pcm.writeInt16LE(r, i * 4 + 2)
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, Buffer.concat([header, pcm]))
}

console.log('Composing 90-second Starlit Dither Tree cinematic OST...')
const bufL = new Float64Array(NUM_SAMPLES)
const bufR = new Float64Array(NUM_SAMPLES)

const bars = [
  // Act I (0-16s): Serene solo felt piano & warm cello drone
  [38, [50, 57, 62, 65], 0.15],
  [34, [46, 53, 60, 62], 0.2],
  [36, [48, 55, 62, 64], 0.25],
  [38, [50, 57, 60, 65], 0.3],
  // Act II (16-28s): Archipelago wonder — strings & celesta
  [33, [45, 52, 60, 64], 0.4],
  [34, [46, 53, 57, 62], 0.45],
  [36, [48, 55, 60, 67], 0.55],
  // Act III (28-44s): First Dragon Summit Ascent, Red Fire Roar & Lake Monster Breach
  [38, [50, 57, 62, 69], 0.72],
  [34, [46, 53, 62, 69], 0.92],
  [36, [48, 55, 64, 67], 0.88],
  [38, [50, 57, 62, 65], 0.62],
  // Act IV (44-56s): Aerial Tracking Shot Alongside Soaring Dragon
  [41, [53, 60, 64, 69], 0.68],
  [36, [48, 55, 62, 67], 0.7],
  [34, [46, 53, 60, 65], 0.65],
  // Act V (56-72s): 3D Blood-Red Moon & Towering 5x Mountain
  [33, [45, 52, 57, 64], 0.52],
  [34, [46, 53, 60, 65], 0.58],
  [31, [43, 50, 58, 62], 0.66],
  [33, [45, 52, 57, 61], 0.78],
  // Act VI (72-84s): GRAND CLIMAX — Dragon Roars at Blood Moon + Colossal Lake Monster!
  [38, [50, 57, 62, 69], 0.96],
  [34, [46, 53, 62, 70], 1.0],
  [36, [48, 55, 64, 72], 0.92],
  // Act VII (84-90s): Serene Finale
  [38, [50, 57, 62, 65], 0.35],
]

const melody = [
  [2.0, 74, 2.2, 0.14], [4.0, 72, 1.8, 0.13], [6.0, 69, 2.4, 0.14],
  [9.5, 67, 1.8, 0.12], [11.0, 69, 2.2, 0.14], [13.0, 74, 2.8, 0.15],
  [16.5, 76, 2.0, 0.15], [18.5, 74, 1.8, 0.14], [20.5, 72, 2.2, 0.15],
  [22.5, 69, 2.0, 0.14], [24.5, 72, 2.0, 0.16], [26.5, 76, 2.4, 0.17],
  [29.0, 77, 2.5, 0.19], [31.5, 79, 2.2, 0.21], [33.5, 81, 3.2, 0.23],
  [36.5, 79, 2.0, 0.2], [38.5, 77, 2.4, 0.19], [41.0, 74, 3.0, 0.18],
  [45.0, 76, 1.8, 0.16], [46.8, 77, 1.6, 0.17], [48.5, 79, 2.4, 0.18],
  [51.0, 76, 2.0, 0.16], [53.0, 74, 2.6, 0.16],
  [58.0, 76, 3.0, 0.15], [61.5, 77, 3.2, 0.16], [65.0, 74, 2.8, 0.16],
  [68.5, 73, 3.2, 0.18],
  [72.5, 74, 2.5, 0.21], [75.0, 77, 2.2, 0.23], [77.0, 81, 3.5, 0.25],
  [80.5, 79, 2.2, 0.22], [82.5, 76, 2.4, 0.2],
  [84.5, 74, 4.5, 0.15], [86.5, 69, 3.5, 0.11],
]

for (let barIdx = 0; barIdx < bars.length; barIdx++) {
  const [bassMidi, chord, intensity] = bars[barIdx]
  const t0 = barIdx * 4.0

  addNote(bufL, bufR, t0, 4.3, midiToHz(bassMidi), 0.14 + intensity * 0.12, -0.12, 'string')
  addNote(bufL, bufR, t0, 4.3, midiToHz(bassMidi + 12), 0.08 + intensity * 0.08, 0.12, 'string')

  for (let idx = 0; idx < chord.length; idx++) {
    const pan = -0.35 + (idx / Math.max(1, chord.length - 1)) * 0.7
    addNote(bufL, bufR, t0, 4.4, midiToHz(chord[idx]), 0.045 + intensity * 0.055, pan, 'string')
  }

  const arpSeq = [
    chord[0], chord[1], chord[2], chord[3],
    chord[2], chord[1], intensity > 0.5 ? chord[3] + 12 : chord[2], chord[1],
  ]
  for (let s = 0; s < arpSeq.length; s++) {
    const ts = t0 + s * 0.5
    if (ts >= 87.5) break
    const pan = -0.25 + (s % 4) * 0.16
    addNote(bufL, bufR, ts, 2.1, midiToHz(arpSeq[s]), 0.075 + intensity * 0.03, pan, 'piano')
  }

  if (intensity >= 0.35 && t0 < 84.0) {
    addNote(bufL, bufR, t0 + 0.25, 2.4, midiToHz(chord[chord.length - 1] + 12), 0.045, 0.45, 'celesta')
    addNote(bufL, bufR, t0 + 2.25, 2.4, midiToHz(chord[chord.length - 2] + 12), 0.04, -0.45, 'celesta')
  }

  if (intensity >= 0.72) {
    addNote(bufL, bufR, t0, 4.1, midiToHz(bassMidi + 12), 0.11 * intensity, -0.25, 'brass')
    addNote(bufL, bufR, t0, 4.1, midiToHz(bassMidi + 19), 0.09 * intensity, 0.25, 'brass')
    addNote(bufL, bufR, t0, 1.4, 58.0, 0.22 * intensity, 0.0, 'taiko')
    addNote(bufL, bufR, t0 + 2.0, 1.2, 54.0, 0.16 * intensity, 0.1, 'taiko')
    if (intensity >= 0.9) {
      addNote(bufL, bufR, t0 + 3.0, 1.0, 62.0, 0.15 * intensity, -0.1, 'taiko')
    }
  }
}

for (const [tNote, mNote, dur, vel] of melody) {
  addNote(bufL, bufR, tNote, dur, midiToHz(mNote), vel, 0.08, 'piano')
  if (vel >= 0.18) addNote(bufL, bufR, tNote, dur * 1.1, midiToHz(mNote), vel * 0.55, -0.12, 'string')
  if (vel >= 0.21) addNote(bufL, bufR, tNote, dur, midiToHz(mNote + 12), vel * 0.22, 0.3, 'celesta')
}

// Subtle nocturnal breeze + deep sub-rumble during the two dragon/monster climaxes
let seed = 1337
let lp = 0
for (let i = 0; i < NUM_SAMPLES; i++) {
  seed = (seed * 1664525 + 1013904223) >>> 0
  const white = (seed / 0xffffffff) * 2 - 1
  lp = lp * 0.992 + white * 0.008
  const t = i / SAMPLE_RATE
  const breezeEnv = 0.032 + 0.014 * Math.sin(Math.PI * 2 * t * 0.09)
  const r1 = smoothstep(32.5, 34.0, t) * (1 - smoothstep(38.5, 40.5, t))
  const r2 = smoothstep(75.5, 77.0, t) * (1 - smoothstep(81.5, 83.8, t))
  const swell = Math.min(1, r1 + r2)
  const sub = Math.sin(Math.PI * 2 * 46 * t) * swell * 0.14
  bufL[i] += lp * (breezeEnv + swell * 0.12) + sub
  bufR[i] += lp * (breezeEnv + swell * 0.12) + sub
}

// Stereo concert-hall reverb
const outL = new Float64Array(bufL)
const outR = new Float64Array(bufR)
const taps = [
  [0.043, 0.26, 0.14],
  [0.079, 0.14, 0.24],
  [0.131, 0.2, 0.12],
  [0.197, 0.11, 0.19],
  [0.283, 0.15, 0.1],
  [0.389, 0.09, 0.14],
  [0.541, 0.1, 0.08],
  [0.733, 0.06, 0.09],
]
for (const [delayS, gl, gr] of taps) {
  const d = Math.floor(delayS * SAMPLE_RATE)
  for (let i = d; i < NUM_SAMPLES; i++) {
    outL[i] += bufL[i - d] * gl + bufR[i - d] * (gr * 0.5)
    outR[i] += bufR[i - d] * gr + bufL[i - d] * (gl * 0.5)
  }
}

// Master fade-in / fade-out & soft analog tanh limiting
let peak = 1e-6
for (let i = 0; i < NUM_SAMPLES; i++) {
  const t = i / SAMPLE_RATE
  const env = smoothstep(0, 1.5, t) * (1 - smoothstep(86.5, 90.0, t))
  outL[i] *= env
  outR[i] *= env
  const a = Math.max(Math.abs(outL[i]), Math.abs(outR[i]))
  if (a > peak) peak = a
}
for (let i = 0; i < NUM_SAMPLES; i++) {
  outL[i] = Math.tanh((outL[i] / peak) * 1.15) * 0.86
  outR[i] = Math.tanh((outR[i] / peak) * 1.15) * 0.86
}

const outPath = '/home/soel/Desktop/Projects/madewith-threeJS/starlit-dither-tree/video-out/ost.wav'
writeWav(outPath, outL, outR)
console.log('Saved 90s cinematic OST to', outPath)
