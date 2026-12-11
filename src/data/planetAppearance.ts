// Local texture files. See docs/DATA_SOURCES.md for credits and coverage.
export const bodyMaps: Record<string, string> = {
  sun: '2k_sun.jpg',
  mercury: '2k_mercury.jpg',
  venus: '2k_venus_atmosphere.jpg',
  earth: '2k_earth_daymap.jpg',
  mars: '2k_mars.jpg',
  jupiter: '2k_jupiter.jpg',
  saturn: '2k_saturn.jpg',
  uranus: '2k_uranus.jpg',
  neptune: '2k_neptune.jpg',
  pluto: 'pluto.jpg',
  ceres: 'ceres.jpg',
}

export const hasSurfaceMap = (id: string) => Boolean(bodyMaps[id.replace('solar-', '')])
export const axialTilts: Record<string, number> = {
  mercury: 0.034, earth: 23.4, venus: 177.4, mars: 25.2, jupiter: 3.1,
  saturn: 26.7, uranus: 97.8, neptune: 28.3, pluto: 119.5,
}

// Equatorial and polar radii in km (IAU reference ellipsoids).
export const dimensions: Record<string, [equatorial: number, polar: number]> = {
  mercury: [2440.53, 2438.26],
  venus: [6051.8, 6051.8],
  earth: [6378.137, 6356.752],
  mars: [3396.19, 3376.2],
  jupiter: [71492, 66854],
  saturn: [60268, 54364],
  uranus: [25559, 24973],
  neptune: [24764, 24341],
}
