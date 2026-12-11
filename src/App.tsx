import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowUpRight, BookOpen, Clock3, Compass, Crosshair, Eye,
  Globe2, LocateFixed, Minus, Orbit, Play, Plus, RotateCcw, Search, SkipForward, X,
} from 'lucide-react'
import { isMilkyWay, milkyWay, type Galaxy } from './data/atlas'
import { andromeda, triangulum, whirlpool } from './data/externalGalaxies'
import { observationsById } from './data/observations'
import type { Exoplanet } from './data/exoplanets'
import { localStars } from './data/localStars'
import { solarSystemObjects } from './data/solarSystem'
import { panelFromExoplanet, panelFromObject, panelFromSolarObject, panelFromStar, yearsLabel, type FocusVisual } from './panels'
import type { FlightStatus, MapScene, Scale } from './render/mapScene'
import './App.css'

const galaxies: Galaxy[] = [milkyWay, andromeda, triangulum, whirlpool]
const idle: FlightStatus = { active: false, label: '', remaining: '', canReturn: false }
const initialScale: Scale = { layer: 'disk', radius: 'whole galaxy', ruler: '', rulerPx: 0 }
const timeOptions = [
  ['Paused', 0], ['Real time', 1 / 31_557_600], ['1 yr/s', 1],
  ['1k yr/s', 1_000], ['100k yr/s', 100_000], ['1M yr/s', 1_000_000],
] as const

const starsById = new Map(localStars.map(star => [star.id, star]))
const solarById = new Map(solarSystemObjects.map(body => [body.id, body]))
const milkyCatalog = [
  ...localStars.map(({ id, name }) => ({ id, name, kind: 'star' })),
  ...solarSystemObjects.map(({ id, name, kind }) => ({ id, name, kind })),
]

function focusItem(galaxy: Galaxy, id: string, extrasById: Map<string, Exoplanet>) {
  const landmark = galaxy.landmarks.find(item => item.id === id)
  if (landmark) return panelFromObject(landmark)
  const star = starsById.get(id)
  if (star) return panelFromStar(star)
  const extra = extrasById.get(id)
  if (extra) return panelFromExoplanet(extra)
  const solar = solarById.get(id)
  if (solar) return panelFromSolarObject(solar)
  return panelFromObject(galaxy.landmarks.find(item => item.id === galaxy.startId) ?? galaxy.landmarks[0])
}

