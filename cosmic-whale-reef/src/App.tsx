import { useCallback, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type PixelStyleMode,
  type WhaleFeedingState,
} from './scene/palette'
import { NebulaSky } from './scene/NebulaSky'
import { CosmicWhale } from './scene/CosmicWhale'
import { CelestialBodies } from './scene/CelestialBodies'
import { CosmicFishSchools } from './scene/CosmicFishSchools'
import { CosmicReef } from './scene/CosmicReef'
import { CosmicStarfield } from './scene/CosmicStarfield'
import { PixelDitherRenderer } from './scene/PixelDitherRenderer'
import { CameraRig } from './scene/CameraRig'

const STYLE_OPTIONS: { id: PixelStyleMode; label: string }[] = [
  { id: 'smooth', label: 'HD Realistic' },
  { id: 'crisp', label: 'Crisp' },
  { id: 'pixel', label: 'Pixel' },
]

const SPEED_OPTIONS: { label: string; value: number }[] = [
  { label: '1×', value: 1 },
  { label: '2.5×', value: 2.5 },
  { label: '5×', value: 5 },
]

const PRESET_LIST = Object.values(CAMERA_PRESETS)

function CosmicWorldScene({
  styleMode,
  presetId,
  presetTrigger,
  swimEnabled,
  speedMultiplier,
  fishEnabled,
  currentEnabled,
  starlightEnabled,
  parallaxEnabled,
  breachTrigger,
  feedTrigger,
  burstRef,
  whaleWorldPosRef,
  whaleForwardRef,
  feedingStateRef,
  onWhaleClick,
  onFishEaten,
}: {
  styleMode: PixelStyleMode
  presetId: CameraPresetId
  presetTrigger: number
  swimEnabled: boolean
  speedMultiplier: number
  fishEnabled: boolean
  currentEnabled: boolean
  starlightEnabled: boolean
  parallaxEnabled: boolean
  breachTrigger: number
  feedTrigger: number
  burstRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
  feedingStateRef: React.RefObject<WhaleFeedingState>
  onWhaleClick: (pos: THREE.Vector3) => void
  onFishEaten: (total: number) => void
}) {
  return (
    <>
      <CameraRig
        presetId={presetId}
        presetTrigger={presetTrigger}
        parallaxEnabled={parallaxEnabled}
        speedMultiplier={speedMultiplier}
        whaleWorldPosRef={whaleWorldPosRef}
        whaleForwardRef={whaleForwardRef}
        feedingStateRef={feedingStateRef}
      />

      <NebulaSky speedMultiplier={speedMultiplier} />
      <CelestialBodies speedMultiplier={speedMultiplier} />
      <CosmicWhale
        swimEnabled={swimEnabled}
        speedMultiplier={speedMultiplier}
        breachTrigger={breachTrigger}
        feedTrigger={feedTrigger}
        whaleWorldPosRef={whaleWorldPosRef}
        whaleForwardRef={whaleForwardRef}
        feedingStateRef={feedingStateRef}
        onWhaleClick={onWhaleClick}
      />
      <CosmicFishSchools
        enabled={fishEnabled}
        speedMultiplier={speedMultiplier}
        feedingStateRef={feedingStateRef}
        onFishEaten={(total) => onFishEaten(total)}
      />
      <CosmicReef currentEnabled={currentEnabled} speedMultiplier={speedMultiplier} />
      <CosmicStarfield
        starlightEnabled={starlightEnabled}
        speedMultiplier={speedMultiplier}
        burstRef={burstRef}
        feedingStateRef={feedingStateRef}
      />

      <PixelDitherRenderer styleMode={styleMode} />
    </>
  )
}

