import { Constants } from '@babylonjs/core/Engines/constants'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Galaxy, Point3 } from '../data/atlas'

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute float diameter;
uniform mat4 worldViewProjection;
uniform float pixelRatio;
varying vec4 star;
void main() {
  gl_Position = worldViewProjection * vec4(position, 1.0);
  gl_PointSize = clamp(diameter * pixelRatio, 1.0, 58.0);
  star = color;
}`

const fragmentSource = `
precision highp float;
varying vec4 star;
void main() {
  vec2 point = 2.0 * gl_PointCoord - 1.0;
  float radius = dot(point, point);
  if (radius >= 1.0) discard;
  float falloff = (0.84 * exp(-radius * 5.5) + 0.16 * exp(-radius * 18.0)) * (1.0-radius);
  gl_FragColor = vec4(star.rgb, star.a * falloff);
}`

export type LightPoint = { position: Point3; color: Color3; alpha: number; size: number }

export function lightCloud(scene: Scene, name: string, points: LightPoint[], moving = false, blend = Constants.ALPHA_ADD) {
  const mesh = new Mesh(name, scene)
  const positions = new Float32Array(points.length * 3)
  const colors = new Float32Array(points.length * 4)
  const sizes = new Float32Array(points.length)
  points.forEach((point, index) => {
    positions.set(point.position, index * 3)
    colors.set([point.color.r, point.color.g, point.color.b, point.alpha], index * 4)
    sizes[index] = point.size
  })
  mesh.setVerticesData(VertexBuffer.PositionKind, positions, moving, 3)
  mesh.setVerticesData(VertexBuffer.ColorKind, colors, false, 4)
  mesh.setVerticesData('diameter', sizes, false, 1)
  mesh.setIndices(Array.from({ length: points.length }, (_, index) => index))
  const material = new ShaderMaterial(name, scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'color', 'diameter'],
    uniforms: ['worldViewProjection', 'pixelRatio'],
    needAlphaBlending: true,
  })
  material.pointsCloud = true
  material.alphaMode = blend
  material.disableDepthWrite = true
  material.setFloat('pixelRatio', 1 / scene.getEngine().getHardwareScalingLevel())
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  return { mesh, positions, update: () => mesh.updateVerticesData(VertexBuffer.PositionKind, positions) }
}

const turn = 2 * Math.PI
export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function buildGalaxyGraphics(scene: Scene, galaxy: Galaxy, lowDetail: boolean) {
  const random = seededRandom(galaxy.seed)
  const jitter = () => random() + random() + random() - 1.5
  const [blue, gold, rose] = galaxy.palette.map(Color3.FromHexString)
  const white = Color3.FromHexString('#faf0e2')
  const dustColor = Color3.FromHexString('#110c16')
  const light: LightPoint[] = []
  const gas: LightPoint[] = []
  const dust: LightPoint[] = []
  const radius = galaxy.radius / 1000
  const count = lowDetail ? 38000 : 88000
  const andromeda = galaxy.id === 'andromeda'
  const whirlpool = galaxy.id === 'whirlpool'
  const barred = galaxy.id === 'milky-way'
  const interactingCompanion = whirlpool ? galaxy.landmarks.find(object => object.id === 'ngc-5195') : undefined
  const companionAngle = interactingCompanion ? Math.atan2(interactingCompanion.position[2], interactingCompanion.position[0]) : 0
  const armPhase = interactingCompanion ? companionAngle - galaxy.pitch * Math.log(5) - 0.3 * Math.sin(5) : 0

  for (let index = 0; index < count; index++) {
    const sample = random()
    const outer = 0.025 + 0.975 * Math.pow(random(), 0.78)
    const bulge = sample < (andromeda ? 0.24 : barred ? 0.13 : 0.055)
    const ring = andromeda && sample > 0.33 && sample < 0.58
    const outerRing = andromeda && sample >= 0.58 && sample < 0.67
    const interarm = sample > 0.87
    const fraction = bulge ? 0.24 * Math.pow(random(), 1.65)
      : ring || outerRing ? (ring ? 32.6 : 75) / radius + jitter() * 0.075 : outer
    const angle = bulge || interarm || ring || outerRing
      ? random() * turn
      : armPhase + (index % galaxy.arms) * turn / galaxy.arms + galaxy.pitch * Math.log(1 + fraction * 4)
        + jitter() * (whirlpool ? 0.27 : 0.47) + 0.3 * Math.sin(fraction * 5)
    const r = fraction * radius
    const y = jitter() * radius * (bulge ? (0.06 - 0.09 * fraction) : 0.013 + fraction * 0.015)
    const position: Point3 = [r * Math.cos(angle), y, r * Math.sin(angle)]
    if (barred && bulge) {
      position[0] *= 1.29
      position[2] *= 0.55
    }
    const young = !bulge && !interarm && random() < 0.19
    const color = bulge ? (random() > 0.7 ? white : gold) : young ? rose : random() > 0.35 ? blue : white
    const rare = random() > 0.989
    light.push({ position, color, alpha: (bulge ? 0.115 : 0.29 - fraction * 0.17) * (rare ? 2.1 : 1), size: rare ? 4.6 : 1.15 + random() * 1.8 })
    if (!interarm && random() < 0.1) {
      gas.push({ position, color, alpha: bulge ? 0.044 : young ? 0.072 : 0.033, size: 8 + random() * (bulge ? 29 : 19) })
    }
    if (!interarm && !bulge && fraction > 0.13 && random() < 0.05) {
      const lane = angle + (ring ? 0 : 0.06)
      const drift = ring ? r - radius * 0.035 : r
      dust.push({ position: [drift * Math.cos(lane), y * 0.28 + radius * 0.005, drift * Math.sin(lane)], color: dustColor, alpha: 0.12, size: 5 + random() * 13 })
    }
  }

  if (interactingCompanion) {
    const [cx, cy, cz] = interactingCompanion.position.map(value => value / 1000)
    for (let index = 0; index < (lowDetail ? 650 : 1400); index++) {
      const t = random()
      const rf = 0.88 + t * 0.12
      const angle = armPhase + galaxy.pitch * Math.log(1 + rf * 4) + 0.3 * Math.sin(rf * 5)
      const spread = jitter() * (1.2 + t * 2.6)
      const position: Point3 = [
        (1 - t) * rf * radius * Math.cos(angle) + t * cx + spread,
        t * cy + jitter() * 0.9,
        (1 - t) * rf * radius * Math.sin(angle) + t * cz + jitter() * 2.8,
      ]
      gas.push({ position, color: t > 0.72 ? gold : blue, alpha: 0.045, size: 4 + random() * 9 })
    }
  }

  for (const object of galaxy.landmarks) {
    if (object.kind !== 'nebula' && object.kind !== 'companion galaxy' && object.kind !== 'gamma-ray lobe') continue
    const color = Color3.FromHexString(object.color)
    const companion = object.kind === 'companion galaxy'
    const lobe = object.kind === 'gamma-ray lobe'
    const extent = companion ? radius * 0.073 : radius * 0.014
    for (let index = 0; index < (companion ? 2200 : lobe ? 680 : 260); index++) {
      const a = random() * turn
      const r = extent * Math.pow(random(), companion ? 1.5 : 0.75)
      const p = object.position
      const h = random()
      const width = 6 * Math.sin(h * Math.PI) * (0.68 + random() * 0.32)
      const position: Point3 = lobe
        ? [Math.sin(a) * width, p[1] / 1000 * h, Math.cos(a) * width]
        : [p[0] / 1000 + Math.sin(a) * r, p[1] / 1000 + jitter() * r * 0.75, p[2] / 1000 + Math.cos(a) * r]
      gas.push({ position, color, alpha: lobe ? 0.035 : 0.075, size: lobe ? 19 : 3 + random() * 10 })
    }
  }

  // Transparency order lets the dust absorb the broad emission before the bright foreground points.
  const diffuse = lightCloud(scene, 'Diffuse stellar light and ionized gas', gas).mesh
  const lanes = lightCloud(scene, 'Dust lane silhouette', dust, false, Constants.ALPHA_COMBINE).mesh
  const stars = lightCloud(scene, 'Sampled stellar disk', light).mesh
  diffuse.alphaIndex = 1
  lanes.alphaIndex = 2
  stars.alphaIndex = 3
  return [diffuse, lanes, stars]
}
