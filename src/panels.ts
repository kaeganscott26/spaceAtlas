import { sources } from './data/galaxyData'
import type { Landmark, Source } from './data/atlas'
import type { LocalStar } from './data/localStars'
import type { Exoplanet } from './data/exoplanets'
import type { SolarSystemObject } from './data/solarSystem'
import { orbitFor } from './data/orbits'
import { dimensions, hasSurfaceMap } from './data/planetAppearance'
import type { Globe } from './render/planetGraphics'

export type PanelItem = {
  id: string
  name: string
  kind: string
  distance: string
  summary: string
  fact: string
  citations: Source[]
  focus?: FocusVisual
  canViewOrbits?: boolean
}

export type FocusVisual = Globe & {
  name: string
  label: string
  note: string
  facts: string[]
}

const orbitalSource = { label: 'NASA/JPL orbital elements', url: 'https://ssd.jpl.nasa.gov/planets/approx_pos.html' }
const smallBodySource = { label: 'NASA/JPL Small-Body Database', url: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html' }
const factSheet = { label: 'NASA Planetary Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/' }

export function yearsLabel(years: number) {
  const absolute = Math.abs(years)
  if (absolute >= 1_000_000) return `${(years / 1_000_000).toFixed(2)} million years`
  if (absolute >= 1_000) return `${(years / 1_000).toFixed(1)} thousand years`
  if (absolute >= 1) return `${years.toFixed(1)} years`
  return 'present day'
}

function exoplanetFocus(planet: Exoplanet): FocusVisual {
  const classLabel = planet.visualClass.replaceAll('-', ' ')
  const facts = [
    planet.radiusEarth ? `${planet.radiusEarth.toLocaleString()} Earth radii` : 'Radius not listed',
    planet.massEarth ? `${planet.massEarth.toLocaleString()} Earth masses` : 'Mass not listed',
    planet.equilibriumTemperatureK ? `${planet.equilibriumTemperatureK.toLocaleString()} K equilibrium temperature` : 'Temperature not listed',
    planet.semiMajorAxisAu ? `${planet.semiMajorAxisAu.toLocaleString()} AU orbit` : 'Orbit size not listed',
  ]

  return {
    name: planet.name,
    label: classLabel,
    id: planet.id,
    color: planet.visualClass === 'gas-giant' ? '#e3aa7a' : planet.visualClass === 'hot-rocky' ? '#e87851' : '#8cb9e4',
    style: planet.visualClass,
    note: 'Artist’s visualization based on known planetary data. Actual surface appearance is unknown.',
    facts,
  }
}

function solarFocus(object: SolarSystemObject): FocusVisual {
  const orbit = orbitFor(object.id, object.orbitalPeriodYears)
  const axes = dimensions[object.id.replace('solar-', '')]
  return {
    name: object.name,
    label: object.kind,
    id: object.id,
    color: object.color,
    note: hasSurfaceMap(object.id)
      ? 'Mapped appearance from spacecraft observations. Some maps use enhanced color or fill areas with limited coverage.'
      : 'Artist’s visualization based on observations of the body’s color and shape. Surface detail is illustrative.',
    facts: [
      `${object.distanceAu.toLocaleString()} AU from the Sun`,
      `${orbit.inclination.toFixed(2)}° orbital inclination`,
      `${orbit.e.toFixed(3)} orbital eccentricity`,
      `${object.orbitalPeriodYears.toLocaleString()} Earth-year orbital period`,
      axes ? `${axes[0].toLocaleString()} km equatorial radius` : `${object.radiusEarth.toLocaleString()} Earth radii`,
    ],
  }
}

export function panelFromObject(object: Landmark): PanelItem {
  return {
    id: object.id,
    name: object.name,
    kind: object.kind,
    distance: object.distance,
    summary: object.summary,
    fact: object.fact,
    citations: object.citations,
    focus: object.id === 'sun' ? {
      id: 'sun', name: 'The Sun', color: '#ffcd83', label: 'G-type main-sequence star',
      note: 'Photosphere appearance from the Solar System Scope map.',
      facts: ['695,700 km mean radius', 'About 26,000 light-years from the galactic center'],
    } : undefined,
  }
}

export function panelFromStar(star: LocalStar): PanelItem {
  return {
    id: star.id,
    name: star.name,
    kind: 'catalog star',
    distance: `${star.distanceLy.toLocaleString()} light-years from the Sun`,
    summary: `A real star from the HYG catalog. Spectral class: ${star.spectralClass}; apparent magnitude: ${star.apparentMagnitude}. ${star.hasMeasuredMotion ? 'Its displayed motion uses HYG Cartesian velocity components.' : 'No reliable velocity vector is listed, so it stays anchored in simulation time.'}`,
    fact: star.fact,
    citations: [sources.hyg],
  }
}

export function panelFromExoplanet(planet: Exoplanet): PanelItem {
  const stats = [
    planet.discoveryYear ? `discovered ${planet.discoveryYear}` : null,
    planet.discoveryMethod,
    planet.orbitalPeriodDays ? `${planet.orbitalPeriodDays.toLocaleString()} day orbit` : null,
    planet.radiusEarth ? `${planet.radiusEarth.toLocaleString()} Earth radii` : null,
  ].filter(Boolean)

  return {
    id: planet.id,
    name: planet.name,
    kind: 'confirmed exoplanet',
    distance: `${planet.distanceLy.toLocaleString()} light-years from the Sun, around ${planet.host}`,
    summary: `A confirmed planet in NASA's Exoplanet Archive. ${stats.join(' · ')}.`,
    fact: planet.fact,
    citations: [sources.nasaExoplanetArchive],
    focus: exoplanetFocus(planet),
    canViewOrbits: Number(planet.semiMajorAxisAu) > 0,
  }
}

export function panelFromSolarObject(object: SolarSystemObject): PanelItem {
  return {
    id: object.id,
    name: object.name,
    kind: object.kind,
    distance: `${object.distanceAu.toLocaleString()} AU from the Sun (approximate semi-major axis)`,
    summary: object.summary,
    fact: object.fact,
    citations: [sources.nasaSolarSystem, object.kind === 'planet' ? orbitalSource : smallBodySource, factSheet],
    focus: solarFocus(object),
  }
}

