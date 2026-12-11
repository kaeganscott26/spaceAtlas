import { Animation } from '@babylonjs/core/Animations/animation'
import { CubicEase, EasingFunction } from '@babylonjs/core/Animations/easing'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { isMilkyWay, type Galaxy, type Point3 } from '../data/atlas'
import { equatorialToMap } from '../data/coordinates'
import { sunGalactocentricDistanceLy } from '../data/galaxyData'
import { exoplanets } from '../data/exoplanets'
import { localStars } from '../data/localStars'
import { solarSystemObjects } from '../data/solarSystem'
import { dimensions } from '../data/planetAppearance'
import { julianToday, orbitFor } from '../data/orbits'
import { buildGalaxyGraphics, lightCloud, seededRandom } from './galaxyGraphics'
import { createGlobe, earthRadiusAu, sunRadiusAu, vector } from './planetGraphics'
import { createHostSystem } from './hostSystem'

type Layer = 'disk' | 'nearby' | 'solar' | 'host'
type View = { target: Vector3; alpha: number; beta: number; radius: number; layer: Layer }
export type Scale = { radius: string; ruler: string; rulerPx: number; layer: Layer }
export type FlightStatus = { active: boolean; label: string; remaining: string; canReturn: boolean }
export const idleFlight: FlightStatus = { active: false, label: '', remaining: '', canReturn: false }

const sun: Point3 = [sunGalactocentricDistanceLy, 0, 0]
const tau = 2 * Math.PI
const identity = Matrix.Identity()
const rad = Math.PI / 180
const frameUnit = { disk: 1000, nearby: 10, solar: 1, host: 1 }
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const nearbyVector = (position: Point3) => new Vector3((position[0] - sun[0]) / 10, position[1] / 10, position[2] / 10)

// HYG stores equatorial Cartesian axes with its polar component in the middle
// slot. Rotate into the same Galactic frame used by the archive export.
function hygToGalactic([x, z, y]: Point3): Point3 {
  return equatorialToMap(x, y, z)
}

function rotateDisk(position: Point3, years: number) {
  const radius = Math.hypot(position[0], position[2])
  if (radius < 600 || years === 0) return vector(position).scaleInPlace(0.001)
  const angle = Math.atan2(position[2], position[0])
    + years / (250_000_000 * Math.max(0.18, radius / sun[0])) * tau
  return new Vector3(Math.cos(angle) * radius / 1000, position[1] / 1000, Math.sin(angle) * radius / 1000)
}

function distanceText(value: number, layer: Layer, short = false) {
  if (layer === 'solar' || layer === 'host') {
    return value < 0.01 ? `${Math.round(value * 149_597_870.7).toLocaleString()} km` : `${Number(value.toPrecision(3)).toLocaleString()} AU`
  }
  const amount = value >= 100 ? Math.round(value) : Number(value.toPrecision(2))
  return `${amount.toLocaleString()} ${short ? 'ly' : 'light-years'}`
}

