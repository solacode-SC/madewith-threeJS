import { useState, useEffect } from 'react';
import IslandScene from './components/Scene/IslandScene';
import LoadingScreen from './components/UI/LoadingScreen';
import HeroOverlay from './components/UI/HeroOverlay';
import SceneControls from './components/UI/SceneControls';
import ExploreIndicator from './components/UI/ExploreIndicator';
import { useInteraction } from './hooks/useInteraction';

function App() {
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setHudHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const {
    hoveredObject,
    activePreset,
    cameraMode,
    presetTarget,
    hasExplored,
    setCameraMode,
    handlePointerOver,
    handlePointerOut,
    selectPreset,
    markExplored,
  } = useInteraction();

  useEffect(() => {
    let current = 0;
    const interval = setInterval(() => {
      current += Math.random() * 25 + 15;
      if (current >= 100) {
        setProgress(100);
        clearInterval(interval);
        const timer = setTimeout(() => {
          setLoaded(true);
        }, 400);
        return () => clearTimeout(timer);
      } else {
        setProgress(current);
      }
    }, 120);

    return () => clearInterval(interval);
  }, []);

  return (
    <main style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      <LoadingScreen progress={progress} loaded={loaded} />
      <HeroOverlay visible={loaded && !hudHidden} />
      <ExploreIndicator visible={loaded && !hasExplored && !hudHidden} />
      <SceneControls
        onPresetSelect={selectPreset}
        activePreset={activePreset}
        visible={loaded && !hudHidden}
      />
      {loaded && (
        <button
          type="button"
          onClick={() => setHudHidden((prev) => !prev)}
          title={hudHidden ? 'Show Controls (H)' : 'Hide Controls (H)'}
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            zIndex: 30,
            background: 'rgba(15, 23, 42, 0.68)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            color: '#F1F5F9',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            borderRadius: '999px',
            padding: '8px 14px',
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.02em',
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.25)',
          }}
        >
          {hudHidden ? '👁️ Show Controls' : '👁️ Hide Controls'}
        </button>
      )}
      <IslandScene
        cameraMode={cameraMode}
        presetTarget={presetTarget}
        hoveredObject={hoveredObject}
        onModeChange={setCameraMode}
        onHover={handlePointerOver}
        onUnhover={handlePointerOut}
        onSelectObject={selectPreset}
        onUserInteract={markExplored}
      />
    </main>
  );
}

export default App;
