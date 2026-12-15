import { useCallback, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  MEMORY_QUOTES,
  MOOD_THEMES,
  type CameraPresetId,
  type MoodPresetId,
  type RenderStyleMode,
} from './scene/palette'
import { HallwayArchitecture } from './scene/HallwayArchitecture'
import { ClassroomDoors } from './scene/ClassroomDoors'
import { HallwayFloor } from './scene/HallwayFloor'
import { SunlitMeadows } from './scene/SunlitMeadows'
import { Sunbeams } from './scene/Sunbeams'
import { MemoryDoorway } from './scene/MemoryDoorway'
import { NostalgicProps } from './scene/NostalgicProps'
import { DustMotes } from './scene/DustMotes'
import { OutsideWorld } from './scene/OutsideWorld'
import { CameraRig } from './scene/CameraRig'
import { PixelPostProcessor } from './scene/PixelPostProcessor'

const STYLE_OPTIONS: { id: RenderStyleMode; label: string }[] = [
  { id: 'pixel', label: 'Pixel Art' },
  { id: 'crisp', label: 'Crisp' },
  { id: 'smooth', label: 'Smooth HD' },
]

const MOOD_LIST = Object.values(MOOD_THEMES)
const PRESET_LIST = Object.values(CAMERA_PRESETS)

function HallwayScene({
  mood,
  renderStyle,
  sunbeamsEnabled,
  dustEnabled,
  breezeEnabled,
  parallaxEnabled,
  presetId,
  presetTrigger,
  onStoryInteract,
}: {
  mood: MoodPresetId
  renderStyle: RenderStyleMode
  sunbeamsEnabled: boolean
  dustEnabled: boolean
  breezeEnabled: boolean
  parallaxEnabled: boolean
  presetId: CameraPresetId
  presetTrigger: number
  onStoryInteract: (label: string) => void
}) {
  const theme = MOOD_THEMES[mood]
  const rippleRef = useRef<{ origin: THREE.Vector3; age: number }>({
    origin: new THREE.Vector3(0, 0, 0),
    age: -1,
  })

  const handleFloorClick = useCallback((point: THREE.Vector3) => {
    rippleRef.current.origin.copy(point)
    rippleRef.current.age = 0
  }, [])

  return (
    <>
      <color attach="background" args={[theme.bgHex]} />
      <fog attach="fog" args={[theme.fogHex, theme.fogNear, theme.fogFar]} />

      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />
      <directionalLight
        position={[14, 11, 6]}
        color={theme.dirColor}
        intensity={theme.dirIntensity}
      />
      <hemisphereLight args={[theme.sunColor, theme.trimColor, 0.55]} />

      <CameraRig
        presetId={presetId}
        presetTrigger={presetTrigger}
        parallaxEnabled={parallaxEnabled}
      />

      <HallwayArchitecture mood={mood} />
      <ClassroomDoors mood={mood} breezeEnabled={breezeEnabled} />
      <OutsideWorld mood={mood} breezeEnabled={breezeEnabled} />
      <HallwayFloor mood={mood} rippleRef={rippleRef} onFloorClick={handleFloorClick} />
      <SunlitMeadows mood={mood} breezeEnabled={breezeEnabled} />
      <Sunbeams mood={mood} enabled={sunbeamsEnabled} />
      <MemoryDoorway mood={mood} />
      <NostalgicProps breezeEnabled={breezeEnabled} onStoryInteract={onStoryInteract} />
      <DustMotes enabled={dustEnabled} />

      <PixelPostProcessor renderStyle={renderStyle} mood={mood} />
    </>
  )
}

export default function App() {
  const cleanMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('clean') === '1'

  const [renderStyle, setRenderStyle] = useState<RenderStyleMode>('pixel')
  const [mood, setMood] = useState<MoodPresetId>('sunset-rose')
  const [presetId, setPresetId] = useState<CameraPresetId>('hero')
  const [presetTrigger, setPresetTrigger] = useState(0)

  const [sunbeamsEnabled, setSunbeamsEnabled] = useState(true)
  const [dustEnabled, setDustEnabled] = useState(true)
  const [breezeEnabled, setBreezeEnabled] = useState(true)
  const [parallaxEnabled, setParallaxEnabled] = useState(true)
  const [captionVisible, setCaptionVisible] = useState(true)
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [hudOpen, setHudOpen] = useState(!cleanMode)

  const selectPreset = (id: CameraPresetId) => {
    setPresetId(id)
    setPresetTrigger((n) => n + 1)
  }

  const cycleQuote = useCallback(() => {
    setCaptionVisible(true)
    setQuoteIdx((idx) => (idx + 1) % MEMORY_QUOTES.length)
  }, [])

  return (
    <main style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <Canvas
        dpr={1}
        gl={{
          antialias: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        }}
        camera={{
          position: CAMERA_PRESETS.hero.position,
          fov: CAMERA_PRESETS.hero.fov,
          near: 0.1,
          far: 120,
        }}
      >
        <HallwayScene
          mood={mood}
          renderStyle={renderStyle}
          sunbeamsEnabled={sunbeamsEnabled}
          dustEnabled={dustEnabled}
          breezeEnabled={breezeEnabled}
          parallaxEnabled={parallaxEnabled}
          presetId={presetId}
          presetTrigger={presetTrigger}
          onStoryInteract={cycleQuote}
        />
      </Canvas>

      {/* Poetic caption pill matching the reference artwork */}
      {captionVisible && (
        <div className={`memory-caption-wrap ${hudOpen ? 'lifted' : ''}`}>
          <button
            type="button"
            className="memory-caption"
            onClick={cycleQuote}
            title="Click to read another memory"
          >
            {MEMORY_QUOTES[quoteIdx]}
          </button>
        </div>
      )}

      {!cleanMode && (
        <div className="hud-root">
          <div className="hud-top">
            {hudOpen ? (
              <div className="hud-title-card">
                <div className="hud-title">SUNLIT PAST HALLWAY</div>
                <div className="hud-sub">Nostalgic Pixel 3D Corridor · Interactive</div>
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
                  <span className="hud-label">Atmosphere</span>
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
                      className={`hud-btn ${breezeEnabled ? 'active' : ''}`}
                      onClick={() => setBreezeEnabled((v) => !v)}
                    >
                      Breeze
                    </button>
                    <button
                      type="button"
                      className={`hud-btn ${captionVisible ? 'active' : ''}`}
                      onClick={() => setCaptionVisible((v) => !v)}
                    >
                      Caption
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
                WASD / Scroll walk · Drag 360° or Q/E turn · Click doors, grass, crow, or toys
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  )
}