export default function App() {
  // Default to ultra-crisp HD Realistic mode (Crisp & Pixel modes remain selectable in HUD)
  const [styleMode, setStyleMode] = useState<PixelStyleMode>('smooth')
  const [presetId, setPresetId] = useState<CameraPresetId>('artwork')
  const [presetTrigger, setPresetTrigger] = useState(0)
  const [swimEnabled, setSwimEnabled] = useState(true)
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1)
  const [fishEnabled, setFishEnabled] = useState(true)
  const [currentEnabled, setCurrentEnabled] = useState(true)
  const [starlightEnabled, setStarlightEnabled] = useState(true)
  const [parallaxEnabled, setParallaxEnabled] = useState(true)
  const [breachTrigger, setBreachTrigger] = useState(0)
  const [feedTrigger, setFeedTrigger] = useState(0)
  const [eatenCount, setEatenCount] = useState(0)
  const [hudOpen, setHudOpen] = useState(true)

  const burstRef = useRef<{ origin: THREE.Vector3; age: number }>({
    origin: new THREE.Vector3(0.8, 0.8, 0.6),
    age: -1,
  })
  const whaleWorldPosRef = useRef(new THREE.Vector3(-4.5, 1.4, 5.2))
  const whaleForwardRef = useRef(new THREE.Vector3(0.88, 0.14, -0.25).normalize())
  const feedingStateRef = useRef<WhaleFeedingState>({
    mouthPos: new THREE.Vector3(1.0, 1.4, 4.0),
    mouthForward: new THREE.Vector3(0.88, 0.14, -0.25).normalize(),
    mouthOpen: 0,
    hasPreyTarget: false,
    preyTargetPos: new THREE.Vector3(0, 1, 0),
    preyDensity: 0,
    eatenCount: 0,
    lastEatAge: -1,
    lastEatPos: new THREE.Vector3(0, 0, 0),
  })

  const selectPreset = (id: CameraPresetId) => {
    setPresetId(id)
    setPresetTrigger((n) => n + 1)
  }

  const triggerStarBreach = useCallback((origin?: THREE.Vector3) => {
    setSwimEnabled(true)
    setBreachTrigger((n) => n + 1)
    burstRef.current.origin.copy(origin ?? whaleWorldPosRef.current)
    burstRef.current.age = 0
  }, [])

  const triggerLungeFeed = useCallback(() => {
    setSwimEnabled(true)
    setFishEnabled(true)
    setFeedTrigger((n) => n + 1)
  }, [])

  return (
    <div
      className={`whale-stage-shell ${styleMode !== 'smooth' ? 'is-pixelated' : ''}`}
    >
      <Canvas
        dpr={[1, 2]}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        camera={{
          position: CAMERA_PRESETS.artwork.position,
          fov: 44,
          near: 0.2,
          far: 1400,
        }}
      >
        <CosmicWorldScene
          styleMode={styleMode}
          presetId={presetId}
          presetTrigger={presetTrigger}
          swimEnabled={swimEnabled}
          speedMultiplier={speedMultiplier}
          fishEnabled={fishEnabled}
          currentEnabled={currentEnabled}
          starlightEnabled={starlightEnabled}
          parallaxEnabled={parallaxEnabled}
          breachTrigger={breachTrigger}
          feedTrigger={feedTrigger}
          burstRef={burstRef}
          whaleWorldPosRef={whaleWorldPosRef}
          whaleForwardRef={whaleForwardRef}
          feedingStateRef={feedingStateRef}
          onWhaleClick={triggerStarBreach}
          onFishEaten={setEatenCount}
        />
      </Canvas>

      <div className="hud-root">
        <div className="hud-top">
          {hudOpen ? (
            <div className="hud-title-card">
              <div className="hud-title">COSMIC WHALE REEF</div>
              <div className="hud-sub">
                Living Astral Ocean · Seagrass Meadow · Lunge-Feeding Whale
              </div>
              <div className="hud-pills-row">
                <div className="hud-feed-pill">
                  <span className="feed-dot" />
                  <span>FISH EATEN: {eatenCount}</span>
                </div>
                {speedMultiplier > 1 && (
                  <div className="hud-speed-pill">
                    <span>⚡ {speedMultiplier}× SPEED</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div />
          )}

          <button
            type="button"
            className="hud-controls-toggle"
            onClick={() => setHudOpen((v) => !v)}
          >
            {hudOpen ? 'HIDE UI' : 'SHOW UI'}
          </button>
        </div>

        {hudOpen && (
          <div className="hud-bottom">
            <div className="hud-panel">
              <div className="hud-group">
                <span className="hud-label">View</span>
                <div className="hud-btn-row">
                  {PRESET_LIST.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`hud-btn ${presetId === p.id ? 'active' : ''}`}
                      onClick={() => selectPreset(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-group">
                <span className="hud-label">Speed</span>
                <div className="hud-btn-row">
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`hud-btn speed-btn ${speedMultiplier === opt.value ? 'active' : ''}`}
                      onClick={() => {
                        setSwimEnabled(true)
                        setSpeedMultiplier(opt.value)
                      }}
                    >
                      {opt.value > 1 ? `⚡ ${opt.label}` : opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-group">
                <span className="hud-label">Render</span>
                <div className="hud-btn-row">
                  {STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`hud-btn ${styleMode === opt.id ? 'active' : ''}`}
                      onClick={() => setStyleMode(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-group">
                <span className="hud-label">Ocean Life</span>
                <div className="hud-btn-row">
                  <button
                    type="button"
                    className="hud-btn feed-btn"
                    onClick={triggerLungeFeed}
                  >
                    ◉ Lunge &amp; Feed
                  </button>
                  <button
                    type="button"
                    className="hud-btn breach-btn"
                    onClick={() => triggerStarBreach()}
                  >
                    ✦ Star Breach
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${swimEnabled ? 'active' : ''}`}
                    onClick={() => setSwimEnabled((v) => !v)}
                  >
                    Whale
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${fishEnabled ? 'active' : ''}`}
                    onClick={() => setFishEnabled((v) => !v)}
                  >
                    Fish
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${currentEnabled ? 'active' : ''}`}
                    onClick={() => setCurrentEnabled((v) => !v)}
                  >
                    Seagrass
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${starlightEnabled ? 'active' : ''}`}
                    onClick={() => setStarlightEnabled((v) => !v)}
                  >
                    Stars
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${parallaxEnabled ? 'active' : ''}`}
                    onClick={() => setParallaxEnabled((v) => !v)}
                  >
                    Parallax
                  </button>
                </div>
              </div>
            </div>

            <div className="hud-hint">
              Drag to orbit 360° · Scroll to zoom · Switch to Feeding Cam or click Lunge &amp; Feed to watch the whale eat fish
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
