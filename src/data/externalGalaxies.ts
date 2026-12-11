import type { Galaxy, Landmark, Point3, Source } from './atlas'
import { parseAngle, radians, type Sky } from './coordinates'

const nasa = (label: string, path: string): Source => ({ label, url: `https://science.nasa.gov/${path}/` })
const messier = (id: number, label: string) => nasa(label, `mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-${id}`)
const openNgc: Source = { label: 'OpenNGC J2000 sky positions', url: 'https://github.com/mattiaverga/OpenNGC' }
const m31 = messier(31, 'NASA Hubble · Messier 31')
const m33 = messier(33, 'NASA Hubble · Messier 33')
const m51 = messier(51, 'NASA Hubble · Messier 51')
const m31Mosaic = nasa('Hubble PHAT + PHAST mosaic', 'asset/hubble/hubble-m31-phatphast-mosaic')
const m33Mosaic = nasa('Hubble mosaic crop', 'asset/hubble/triangulum-galaxy-m33-crop')
const m51Mosaic = nasa('Hubble · Whirlpool and companion', 'asset/hubble/out-of-this-whirl-the-whirlpool-galaxy-m51-and-companion-galaxy')
const ngc604 = nasa('NASA Webb · NGC 604', 'asset/webb/ngc-604-nircam-image')
const m33Nebulae = { label: 'ApJ · Luminous H II regions in M33', url: 'https://doi.org/10.1088/0004-637X/699/2/1125' }
const m31Ring = { label: 'ApJ · Andromeda’s 10 kpc ring', url: 'https://doi.org/10.1088/0004-637X/798/1/58' }
const m31Geometry = { label: 'A&A · Disk geometry of M31 and M33', url: 'https://doi.org/10.1051/0004-6361/202348910' }
const m33Geometry = { label: 'A&A · M33 disk geometry', url: 'https://doi.org/10.1051/0004-6361/201834437' }
const m51Geometry = { label: 'ApJ · Whirlpool disk geometry', url: 'https://doi.org/10.1088/0004-637X/784/1/4' }

function project(d: number, center: Sky, observed: Sky, positionAngle: number, inclination: number, inDisk: boolean): Point3 {
  const dec = parseAngle(observed[1], false)
  const dec0 = parseAngle(center[1], false)
  const delta = parseAngle(observed[0], true) - parseAngle(center[0], true)
  const cosine = Math.sin(dec0) * Math.sin(dec) + Math.cos(dec0) * Math.cos(dec) * Math.cos(delta)
  const east = d * Math.cos(dec) * Math.sin(delta) / cosine
  const north = d * (Math.cos(dec0) * Math.sin(dec) - Math.sin(dec0) * Math.cos(dec) * Math.cos(delta)) / cosine
  const pa = positionAngle * radians
  const tilt = inclination * radians
  const major = east * Math.sin(pa) + north * Math.cos(pa)
  const minor = east * Math.cos(pa) - north * Math.sin(pa)
  // Members of the disk can be deprojected under a flat-disk assumption.
  // Companions use the sky plane through the nucleus because depth is uncertain.
  return inDisk ? [major, 0, minor / Math.cos(tilt)] : [major, -minor * Math.sin(tilt), minor * Math.cos(tilt)]
}

type Entry = Omit<Landmark, 'position'> & { sky?: Sky; schematic?: Point3; stop: string }

function makeGalaxy(profile: Omit<Galaxy, 'landmarks' | 'tour' | 'startId'>, distance: number, center: Sky, entries: Entry[]): Galaxy {
  return {
    ...profile,
    startId: entries[0].id,
    landmarks: entries.map(({ sky, schematic, stop: _stop, ...entry }) => ({
      ...entry,
      position: sky ? project(distance, center, sky, profile.positionAngle, profile.inclination, entry.kind !== 'companion galaxy')
        : schematic ?? [0, 0, 0],
      citations: sky ? [...entry.citations, openNgc] : entry.citations,
    })),
    tour: entries.map(entry => ({ title: entry.stop, objectId: entry.id })),
  }
}
const images = `${import.meta.env.BASE_URL}observations/`