export function createMap(
  container: HTMLDivElement,
  galaxy: Galaxy,
  events: { select: (id: string) => void; scale: (scale: Scale) => void; flight: (status: FlightStatus) => void; time: (years: number) => void },
) {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '3D map. Drag to orbit, scroll to zoom, or use arrow keys and plus or minus.')
  container.append(canvas)
  let engine: Engine
  try {
    engine = new Engine(canvas, true, { stencil: true, audioEngine: false })
  } catch (error) {
    canvas.remove()
    throw error
  }
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.35))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.019, 0.029, 0.054, 1)
  scene.skipPointerMovePicking = true
  scene.skipPointerDownPicking = true
  scene.skipPointerUpPicking = true
  const camera = new ArcRotateCamera('Atlas camera', -1.18, 0.83, 100, Vector3.Zero(), scene)
  camera.fov = 0.8
  camera.inertia = 0.74
  camera.wheelDeltaPercentage = 0.10
  camera.pinchDeltaPercentage = 0.004
  camera.panningSensibility = 115
  camera.lowerBetaLimit = 0.035
  camera.upperBetaLimit = Math.PI - 0.035
  camera.attachControl(canvas, true)
  const mobile = matchMedia('(pointer: coarse)').matches
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const milky = isMilkyWay(galaxy)
  const diskRadius = galaxy.radius / frameUnit.disk
  const layers = {
    disk: new TransformNode('Galactic frame (kly)', scene),
    nearby: new TransformNode('Heliocentric frame (10 ly)', scene),
    solar: new TransformNode('Ecliptic frame (AU)', scene),
    host: new TransformNode('Exoplanet host frame (AU)', scene),
  }
  const ambient = new HemisphericLight('Fill light', new Vector3(0, 1, 0), scene)
  ambient.intensity = 0.4
  ambient.groundColor = new Color3(0.19, 0.24, 0.39)
  const sunlight = new PointLight('Solar illumination', Vector3.Zero(), scene)
  sunlight.intensity = 1.5
  sunlight.diffuse = new Color3(1.0, 0.94, 0.85)
  const glow = new GlowLayer('Optical bloom', scene, { mainTextureRatio: 0.36, blurKernelSize: 22 })
  glow.intensity = 0.48

  for (const mesh of buildGalaxyGraphics(scene, galaxy, mobile)) mesh.parent = layers.disk
  const random = seededRandom(1234)
  const backdrop = lightCloud(scene, 'Illustrative background stars', Array.from({ length: mobile ? 1100 : 2400 }, () => {
    const y = 1 - 2 * random()
    const angle = tau * random()
    const plane = Math.sqrt(1 - y * y)
    return {
      position: [Math.cos(angle) * plane * 620, y * 620, Math.sin(angle) * plane * 620],
      color: Color3.FromHexString(random() > 0.8 ? '#ffd7ad' : '#a6c5fd'),
      alpha: 0.22 + random() * 0.44,
      size: random() > 0.95 ? 3.7 : 1.4 + random() * 0.8,
    }
  })).mesh
  backdrop.infiniteDistance = true

  const maps = new Map<string, { layer: Layer; position: () => Vector3; radius?: number }>()
  const landmarkPositions = galaxy.landmarks.map(object => rotateDisk(object.position, 0))
  const landmarkCloud = lightCloud(scene, 'Landmark beacons', galaxy.landmarks.map((object, index) => {
    maps.set(object.id, { layer: 'disk', position: () => landmarkPositions[index] })
    return { position: landmarkPositions[index].asArray() as Point3, color: Color3.FromHexString(object.color), alpha: 0.98, size: object.kind === 'core' ? 12 : 8 }
  }), true)
  landmarkCloud.mesh.parent = layers.disk
  landmarkCloud.mesh.alphaIndex = 5
  const starBase = milky ? localStars.map(star => hygToGalactic(star.positionLy)) : []
  const starMotion = milky ? localStars.map(star => hygToGalactic(star.velocityLyPerYear)) : []
  const stellar = milky ? lightCloud(scene, 'HYG catalog', localStars.map((star, index) => ({
    position: starBase[index].map(n => n / 10) as Point3,
    color: Color3.FromHexString(star.color), alpha: 0.8,
    size: clamp(5 - star.apparentMagnitude * 0.33, 2.2, 7.2),
  })), true) : null
  const planetColor = (radius: number | null) => radius && radius > 8 ? '#ffc37b' : radius && radius < 1.6 ? '#68d5ef' : '#cd9cff'
  const extras = milky ? lightCloud(scene, 'NASA Exoplanet Archive host positions', exoplanets.map(planet => ({
    position: nearbyVector(planet.positionLy).asArray() as Point3,
    color: Color3.FromHexString(planetColor(planet.radiusEarth)), alpha: 0.62, size: 3.3,
  }))) : null
  const reading = new Vector3()
  function bufferPosition(buffer: Float32Array, index: number) {
    reading.set(buffer[index * 3], buffer[index * 3 + 1], buffer[index * 3 + 2])
    return reading
  }
  if (stellar && extras) {
    stellar.mesh.parent = layers.nearby
    extras.mesh.parent = layers.nearby
    localStars.forEach((star, index) => maps.set(star.id, { layer: 'nearby', position: () => bufferPosition(stellar.positions, index) }))
    exoplanets.forEach((planet, index) => maps.set(planet.id, { layer: 'nearby', position: () => bufferPosition(extras.positions, index) }))
  }

  const today = julianToday()
  const solarBodies = milky ? solarSystemObjects.map(object => {
    const orbit = orbitFor(object.id, object.orbitalPeriodYears)
    const line = CreateLines(object.name + ' orbit', { points: orbit.path.map(vector) }, scene)
    line.parent = layers.solar
    line.isPickable = false
    line.color = Color3.FromHexString(object.color)
    line.alpha = object.kind === 'planet' ? 0.49 : 0.25
    const body = createGlobe(scene, { id: object.id, color: object.color, detailed: true })
    const equatorialKm = dimensions[object.id.replace('solar-', '')]?.[0]
    const radius = equatorialKm ? equatorialKm / 149_597_870.7 : object.radiusEarth * earthRadiusAu
    body.scaling.scaleInPlace(radius)
    body.parent = layers.solar
    body.position.set(...orbit.at(today))
    maps.set(object.id, { layer: 'solar', position: () => body.position, radius })
    return { orbit, body, object }
  }) : []
  const solarSun = milky ? createGlobe(scene, { id: 'sun', color: '#ffcd83', detailed: true }) : null
  if (solarSun) {
    solarSun.parent = layers.solar
    solarSun.scaling.scaleInPlace(sunRadiusAu)
    glow.addIncludedOnlyMesh(solarSun)
  }
  const solarMarkers = solarBodies.length ? lightCloud(scene, 'Planet location markers', [
    { position: [0, 0, 0], color: Color3.FromHexString('#ffcd83'), alpha: 1, size: 13 },
    ...solarBodies.map(({ object, body }) => ({
      position: body.position.asArray() as Point3,
      color: Color3.FromHexString(object.color), alpha: 0.99, size: 7,
    })),
  ], true) : null
  if (solarMarkers) solarMarkers.mesh.parent = layers.solar
  if (stellar) {
    const localSun = lightCloud(scene, 'Sun at the origin', [{ position: [0, 0, 0], color: Color3.FromHexString('#ffcd83'), size: 14, alpha: 1 }]).mesh
    localSun.parent = layers.nearby
  }

  const reticle = CreateTorus('Selection reticle', { diameter: 2, thickness: 0.085, tessellation: 48 }, scene)
  reticle.isPickable = false
  reticle.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2))
  reticle.billboardMode = Mesh.BILLBOARDMODE_ALL
  const reticleMaterial = new StandardMaterial('Selection material', scene)
  reticleMaterial.disableLighting = true
  reticleMaterial.emissiveColor = Color3.FromHexString('#81d8ff')
  reticleMaterial.alpha = 0.82
  reticle.material = reticleMaterial
  const annotation = document.createElement('span')
  annotation.className = 'map-annotation'
  annotation.setAttribute('aria-hidden', 'true')
  container.append(annotation)

  let layer: Layer = 'disk'
  let selection = galaxy.startId
  let years = 0
  let speed = 0
  let lastTimeReport = 0
  let lastScale = ''
  let hostSystem: ReturnType<typeof createHostSystem> | null = null
  let systemHost: string | null = null
  let obscured = false
  let previous: View | null = null
  let followedPlanet: string | null = null
  let flight: { view: View; start: View; label: string; progress: number; initial: number } | null = null
  const fit = () => Math.max(1, canvas.clientHeight / Math.max(1, canvas.clientWidth) * 0.92)
  const companion = galaxy.id === 'whirlpool' ? galaxy.landmarks.find(object => object.id === 'ngc-5195') : undefined
  const overview = (): View => ({
    target: companion ? vector(companion.position).scaleInPlace(0.00019) : Vector3.Zero(),
    alpha: -1.18, beta: 0.78, radius: diskRadius * (companion ? 3.27 : 2.85) * fit(), layer: 'disk',
  })
  const snapshot = (): View => ({ target: camera.target.clone(), alpha: camera.alpha, beta: camera.beta, radius: camera.radius, layer })
  const geographicView = (from: Point3, to: Point3): View => {
    const target = vector(to).scaleInPlace(0.001)
    const delta = vector(from).scaleInPlace(0.001).subtractInPlace(target)
    const radius = delta.length()
    return { target, radius, alpha: Math.atan2(delta.z, delta.x), beta: Math.acos(delta.y / radius), layer: 'disk' }
  }
  function applyView(view: View) {
    camera.setTarget(view.target, false, true, true)
    camera.alpha = view.alpha
    camera.beta = view.beta
    camera.radius = view.radius
  }
  function changeLayer(next: Layer) {
    layer = next
    for (const name of Object.keys(layers) as Layer[]) layers[name].setEnabled(name === next)
    camera.lowerRadiusLimit = next === 'disk' ? 0.25 : next === 'nearby' ? 0.005 : 0.000023
    camera.upperRadiusLimit = next === 'disk' ? diskRadius * 6 * fit()
      : next === 'nearby' ? 6500 : next === 'host' ? (hostSystem?.fitRadius ?? 1) * 4 * fit() : 290 * fit()
    sunlight.setEnabled(next === 'solar')
    glow.isEnabled = next === 'solar'
  }
  function publishFlight() {
    events.flight(flight
      ? { active: true, label: flight.label, remaining: distanceText(flight.initial * (1 - flight.progress) * frameUnit[layer], layer, true), canReturn: Boolean(previous) }
      : { ...idleFlight, canReturn: Boolean(previous) })
  }
  function cancelFlight() {
    if (!flight) return
    scene.stopAnimation(flight)
    flight = null
    publishFlight()
  }
  function travel(view: View, label: string, remember = false) {
    cancelFlight()
    followedPlanet = null
    if (remember) previous = snapshot()
    if (view.layer !== layer) {
      changeLayer(view.layer)
      applyView({ ...view, radius: Math.min(camera.upperRadiusLimit ?? Infinity, view.radius * 2.4) })
    }
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0
    camera.inertialPanningX = camera.inertialPanningY = 0
    if (motion.matches) {
      applyView(view)
      publishFlight()
      return
    }
    const start = snapshot()
    view.alpha = start.alpha + Math.atan2(Math.sin(view.alpha - start.alpha), Math.cos(view.alpha - start.alpha))
    const initial = Math.abs(view.radius - start.radius) + Vector3.Distance(view.target, start.target)
    const current = { view, start, label, progress: 0, initial }
    flight = current
    const easing = new CubicEase()
    easing.setEasingMode(EasingFunction.EASINGMODE_EASEINOUT)
    const animation = new Animation('Camera flight progress', 'progress', 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT)
    const frames = clamp(34 + 13 * Math.log2(1 + initial), 34, 98)
    animation.setKeys([{ frame: 0, value: 0 }, { frame: frames, value: 1 }])
    animation.setEasingFunction(easing)
    scene.beginDirectAnimation(current, [animation], 0, frames, false, 1, () => {
      if (flight !== current) return
      applyView(view)
      flight = null
      publishFlight()
    })
    publishFlight()
  }
  function selectObject(id: string, framing?: { camera: Point3; target: Point3 }) {
    const object = maps.get(id)
    if (!object) return
    selection = id
    events.select(id)
    if (layer === 'host' && hostSystem?.points.has(id)) return
    const target = object.position().clone()
    const radius = object.layer === 'disk' ? Math.max(2.8, diskRadius * (id === 'sun' ? 0.12 : 0.23))
      : object.layer === 'solar' ? Math.max(0.001, (object.radius ?? earthRadiusAu) * 12)
      : Math.max(0.48, Math.min(65, target.length() * 0.1))
    const name = galaxy.landmarks.find(entry => entry.id === id)?.name
      ?? solarSystemObjects.find(entry => entry.id === id)?.name
      ?? localStars.find(entry => entry.id === id)?.name
      ?? exoplanets.find(entry => entry.id === id)?.name ?? 'object'
    travel(framing ? geographicView(framing.camera, framing.target) : {
      ...snapshot(), layer: object.layer, target, radius, beta: object.layer === 'solar' ? 1.23 : 0.86,
    }, `Traveling to ${name}`, true)
    if (object.layer === 'solar') followedPlanet = id
  }
  function showHostSystem(id: string) {
    const planet = exoplanets.find(entry => entry.id === id)
    if (!milky || !planet?.semiMajorAxisAu || planet.semiMajorAxisAu <= 0) return
    if (planet.host !== systemHost || !hostSystem) {
      hostSystem?.dispose()
      systemHost = planet.host
      hostSystem = createHostSystem(layers.host, exoplanets.filter(entry => entry.host === planet.host))
      hostSystem.update(years)
    }
    selection = id
    travel({ ...overview(), layer: 'host', radius: hostSystem.fitRadius * fit() }, `Entering the ${planet.host} system`, true)
  }
  function setZoom(value: number) {
    const home = overview()
    const nearby = milky && value >= 60
    const solar = milky && value >= 94
    const focus = maps.get(selection)
    if (solar) {
      travel({ ...home, layer: 'solar', beta: 0.85, radius: 155 * Math.pow(0.09, (value - 94) / 6) * fit() }, 'Entering the Solar System')
    } else if (nearby) {
      travel({ ...home, layer: 'nearby', radius: 105 * Math.pow(0.052, (value - 60) / 34) * fit() }, 'Entering the solar neighborhood')
    } else {
      const t = value / (milky ? 60 : 100)
      const target = focus?.layer === 'disk' ? focus.position().clone().scaleInPlace(t) : Vector3.Zero()
      travel({ ...home, target, radius: home.radius * Math.pow(0.09, t) }, 'Scaling the map view')
    }
  }
  function updateTime() {
    if (!milky) return
    hostSystem?.update(years)
    for (let index = 0; index < galaxy.landmarks.length; index++) {
      const object = galaxy.landmarks[index]
      const fixed = object.id.startsWith('fermi-bubbles') || object.id === 'local-bubble'
      const position = rotateDisk(object.position, fixed ? 0 : years)
      landmarkPositions[index].copyFrom(position)
      position.toArray(landmarkCloud.positions, index * 3)
    }
    landmarkCloud.update()
    if (stellar) {
      for (let index = 0; index < starBase.length; index++) {
        for (let component = 0; component < 3; component++) {
          stellar.positions[index * 3 + component] = (starBase[index][component] + starMotion[index][component] * years) / 10
        }
      }
      stellar.update()
    }
    if (solarMarkers) {
      solarBodies.forEach(({ body, orbit }, index) => {
        body.position.set(...orbit.at(today + years * 365.25))
        body.position.toArray(solarMarkers.positions, (index + 1) * 3)
      })
      solarMarkers.update()
    }
  }

  const viewport = () => camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight)
  const project = (point: Vector3) => Vector3.Project(point, identity, scene.getTransformMatrix(), viewport())
  function hitTest(x: number, y: number) {
    let hit: string | null = null
    let closest = 12
    const targets = layer === 'host' ? hostSystem?.points ?? new Map<string, Vector3>() : null
    const check = (id: string, position: Vector3) => {
      const point = project(position)
      if (point.z < 0 || point.z > 1) return
      const distance = Math.hypot(x - point.x, y - point.y)
      if (distance >= closest) return
      hit = id
      closest = distance
    }
    if (targets) targets.forEach((point, id) => check(id, point))
    else for (const [id, entry] of maps) if (entry.layer === layer) check(id, entry.position())
    return hit
  }

  let startPointer: { id: number; x: number; y: number } | null = null
  const onDown = (event: PointerEvent) => {
    cancelFlight()
    if (event.button === 2 || event.ctrlKey) followedPlanet = null
    startPointer = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null
  }
  const onMove = (event: PointerEvent) => {
    if (startPointer && Math.hypot(startPointer.x - event.clientX, startPointer.y - event.clientY) > 6) startPointer = null
    if (!event.buttons && layer !== 'nearby') {
      const rect = canvas.getBoundingClientRect()
      canvas.style.cursor = hitTest(event.clientX - rect.left, event.clientY - rect.top) ? 'pointer' : 'grab'
    }
  }
  const onUp = (event: PointerEvent) => {
    if (startPointer?.id === event.pointerId && Math.hypot(startPointer.x - event.clientX, startPointer.y - event.clientY) <= 6) {
      const rect = canvas.getBoundingClientRect()
      const id = hitTest(event.clientX - rect.left, event.clientY - rect.top)
      if (id) selectObject(id)
    }
    startPointer = null
  }
  const zoomBy = (factor: number) => {
    cancelFlight()
    camera.radius = clamp(camera.radius * factor, camera.lowerRadiusLimit ?? 0, camera.upperRadiusLimit ?? Infinity)
  }
  function onKey(event: KeyboardEvent) {
    if (event.key === '+' || event.key === '=') zoomBy(0.78)
    else if (event.key === '-') zoomBy(1.28)
    else if (event.key === 'Home') travel(overview(), 'Returning to overview')
    else return
    event.preventDefault()
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('wheel', cancelFlight, { passive: true })
  canvas.addEventListener('keydown', onKey)
  const resize = new ResizeObserver(() => engine.resize())
  resize.observe(container)
  changeLayer('disk')
  applyView(overview())
  let lastHud = 0
  let lastFrame = performance.now()
  engine.runRenderLoop(() => {
    const now = performance.now()
    if (obscured || now - lastFrame < 25) return
    const delta = Math.min(now - lastFrame, 150)
    lastFrame = now
    if (speed !== 0) {
      const tracked = followedPlanet ? maps.get(followedPlanet) : null
      years += speed * delta / 1000
      updateTime()
      if (tracked && layer === 'solar') {
        if (flight) flight.view.target.copyFrom(tracked.position())
        else camera.setTarget(tracked.position().clone(), false, true, true)
      }
    }
    if (flight) {
      const { start, view, progress } = flight
      applyView({
        target: Vector3.Lerp(start.target, view.target, progress),
        alpha: mix(start.alpha, view.alpha, progress), beta: mix(start.beta, view.beta, progress),
        radius: Math.exp(mix(Math.log(start.radius), Math.log(view.radius), progress)), layer,
      })
    }
    camera.minZ = Math.max(0.000001, Math.min(0.25, camera.radius * 0.018))
    camera.maxZ = 750 + camera.radius
    if (solarMarkers) solarMarkers.mesh.isVisible = camera.radius > 0.055
    const chosen = maps.get(selection)
    const target = layer === 'host' ? hostSystem?.points.get(selection) : chosen?.layer === layer ? chosen.position() : null
    reticle.isVisible = Boolean(target)
    if (target) {
      reticle.position.copyFrom(target)
      const apparentSize = Vector3.Distance(camera.position, reticle.position) * 0.018
      reticle.scaling.setAll(Math.max(apparentSize, (chosen?.radius ?? 0) * 1.3))
    }
    scene.render()
    let showLabel = false
    const label = galaxy.landmarks.find(item => item.id === selection)
    if (target && label) {
      const point = project(reticle.position)
      showLabel = point.z > 0 && point.z < 1 && point.x > 22 && point.x < canvas.clientWidth - 120 && point.y > 22 && point.y < canvas.clientHeight - 36
      if (showLabel) {
        annotation.textContent = label.name
        annotation.style.transform = `translate(${point.x + 18}px, ${point.y - 12}px)`
      }
    }
    annotation.hidden = !showLabel
    if (now - lastHud >= 145) {
      lastHud = now
      const perPixel = 2 * camera.radius * Math.tan(camera.fov / 2) * frameUnit[layer] / Math.max(canvas.clientHeight, 1)
      const ideal = perPixel * 105
      const power = Math.pow(10, Math.floor(Math.log10(ideal)))
      const tick = ([1, 2, 5].find(step => step * power >= ideal) ?? 10) * power
      const scale: Scale = {
        layer, radius: distanceText(camera.radius * frameUnit[layer], layer),
        ruler: distanceText(tick, layer, true), rulerPx: Math.round(tick / perPixel),
      }
      const key = JSON.stringify(scale)
      if (key !== lastScale) {
        lastScale = key
        events.scale(scale)
      }
      if (flight) publishFlight()
      if (Math.abs(years - lastTimeReport) > Math.max(0.5, speed * 0.45)) {
        lastTimeReport = years
        events.time(years)
      }
    }
  })

  return {
    selectObject,
    setZoom,
    zoomBy,
    showHostSystem,
    setObscured: (value: boolean) => { obscured = value; lastFrame = performance.now() },
    setTimeScale: (value: number) => { speed = milky ? value : 0 },
    resetSimulationTime: () => { years = lastTimeReport = 0; updateTime(); events.time(0) },
    reset: () => travel(overview(), 'Returning to overview'),
    orient: (orientation: 'face' | 'edge' | 'earth') => {
      const home = overview()
      const beta = orientation === 'face' ? 0.055 : orientation === 'edge' ? 1.51 : galaxy.inclination * rad
      travel({ ...home, beta, alpha: orientation === 'earth' ? Math.PI / 2 : home.alpha }, `${orientation === 'earth' ? 'Earth-facing' : orientation === 'edge' ? 'Edge-on' : 'Face-on'} view`)
    },
    returnToPreviousView: () => {
      if (!previous) return
      const view = previous
      previous = null
      travel(view, 'Returning to previous view')
    },
    clearSelection: () => { selection = galaxy.startId },
    dispose: () => {
      resize.disconnect()
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
      canvas.remove()
      annotation.remove()
    },
  }
}

export type MapScene = ReturnType<typeof createMap>
