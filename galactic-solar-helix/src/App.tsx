import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  PLANETS,
  SPECIAL_BODIES,
  type BodyTelemetry,
  type CameraPresetId,
} from './scene/galacticMath'
import { GalacticCore } from './scene/GalacticCore'
import { MilkyWayGalaxy } from './scene/MilkyWayGalaxy'
import { GalacticWaveRibbon } from './scene/GalacticWaveRibbon'
import { SolarHelixSystem } from './scene/SolarHelixSystem'
import { DeepStarfield } from './scene/DeepStarfield'
import { BloomComposer } from './scene/BloomComposer'
import { CameraRig } from './scene/CameraRig'

const PRESET_LIST = Object.values(CAMERA_PRESETS)
const SPEED_OPTIONS = [
  { label: 'Pause', value: 0 },
  { label: '0.5×', value: 0.5 },
  { label: '1×', value: 1 },
  { label: '2.5×', value: 2.5 },
  { label: '5×', value: 5 },
]

function getTelemetry(bodyId: string | null): BodyTelemetry | null {
  if (!bodyId) return null
  if (bodyId === 'sgrA') return SPECIAL_BODIES.sgrA
  if (bodyId === 'sun') return SPECIAL_BODIES.sun
  const planet = PLANETS.find((p) => p.id === bodyId)
  if (!planet) return null
  return {
    id: planet.id,
    name: planet.name,
    jpName: planet.jpName,
    subtitle: 'Helical Solar Orbit Planet',
    accent: planet.color,
    stats: [
      ['Mean Distance', planet.distanceAU],
      ['Solar Year', planet.orbitalPeriod],
      ['Ecliptic Tilt', '60.2° to Galaxy'],
    ],
    fact: planet.fact,
  }
}

function formatRecTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function App() {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), [])
  const isFilmMode = urlParams.get('film') === '1'
  const isShortAspect = urlParams.get('aspect') === 'short'
  const initialBloom = urlParams.get('bloom') === '0' ? false : !isFilmMode
  const autoRecordSec = Number(urlParams.get('autorecord') || '0')
  const uploadUrl = urlParams.get('upload') || ''

  // Start in Cinema Film mode so the camera automatically films the entire cosmic sequence
  const [presetId, setPresetId] = useState<CameraPresetId>('cinema')
  const [presetTrigger, setPresetTrigger] = useState(0)
  const [cinemaShotLabel, setCinemaShotLabel] = useState('ACT I · MILKY WAY & SOLAR HELIX')
  const [timeScale, setTimeScale] = useState(1)
  const [showFermiBubbles, setShowFermiBubbles] = useState(true)
  const [showWaveSheet, setShowWaveSheet] = useState(true)
  const [showHeliosphere, setShowHeliosphere] = useState(true)
  const [showTrails, setShowTrails] = useState(true)
  const [showLabels, setShowLabels] = useState(false)
  const [bloomEnabled, setBloomEnabled] = useState(initialBloom)
  const [fhdFrame, setFhdFrame] = useState(!isFilmMode)
  const [hudOpen, setHudOpen] = useState(!isFilmMode)
  const [selectedBodyId, setSelectedBodyId] = useState<string | null>(null)

  // FHD Video Recording state
  const [isRecording, setIsRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const sunPosRef = useRef(new THREE.Vector3(-24, -4, 14))
  const sunTangentRef = useRef(new THREE.Vector3(0.5, 0.2, 0.84).normalize())
  const sunThetaRef = useRef(2.04)
  const planetPositionsRef = useRef<Record<string, THREE.Vector3>>({})

  const selectPreset = (id: CameraPresetId) => {
    setPresetId(id)
    setPresetTrigger((n) => n + 1)
  }

  useEffect(() => {
    if (!isRecording) {
      setRecSeconds(0)
      return
    }
    const timer = window.setInterval(() => {
      setRecSeconds((s) => s + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isRecording])

  // Automated hardware-GPU MediaRecorder capture when launched with ?autorecord=80&upload=...
  useEffect(() => {
    if (autoRecordSec <= 0 || !uploadUrl) return
    let stopped = false
    const startTimer = window.setTimeout(() => {
      const canvas = canvasElRef.current
      if (!canvas || typeof MediaRecorder === 'undefined') return
      try {
        const stream = canvas.captureStream(30)
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
            ? 'video/webm;codecs=vp8'
            : 'video/webm'
        const recorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: 20_000_000,
        })
        const chunks: Blob[] = []
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data)
        }
        recorder.onstop = async () => {
          const blob = new Blob(chunks, { type: mimeType })
          await fetch(uploadUrl, {
            method: 'POST',
            body: blob,
            headers: { 'Content-Type': 'video/webm' },
          })
        }
        recorder.start(500)
        window.setTimeout(() => {
          if (!stopped && recorder.state !== 'inactive') {
            recorder.stop()
          }
        }, autoRecordSec * 1000)
      } catch (err) {
        console.error('Auto-record failed:', err)
      }
    }, 1400)

    return () => {
      stopped = true
      window.clearTimeout(startTimer)
    }
  }, [autoRecordSec, uploadUrl])

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      mediaRecorderRef.current?.stop()
      setIsRecording(false)
      return
    }

    const canvas = canvasElRef.current
    if (!canvas || typeof MediaRecorder === 'undefined') return

    try {
      const stream = canvas.captureStream(60)
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm'

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 14_000_000, // High-bitrate FHD quality
      })

      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `galactic-solar-helix-fhd-${Date.now()}.webm`
        document.body.appendChild(a)
        a.click()
        a.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 4000)
      }

      recorder.start(250)
      mediaRecorderRef.current = recorder
      setIsRecording(true)
      // Ensure Cinema Film camera is gliding smoothly when recording starts
      if (presetId !== 'cinema') {
        selectPreset('cinema')
      }
    } catch (err) {
      console.error('FHD video recording error:', err)
    }
  }, [isRecording, presetId])

  const telemetry = useMemo(() => getTelemetry(selectedBodyId), [selectedBodyId])

  return (
    <div className={`stage-shell ${fhdFrame ? 'fhd-frame' : ''}`}>
      <div className="canvas-viewport">
        <Canvas
          dpr={isFilmMode ? 1 : [1.5, 2]}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.06,
          }}
          onCreated={({ gl }) => {
            canvasElRef.current = gl.domElement
          }}
          camera={{
            position: CAMERA_PRESETS.cinema.position,
            fov: 42,
            near: 0.08,
            far: 480,
          }}
          onPointerMissed={() => setSelectedBodyId(null)}
        >
          <color attach="background" args={['#020307']} />
          <ambientLight intensity={0.28} color="#9ab8ff" />
          {/* Warm galactic core fill light */}
          <pointLight position={[0, 2, 0]} color="#ffbe73" intensity={26} distance={95} decay={1.5} />

          <CameraRig
            presetId={presetId}
            presetTrigger={presetTrigger}
            sunPosRef={sunPosRef}
            sunTangentRef={sunTangentRef}
            planetPositionsRef={planetPositionsRef}
            isFilmMode={isFilmMode}
            isShortAspect={isShortAspect}
            onCinemaShotChange={setCinemaShotLabel}
            onUserOrbitInterrupt={() => setPresetId('hero')}
          />

          <DeepStarfield />
          <MilkyWayGalaxy timeScale={timeScale} />

          <GalacticCore
            showFermiBubbles={showFermiBubbles}
            timeScale={timeScale}
            onSelectCore={() => {
              setSelectedBodyId('sgrA')
              selectPreset('blackhole')
            }}
          />

          <GalacticWaveRibbon visible={showWaveSheet} sunThetaRef={sunThetaRef} />

          <SolarHelixSystem
            timeScale={timeScale}
            showHeliosphere={showHeliosphere}
            showTrails={showTrails}
            showLabels={showLabels}
            selectedBodyId={selectedBodyId}
            onSelectBody={(id) => setSelectedBodyId(id)}
            sunPosRef={sunPosRef}
            sunTangentRef={sunTangentRef}
            sunThetaRef={sunThetaRef}
            planetPositionsRef={planetPositionsRef}
          />

          {bloomEnabled && <BloomComposer enabled={bloomEnabled} />}
        </Canvas>
      </div>

      {/* Observatory & Cinema Director HUD (hidden completely in ?film=1 headless capture) */}
      {!isFilmMode && <div className="hud-root">
        <div className="hud-top">
          {hudOpen ? (
            <div className="hud-title-card">
              <div className="hud-kicker">
                FHD 1080P CINEMA · MILKY WAY GALACTIC ORBIT · 230 KM/S
              </div>
              <div className="hud-title">GALACTIC SOLAR HELIX</div>
              <div className="hud-sub">
                Sagittarius A* · Fermi Bubbles · Realistic PBR Solar Vortex
              </div>
              {presetId === 'cinema' && (
                <div className="cinema-shot-pill">
                  <span className="cinema-dot" />
                  {cinemaShotLabel}
                </div>
              )}
            </div>
          ) : (
            <div />
          )}

          <div className="hud-top-right">
            <div className="hud-top-actions">
              <button
                type="button"
                className={`hud-rec-btn ${isRecording ? 'recording' : ''}`}
                onClick={toggleRecording}
                title="Record smooth 60fps FHD video directly from the 3D camera"
              >
                <span className="rec-dot" />
                {isRecording ? `STOP REC ${formatRecTime(recSeconds)}` : 'REC FHD'}
              </button>

              <button
                type="button"
                className={`hud-controls-toggle ${fhdFrame ? 'active-frame' : ''}`}
                onClick={() => setFhdFrame((v) => !v)}
              >
                {fhdFrame ? '16:9 FHD' : 'FULLSCREEN'}
              </button>

              <button
                type="button"
                className="hud-controls-toggle"
                onClick={() => setHudOpen((v) => !v)}
              >
                {hudOpen ? 'HIDE HUD' : 'SHOW HUD'}
              </button>
            </div>

            {hudOpen && telemetry && (
              <div
                className="telemetry-card"
                style={{ borderColor: `${telemetry.accent}66` }}
              >
                <div className="telemetry-head">
                  <div>
                    <div className="telemetry-name" style={{ color: telemetry.accent }}>
                      {telemetry.name}{' '}
                      <span className="telemetry-jp">{telemetry.jpName}</span>
                    </div>
                    <div className="telemetry-sub">{telemetry.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    className="telemetry-close"
                    onClick={() => setSelectedBodyId(null)}
                    aria-label="Close telemetry"
                  >
                    ×
                  </button>
                </div>

                <div className="telemetry-stats">
                  {telemetry.stats.map(([label, val]) => (
                    <div key={label} className="telemetry-stat">
                      <span className="telemetry-stat-label">{label}</span>
                      <span className="telemetry-stat-val">{val}</span>
                    </div>
                  ))}
                </div>

                <p className="telemetry-fact">{telemetry.fact}</p>
              </div>
            )}
          </div>
        </div>

        {hudOpen && (
          <div className="hud-bottom">
            <div className="hud-panel">
              <div className="hud-group">
                <span className="hud-label">Camera</span>
                <div className="hud-btn-row">
                  {PRESET_LIST.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`hud-btn ${presetId === p.id ? 'active' : ''}`}
                      onClick={() => selectPreset(p.id)}
                      title={p.description}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-divider" />

              <div className="hud-group">
                <span className="hud-label">Warp</span>
                <div className="hud-btn-row">
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={`hud-btn ${timeScale === opt.value ? 'active' : ''}`}
                      onClick={() => setTimeScale(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-divider" />

              <div className="hud-group">
                <span className="hud-label">Layers</span>
                <div className="hud-btn-row">
                  <button
                    type="button"
                    className={`hud-btn ${showFermiBubbles ? 'active-red' : ''}`}
                    onClick={() => setShowFermiBubbles((v) => !v)}
                  >
                    Fermi
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${showWaveSheet ? 'active-emerald' : ''}`}
                    onClick={() => setShowWaveSheet((v) => !v)}
                  >
                    Wave
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${showHeliosphere ? 'active-emerald' : ''}`}
                    onClick={() => setShowHeliosphere((v) => !v)}
                  >
                    Heliosphere
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${showTrails ? 'active' : ''}`}
                    onClick={() => setShowTrails((v) => !v)}
                  >
                    Helix
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${showLabels ? 'active' : ''}`}
                    onClick={() => setShowLabels((v) => !v)}
                  >
                    Labels
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${bloomEnabled ? 'active' : ''}`}
                    onClick={() => setBloomEnabled((v) => !v)}
                  >
                    Bloom
                  </button>
                </div>
              </div>
            </div>

            <div className="hud-hint">
              Cinema Film camera active · Drag anytime to take manual 360° control · Click REC FHD to capture 60fps 1080p video
            </div>
          </div>
        )}
      </div>}
    </div>
  )
}
