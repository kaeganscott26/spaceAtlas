import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { lightCloud } from './galaxyGraphics'
import type { Exoplanet } from '../data/exoplanets'

const turn = Math.PI * 2

export function createHostSystem(root: TransformNode, planets: Exoplanet[]) {
  const scene = root.getScene()
  const points = new Map<string, Vector3>()
  const placed = planets.filter(body => body.semiMajorAxisAu && body.semiMajorAxisAu > 0)
  const tint = Color3.FromHexString('#aabff8')
  const orbits = placed.map(body => {
    const radius = body.semiMajorAxisAu ?? 0
    const point = new Vector3()
    points.set(body.id, point)
    const orbit = CreateLines(body.name, {
      points: Array.from({ length: 129 }, (_, index) => {
        const angle = index / 128 * turn
        return new Vector3(radius * Math.cos(angle), 0, radius * Math.sin(angle))
      }),
    }, scene)
    orbit.color = tint
    orbit.alpha = 0.45
    orbit.parent = root
    orbit.isPickable = false
    return { body, radius, point, orbit }
  })
  const markers = lightCloud(scene, 'Host star and orbiting planet positions', [
    { position: [0, 0, 0], color: Color3.FromHexString('#ffc77d'), alpha: 1, size: 15 },
    ...placed.map(() => ({ position: [0, 0, 0] as [number, number, number], color: tint, alpha: 1, size: 9 })),
  ], true)
  markers.mesh.parent = root
  const update = (years: number) => {
    orbits.forEach(({ body, radius, point }, index) => {
      const period = (body.orbitalPeriodDays ?? 0) / 365.25
      const phase = index * 2.39996 + (period ? (years % period) / period * turn : 0)
      point.set(radius * Math.cos(phase), 0, radius * Math.sin(phase))
      point.toArray(markers.positions, (index + 1) * 3)
    })
    markers.update()
  }
  return {
    points,
    update,
    fitRadius: 3.1 * Math.max(0.0001, ...orbits.map(orbit => orbit.radius)),
    dispose: () => {
      for (const { orbit } of orbits) orbit.dispose()
      markers.mesh.dispose(false, true)
    },
  }
}
