import { useCallback, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type PixelStyleMode,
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
  { id: 'pixel', label: 'Pixel' },
  { id: 'crisp', label: 'Crisp' },
  { id: 'smooth', label: 'HD' },
]

const PRESET_LIST = Object.values(CAMERA_PRESETS)

function CosmicWorldScene({
  styleMode,
  presetId,
  presetTrigger,
  swimEnabled,
  fishEnabled,
  currentEnabled,
  starlightEnabled,
  parallaxEnabled,
  breachTrigger,
  burstRef,
  whaleWorldPosRef,
  whaleForwardRef,
  onWhaleClick,
}: {
  styleMode: PixelStyleMode
  presetId: CameraPresetId
  presetTrigger: number
  swimEnabled: boolean
  fishEnabled: boolean
  currentEnabled: boolean
  starlightEnabled: boolean
  parallaxEnabled: boolean
  breachTrigger: number
  burstRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
  onWhaleClick: (pos: THREE.Vector3) => void
}) {
  return (
    <>
      <CameraRig
        presetId={presetId}
        presetTrigger={presetTrigger}
        parallaxEnabled={parallaxEnabled}
        whaleWorldPosRef={whaleWorldPosRef}
        whaleForwardRef={whaleForwardRef}
      />

      <NebulaSky />
      <CelestialBodies />
      <CosmicWhale
        swimEnabled={swimEnabled}
        breachTrigger={breachTrigger}
        whaleWorldPosRef={whaleWorldPosRef}
        whaleForwardRef={whaleForwardRef}
        onWhaleClick={onWhaleClick}
      />
      <CosmicFishSchools enabled={fishEnabled} />
      <CosmicReef currentEnabled={currentEnabled} />
      <CosmicStarfield starlightEnabled={starlightEnabled} burstRef={burstRef} />

      <PixelDitherRenderer styleMode={styleMode} />
    </>
  )
}

export default function App() {
  const [styleMode, setStyleMode] = useState<PixelStyleMode>('pixel')
  const [presetId, setPresetId] = useState<CameraPresetId>('artwork')
  const [presetTrigger, setPresetTrigger] = useState(0)
  const [swimEnabled, setSwimEnabled] = useState(true)
  const [fishEnabled, setFishEnabled] = useState(true)
  const [currentEnabled, setCurrentEnabled] = useState(true)
  const [starlightEnabled, setStarlightEnabled] = useState(true)
  const [parallaxEnabled, setParallaxEnabled] = useState(true)
  const [breachTrigger, setBreachTrigger] = useState(0)
  const [hudOpen, setHudOpen] = useState(true)

  const burstRef = useRef<{ origin: THREE.Vector3; age: number }>({
    origin: new THREE.Vector3(0.8, 0.8, 0.6),
    age: -1,
  })
  const whaleWorldPosRef = useRef(new THREE.Vector3(0.7, 1.4, 3.2))
  const whaleForwardRef = useRef(new THREE.Vector3(0.8, 0.3, -0.4).normalize())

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

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <Canvas
        dpr={1}
        gl={{
          antialias: false,
          powerPreference: 'high-performance',
        }}
        camera={{
          position: CAMERA_PRESETS.artwork.position,
          fov: 44,
          near: 0.1,
          far: 220,
        }}
      >
        <CosmicWorldScene
          styleMode={styleMode}
          presetId={presetId}
          presetTrigger={presetTrigger}
          swimEnabled={swimEnabled}
          fishEnabled={fishEnabled}
          currentEnabled={currentEnabled}
          starlightEnabled={starlightEnabled}
          parallaxEnabled={parallaxEnabled}
          breachTrigger={breachTrigger}
          burstRef={burstRef}
          whaleWorldPosRef={whaleWorldPosRef}
          whaleForwardRef={whaleForwardRef}
          onWhaleClick={triggerStarBreach}
        />
      </Canvas>

      <div className="hud-root">
        <div className="hud-top">
          {hudOpen ? (
            <div className="hud-title-card">
              <div className="hud-title">COSMIC WHALE REEF</div>
              <div className="hud-sub">Pixel-Dithered Astral Ocean · Interactive 3D</div>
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
                <span className="hud-label">Living World</span>
                <div className="hud-btn-row">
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
                    Kelp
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
              Move mouse for parallax · Drag to orbit 360° · Scroll to zoom · Click whale for Star Breach
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
