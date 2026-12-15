import { useCallback, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  MOOD_THEMES,
  type CameraPresetId,
  type MoodPresetId,
  type RenderStyleMode,
} from './scene/palette'
import { LibraryArchitecture } from './scene/LibraryArchitecture'
import { GothicWindowExterior } from './scene/GothicWindowExterior'
import { LibraryFloor } from './scene/LibraryFloor'
import { BookshelvesAndBooks } from './scene/BookshelvesAndBooks'
import { ReaderVignette } from './scene/ReaderVignette'
import { GoldenAtmosphere } from './scene/GoldenAtmosphere'
import { CameraRig } from './scene/CameraRig'
import { CinemaPostProcessor } from './scene/CinemaPostProcessor'

const STYLE_OPTIONS: { id: RenderStyleMode; label: string }[] = [
  { id: 'cinema', label: 'Anime Cinema' },
  { id: 'crisp', label: 'Crisp Pixel' },
  { id: 'pixel', label: 'Retro Pixel' },
]

const MOOD_LIST = Object.values(MOOD_THEMES)
const PRESET_LIST = Object.values(CAMERA_PRESETS)

function LibraryScene({
  mood,
  renderStyle,
  sunbeamsEnabled,
  dustEnabled,
  breezeEnabled,
  parallaxEnabled,
  lampOn,
  chandeliersOn,
  presetId,
  presetTrigger,
  onToggleLamp,
  onToggleChandeliers,
}: {
  mood: MoodPresetId
  renderStyle: RenderStyleMode
  sunbeamsEnabled: boolean
  dustEnabled: boolean
  breezeEnabled: boolean
  parallaxEnabled: boolean
  lampOn: boolean
  chandeliersOn: boolean
  presetId: CameraPresetId
  presetTrigger: number
  onToggleLamp: () => void
  onToggleChandeliers: () => void
}) {
  const theme = MOOD_THEMES[mood]
  const sparkRef = useRef<{ origin: THREE.Vector3; age: number }>({
    origin: new THREE.Vector3(0, 0, -4.5),
    age: -1,
  })

  const handleFloorClick = useCallback((pt: THREE.Vector3) => {
    sparkRef.current.origin.copy(pt)
    sparkRef.current.age = 0
  }, [])

  const handleReaderClick = useCallback(() => {
    sparkRef.current.origin.set(-0.65, 0, -5.65)
    sparkRef.current.age = 0
  }, [])

  return (
    <>
      <color attach="background" args={[theme.bgHex]} />
      <fog attach="fog" args={[theme.fogHex, theme.fogNear, theme.fogFar]} />

      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity * 0.46} />

      {/* Main Shadow-Casting Golden Sunset Key Light Streaming Through the Gothic Window */}
      <directionalLight
        position={[-4.8, 12.2, -19.5]}
        color={theme.sunDirColor}
        intensity={theme.sunDirIntensity * 1.45}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={42}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={16}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0005}
      />

      {/* Warm Golden Window Bounce Light Filling the Cathedral */}
      <pointLight
        position={[-1.0, 5.4, -8.2]}
        color={theme.rimGold}
        intensity={58}
        distance={26}
        decay={1.6}
      />
      <hemisphereLight args={[theme.skyGlow, theme.bgHex, 0.58]} />

      <CameraRig
        presetId={presetId}
        presetTrigger={presetTrigger}
        parallaxEnabled={parallaxEnabled}
      />

      <GothicWindowExterior mood={mood} breezeEnabled={breezeEnabled} />
      <LibraryArchitecture
        mood={mood}
        chandeliersOn={chandeliersOn}
        onToggleChandeliers={onToggleChandeliers}
      />
      <LibraryFloor mood={mood} sparkRef={sparkRef} onFloorClick={handleFloorClick} />
      <BookshelvesAndBooks mood={mood} />
      <ReaderVignette
        mood={mood}
        lampOn={lampOn}
        onToggleLamp={onToggleLamp}
        onReaderClick={handleReaderClick}
      />
      <GoldenAtmosphere
        mood={mood}
        sunbeamsEnabled={sunbeamsEnabled}
        dustEnabled={dustEnabled}
      />

      <CinemaPostProcessor renderStyle={renderStyle} mood={mood} />
    </>
  )
}

export default function App() {
  const [renderStyle, setRenderStyle] = useState<RenderStyleMode>('cinema')
  const [mood, setMood] = useState<MoodPresetId>('golden-sunset')
  const [presetId, setPresetId] = useState<CameraPresetId>('hero')
  const [presetTrigger, setPresetTrigger] = useState(0)

  const [sunbeamsEnabled, setSunbeamsEnabled] = useState(true)
  const [dustEnabled, setDustEnabled] = useState(true)
  const [breezeEnabled, setBreezeEnabled] = useState(true)
  const [parallaxEnabled, setParallaxEnabled] = useState(true)
  const [lampOn, setLampOn] = useState(true)
  const [chandeliersOn, setChandeliersOn] = useState(true)
  const [hudOpen, setHudOpen] = useState(true)

  const selectPreset = (id: CameraPresetId) => {
    setPresetId(id)
    setPresetTrigger((n) => n + 1)
  }

  return (
    <main style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        camera={{
          position: CAMERA_PRESETS.hero.position,
          fov: CAMERA_PRESETS.hero.fov,
          near: 0.1,
          far: 90,
        }}
      >
        <LibraryScene
          mood={mood}
          renderStyle={renderStyle}
          sunbeamsEnabled={sunbeamsEnabled}
          dustEnabled={dustEnabled}
          breezeEnabled={breezeEnabled}
          parallaxEnabled={parallaxEnabled}
          lampOn={lampOn}
          chandeliersOn={chandeliersOn}
          presetId={presetId}
          presetTrigger={presetTrigger}
          onToggleLamp={() => setLampOn((v) => !v)}
          onToggleChandeliers={() => setChandeliersOn((v) => !v)}
        />
      </Canvas>

      <div className="hud-root">
        <div className="hud-top">
          {hudOpen ? (
            <div className="hud-title-card">
              <div className="hud-title">GOLDEN GOTHIC LIBRARY</div>
              <div className="hud-sub">360° Anime Cinema Cathedral · HDR PBR &amp; Bloom</div>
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
                      className={`hud-btn ${renderStyle === opt.id ? 'active' : ''}`}
                      onClick={() => setRenderStyle(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-group">
                <span className="hud-label">Mood</span>
                <div className="hud-btn-row">
                  {MOOD_LIST.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`hud-btn ${mood === m.id ? 'active' : ''}`}
                      onClick={() => setMood(m.id)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hud-group">
                <span className="hud-label">Sanctuary</span>
                <div className="hud-btn-row">
                  <button
                    type="button"
                    className={`hud-btn ${sunbeamsEnabled ? 'active' : ''}`}
                    onClick={() => setSunbeamsEnabled((v) => !v)}
                  >
                    Sunbeams
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${dustEnabled ? 'active' : ''}`}
                    onClick={() => setDustEnabled((v) => !v)}
                  >
                    Dust
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${lampOn ? 'active' : ''}`}
                    onClick={() => setLampOn((v) => !v)}
                  >
                    Lamp
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${chandeliersOn ? 'active' : ''}`}
                    onClick={() => setChandeliersOn((v) => !v)}
                  >
                    Chandeliers
                  </button>
                  <button
                    type="button"
                    className={`hud-btn ${breezeEnabled ? 'active' : ''}`}
                    onClick={() => setBreezeEnabled((v) => !v)}
                  >
                    Breeze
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
              WASD / Scroll walk · Drag 360° or Q/E turn · Click lamp, chandeliers, or floor
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
