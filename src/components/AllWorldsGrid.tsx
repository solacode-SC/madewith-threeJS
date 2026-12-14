import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { ProjectWorld } from '../data/projects'

interface AllWorldsGridProps {
  projects: ProjectWorld[]
  onScrollToProject: (slug: ProjectWorld['slug']) => void
  onClose: () => void
}

interface FilterOption {
  label: string
  match: (p: ProjectWorld) => boolean
}

const FILTER_OPTIONS: FilterOption[] = [
  { label: 'All', match: () => true },
  {
    label: 'Space & Cosmic',
    match: (p) =>
      ['galactic-solar-helix', 'cosmic-whale-reef', 'starlit-dither-tree'].includes(p.slug),
  },
  {
    label: '3D Mazes',
    match: (p) => p.tags.some((t) => t.toLowerCase().includes('maze')),
  },
  {
    label: 'Coastal & Ocean',
    match: (p) => p.tags.some((t) => t.toLowerCase().includes('coastal')),
  },
  {
    label: 'Nature & Flight',
    match: (p) =>
      ['cobalt-poppy-meadow', 'maple-valley-city', 'sky-biplane-village', 'blue-medina-road'].includes(
        p.slug
      ),
  },
  {
    label: 'Pixel / Dither',
    match: (p) =>
      p.tags.some((t) => t.toLowerCase().includes('dither') || t.toLowerCase().includes('pixel')),
  },
  {
    label: 'GLSL Shaders',
    match: (p) =>
      p.toolBadges.some((b) => b.toLowerCase().includes('glsl') || b.toLowerCase().includes('bloom')),
  },
]

export const AllWorldsGrid: React.FC<AllWorldsGridProps> = ({
  projects,
  onScrollToProject,
  onClose,
}) => {
  const [selectedFilter, setSelectedFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const filteredProjects = useMemo(() => {
    const activeOpt = FILTER_OPTIONS.find((f) => f.label === selectedFilter) ?? FILTER_OPTIONS[0]
    const q = searchQuery.trim().toLowerCase()
    return projects.filter((p) => {
      if (!activeOpt.match(p)) return false
      if (!q) return true
      return (
        p.fullTitle.toLowerCase().includes(q) ||
        p.sheetTitle.toLowerCase().includes(q) ||
        p.categoryEn.toLowerCase().includes(q) ||
        p.shortSummary.toLowerCase().includes(q) ||
        p.protagonist.name.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.toolBadges.some((b) => b.toLowerCase().includes(q)) ||
        p.landmarks.some((l) => l.toLowerCase().includes(q))
      )
    })
  }, [projects, selectedFilter, searchQuery])

  return (
    <div className="atlas-modal-backdrop" onClick={onClose}>
      <div
        className="atlas-modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="All Three.js Worlds Directory"
      >
        <header className="atlas-modal-header">
          <div>
            <span className="atlas-eyebrow">
              COLLECTION DIRECTORY • {filteredProjects.length} OF{' '}
              {String(projects.length).padStart(2, '0')} WORLDS
            </span>
            <h2 className="atlas-title">Quick Index &amp; World Search</h2>
          </div>

          <button type="button" className="atlas-close-btn" onClick={onClose}>
            <span>ESC</span>
            <span>✕</span>
          </button>
        </header>

        <div className="atlas-filter-bar">
          <div className="atlas-tag-pills">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                className={`atlas-tag-btn ${selectedFilter === opt.label ? 'active' : ''}`}
                onClick={() => setSelectedFilter(opt.label)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="atlas-search-box">
            <input
              ref={inputRef}
              type="search"
              placeholder="Search world, shader, galaxy, dragon..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="atlas-empty-state">
            <p>No 3D worlds matched “{searchQuery}”.</p>
            <button
              type="button"
              className="atlas-reset-btn"
              onClick={() => {
                setSelectedFilter('All')
                setSearchQuery('')
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="atlas-cards-grid">
            {filteredProjects.map((proj) => (
              <div
                key={proj.slug}
                className="atlas-world-card"
                style={
                  {
                    '--card-accent': proj.palette.accentBar,
                  } as React.CSSProperties
                }
              >
                <a
                  href={proj.worldUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="atlas-card-screen-wrap"
                  title={`Open ${proj.fullTitle} in a new tab`}
                >
                  <img
                    src={proj.screenshotUrl}
                    alt={`${proj.fullTitle} real 3D screen`}
                    className="atlas-card-screen-img"
                    loading="lazy"
                  />
                  <span className="atlas-card-num-badge">{proj.id}</span>
                  <span className="atlas-card-hover-pill">Launch ↗</span>
                </a>

                <div className="atlas-card-body">
                  <div className="atlas-card-meta-row">
                    <span className="atlas-card-cat">{proj.categoryEn}</span>
                    <span className="atlas-card-spec">{proj.pillRight}</span>
                  </div>

                  <h3 className="atlas-card-title">{proj.fullTitle}</h3>
                  <p className="atlas-card-desc">{proj.shortSummary}</p>

                  <div className="atlas-card-actions">
                    <button
                      type="button"
                      className="atlas-btn-secondary"
                      onClick={() => {
                        onScrollToProject(proj.slug)
                        onClose()
                      }}
                    >
                      Inspect
                    </button>
                    <a
                      href={proj.worldUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="atlas-btn-primary"
                    >
                      <span>Open 3D</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
