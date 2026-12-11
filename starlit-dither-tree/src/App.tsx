import { useCallback, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type PixelResolutionMode,
} from './scene/palette'
import { StarlitTree } from './scene/StarlitTree'
import { Shoreline } from './scene/Shoreline'
import { Starfield } from './scene/Starfield'
import { LakeReflection } from './scene/LakeReflection'
import { DitherRenderer } from './scene/DitherRenderer'
import { CameraRig } from './scene/CameraRig'
import { NightBirds } from './scene/NightBirds'
import { FallingLeaves } from './scene/FallingLeaves'
import { SkyPhenomena } from './scene/SkyPhenomena'
import { LakeIslands } from './scene/LakeIslands'
import { JumpingFish } from './scene/JumpingFish'
import { StarlitDragon } from './scene/StarlitDragon'
import { WaterDetails } from './scene/WaterDetails'
import { StarlitMountain } from './scene/StarlitMountain'
import { LakeMonster } from './scene/LakeMonster'
import { CinemaDirector } from './scene/CinemaDirector'

const RESOLUTION_OPTIONS: { id: PixelResolutionMode; label: string }[] = [
  { id: 'authentic', label: '1-Bit' },
  { id: 'crisp', label: 'Crisp' },
  { id: 'ultra', label: 'Ultra' },
]

const PRESET_LIST = Object.values(CAMERA_PRESETS)

function WorldScene({
  cinemaMode,
  resolutionMode,
  windEnabled,
  firefliesEnabled,
  birdsEnabled,
  fishEnabled,
  dragonEnabled,
  roarTrigger,
  parallaxEnabled,
  presetId,
  presetTrigger,
}: {
  cinemaMode: boolean
  resolutionMode: PixelResolutionMode
  windEnabled: boolean
  firefliesEnabled: boolean
  birdsEnabled: boolean
  fishEnabled: boolean
  dragonEnabled: boolean
  roarTrigger: number
  parallaxEnabled: boolean
  presetId: CameraPresetId
  presetTrigger: number
}) {
  const lakeRef = useRef<THREE.Mesh | null>(null)
  const lakeMaterialRef = useRef<THREE.ShaderMaterial | null>(null)
  const dragonPosRef = useRef(new THREE.Vector3(0, 99, 0))
  const roarProgressRef = useRef(0)
  const rippleStateRef = useRef<{ origin: THREE.Vector3; age: number }>({
    origin: new THREE.Vector3(0, 0, 0),
    age: -1,
  })

  const handleWaterClick = useCallback((point: THREE.Vector3) => {
    rippleStateRef.current.origin.copy(point)
    rippleStateRef.current.age = 0
  }, [])

  return (
    <>
      {cinemaMode ? (
        <CinemaDirector dragonPosRef={dragonPosRef} />
      ) : (
        <CameraRig
          presetId={presetId}
          presetTrigger={presetTrigger}
          parallaxEnabled={parallaxEnabled}
        />
      )}

      <StarlitTree windEnabled={windEnabled} />
      <Shoreline windEnabled={windEnabled} />
      <LakeIslands windEnabled={windEnabled} />
      <StarlitMountain />
      <WaterDetails windEnabled={windEnabled} />
      <Starfield firefliesEnabled={firefliesEnabled} />
      <NightBirds enabled={birdsEnabled} />
      <StarlitDragon
        enabled={dragonEnabled}
        dragonPosRef={dragonPosRef}
        roarProgressRef={roarProgressRef}
        roarTrigger={roarTrigger}
      />
      <LakeMonster roarProgressRef={roarProgressRef} />
      <JumpingFish enabled={fishEnabled} />
      <FallingLeaves windEnabled={windEnabled} />
      <SkyPhenomena />
      <LakeReflection
        lakeRef={lakeRef}
        materialRef={lakeMaterialRef}
        onWaterClick={handleWaterClick}
      />

      <DitherRenderer
        resolutionMode={resolutionMode}
        windEnabled={windEnabled}
        lakeRef={lakeRef}
        lakeMaterialRef={lakeMaterialRef}
        rippleStateRef={rippleStateRef}
        dragonPosRef={dragonPosRef}
      />
    </>
  )
}

export default function App() {
  const cinemaMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('cinema') === '1'

  const [resolutionMode, setResolutionMode] = useState<PixelResolutionMode>(
    cinemaMode ? 'ultra' : 'authentic',
  )
  const [presetId, setPresetId] = useState<CameraPresetId>('hero')
  const [presetTrigger, setPresetTrigger] = useState(0)
  const [windEnabled, setWindEnabled] = useState(true)
  const [firefliesEnabled, setFirefliesEnabled] = useState(true)
  const [birdsEnabled, setBirdsEnabled] = useState(true)
  const [fishEnabled, setFishEnabled] = useState(true)
  const [dragonEnabled, setDragonEnabled] = useState(true)
  const [roarTrigger, setRoarTrigger] = useState(0)
  const [parallaxEnabled, setParallaxEnabled] = useState(true)
  const [hudOpen, setHudOpen] = useState(true)

  const selectPreset = (id: CameraPresetId) => {
    setPresetId(id)
    setPresetTrigger((n) => n + 1)
  }

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <Canvas
        dpr={1}
        gl={{
          antialias: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: cinemaMode,
        }}
        camera={{
          position: CAMERA_PRESETS.hero.position,
          fov: 42,
          near: 0.1,
          far: 240,
        }}
      >
        <WorldScene
          cinemaMode={cinemaMode}
          resolutionMode={cinemaMode ? 'ultra' : resolutionMode}
          windEnabled={windEnabled}
          firefliesEnabled={firefliesEnabled}
          birdsEnabled={birdsEnabled}
          fishEnabled={fishEnabled}
          dragonEnabled={dragonEnabled}
          roarTrigger={roarTrigger}
          parallaxEnabled={parallaxEnabled}
          presetId={presetId}
          presetTrigger={presetTrigger}
        />
      </Canvas>

      {!cinemaMode && (
      <div className="hud-root">
        <div className="hud-top">
          {hudOpen ? (
            <div className="hud-title-card">
              <div className="hud-title">STARLIT DITHER TREE</div>
              <div className="hud-sub">1-Bit Nocturnal Lake · Interactive 3D</div>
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
                <span className="hud-label">Dither Grid</span>
                <div className="hud-btn-row">
                  {RESOLUTION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`hud-btn ${resolutionMode === opt.id ? 'active' : ''}`}
                      onClick={() => setResolutionMode(opt.id)}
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
                    className={`hud-btn ${dragonEnabled ? 'active' : ''}`}
                    onClick={() => setDragonEnabled((v) => !v)}
                  >
                    Dragon
                  </button>
                  <button
                    type="button"
                    className="hud-btn"
                    style={{ borderColor: '#ff4b2b', color: '#ff6b4a' }}
                    onClick={() => {
                      setDragonEnabled(true)
                      setRoarTrigger((n) => n + 1)
                      selectPreset('mountain')
                    }}
                  >
                    Fire Roar
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${birdsEnabled ? 'active' : ''}`}
                    onClick={() => setBirdsEnabled((v) => !v)}
                  >
                    Birds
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
                    className={`hud-btn ${windEnabled ? 'active' : ''}`}
                    onClick={() => setWindEnabled((v) => !v)}
                  >
                    Breeze
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${firefliesEnabled ? 'active' : ''}`}
                    onClick={() => setFirefliesEnabled((v) => !v)}
                  >
                    Fireflies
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
              Move mouse for parallax · Drag to orbit · Scroll to zoom · Click lake for ripple
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  )
}
