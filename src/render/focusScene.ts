import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { createGlobe, orientGlobe, type Globe } from './planetGraphics'
import { lightCloud, seededRandom } from './galaxyGraphics'

export function createFocusScene(container: HTMLDivElement, visual: Globe) {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '3D object. Drag or use arrow keys to rotate.')
  container.append(canvas)
  let engine: Engine
  try {
    engine = new Engine(canvas, true, { alpha: true, audioEngine: false })
  } catch (error) {
    canvas.remove()
    throw error
  }
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  const ringed = visual.id === 'solar-saturn'
  const camera = new ArcRotateCamera('Globe orbit', -1.4, 1.14, ringed ? 7.1 : 4.15, Vector3.Zero(), scene)
  camera.lowerRadiusLimit = ringed ? 2.5 : 1.15
  camera.upperRadiusLimit = 13
  camera.wheelDeltaPercentage = 0.09
  camera.minZ = 0.05
  camera.attachControl(canvas, true)
  const fill = new HemisphericLight('Fill', new Vector3(0, 1, 0), scene)
  fill.intensity = 0.72
  fill.groundColor = new Color3(0.25, 0.30, 0.5)
  const key = new DirectionalLight('Sunlight', new Vector3(0.70, -0.45, 0.98), scene)
  key.diffuse = new Color3(1, 0.94, 0.85)
  key.intensity = 1.5
  const globe = createGlobe(scene, { ...visual, detailed: true })
  let spin = visual.id === 'solar-earth' ? 1.95 : 0
  orientGlobe(globe, visual.id, spin)
  const random = seededRandom(8413)
  const stars = lightCloud(scene, 'Background', Array.from({ length: 550 }, () => {
    const a = random() * Math.PI * 2
    const y = 1 - random() * 2
    const r = Math.sqrt(1 - y * y)
    return { position: [r * Math.sin(a) * 55, y * 55, r * Math.cos(a) * 55], color: new Color3(0.54, 0.69, 0.9), alpha: 0.4, size: 1.8 }
  })).mesh
  stars.infiniteDistance = true
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const resize = new ResizeObserver(() => engine.resize())
  resize.observe(container)
  engine.runRenderLoop(() => {
    if (!motion.matches) {
      spin = (spin + engine.getDeltaTime() * 0.00013) % (2 * Math.PI)
      orientGlobe(globe, visual.id, spin)
    }
    scene.render()
  })
  return () => {
    resize.disconnect()
    engine.stopRenderLoop()
    scene.dispose()
    engine.dispose()
    canvas.remove()
  }
}
