export type Point3 = [number, number, number]
export type Sky = [ra: string, dec: string]
export const radians = Math.PI / 180

export function parseAngle(value: string, hours: boolean) {
  const [degrees, minutes, seconds] = value.replace(/^[+-]/, '').split(':').map(Number)
  return (degrees + minutes / 60 + seconds / 3600) * (value.startsWith('-') ? -1 : 1) * (hours ? 15 : 1) * radians
}

// ICRS to Galactic rotation, with X pointing out from the Galactic center,
// Y toward Galactic north, and Z in the direction of increasing longitude.
export function equatorialToMap(x: number, y: number, z: number): Point3 {
  return [
    0.05487556 * x + 0.87343709 * y + 0.48383502 * z,
    -0.86766615 * x - 0.19807637 * y + 0.45598378 * z,
    0.49410943 * x - 0.44482963 * y + 0.74698224 * z,
  ]
}

export function heliocentricPoint([rightAscension, declination]: Sky, distance: number): Point3 {
  const ra = parseAngle(rightAscension, true)
  const dec = parseAngle(declination, false)
  const planar = distance * Math.cos(dec)
  return equatorialToMap(planar * Math.cos(ra), planar * Math.sin(ra), distance * Math.sin(dec))
}
