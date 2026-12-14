import React, { useEffect, useState } from 'react'
import type { ProjectWorld } from '../data/projects'

interface HeroSectionProps {
  projects: ProjectWorld[]
  onScrollToCollection: () => void
  onScrollToProject: (slug: ProjectWorld['slug']) => void
  onOpenDirectory: () => void
}

const SLIDE_INTERVAL_MS = 5200

export const HeroSection: React.FC<HeroSectionProps> = ({
  projects,
  onScrollToCollection,
  onScrollToProject,
  onOpenDirectory,
}) => {
  // Start on index 0 (newest flagship world: Galactic Solar Helix)
  const [featuredIndex, setFeaturedIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [liveHero3D, setLiveHero3D] = useState(false)
  const touchStartXRef = React.useRef<number | null>(null)
  const touchStartYRef = React.useRef<number | null>(null)

  useEffect(() => {
    if (isPaused || liveHero3D) return
    const timer = window.setInterval(() => {
      setFeaturedIndex((prev) => (prev + 1) % projects.length)
    }, SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [isPaused, liveHero3D, projects.length])

  const featuredProject = projects[featuredIndex] || projects[0]
  const totalPadded = String(projects.length).padStart(2, '0')

  const goPrev = () => {
    setLiveHero3D(false)
    setFeaturedIndex((prev) => (prev - 1 + projects.length) % projects.length)
  }

  const goNext = () => {
    setLiveHero3D(false)
    setFeaturedIndex((prev) => (prev + 1) % projects.length)
  }

  const selectIndex = (idx: number) => {
    setLiveHero3D(false)
    setFeaturedIndex(idx)
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (liveHero3D || e.touches.length !== 1) return
    touchStartXRef.current = e.touches[0].clientX
    touchStartYRef.current = e.touches[0].clientY
    setIsPaused(true)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (liveHero3D || touchStartXRef.current === null || touchStartYRef.current === null) {
      setIsPaused(false)
      return
    }
    const dx = e.changedTouches[0].clientX - touchStartXRef.current
    const dy = e.changedTouches[0].clientY - touchStartYRef.current
    touchStartXRef.current = null
    touchStartYRef.current = null
    // Trigger slide change only on deliberate horizontal swipe
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        goNext()
      } else {
        goPrev()
      }
    }
    window.setTimeout(() => setIsPaused(false), 1800)
  }

  return (
    <section id="hero" className="hero-section">
      <div
        className="hero-container"
        style={
          {
            '--hero-accent': featuredProject.palette.accentBar,
          } as React.CSSProperties
        }
      >
        <div className="hero-top-accent-line" aria-hidden="true" />

        <div className="hero-main-grid">
          {/* Left Column: High-Craft Editorial Intro */}
          <div className="hero-copy-col">
            <div className="hero-status-pill">
              <span className="status-pulse-dot" />
              <span>THREE.JS • REACT THREE FIBER • CUSTOM GLSL</span>
            </div>

            <h1 className="hero-headline">
              Interactive 3D Worlds,{' '}
              <span className="hero-headline-serif">Crafted for the Web.</span>
            </h1>

            <p className="hero-subtitle">
              A curated studio anthology of {projects.length} standalone real-time WebGL
              experiences—from raymarched relativistic black holes and Bayer-dithered pixel cosmos
              to handcrafted painterly valleys and architectural mazes.
            </p>

            <div className="hero-cta-group">
              <button
                type="button"
                className="hero-btn-primary"
                onClick={onScrollToCollection}
              >
                <span>Explore All {projects.length} Worlds</span>
                <span className="btn-icon-down" aria-hidden="true">
                  ↓
                </span>
              </button>

              <button
                type="button"
                className="hero-btn-secondary"
                onClick={onOpenDirectory}
              >
                <span>Quick Index</span>
                <kbd className="hero-kbd-hint">⌘K</kbd>
              </button>
            </div>

            <div className="hero-metrics-bar">
              <div className="hero-metric-item">
                <strong>{totalPadded}</strong>
                <span>Standalone Worlds</span>
              </div>
              <div className="hero-metric-divider" />
              <div className="hero-metric-item">
                <strong>60 FPS</strong>
                <span>Real-Time WebGL</span>
              </div>
              <div className="hero-metric-divider" />
              <div className="hero-metric-item">
                <strong>GLSL</strong>
                <span>Raymarch &amp; Shaders</span>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Cinema Bezel Stage */}
          <div
            className="hero-stage-col"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <div className="hero-featured-screen-card">
              <div className="hero-screen-topbar">
                <div className="hero-screen-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>

                <div className="hero-screen-route-pill">
                  <span className="url-live-pulse" />
                  <span className="hero-screen-route">{featuredProject.worldUrl}</span>
                </div>

                <div className="hero-topbar-right">
                  <button
                    type="button"
                    className={`hero-live-toggle-btn ${liveHero3D ? 'active' : ''}`}
                    onClick={() => setLiveHero3D((v) => !v)}
                    title="Launch live interactive 3D viewport right inside the hero stage"
                  >
                    <span className="mode-dot" />
                    <span>{liveHero3D ? 'Exit 3D' : 'Live 3D'}</span>
                  </button>
                  <span className="hero-screen-badge">
                    {featuredProject.id} / {totalPadded}
                  </span>
                </div>
              </div>

              <div
                className="hero-screen-viewport"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {liveHero3D ? (
                  <div className="screen-live-iframe-wrap">
                    <iframe
                      src={featuredProject.worldUrl}
                      title={`${featuredProject.fullTitle} Live 3D Stage`}
                      className="screen-live-iframe"
                      allow="accelerometer; autoplay; fullscreen; gamepad; gyroscope"
                    />
                    <a
                      href={featuredProject.worldUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="screen-live-newtab-pill"
                    >
                      <span>Open Fullscreen</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                ) : (
                  <>
                    {projects.map((proj, idx) => (
                      <a
                        key={proj.slug}
                        href={proj.worldUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`hero-screen-slide ${idx === featuredIndex ? 'is-active' : ''}`}
                        aria-label={`Open ${proj.fullTitle} in a new tab`}
                        tabIndex={idx === featuredIndex ? 0 : -1}
                      >
                        <img
                          src={proj.screenshotUrl}
                          alt={`${proj.fullTitle} real 3D screenshot`}
                          className="hero-slide-img"
                          loading={idx < 2 ? 'eager' : 'lazy'}
                        />
                        <div className="hero-slide-gradient" />

                        <div className="hero-slide-top-badges">
                          {idx === 0 && <span className="hero-new-badge">NEW RELEASE</span>}
                          <div className="hero-slide-tech-row">
                            {proj.toolBadges.map((badge) => (
                              <span key={badge} className="hero-slide-tech-chip">
                                {badge}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="hero-slide-caption">
                          <div className="hero-slide-meta">
                            <span className="hero-slide-cat">{proj.categoryEn}</span>
                            <h2 className="hero-slide-title">{proj.fullTitle}</h2>
                          </div>

                          <span className="hero-slide-launch-pill">
                            <span>Open World</span>
                            <span aria-hidden="true">↗</span>
                          </span>
                        </div>
                      </a>
                    ))}

                    {/* Clean Prev / Next Floating Controls */}
                    <button
                      type="button"
                      className="hero-nav-arrow prev"
                      onClick={goPrev}
                      aria-label="Previous world"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="hero-nav-arrow next"
                      onClick={goNext}
                      aria-label="Next world"
                    >
                      ›
                    </button>

                    {/* Animated Slide Progress Strip */}
                    {!isPaused && (
                      <div key={featuredIndex} className="hero-slide-progress-bar" aria-hidden="true" />
                    )}
                  </>
                )}
              </div>

              {/* Clean Compact Bottom Status & Indicator Dots */}
              <div className="hero-stage-footer">
                <div className="hero-stage-protagonist">
                  <span
                    className="stage-protag-dot"
                    style={{ background: featuredProject.protagonist.badgeColor }}
                  />
                  <strong>{featuredProject.protagonist.name}</strong>
                  <span className="stage-protag-sep">·</span>
                  <span className="stage-protag-trait">{featuredProject.protagonist.trait}</span>
                </div>

                <div className="hero-dots-strip" role="tablist" aria-label="Featured world slides">
                  {projects.map((proj, idx) => (
                    <button
                      key={proj.slug}
                      type="button"
                      role="tab"
                      aria-selected={idx === featuredIndex}
                      className={`hero-mini-dot ${idx === featuredIndex ? 'active' : ''}`}
                      onClick={() => selectIndex(idx)}
                      title={`${proj.id} · ${proj.fullTitle}`}
                      aria-label={`Preview ${proj.fullTitle}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Visual Filmstrip of All 12 Worlds */}
        <div className="hero-filmstrip">
          <div className="filmstrip-header">
            <div className="filmstrip-title-wrap">
              <span className="filmstrip-title">
                Collection Index — All {projects.length} Worlds
              </span>
              <span className="filmstrip-badge">NEWEST FIRST</span>
            </div>
            <span className="filmstrip-hint">
              Hover to preview · Click to jump to showcase · ↗ opens live WebGL
            </span>
          </div>

          <div className="filmstrip-grid">
            {projects.map((proj, idx) => (
              <div
                key={proj.slug}
                className={`filmstrip-card ${idx === featuredIndex ? 'is-featured' : ''}`}
                style={
                  {
                    '--card-accent': proj.palette.accentBar,
                  } as React.CSSProperties
                }
                onMouseEnter={() => {
                  if (!liveHero3D) setFeaturedIndex(idx)
                }}
              >
                <button
                  type="button"
                  className="filmstrip-card-main"
                  onClick={() => onScrollToProject(proj.slug)}
                >
                  <div className="filmstrip-thumb-wrap">
                    <img
                      src={proj.screenshotUrl}
                      alt={proj.fullTitle}
                      className="filmstrip-thumb"
                      loading={idx < 6 ? 'eager' : 'lazy'}
                    />
                    <span className="filmstrip-num">{proj.id}</span>
                  </div>
                  <div className="filmstrip-info">
                    <strong>{proj.sheetTitle}</strong>
                    <span>{proj.categoryEn}</span>
                  </div>
                </button>

                <a
                  href={proj.worldUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="filmstrip-external-btn"
                  title={`Open ${proj.fullTitle} in a new tab`}
                  aria-label={`Open ${proj.fullTitle} in a new tab`}
                >
                  ↗
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
