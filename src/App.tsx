import { useCallback, useEffect, useMemo, useState } from 'react'
import { PROJECT_WORLDS, type ProjectWorld } from './data/projects'
import { HeroSection } from './components/HeroSection'
import { ConceptSheet } from './components/ConceptSheet'
import { AllWorldsGrid } from './components/AllWorldsGrid'

type CategoryKey = 'all' | 'space' | 'mazes' | 'coastal' | 'nature' | 'shaders'

const COLLECTION_CATEGORIES: {
  key: CategoryKey
  label: string
  match: (p: ProjectWorld) => boolean
}[] = [
  { key: 'all', label: 'All Worlds', match: () => true },
  {
    key: 'space',
    label: 'Space & Cosmic',
    match: (p) =>
      ['galactic-solar-helix', 'cosmic-whale-reef', 'starlit-dither-tree'].includes(p.slug),
  },
  {
    key: 'mazes',
    label: '3D Mazes',
    match: (p) => p.tags.some((t) => t.toLowerCase().includes('maze')),
  },
  {
    key: 'coastal',
    label: 'Coastal & Ocean',
    match: (p) => p.tags.some((t) => t.toLowerCase().includes('coastal')),
  },
  {
    key: 'nature',
    label: 'Nature & Flight',
    match: (p) =>
      ['cobalt-poppy-meadow', 'maple-valley-city', 'sky-biplane-village', 'blue-medina-road'].includes(
        p.slug
      ),
  },
  {
    key: 'shaders',
    label: 'Custom Shaders',
    match: (p) =>
      p.toolBadges.some(
        (b) =>
          b.toLowerCase().includes('glsl') ||
          b.toLowerCase().includes('dither') ||
          b.toLowerCase().includes('bloom')
      ),
  },
]

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem('mw3js-theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore storage errors
  }
  return 'dark'
}

