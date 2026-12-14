import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  PLANETS,
  SPECIAL_BODIES,
  type BodyTelemetry,
  type CameraPresetId,
  type QualityTier,
} from './scene/galacticMath'
import { GalacticCore } from './scene/GalacticCore'
import { MilkyWayGalaxy } from './scene/MilkyWayGalaxy'
import { GalacticWaveRibbon } from './scene/GalacticWaveRibbon'
import { SolarHelixSystem } from './scene/SolarHelixSystem'
import { DeepStarfield } from './scene/DeepStarfield'
import { BloomComposer } from './scene/BloomComposer'
import { CameraRig } from './scene/CameraRig'
import {
  startFhdCanvasRecording,
  type FhdRecorderHandle,
  type FhdRecordingResult,
} from './scene/fhdRecorder'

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
    subtitle: 'Keplerian Helical Orbit Planet',
    accent: planet.color,
    stats: [
      ['Semi-Major', planet.distanceAU],
      ['Orbital Period', planet.orbitalPeriod],
      ['Eccentricity', planet.realEccentricity],
      ['Axial Tilt', planet.realAxialTilt],
      ['Inclination', `${planet.inclinationDeg.toFixed(2)}°`],
      ['Ecliptic Tilt', '60.2° Gal'],
    ],
    fact: planet.fact,
  }
}

function formatRecTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function parseInitialPreset(param: string | null): CameraPresetId {
  if (param && param in CAMERA_PRESETS) {
    return param as CameraPresetId
  }
  return 'cinema'
}