export const andromeda = makeGalaxy({
  id: 'andromeda', name: 'Andromeda', designation: 'M31 · NGC 224',
  morphology: 'Spiral galaxy', distance: 'About 2.5 million light-years from Earth',
  radius: 100_000, arms: 2, pitch: 2.75, inclination: 77, positionAngle: 35, seed: 6983,
  palette: ['#aabff0', '#ffd097', '#d67696'],
  observation: { src: images + 'andromeda.jpg', caption: 'Hubble’s Andromeda mosaic · NASA, ESA, B. Williams and the PHAT / PHAST teams', source: m31Mosaic },
}, 2_500_000, ['00:42:44.35', '+41:16:08.6'], [
  {
    id: 'm31-core', name: 'Andromeda nucleus', kind: 'core', color: '#ffd18b',
    distance: 'About 2.5 million light-years from Earth', stop: 'A neighboring spiral',
    summary: 'M31 is the closest large spiral galaxy to the Milky Way. Older stars give its central bulge a warmer color than the star-forming disk.',
    fact: 'Hubble sees Andromeda’s disk at roughly 77° from face-on. Compare the Earth view with the face-on view to see how much that tilt hides.',
    citations: [m31, m31Mosaic, m31Geometry],
  },
  {
    id: 'ngc-206', name: 'NGC 206', kind: 'stellar association', color: '#8bceff',
    sky: ['00:40:31.30', '+40:44:21.4'], distance: 'In the southwestern disk of M31', stop: 'Blue stars in the disk',
    summary: 'A conspicuous cloud of young, hot blue stars on the southwestern side of Andromeda.',
    fact: 'The Hubble mosaic resolves the cloud against a background of many older disk stars.',
    citations: [m31, m31Mosaic],
  },
  {
    id: 'm31-ring', name: '10 kpc star-forming ring', kind: 'disk structure', color: '#f4a0c1',
    schematic: [32600, 0, 0], distance: 'Radius ≈ 32,600 light-years', stop: 'A ring of stellar birth',
    summary: 'Infrared observations trace a ring of dust and star formation around the inner disk.',
    fact: 'The marker indicates one point on a representative circle. The observed ring is irregular and offset.',
    citations: [m31Ring],
  },
  {
    id: 'm32', name: 'Messier 32', kind: 'companion galaxy', color: '#f1bd87',
    sky: ['00:42:41.83', '+40:51:55.0'], distance: 'Near M31 in the sky · projected position', stop: 'A compact companion',
    summary: 'M32 is a compact elliptical satellite of Andromeda whose origin remains debated.',
    fact: 'Hubble studies its stars to investigate whether it could be a dense remnant of a larger galaxy.',
    citations: [messier(32, 'NASA Hubble · Messier 32'), m31Mosaic],
  },
  {
    id: 'm110', name: 'Messier 110', kind: 'companion galaxy', color: '#d5c0ad',
    sky: ['00:40:22.08', '+41:41:07.1'], distance: 'About 2.7 million light-years from Earth · projected position', stop: 'An elliptical satellite',
    summary: 'M110 is a dwarf elliptical satellite of Andromeda and a member of the Local Group.',
    fact: 'Hubble revealed globular clusters and patches of gas and dust in this small galaxy.',
    citations: [messier(110, 'NASA Hubble · Messier 110')],
  },
])

