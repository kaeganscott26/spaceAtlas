import type { Galaxy } from './atlas'

const root = `${import.meta.env.BASE_URL}observations/`
function observation(file: string, caption: string, path: string): NonNullable<Galaxy['observation']> {
  return { src: root + file + '.jpg', caption, source: { label: 'NASA observation', url: `https://science.nasa.gov/${path}/` } }
}

export const observationsById: Record<string, NonNullable<Galaxy['observation']>> = {
  m42: observation('orion-nebula', 'Orion Nebula · NASA, ESA, M. Robberto and the Hubble Orion Treasury Project', 'asset/hubble/orion-nebula-3'),
  m16: observation('eagle-nebula', 'Pillars of Creation in infrared · NASA, ESA, CSA and STScI', 'asset/webb/pillars-of-creation-nircam-image'),
  'carina-nebula': observation('carina-nebula', 'Cosmic Cliffs in infrared · NASA, ESA, CSA and STScI', 'asset/webb/cosmic-cliffs-in-the-carina-nebula-nircam-and-miri-composite-image'),
  'ngc-604': observation('ngc-604', 'NGC 604 in infrared · NASA, ESA, CSA and STScI', 'asset/webb/ngc-604-nircam-image'),
  m32: observation('m32', 'Messier 32 · NASA, ESA and the PHAST team', 'mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-32'),
}