export default function App() {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), [])
  const isFilmMode = urlParams.get('film') === '1'
  const isShortAspect = urlParams.get('aspect') === 'short'
  const initialBloom = urlParams.get('bloom') === '0' ? false : !isFilmMode
  const autoRecordSec = Number(urlParams.get('autorecord') || '0')
  const uploadUrl = urlParams.get('upload') || ''
  const isMobileViewport = useMemo(
    () => typeof window !== 'undefined' && window.innerWidth <= 768,
    []
  )
  const initialPreset = parseInitialPreset(urlParams.get('preset'))

  const [presetId, setPresetId] = useState<CameraPresetId>(initialPreset)
  const [presetTrigger, setPresetTrigger] = useState(0)
  const [cinemaShotLabel, setCinemaShotLabel] = useState(
    'ACT I · MILKY WAY BARRED SPIRAL & SOLAR HELIX'
  )
  const [timeScale, setTimeScale] = useState(1)
  const [quality, setQuality] = useState<QualityTier>(isMobileViewport ? 'high' : 'ultra')
  const [showFermiBubbles, setShowFermiBubbles] = useState(true)
  const [showDustAndNebulae, setShowDustAndNebulae] = useState(true)
  const [showAsteroidBelt, setShowAsteroidBelt] = useState(true)
  const [showWaveSheet, setShowWaveSheet] = useState(true)
  const [showHeliosphere, setShowHeliosphere] = useState(true)
  const [showTrails, setShowTrails] = useState(true)
  const [showLabels, setShowLabels] = useState(false)
  const [bloomEnabled, setBloomEnabled] = useState(initialBloom)
  const [fhdFrame, setFhdFrame] = useState(!isFilmMode && !isMobileViewport)
  const [hudOpen, setHudOpen] = useState(!isFilmMode)
  const [selectedBodyId, setSelectedBodyId] = useState<string | null>(null)

  // True 1920×1080 FHD Video Recording & Preview state
  const [isRecording, setIsRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const [recCodecLabel, setRecCodecLabel] = useState('1080p60')
  const [recError, setRecError] = useState<string | null>(null)
  const [recordedVideo, setRecordedVideo] = useState<FhdRecordingResult | null>(null)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1920
  )

  const viewportBoxRef = useRef<HTMLDivElement | null>(null)
  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  const fhdRecorderRef = useRef<FhdRecorderHandle | null>(null)
  const prevFhdFrameRef = useRef<boolean | null>(null)
  const recStartRafRef = useRef<number>(0)
  const recordedVideoUrlRef = useRef<string | null>(null)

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

  useEffect(() => {
    const el = viewportBoxRef.current
    if (!el) return
    const updateWidth = () => setViewportWidth(Math.max(320, el.clientWidth))
    updateWidth()
    const ro = new ResizeObserver(updateWidth)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(recStartRafRef.current)
      fhdRecorderRef.current?.stop()
      if (recordedVideoUrlRef.current) {
        URL.revokeObjectURL(recordedVideoUrlRef.current)
      }
    }
  }, [])

  const downloadRecordedVideo = useCallback((video: FhdRecordingResult) => {
    const a = document.createElement('a')
    a.href = video.url
    a.download = `galactic-solar-helix-fhd-1080p-${Date.now()}.${video.extension}`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }, [])

  const startFreshRecording = useCallback(() => {
    setRecError(null)
    setShowVideoModal(false)

    if (!canvasElRef.current || typeof MediaRecorder === 'undefined') {
      setRecError('Video recording is not supported in this browser.')
      return
    }

    // Lock 16:9 FHD framing while recording so the WebGL camera matches 1920×1080 1:1
    prevFhdFrameRef.current = fhdFrame
    if (!fhdFrame) {
      setFhdFrame(true)
    }

    setIsRecording(true)
    setRecSeconds(0)

    // Wait two frames so the canvas & BloomComposer lock onto full >=1920×1080 native pixels before frame 1
    window.cancelAnimationFrame(recStartRafRef.current)
    recStartRafRef.current = window.requestAnimationFrame(() => {
      recStartRafRef.current = window.requestAnimationFrame(() => {
        const handle = startFhdCanvasRecording(() => canvasElRef.current, {
          onComplete: (result) => {
            if (recordedVideoUrlRef.current) {
              URL.revokeObjectURL(recordedVideoUrlRef.current)
            }
            recordedVideoUrlRef.current = result.url
            setRecordedVideo(result)
            setShowVideoModal(true)
            setIsRecording(false)
            fhdRecorderRef.current = null
            if (prevFhdFrameRef.current === false) {
              setFhdFrame(false)
            }
            prevFhdFrameRef.current = null
          },
          onError: (msg) => {
            setRecError(msg)
            setIsRecording(false)
            fhdRecorderRef.current = null
            if (prevFhdFrameRef.current === false) {
              setFhdFrame(false)
            }
            prevFhdFrameRef.current = null
          },
        })

        if (handle) {
          fhdRecorderRef.current = handle
          setRecCodecLabel(handle.codecLabel)
        } else {
          setIsRecording(false)
        }
      })
    })
  }, [fhdFrame])

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      window.cancelAnimationFrame(recStartRafRef.current)
      if (fhdRecorderRef.current) {
        fhdRecorderRef.current.stop()
      } else {
        setIsRecording(false)
        if (prevFhdFrameRef.current === false) {
          setFhdFrame(false)
        }
        prevFhdFrameRef.current = null
      }
      return
    }
    startFreshRecording()
  }, [isRecording, startFreshRecording])

  // Ensure WebGL renders at >= 1920×1080 native physical pixels whenever recording FHD!
  const canvasDpr = useMemo<number | [number, number]>(() => {
    if (isFilmMode) return 1
    if (isRecording) {
      const targetScale = 1920 / Math.max(640, viewportWidth)
      return Math.min(3, Math.max(1.5, Math.ceil(targetScale * 20) / 20))
    }
    return quality === 'ultra' ? [1.5, 2] : [1, 1.5]
  }, [isFilmMode, isRecording, viewportWidth, quality])

  const telemetry = useMemo(() => getTelemetry(selectedBodyId), [selectedBodyId])

  return (
    <div className={`stage-shell ${fhdFrame ? 'fhd-frame' : ''}`}>
      <div className="canvas-viewport" ref={viewportBoxRef}>
        <Canvas
          dpr={canvasDpr}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          onCreated={({ gl }) => {
            canvasElRef.current = gl.domElement
          }}
          camera={{
            position: CAMERA_PRESETS[initialPreset].position,
            fov: 42,
            near: 0.06,
            far: 560,
          }}
          onPointerMissed={() => setSelectedBodyId(null)}
        >
          <color attach="background" args={['#010205']} />
          {/* Low ambient light preserves dramatic real-space day/night terminators & Earth night lights */}
          <ambientLight intensity={0.11} color="#84a4db" />
          {/* Subtle warm galactic bulge radiance */}
          <pointLight position={[0, 1.5, 0]} color="#ffb96e" intensity={18} distance={92} decay={1.6} />

          <CameraRig
            presetId={presetId}
            presetTrigger={presetTrigger}
            sunPosRef={sunPosRef}
            sunTangentRef={sunTangentRef}
            planetPositionsRef={planetPositionsRef}
            isFilmMode={isFilmMode}
            isShortAspect={isShortAspect || isMobileViewport}
            onCinemaShotChange={setCinemaShotLabel}
            onUserOrbitInterrupt={() => setPresetId('hero')}
          />

          <DeepStarfield quality={quality} />
          <MilkyWayGalaxy
            timeScale={timeScale}
            quality={quality}
            showDustAndNebulae={showDustAndNebulae}
          />

          <GalacticCore
            showFermiBubbles={showFermiBubbles}
            timeScale={timeScale}
            quality={quality}
            onSelectCore={() => {
              setSelectedBodyId('sgrA')
              selectPreset('blackhole')
            }}
          />

          <GalacticWaveRibbon visible={showWaveSheet} sunThetaRef={sunThetaRef} />

          <SolarHelixSystem
            timeScale={timeScale}
            quality={quality}
            showHeliosphere={showHeliosphere}
            showTrails={showTrails}
            showAsteroidBelt={showAsteroidBelt}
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

      {/* Observatory & Cinema Director HUD */}
      {!isFilmMode && (
        <div className="hud-root">
          <div className="hud-top">
            {hudOpen ? (
              <div className="hud-title-card">
                <div className="hud-kicker">
                  MILKY WAY SBbc · ORION-CYGNUS SPUR · 232 KM/S · 60.2° ECLIPTIC
                </div>
                <div className="hud-title">GALACTIC SOLAR HELIX</div>
                <div className="hud-sub">
                  Raymarched Sagittarius A* · Fermi/eROSITA Bubbles · 2K Keplerian Solar System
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
                  className={`hud-controls-toggle ${quality === 'ultra' ? 'active-ultra' : ''}`}
                  onClick={() => setQuality((q) => (q === 'ultra' ? 'high' : 'ultra'))}
                  title="Switch between Ultra (86k stars, 96-step raymarch) and High quality"
                >
                  {quality === 'ultra' ? 'ULTRA HD' : 'HIGH'}
                </button>

                <button
                  type="button"
                  className={`hud-rec-btn ${isRecording ? 'recording' : ''}`}
                  onClick={toggleRecording}
                  title="Record crisp 1920×1080 Full HD 60fps video (24 Mbps) and preview immediately"
                >
                  <span className="rec-dot" />
                  {isRecording ? `STOP ${formatRecTime(recSeconds)} · FHD` : 'REC FHD 1080p'}
                </button>

                {recordedVideo && !isRecording && (
                  <button
                    type="button"
                    className="hud-controls-toggle active-video"
                    onClick={() => setShowVideoModal(true)}
                    title="Watch or download your last recorded 1080p FHD video"
                  >
                    ▶ WATCH FHD
                  </button>
                )}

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
                      className={`hud-btn ${showDustAndNebulae ? 'active' : ''}`}
                      onClick={() => setShowDustAndNebulae((v) => !v)}
                    >
                      Nebulae
                    </button>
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
                      className={`hud-btn ${showAsteroidBelt ? 'active' : ''}`}
                      onClick={() => setShowAsteroidBelt((v) => !v)}
                    >
                      Belts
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
                Click any planet, the Sun, or Sagittarius A* for live telemetry · Drag anytime for 360° manual orbit
              </div>
            </div>
          )}
        </div>
      )}
      {/* Live FHD Recording Status Pill */}
      {isRecording && !isFilmMode && (
        <div className="rec-live-banner" role="status" aria-live="polite">
          <span className="rec-live-dot" />
          <span>REC 1920×1080 FHD · 60 FPS · {recCodecLabel}</span>
          <span className="rec-live-time">{formatRecTime(recSeconds)}</span>
        </div>
      )}

      {/* Recording Error Toast */}
      {recError && !isFilmMode && (
        <div className="rec-error-toast" role="alert">
          <span>{recError}</span>
          <button type="button" onClick={() => setRecError(null)} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      {/* Cinema FHD 1080p Video Preview & Download Modal */}
      {showVideoModal && recordedVideo && (
        <div
          className="video-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="FHD Video Preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowVideoModal(false)
          }}
        >
          <div className="video-modal-card">
            <div className="video-modal-head">
              <div>
                <div className="video-modal-title">FHD 1080p RECORDING PREVIEW</div>
                <div className="video-meta-pills">
                  <span className="video-pill video-pill-hd">
                    {recordedVideo.width} × {recordedVideo.height} FHD
                  </span>
                  <span className="video-pill">{recordedVideo.fps} FPS</span>
                  <span className="video-pill">{recordedVideo.codecLabel}</span>
                  <span className="video-pill">{formatRecTime(recordedVideo.durationSec)}</span>
                  <span className="video-pill">{recordedVideo.sizeMB} MB</span>
                </div>
              </div>
              <button
                type="button"
                className="video-modal-close"
                onClick={() => setShowVideoModal(false)}
                aria-label="Close video preview"
              >
                ×
              </button>
            </div>

            <div className="video-player-stage">
              <video
                key={recordedVideo.url}
                src={recordedVideo.url}
                className="video-modal-video"
                controls
                autoPlay
                loop
                playsInline
                preload="auto"
              />
            </div>

            <div className="video-modal-actions">
              <button
                type="button"
                className="video-action-btn primary"
                onClick={() => downloadRecordedVideo(recordedVideo)}
              >
                ⬇ DOWNLOAD FHD (.{recordedVideo.extension.toUpperCase()})
              </button>
              <button
                type="button"
                className="video-action-btn record-new"
                onClick={startFreshRecording}
              >
                ● RECORD NEW FHD
              </button>
              <button
                type="button"
                className="video-action-btn"
                onClick={() => setShowVideoModal(false)}
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