function ObjectFocus({ visual, close }: { visual: FocusVisual; close: () => void }) {
  const target = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const previous = document.activeElement
    closeButton.current?.focus()
    let cancelled = false
    let dispose: (() => void) | undefined
    import('./render/focusScene').then(({ createFocusScene }) => {
      if (!cancelled && target.current) dispose = createFocusScene(target.current, visual)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => {
      cancelled = true
      dispose?.()
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [visual])
  return (
    <section className="focus-view" role="dialog" aria-modal="true" aria-label={`${visual.name} object focus mode`}
      onKeyDown={event => { if (event.key === 'Escape') close() }}>
      <button ref={closeButton} type="button" className="focus-close" onClick={close} aria-label="Close object focus mode">
        <X size={20} /> <span>Close</span>
      </button>
      <div className="focus-orb-wrap" ref={target} aria-label="Interactive object globe">
        {failed && <p>The interactive globe requires WebGL. The object data is available alongside it.</p>}
      </div>
      <div className="focus-copy">
        <span className="eyebrow">{visual.label}</span>
        <h2>{visual.name}</h2>
        <p>{visual.note}</p>
        <ul>{visual.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
        <p className="muted">Drag to rotate · Scroll or pinch to zoom</p>
      </div>
    </section>
  )
}

function App() {
  const [galaxy, setGalaxy] = useState(milkyWay)
  const [selectedId, setSelectedId] = useState(milkyWay.startId)
  const [scale, setScale] = useState(initialScale)
  const [flight, setFlight] = useState(idle)
  const [zoom, setZoom] = useState(0)
  const [query, setQuery] = useState('')
  const [showResults, setShowResults] = useState(false)
  const [tourIndex, setTourIndex] = useState(0)
  const [tourActive, setTourActive] = useState(false)
  const [timeScale, setTimeScale] = useState(0)
  const [simulationYears, setSimulationYears] = useState(0)
  const [focus, setFocus] = useState<FocusVisual | null>(null)
  const [archive, setArchive] = useState<typeof import('./data/exoplanets') | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const container = useRef<HTMLDivElement>(null)
  const scene = useRef<MapScene | null>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const focusTrigger = useRef<HTMLButtonElement>(null)
  const pendingSelection = useRef<string | null>(null)
  const inspector = useRef<HTMLElement>(null)
  const milky = isMilkyWay(galaxy)
  const extrasById = useMemo(() => new Map(archive?.exoplanets.map(planet => [planet.id, planet])), [archive])
  const extraSearch = useMemo(() => archive?.exoplanets.map(({ id, name }) => ({ id, name, kind: 'exoplanet' })) ?? [], [archive])
  const selected = useMemo(() => focusItem(galaxy, selectedId, extrasById), [galaxy, selectedId, extrasById])
  const exoplanetArchiveSnapshot = archive?.exoplanetArchiveSnapshot
  const observation = observationsById[selectedId] ?? galaxy.observation

  const searchResults = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return []
    const candidates = [...galaxy.landmarks, ...(milky ? [...milkyCatalog, ...extraSearch] : [])]
    return candidates.filter(item => item.name.toLowerCase().includes(term))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(term)) - Number(a.name.toLowerCase().startsWith(term))
        || a.name.localeCompare(b.name)).slice(0, 12)
  }, [galaxy, milky, query, extraSearch])

  useEffect(() => {
    let cancelled = false
    import('./data/exoplanets').then(data => { if (!cancelled) setArchive(data) })
      .catch(error => { if (!cancelled) console.error(error) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => { scene.current?.setObscured(Boolean(focus)) }, [focus])

  useEffect(() => {
    let cancelled = false
    let active: MapScene | null = null
    import('./render/mapScene').then(({ createMap }) => {
      if (cancelled || !container.current) return
      active = createMap(container.current, galaxy, { select: setSelectedId, scale: setScale, flight: setFlight, time: setSimulationYears })
      scene.current = active
      if (pendingSelection.current) {
        active.selectObject(pendingSelection.current)
        pendingSelection.current = null
      }
      setStatus('ready')
    }).catch(error => {
      if (cancelled) return
      console.error(error)
      setStatus('unavailable')
    })
    return () => {
      cancelled = true
      active?.dispose()
      if (scene.current === active) scene.current = null
    }
  }, [galaxy])

  function switchGalaxy(next: Galaxy) {
    if (next.id === galaxy.id) return
    pendingSelection.current = null
    setStatus('loading')
    setGalaxy(next)
    setSelectedId(next.startId)
    setScale(initialScale)
    setFlight(idle)
    setZoom(0)
    setQuery('')
    setShowResults(false)
    setTourIndex(0)
    setTourActive(false)
    setTimeScale(0)
    setSimulationYears(0)
    setFocus(null)
  }

  function select(id: string) {
    setSelectedId(id)
    if (scene.current) scene.current.selectObject(id)
    else pendingSelection.current = id
  }

  function chooseResult(result: { id: string; name: string }) {
    select(result.id)
    setQuery(result.name)
    setShowResults(false)
  }

  function nextStop() {
    const index = tourActive ? (tourIndex + 1) % galaxy.tour.length : tourIndex
    const stop = galaxy.tour[index]
    setTourIndex(index)
    setTourActive(true)
    setSelectedId(stop.objectId)
    scene.current?.selectObject(stop.objectId, stop.camera && stop.target ? { camera: stop.camera, target: stop.target } : undefined)
  }

  function updateTime(value: number) {
    setTimeScale(value)
    scene.current?.setTimeScale(value)
  }

  return (
    <main className="app-shell">
      <div className="atlas" inert={Boolean(focus)}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-icon"><Orbit size={22} /></span>
            <div>
              <h1>Milky Way Learning Map</h1>
              <p>Interactive galaxy atlas</p>
            </div>
          </div>
          <nav className="galaxy-tabs" aria-label="Choose a galaxy">
            {galaxies.map(item => (
              <button key={item.id} type="button" aria-pressed={galaxy.id === item.id} onClick={() => switchGalaxy(item)}>
                {item.name}
              </button>
            ))}
          </nav>
          <div className="observatory"><span /> {status === 'ready' ? 'Atlas online' : status === 'loading' ? 'Loading atlas' : 'Catalog mode'}</div>
        </header>

        <aside className="tool-panel" aria-label="Exploration controls">
          <p className="eyebrow">Navigation</p>
          <div className="search-panel">
            <label>
              <Search size={16} aria-hidden="true" />
              <input ref={searchField} value={query} placeholder={milky ? 'Find Earth, Proxima Cen b…' : `Find in ${galaxy.name}…`}
                aria-label="Search planets, exoplanets, nebulae, and discoveries"
                onChange={event => { setQuery(event.target.value); setShowResults(true) }}
                onFocus={() => setShowResults(true)}
                onKeyDown={event => {
                  if (event.key === 'Escape') setShowResults(false)
                  if (event.key === 'Enter' && showResults && searchResults[0]) chooseResult(searchResults[0])
                }} />
              {query && <button type="button" className="icon-button" aria-label="Clear search" onClick={() => {
                setQuery(''); searchField.current?.focus()
              }}><X size={15} /></button>}
            </label>
            {showResults && query.trim() && (
              <div className="search-results">
                {searchResults.length ? searchResults.map(result => (
                  <button key={result.id} type="button" onClick={() => chooseResult(result)}>
                    <span>{result.name}</span><small>{result.kind}</small>
                  </button>
                )) : <p>No matches in {galaxy.name}.</p>}
              </div>
            )}
          </div>

          <div className="tools-group">
            <p className="control-label">Camera views</p>
            <div className="control-row">
              <button type="button" title={milky ? 'Go to the Sun' : 'Go to the nucleus'} aria-label={milky ? 'Go to the Sun' : 'Go to the nucleus'}
                onClick={() => select(galaxy.startId)}><LocateFixed size={17} /></button>
              <button type="button" title={milky ? 'Go to Sagittarius A star' : 'View from Earth'} aria-label={milky ? 'Go to Sagittarius A star' : 'View from Earth'}
                onClick={() => milky ? select('sagittarius-a') : scene.current?.orient('earth')}><Compass size={17} /></button>
              <button type="button" title="Edge-on galaxy view" aria-label="Edge-on galaxy view"
                onClick={() => scene.current?.orient('edge')}><Eye size={17} /></button>
              <button type="button" title="Face-on galaxy view" aria-label="Face-on galaxy view"
                onClick={() => scene.current?.orient('face')}><Globe2 size={17} /></button>
              <button type="button" title="Reset galaxy view" aria-label="Reset galaxy view"
                onClick={() => { setZoom(0); scene.current?.reset() }}><RotateCcw size={17} /></button>
            </div>
            <label className="zoom-control">
              <span>{milky ? 'Distance scale' : 'Disk exploration'}</span>
              <input aria-label={milky ? 'Zoom from galaxy scale to solar neighborhood' : 'Zoom from galaxy disk to landmark'}
                type="range" min="0" max="100" value={zoom}
                onChange={event => { const value = Number(event.target.value); setZoom(value); scene.current?.setZoom(value) }} />
            </label>
            <div className="frame-buttons" aria-label="Map scale presets">
              {(milky ? [[0, 'Galaxy'], [82, 'Nearby'], [94, 'Solar']] : [[0, 'Whole disk'], [85, 'Landmark']]).map(([value, label]) => (
                <button type="button" key={label} aria-pressed={milky ? scale.layer === ({ 0: 'disk', 82: 'nearby', 94: 'solar' }[value]) : zoom === value}
                  onClick={() => { setZoom(Number(value)); scene.current?.setZoom(Number(value)) }}>{label}</button>
              ))}
            </div>
          </div>

          {milky && <div className="tools-group time-control">
            <p className="control-label"><Clock3 size={14} aria-hidden="true" /> Simulation time</p>
            <div>
              <select aria-label="Simulation time scale" value={timeScale} onChange={event => updateTime(Number(event.target.value))}>
                {timeOptions.map(([label, value]) => <option key={label} value={value}>{label}</option>)}
              </select>
              <button type="button" onClick={() => { updateTime(0); scene.current?.resetSimulationTime() }}>Present</button>
            </div>
          </div>}

          <div className="data-stats" aria-label="Loaded data layers">
            {milky && <><div><strong>{exoplanetArchiveSnapshot?.planetsWith3dPlacement.toLocaleString() ?? '…'}</strong><span>Exoplanets</span></div>
              <div><strong>{solarSystemObjects.length}</strong><span>Solar bodies</span></div></>}
            <div><strong>{galaxy.landmarks.length}</strong><span>Landmarks</span></div>
            {!milky && <div><strong>{Math.round(galaxy.radius * 2 / 1000)}k ly</strong><span>Modeled diameter</span></div>}
          </div>
        </aside>

        <section className="map-stage" aria-label={`Interactive map of ${galaxy.name}`}>
          <div ref={container} className="galaxy-canvas" />
          <div className="map-title">
            <span className="eyebrow">{galaxy.designation} <span aria-hidden="true">·</span> {galaxy.morphology}</span>
            <h2>{galaxy.name}</h2>
            <p>{galaxy.distance}</p>
          </div>
          {status !== 'ready' && <div className="map-message" role="status">
            {status === 'loading' ? 'Building the 3D view…' : 'WebGL is unavailable. Search, landmarks, and source notes are available.'}
          </div>}
          <div className="map-zoom">
            <button type="button" aria-label="Zoom in" onClick={() => scene.current?.zoomBy(0.76)}><Plus size={18} /></button>
            <button type="button" aria-label="Zoom out" onClick={() => scene.current?.zoomBy(1.32)}><Minus size={18} /></button>
          </div>
          <button type="button" className="inspect-shortcut" onClick={() => {
            inspector.current?.scrollIntoView()
            inspector.current?.focus({ preventScroll: true })
          }}><BookOpen size={14} /> {selected.name}</button>
          <div className="map-bottom">
            <div className="map-scale">
              <span><Crosshair size={13} /> View radius: {scale.radius}</span>
              {scale.ruler && <div className="ruler"><i style={{ width: scale.rulerPx }} /><strong>{scale.ruler}</strong></div>}
            </div>
            <p>{scale.layer === 'disk' ? 'Modeled disk · catalog landmarks'
              : scale.layer === 'nearby' ? 'Heliocentric catalog positions'
                : scale.layer === 'host' ? 'Circular orbit model · illustrative phases' : 'Orbital scale · locator markers'}</p>
          </div>
          {(flight.active || flight.canReturn || timeScale > 0) && <div className="flight-hud">
            {flight.active && <span>{flight.label} <strong>{flight.remaining} remaining</strong></span>}
            {timeScale > 0 && <span>Simulation offset <strong>{yearsLabel(simulationYears)}</strong></span>}
            {flight.canReturn && <button type="button" onClick={() => scene.current?.returnToPreviousView()}><ArrowLeft size={15} /> Return</button>}
          </div>}
        </section>

        <aside className="learning-panel" aria-label="Object inspector" ref={inspector} tabIndex={-1}>
          <div className="inspector-label eyebrow"><BookOpen size={15} /> Object inspector</div>
          <div className="panel-heading">
            <div>
              <span className="object-kind">{selected.kind}</span>
              <h2>{selected.name}</h2>
            </div>
            <button type="button" onClick={() => { setSelectedId(galaxy.startId); scene.current?.clearSelection() }}
              className="icon-button" aria-label="Clear selected object"><X size={18} /></button>
          </div>
          <p className="distance">{selected.distance}</p>
          <p>{selected.summary}</p>
          <div className="fact-box"><strong>Field note</strong><p>{selected.fact}</p></div>
          {selected.focus && <button ref={focusTrigger} type="button" className="focus-button" onClick={() => setFocus(selected.focus ?? null)}>
            <Eye size={16} /> Object focus
          </button>}
          {selected.canViewOrbits && status === 'ready' && <button type="button" className="focus-button"
            onClick={() => scene.current?.showHostSystem(selected.id)}><Orbit size={16} /> View host system</button>}
          {observation && <figure className="observation">
            <a href={observation.source.url} target="_blank" rel="noreferrer">
              <img src={observation.src} alt={observation.caption} />
            </a>
            <figcaption>{observation.caption}</figcaption>
          </figure>}
          <div className="sources-list">
            {selected.citations.map(source => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
              {source.label} <ArrowUpRight size={12} />
            </a>)}
          </div>
        </aside>

        <section className="tour-panel" aria-label="Guided tour">
          <div><span className="eyebrow">Tour stop {tourIndex + 1} of {galaxy.tour.length}</span>
            <strong>{galaxy.tour[tourIndex].title}</strong></div>
          <button type="button" onClick={nextStop}>
            {tourActive ? <SkipForward size={16} /> : <Play size={16} />}
            {tourActive ? 'Next' : 'Start'}
          </button>
        </section>

        <nav className="object-strip" aria-label="Clickable landmarks">
          {galaxy.landmarks.map(object => (
            <button key={object.id} type="button" aria-pressed={selectedId === object.id} onClick={() => select(object.id)}>
              <span style={{ background: object.color }} aria-hidden="true" />{object.name}
            </button>
          ))}
        </nav>

        <footer className="source-footer">
          <span>Drag to orbit · Scroll or pinch to zoom · Right-drag or two fingers to pan</span>
          <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">Planet maps by Solar System Scope (CC BY 4.0)</a>
        </footer>
      </div>
      {focus && <ObjectFocus visual={focus} close={() => {
        setFocus(null)
        requestAnimationFrame(() => focusTrigger.current?.focus())
      }} />}
    </main>
  )
}

export default App