export const triangulum = makeGalaxy({
  id: 'triangulum', name: 'Triangulum', designation: 'M33 · NGC 598',
  morphology: 'Spiral galaxy', distance: 'About 2.7–3 million light-years from Earth',
  radius: 26_000, arms: 3, pitch: 2.75, inclination: 54, positionAngle: 23, seed: 17131,
  palette: ['#9dcdf9', '#edd6a7', '#f476ac'],
  observation: { src: images + 'triangulum.jpg', caption: 'Hubble crop of Triangulum · NASA, ESA, M. Durbin, J. Dalcanton and B. F. Williams', source: m33Mosaic },
}, 2_730_000, ['01:33:50.89', '+30:39:36.8'], [
  {
    id: 'm33-core', name: 'Triangulum center', kind: 'core', color: '#ead7b1',
    distance: 'About 2.7–3 million light-years from Earth', stop: 'A small Local Group spiral',
    summary: 'The Triangulum Galaxy has a modest central concentration and a disk rich in active stellar nurseries.',
    fact: 'Cepheid variables in M33 helped Edwin Hubble establish that it lies outside the Milky Way.',
    citations: [m33, m33Geometry, { label: 'NASA APOD · Triangulum disk size', url: 'https://apod.nasa.gov/apod/ap190223.html' }],
  },
  {
    id: 'ngc-604', name: 'NGC 604', kind: 'nebula', color: '#ff9eba',
    sky: ['01:34:33.19', '+30:47:05.6'], distance: 'In M33 · nearly 1,500 light-years across', stop: 'A giant stellar nursery',
    summary: 'One of the largest known star-forming regions in the Local Group. Radiation and winds from young stars illuminate and sculpt its gas.',
    fact: 'Webb sees cavities in the nebula carved out by the winds of hot young stars.',
    citations: [m33, ngc604],
  },
  {
    id: 'ngc-595', name: 'NGC 595', kind: 'nebula', color: '#f0a5de',
    sky: ['01:33:33.83', '+30:41:29.6'], distance: 'Near the inner disk of M33', stop: 'Ionized hydrogen',
    summary: 'An H II region where ultraviolet light from young stars ionizes surrounding hydrogen.',
    fact: 'Astronomers compare its ultraviolet, optical, and infrared light to trace different parts of the same stellar nursery.',
    citations: [m33Nebulae],
  },
  {
    id: 'ngc-588', name: 'NGC 588', kind: 'nebula', color: '#93caff',
    sky: ['01:32:45.94', '+30:38:51.1'], distance: 'West of the M33 nucleus on the sky', stop: 'Across the western disk',
    summary: 'A giant H II region in Triangulum, powered by a population of young, massive stars.',
    fact: 'Comparing NGC 588 with NGC 592 reveals how dust and the distribution of hot stars affect the light that escapes a nebula.',
    citations: [m33Nebulae, { label: 'MNRAS · NGC 588 and NGC 592', url: 'https://doi.org/10.1111/j.1365-2966.2009.14490.x' }],
  },
  {
    id: 'ngc-592', name: 'NGC 592', kind: 'nebula', color: '#b4baff',
    sky: ['01:33:11.69', '+30:38:41.8'], distance: 'In the western disk of M33', stop: 'A neighboring H II region',
    summary: 'This star-forming complex combines a young stellar association with clouds of ionized hydrogen.',
    fact: 'It appears much smaller than NGC 604 despite residing in the same galaxy.',
    citations: [m33Nebulae],
  },
])

export const whirlpool = makeGalaxy({
  id: 'whirlpool', name: 'Whirlpool', designation: 'M51 · NGC 5194',
  morphology: 'Grand-design spiral', distance: 'About 31 million light-years from Earth',
  radius: 30_000, arms: 2, pitch: 3.35, inclination: 22, positionAngle: 173, seed: 10472,
  palette: ['#9bbcf5', '#ffcc8a', '#fa739a'],
  observation: { src: images + 'whirlpool.jpg', caption: 'Whirlpool and NGC 5195 · NASA, ESA, S. Beckwith and the Hubble Heritage Team', source: m51Mosaic },
}, 31_000_000, ['13:29:52.71', '+47:11:42.6'], [
  {
    id: 'm51-core', name: 'Whirlpool nucleus', kind: 'core', color: '#ffcd99',
    distance: 'About 31 million light-years from Earth', stop: 'A grand-design spiral',
    summary: 'The older stars in M51’s yellowish center are surrounded by long dust lanes and star-forming arms.',
    fact: 'Optical and X-ray observations reveal different parts of this galaxy, including activity near its central black hole.',
    citations: [m51, m51Geometry, { label: 'NASA SVS · Visible and X-ray views of M51', url: 'https://svs.gsfc.nasa.gov/30952/' }],
  },
  {
    id: 'ngc-5195', name: 'NGC 5195', kind: 'companion galaxy', color: '#ffd59b',
    sky: ['13:29:59.59', '+47:15:58.1'], distance: 'Beyond one arm of M51 · projected position', stop: 'An interacting companion',
    summary: 'The smaller galaxy lies behind the Whirlpool from our point of view. Its encounter with M51 likely helped shape the larger spiral.',
    fact: 'The main galaxy’s dust lanes pass in front of the companion in Hubble’s image. The map preserves their projected separation.',
    citations: [m51, m51Mosaic],
  },
  {
    id: 'm51-arms', name: 'Whirlpool spiral arms', kind: 'disk structure', color: '#f78eac',
    schematic: [-12500, 0, -18500], distance: 'In the modeled M51 disk', stop: 'Dust lanes and stellar nurseries',
    summary: 'Two prominent arms contain cold dust lanes, hot young clusters, and clouds of ionized hydrogen.',
    fact: 'The arms are broad structures. The marker indicates an illustrative place to begin exploring them.',
    citations: [m51, m51Mosaic],
  },
])