export default function App() {
  const [activeSection, setActiveSection] = useState<string>('hero')
  const [showAtlasGrid, setShowAtlasGrid] = useState(false)
  const [layoutMode, setLayoutMode] = useState<'editorial' | 'grid'>('editorial')
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all')
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const [scrollProgress, setScrollProgress] = useState(0)

  const filteredWorlds = useMemo(() => {
    const cat =
      COLLECTION_CATEGORIES.find((c) => c.key === activeCategory) ?? COLLECTION_CATEGORIES[0]
    return PROJECT_WORLDS.filter(cat.match)
  }, [activeCategory])

  const scrollToCollection = useCallback(() => {
    const el = document.getElementById('projects-collection')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const scrollToProject = useCallback(
    (slug: ProjectWorld['slug']) => {
      // Ensure the target world is visible if a category filter hid it
      const isVisible = filteredWorlds.some((p) => p.slug === slug)
      if (!isVisible) {
        setActiveCategory('all')
      }
      window.setTimeout(() => {
        const el = document.getElementById(`project-${slug}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          setActiveSection(slug)
        } else {
          const gridEl = document.getElementById('projects-collection')
          gridEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, isVisible ? 0 : 40)
    },
    [filteredWorlds]
  )

  const scrollToHero = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setActiveSection('hero')
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight
      const prog = docHeight > 0 ? Math.max(0, Math.min(1, window.scrollY / docHeight)) : 0
      setScrollProgress(prog)

      if (window.scrollY < 320) {
        setActiveSection('hero')
        return
      }
      for (const proj of filteredWorlds) {
        const el = document.getElementById(`project-${proj.slug}`)
        if (el) {
          const rect = el.getBoundingClientRect()
          if (rect.top <= window.innerHeight * 0.48 && rect.bottom >= 160) {
            setActiveSection(proj.slug)
            break
          }
        }
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [filteredWorlds])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowAtlasGrid((v) => !v)
        return
      }
      if (showAtlasGrid && e.key === 'Escape') {
        setShowAtlasGrid(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showAtlasGrid])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      window.localStorage.setItem('mw3js-theme', theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const activePaletteProject =
    PROJECT_WORLDS.find((p) => p.slug === activeSection) || PROJECT_WORLDS[0]

  return (
    <div
      className={`platform-shell theme-${theme}`}
      style={
        {
          '--active-accent': activePaletteProject.palette.accentBar,
        } as React.CSSProperties
      }
    >
      {/* Top 2px Luminous Reading Progress Ribbon */}
      <div className="scroll-progress-track" aria-hidden="true">
        <div
          className="scroll-progress-fill"
          style={{
            transform: `scaleX(${scrollProgress})`,
            background: `linear-gradient(90deg, ${activePaletteProject.palette.accentBar}, ${activePaletteProject.palette.portalHighlight})`,
          }}
        />
      </div>

      {/* Subtle Studio Grid Backdrop & Dynamic World Ambient Orbs */}
      <div className="studio-backdrop-grid" aria-hidden="true" />
      <div
        className="ambient-glow glow-one"
        style={{ background: activePaletteProject.palette.portalSkyBottom }}
      />
      <div
        className="ambient-glow glow-two"
        style={{ background: activePaletteProject.palette.accentBar }}
      />

      {/* Streamlined Sticky Studio Navigation Dock */}
      <header className="top-studio-dock-wrap">
        <nav className="top-studio-dock" aria-label="Portfolio Navigation">
          <div className="dock-left">
            <button
              type="button"
              className="studio-brand-btn"
              onClick={scrollToHero}
              title="Back to top"
            >
              <span className="studio-brand-mark">✦</span>
              <span className="studio-brand-title">MADE WITH THREE.JS</span>
            </button>
            <span className="dock-count-pill">{PROJECT_WORLDS.length} WORLDS</span>
          </div>

          <div className="dock-center-nav">
            <button
              type="button"
              className={`studio-world-tab ${activeSection === 'hero' ? 'active' : ''}`}
              onClick={scrollToHero}
            >
              Overview
            </button>
            <button
              type="button"
              className={`studio-world-tab ${
                activeSection !== 'hero' && layoutMode === 'editorial' ? 'active' : ''
              }`}
              onClick={() => {
                setLayoutMode('editorial')
                scrollToCollection()
              }}
            >
              Showcase
            </button>
            <button
              type="button"
              className={`studio-world-tab ${
                activeSection !== 'hero' && layoutMode === 'grid' ? 'active' : ''
              }`}
              onClick={() => {
                setLayoutMode('grid')
                scrollToCollection()
              }}
            >
              Gallery Grid
            </button>

            {activeSection !== 'hero' && (
              <button
                type="button"
                className="dock-active-world-pill"
                onClick={() => setShowAtlasGrid(true)}
                title="Jump to another 3D world"
              >
                <span
                  className="dock-active-dot"
                  style={{ background: activePaletteProject.palette.accentBar }}
                />
                <span className="dock-active-num">{activePaletteProject.id}</span>
                <span className="dock-active-name">{activePaletteProject.sheetTitle}</span>
              </button>
            )}
          </div>

          <div className="studio-dock-actions">
            <button
              type="button"
              className="dock-icon-btn"
              onClick={() => setShowAtlasGrid(true)}
              title="Search & Filter All Worlds (⌘K)"
            >
              <span>Search</span>
              <kbd className="dock-kbd">⌘K</kbd>
            </button>

            <button
              type="button"
              className="dock-theme-btn"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? '◐ Dark' : '☀ Light'}
            </button>
          </div>
        </nav>
      </header>

      {/* Main Landing Page Content */}
      <main className="portfolio-landing-main">
        {/* 1. Editorial Hero with Live 3D Spotlight & 12-World Filmstrip */}
        <HeroSection
          projects={PROJECT_WORLDS}
          onScrollToCollection={scrollToCollection}
          onScrollToProject={scrollToProject}
          onOpenDirectory={() => setShowAtlasGrid(true)}
        />

        {/* 2. Collection Section Header, Inline Category Filters & Layout Switcher */}
        <div id="projects-collection" className="collection-section-header">
          <div className="collection-header-top">
            <div className="collection-title-group">
              <span className="collection-eyebrow">
                FEATURED 3D EXPERIENCES • NEWEST FIRST ({filteredWorlds.length} /{' '}
                {PROJECT_WORLDS.length} WORLDS)
              </span>
              <h2 className="collection-heading">Real-Time WebGL Worlds</h2>
            </div>

            <div className="collection-controls">
              <div className="layout-segmented-control" role="group" aria-label="Layout mode">
                <button
                  type="button"
                  className={`layout-mode-btn ${layoutMode === 'editorial' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('editorial')}
                >
                  Editorial Showcase
                </button>
                <button
                  type="button"
                  className={`layout-mode-btn ${layoutMode === 'grid' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('grid')}
                >
                  Compact Grid
                </button>
              </div>
            </div>
          </div>

          <div className="collection-filter-strip" role="tablist" aria-label="Filter worlds by category">
            {COLLECTION_CATEGORIES.map((cat) => {
              const count = PROJECT_WORLDS.filter(cat.match).length
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat.key}
                  className={`collection-filter-pill ${activeCategory === cat.key ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat.key)}
                >
                  <span>{cat.label}</span>
                  <span className="filter-count">{count}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 3. Presentation of All Filtered Three.js Worlds */}
        {layoutMode === 'editorial' ? (
          <section className="projects-vertical-stack" aria-label="Three.js Project Presentations">
            {filteredWorlds.map((project, index) => (
              <ConceptSheet
                key={project.slug}
                project={project}
                totalProjects={PROJECT_WORLDS.length}
                index={index}
              />
            ))}
          </section>
        ) : (
          <section className="projects-bento-grid" aria-label="Three.js Projects Compact Grid">
            {filteredWorlds.map((proj) => (
              <article
                key={proj.slug}
                id={`project-${proj.slug}`}
                className="bento-world-card"
                style={
                  {
                    '--project-accent': proj.palette.accentBar,
                  } as React.CSSProperties
                }
              >
                <a
                  href={proj.worldUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bento-screen-link"
                >
                  <img
                    src={proj.screenshotUrl}
                    alt={`${proj.fullTitle} real 3D screen`}
                    className="bento-screen-img"
                    loading="lazy"
                  />
                  <div className="bento-screen-top">
                    <span className="bento-num-pill">{proj.id}</span>
                    <span className="bento-route-pill">{proj.pillLeft}</span>
                  </div>
                  <div className="bento-hover-cta">
                    <span>Open 3D World ↗</span>
                  </div>
                </a>

                <div className="bento-card-content">
                  <div className="bento-meta-line">
                    <span className="bento-cat">{proj.categoryEn}</span>
                    <div className="bento-badges">
                      {proj.toolBadges.slice(0, 2).map((b) => (
                        <span key={b} className="bento-tech-tag">
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>

                  <h3 className="bento-title">
                    <a href={proj.worldUrl} target="_blank" rel="noopener noreferrer">
                      {proj.fullTitle}
                    </a>
                  </h3>
                  <p className="bento-summary">{proj.shortSummary}</p>

                  <div className="bento-footer">
                    <div className="bento-protagonist">
                      <span
                        className="bento-dot"
                        style={{ background: proj.protagonist.badgeColor }}
                      />
                      <span>{proj.protagonist.name}</span>
                    </div>

                    <a
                      href={proj.worldUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bento-launch-btn"
                    >
                      <span>Launch</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      {/* Clean Studio Footer with Visual World Links */}
      <footer className="portfolio-landing-footer">
        <div className="footer-inner">
          <div className="footer-top-row">
            <div className="footer-brand-col">
              <div className="studio-brand">
                <span className="studio-brand-mark">✦</span>
                <span className="studio-brand-title">MADE WITH THREE.JS</span>
              </div>
              <p className="footer-desc">
                {PROJECT_WORLDS.length} standalone interactive 3D worlds built with Three.js, React
                Three Fiber, raymarching, and custom GLSL shaders. Click any world to explore the
                live WebGL scene in a new tab.
              </p>
            </div>

            <div className="footer-top-actions">
              <button
                type="button"
                className="footer-top-btn"
                onClick={() => setShowAtlasGrid(true)}
              >
                <span>Quick Index ⌘K</span>
              </button>
              <button type="button" className="footer-top-btn" onClick={scrollToHero}>
                <span>↑ Back to Top</span>
              </button>
            </div>
          </div>

          <div className="footer-links-grid">
            {PROJECT_WORLDS.map((proj) => (
              <a
                key={proj.slug}
                href={proj.worldUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-world-link"
              >
                <img
                  src={proj.screenshotUrl}
                  alt={proj.sheetTitle}
                  className="footer-link-thumb"
                  loading="lazy"
                />
                <div className="footer-link-meta">
                  <span className="footer-link-num">
                    {proj.id} • {proj.sheetTitle}
                  </span>
                  <strong className="footer-link-title">{proj.fullTitle}</strong>
                </div>
                <span className="footer-link-arrow">↗</span>
              </a>
            ))}
          </div>

          <div className="footer-bottom-bar">
            <span>© 2026 MADE WITH THREE.JS — Interactive 3D World Anthology</span>
            <span>Three.js • React Three Fiber • Raymarched GLSL • WebAudio</span>
          </div>
        </div>
      </footer>

      {/* Search & Filter Command Directory Modal */}
      {showAtlasGrid && (
        <AllWorldsGrid
          projects={PROJECT_WORLDS}
          onScrollToProject={scrollToProject}
          onClose={() => setShowAtlasGrid(false)}
        />
      )}

      {/* Smooth Mobile Bottom Thumb Navigation Dock (visible on phones <= 768px) */}
      <nav className="mobile-bottom-dock" aria-label="Mobile quick navigation">
        <button
          type="button"
          className={`mobile-dock-item ${activeSection === 'hero' ? 'active' : ''}`}
          onClick={scrollToHero}
        >
          <span className="mobile-dock-icon" aria-hidden="true">✦</span>
          <span>Top</span>
        </button>

        <button
          type="button"
          className={`mobile-dock-item ${
            activeSection !== 'hero' && layoutMode === 'editorial' ? 'active' : ''
          }`}
          onClick={() => {
            setLayoutMode('editorial')
            scrollToCollection()
          }}
        >
          <span className="mobile-dock-icon" aria-hidden="true">▤</span>
          <span>Showcase</span>
        </button>

        <button
          type="button"
          className={`mobile-dock-item ${
            activeSection !== 'hero' && layoutMode === 'grid' ? 'active' : ''
          }`}
          onClick={() => {
            setLayoutMode('grid')
            scrollToCollection()
          }}
        >
          <span className="mobile-dock-icon" aria-hidden="true">⊞</span>
          <span>Grid</span>
        </button>

        <button
          type="button"
          className={`mobile-dock-item ${showAtlasGrid ? 'active' : ''}`}
          onClick={() => setShowAtlasGrid(true)}
        >
          <span className="mobile-dock-icon" aria-hidden="true">⌕</span>
          <span>Search</span>
        </button>
      </nav>
    </div>
  )
}
