import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { axialTilts, bodyMaps, dimensions } from '../data/planetAppearance'

const textureRoot = `${import.meta.env.BASE_URL}textures/`

export type Globe = { id: string; color: string; style?: string; detailed?: boolean }

export function orientGlobe(mesh: Mesh, id: string, spin: number) {
  const tilt = (axialTilts[id.replace('solar-', '')] ?? 0) * Math.PI / 180
  mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Forward(), tilt)
    .multiplyInPlace(Quaternion.RotationAxis(Vector3.Up(), spin))
}

function illustration(scene: Scene, id: string, tint: Color3, style = '') {
  const width = 512
  const height = 256
  const texture = new DynamicTexture(`${id} illustration`, { width, height }, scene, true)
  const context = texture.getContext()
  const image = new ImageData(width, height)
  const banded = /gas-giant|ice-giant|mini-neptune/.test(style)
  const phase = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0)
  for (let y = 0; y < height; y++) {
    const lat = Math.PI * y / height
    for (let x = 0; x < width; x++) {
      const lon = 2 * Math.PI * x / width
      const wave = Math.sin(lon * 4 + lat * 9 + phase) * Math.sin(lon * 7 - lat * 15)
        + Math.cos(lon * 15 + lat * 24) * 0.3 + Math.sin(lon * 41 - lat * 33) * 0.13
      const tone = banded ? 0.77 + Math.sin(lat * 32 + wave * 0.72) * 0.17 + wave * 0.1 : 0.69 + wave * 0.23
      const index = (y * width + x) * 4
      image.data[index] = 255 * tint.r * tone
      image.data[index + 1] = 255 * tint.g * tone
      image.data[index + 2] = 255 * tint.b * tone
      image.data[index + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  texture.update()
  return texture
}

export function createGlobe(scene: Scene, globe: Globe) {
  const key = globe.id.replace('solar-', '')
  const sun = key === 'sun'
  const mesh = CreateSphere(globe.id, { diameter: 2, segments: globe.detailed ? 64 : 24 }, scene)
  const tint = Color3.FromHexString(globe.color)
  const surface = new StandardMaterial(`${globe.id} surface`, scene)
  const file = bodyMaps[key]
  if (file && globe.detailed) {
    // The globe mesh starts V at its north pole and runs U westward.
    // The source maps place the north pole at the top and longitude increases eastward.
    const texture = new Texture(textureRoot + file, scene, { invertY: false })
    texture.uScale = -1
    texture.uOffset = 1
    surface.diffuseTexture = texture
    if (sun) surface.emissiveTexture = texture
    if (key === 'ceres') {
      // Dawn's map covers a Mercator strip. Clamp the uncovered polar ends.
      texture.wrapV = Texture.CLAMP_ADDRESSMODE
      const uv = mesh.getVerticesData(VertexBuffer.UVKind)
      if (uv) {
        for (let index = 1; index < uv.length; index += 2) {
          const latitude = Math.max(-1.16, Math.min(1.16, (uv[index] - 0.5) * Math.PI))
          uv[index] = 0.5 + Math.asinh(Math.tan(latitude)) / Math.PI
        }
        mesh.setVerticesData(VertexBuffer.UVKind, uv)
      }
    }
  } else if (globe.detailed) {
    surface.diffuseTexture = illustration(scene, globe.id, tint, globe.style)
  } else {
    surface.diffuseColor = tint
  }
  surface.disableLighting = sun
  surface.specularColor = Color3.Black()
  surface.emissiveColor = sun ? new Color3(1, 0.72, 0.39) : tint.scale(0.04)
  mesh.material = surface
  orientGlobe(mesh, globe.id, 0)
  const axes = dimensions[key]
  if (axes) mesh.scaling.y = axes[1] / axes[0]
  if (key === 'haumea') mesh.scaling.set(1.48, 0.83, 1.02)
  if (key === 'saturn' && globe.detailed) addRings(scene, mesh)
  if (globe.detailed && ['earth', 'venus', 'uranus', 'neptune'].includes(key)) {
    const haze = CreateSphere('Atmosphere', { diameter: 2.045, segments: 48 }, scene)
    haze.parent = mesh
    haze.isPickable = false
    const atmosphere = new StandardMaterial('Atmosphere scattering', scene)
    atmosphere.disableLighting = true
    atmosphere.disableDepthWrite = true
    atmosphere.emissiveColor = tint
    atmosphere.alpha = 0.015
    atmosphere.opacityFresnelParameters = new FresnelParameters({
      leftColor: Color3.White().scale(0.44), rightColor: Color3.Black(), power: 0.65,
    })
    haze.material = atmosphere
  }
  return mesh
}

function addRings(scene: Scene, planet: Mesh) {
  const rings = new Mesh('Saturn main rings', scene)
  const vertices = new VertexData()
  vertices.positions = []
  vertices.uvs = []
  vertices.normals = []
  vertices.indices = []
  for (let index = 0; index <= 160; index++) {
    const angle = index / 160 * 2 * Math.PI
    for (const [radius, u] of [[1.24, 0], [2.34, 1]]) {
      vertices.positions.push(radius * Math.cos(angle), 0, radius * Math.sin(angle))
      vertices.uvs.push(u, 0.5)
      vertices.normals.push(0, 1, 0)
    }
    if (index < 160) {
      const vertex = index * 2
      vertices.indices.push(vertex, vertex + 1, vertex + 2, vertex + 2, vertex + 1, vertex + 3)
    }
  }
  vertices.applyToMesh(rings)
  rings.parent = planet
  rings.isPickable = false
  const material = new StandardMaterial('Cassini ring brightness profile', scene)
  const map = new Texture(textureRoot + '2k_saturn_ring_alpha.png', scene)
  map.hasAlpha = true
  map.wrapU = Texture.CLAMP_ADDRESSMODE
  material.diffuseTexture = map
  material.useAlphaFromDiffuseTexture = true
  material.emissiveColor = Color3.FromHexString('#5a4a33')
  material.specularColor = Color3.Black()
  material.backFaceCulling = false
  rings.material = material
}

export const earthRadiusAu = 6371 / 149_597_870.7
export const sunRadiusAu = 695700 / 149_597_870.7
export const vector = (position: [number, number, number]) => new Vector3(...position)
