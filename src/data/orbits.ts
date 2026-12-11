import type { Point3 } from './atlas'

// JPL approximate positions, table 1 at J2000. Earth uses the Earth–Moon barycenter.
// Columns: a (AU), e, i, mean longitude, longitude of perihelion, longitude of node.
const majorElements: Record<string, [number, number, number, number, number, number]> = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255],
  earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
  mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
  jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
  uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
}

// JPL Small-Body Database. Columns: a, e, i, node, argument of perihelion,
// mean anomaly, period in days, and epoch (Julian Date).
const dwarfElements: Record<string, [number, number, number, number, number, number, number, number]> = {
  ceres: [2.765553, 0.079692, 10.588028, 80.248627, 73.294215, 274.419346, 1679.8531, 2461200.5],
  pluto: [39.588629, 0.251838, 17.147711, 110.292384, 113.709002, 38.683663, 90981.7165, 2457588.5],
  haumea: [43.06029, 0.194443, 28.208474, 121.786056, 240.690547, 223.210412, 103208.1173, 2461200.5],
  makemake: [45.570933, 0.158889, 29.027856, 79.294834, 297.092273, 169.937996, 112364.8069, 2461200.5],
  eris: [67.933947, 0.438239, 43.925828, 36.004770, 150.794924, 211.774434, 204516.6629, 2461200.5],
}

const radians = Math.PI / 180
const fullTurn = Math.PI * 2

export function orbitFor(id: string, periodYears: number) {
  const key = id.replace('solar-', '')
  const major = majorElements[key]
  const [a, e, i, node, periapsis, anomaly, days, epoch] = major
    ? [major[0], major[1], major[2], major[5], major[4] - major[5], major[3] - major[4], periodYears * 365.25, 2451545]
    : dwarfElements[key]
  const cosNode = Math.cos(node * radians)
  const sinNode = Math.sin(node * radians)
  const cosI = Math.cos(i * radians)
  const sinI = Math.sin(i * radians)
  const cosP = Math.cos(periapsis * radians)
  const sinP = Math.sin(periapsis * radians)

  function position(eccentricAnomaly: number): Point3 {
    const u = a * (Math.cos(eccentricAnomaly) - e)
    const v = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly)
    const x = u * cosP - v * sinP
    const y = u * sinP + v * cosP
    return [x * cosNode - y * cosI * sinNode, y * sinI, x * sinNode + y * cosI * cosNode]
  }

  return {
    a, e, inclination: Math.abs(i),
    path: Array.from({ length: 181 }, (_, index) => position(index / 180 * fullTurn)),
    at(absoluteDays: number) {
      const mean = (anomaly * radians + (absoluteDays - epoch) / days * fullTurn) % fullTurn
      let eccentric = mean
      for (let iteration = 0; iteration < 7; iteration++) {
        eccentric -= (eccentric - e * Math.sin(eccentric) - mean) / (1 - e * Math.cos(eccentric))
      }
      return position(eccentric)
    },
  }
}

export const julianToday = () => Date.now() / 86_400_000 + 2440587.5
