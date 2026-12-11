import { galaxyRadiusLy, learningObjects, sources, tourStops } from './galaxyData'
import type { Point3 } from './coordinates'

export type { Point3 } from './coordinates'
export type Source = { label: string; url: string }
export type Landmark = {
  id: string
  name: string
  kind: string
  distance: string
  position: Point3
  color: string
  summary: string
  fact: string
  citations: Source[]
}

export type Galaxy = {
  id: string
  name: string
  designation: string
  morphology: string
  distance: string
  radius: number
  arms: number
  pitch: number
  inclination: number
  positionAngle: number
  palette: [string, string, string]
  seed: number
  landmarks: Landmark[]
  startId: string
  tour: { title: string; objectId: string; camera?: Point3; target?: Point3 }[]
  observation?: { src: string; caption: string; source: Source }
}

export const milkyWay: Galaxy = {
  id: 'milky-way',
  name: 'Milky Way',
  designation: 'Home galaxy',
  morphology: 'Barred spiral',
  distance: 'Solar neighborhood',
  radius: galaxyRadiusLy,
  arms: 4,
  pitch: 3.4,
  inclination: 30,
  positionAngle: 0,
  palette: ['#a5bdfd', '#f8be82', '#e66799'],
  seed: 73412,
  landmarks: learningObjects.map(object => ({
    ...object,
    kind: object.id.startsWith('fermi-bubbles') ? 'gamma-ray lobe' : object.kind,
    citations: object.sourceIds.map(id => sources[id]),
  })),
  startId: 'sun',
  tour: tourStops,
}

export const isMilkyWay = (galaxy: Galaxy) => galaxy.id === milkyWay.id
