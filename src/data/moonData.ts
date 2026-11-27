// Major moons & dwarf bodies — NASA fact-sheet mean elements.
// Orbital distances are real km; scene orbit radii are derived non-linearly
// so the system stays legible (see moonOrbitUnits).
import type { BodyInterior, LayerData } from '../modes/explore/interior/layerData'
import { planetRadiusUnits, EARTH_RADIUS_UNITS } from './planetData'

export interface MoonData {
  id: string
  name: string
  parentId: string // 'earth' | planet id | 'pluto'
  radiusKm: number
  orbitKm: number // semi-major axis from parent center
  orbitalPeriodDays: number
  rotationHours: number // negative = retrograde spin
  orbitDirection: 1 | -1
  axialTiltDeg: number
  orbitInclinationDeg?: number
  palette: [string, string, string]
  atmosphereColor: string
  atmosphereIntensity: number
  surfaceTempK: number
  surfaceGravity: number // m/s^2
  description: string
}

// --- Compact interior model builder for small bodies -----------------------
// Differentiated rocky/icy bodies: metallic core → silicate/ice mantle → crust.
// Values are published-model estimates, not direct measurements.
function smallBodyInterior(
  id: string,
  name: string,
  radiusKm: number,
  surfTempK: number,
  gravity: number,
  tilt: number,
  kind: 'rocky' | 'icy',
  coreFrac: number,
  coreTemp: [number, number],
  mantleTemp: [number, number],
  crustNote: string
): BodyInterior {
  const coreComp = kind === 'icy' ? 'Fe-Ni (+ FeS)' : 'Fe-Ni'
  const mantleComp = kind === 'icy' ? 'Rock + H₂O/NH₃ ices' : 'Mg-Fe silicates'
  const crustComp = kind === 'icy' ? 'H₂O ice + silicate' : 'Silicate regolith'
  const layers: LayerData[] = [
    {
      id: 'core', name: 'Metallic Core', innerFrac: 0, outerFrac: coreFrac,
      tempK: coreTemp, pressureGPa: 10, composition: coreComp,
      color: '#d8a05a', emissive: '#8a4010', note: 'Small differentiated metal core.',
    },
    {
      id: 'mantle', name: kind === 'icy' ? 'Ice-Rock Mantle' : 'Silicate Mantle',
      innerFrac: coreFrac, outerFrac: 0.97,
      tempK: mantleTemp, pressureGPa: 1, composition: mantleComp,
      color: kind === 'icy' ? '#5a8aa8' : '#8a6248',
      emissive: kind === 'icy' ? '#0a2a40' : '#2a1008',
      note: kind === 'icy' ? 'Ice-rock mixture; may be warm enough for subsurface ocean.' : 'Silicate mantle beneath the regolith.',
    },
    {
      id: 'crust', name: 'Crust / Regolith', innerFrac: 0.97, outerFrac: 1,
      tempK: [surfTempK - 40, surfTempK + 20], pressureGPa: 0.001,
      composition: crustComp,
      color: '#9a9284', emissive: '#141210', note: crustNote,
    },
  ]
  return { id, name, radiusKm, layers, surfaceTempK: surfTempK, surfaceGravity: gravity, axialTiltDeg: tilt }
}

export const MOONS: MoonData[] = [
  {
    id: 'moon', name: "Earth's Moon", parentId: 'earth', radiusKm: 1737.4,
    orbitKm: 384400, orbitalPeriodDays: 27.32, rotationHours: 655.7,
    orbitDirection: 1, axialTiltDeg: 6.68,
    palette: ['#9a9284', '#6a6258', '#c8c0b0'], atmosphereColor: '#c8c0b0',
    atmosphereIntensity: 0.05, surfaceTempK: 250, surfaceGravity: 1.62,
    description: 'Tidally locked; maria are ancient basalt plains.',
  },
  {
    id: 'phobos', name: 'Phobos', parentId: 'mars', radiusKm: 11.3,
    orbitKm: 9376, orbitalPeriodDays: 0.319, rotationHours: 7.66,
    orbitDirection: 1, axialTiltDeg: 1.1,
    palette: ['#8a7a68', '#5a4c3e', '#a89880'], atmosphereColor: '#8a7a68',
    atmosphereIntensity: 0, surfaceTempK: 233, surfaceGravity: 0.006,
    description: 'Rubble-pile moon spiraling inward; Stickney crater dominates.',
  },
  {
    id: 'deimos', name: 'Deimos', parentId: 'mars', radiusKm: 6.2,
    orbitKm: 23463, orbitalPeriodDays: 1.263, rotationHours: 30.3,
    orbitDirection: 1, axialTiltDeg: 1.8,
    palette: ['#9a8a78', '#6a5c4c', '#b8a890'], atmosphereColor: '#9a8a78',
    atmosphereIntensity: 0, surfaceTempK: 233, surfaceGravity: 0.003,
    description: 'Smoother outer moon; thick regolith buries craters.',
  },
  {
    id: 'io', name: 'Io', parentId: 'jupiter', radiusKm: 1821.6,
    orbitKm: 421700, orbitalPeriodDays: 1.769, rotationHours: 42.46,
    orbitDirection: 1, axialTiltDeg: 0.05,
    palette: ['#d8c8a0', '#a89060', '#e8dcb0'], atmosphereColor: '#e0d0a0',
    atmosphereIntensity: 0.15, surfaceTempK: 130, surfaceGravity: 1.8,
    description: 'Most volcanic body in the solar system; sulfur plumes.',
  },
  {
    id: 'europa', name: 'Europa', parentId: 'jupiter', radiusKm: 1560.8,
    orbitKm: 671000, orbitalPeriodDays: 3.551, rotationHours: 85.23,
    orbitDirection: 1, axialTiltDeg: 0.1,
    palette: ['#c8c8b8', '#8a9a8a', '#e0e0d0'], atmosphereColor: '#c8d8e0',
    atmosphereIntensity: 0.05, surfaceTempK: 102, surfaceGravity: 1.31,
    description: 'Ice shell over a global subsurface ocean.',
  },
  {
    id: 'ganymede', name: 'Ganymede', parentId: 'jupiter', radiusKm: 2634.1,
    orbitKm: 1070400, orbitalPeriodDays: 7.155, rotationHours: 171.7,
    orbitDirection: 1, axialTiltDeg: 0.2,
    palette: ['#8a7a68', '#5a5048', '#a89880'], atmosphereColor: '#a89880',
    atmosphereIntensity: 0.05, surfaceTempK: 110, surfaceGravity: 1.43,
    description: 'Largest moon in the solar system; intrinsic magnetic field.',
  },
  {
    id: 'callisto', name: 'Callisto', parentId: 'jupiter', radiusKm: 2410.3,
    orbitKm: 1882700, orbitalPeriodDays: 16.69, rotationHours: 400.5,
    orbitDirection: 1, axialTiltDeg: 0.28,
    palette: ['#7a6a58', '#4a4038', '#98886e'], atmosphereColor: '#98886e',
    atmosphereIntensity: 0.05, surfaceTempK: 134, surfaceGravity: 1.24,
    description: 'Most heavily cratered body; ancient, undifferentiated surface.',
  },
  {
    id: 'titan', name: 'Titan', parentId: 'saturn', radiusKm: 2574.7,
    orbitKm: 1221870, orbitalPeriodDays: 15.95, rotationHours: 382.7,
    orbitDirection: 1, axialTiltDeg: 0.33,
    palette: ['#c89858', '#8a6038', '#e0b878'], atmosphereColor: '#d8a860',
    atmosphereIntensity: 0.6, surfaceTempK: 94, surfaceGravity: 1.35,
    description: 'Only moon with dense N₂ atmosphere & liquid methane lakes.',
  },
  {
    id: 'enceladus', name: 'Enceladus', parentId: 'saturn', radiusKm: 252.1,
    orbitKm: 237948, orbitalPeriodDays: 1.37, rotationHours: 32.9,
    orbitDirection: 1, axialTiltDeg: 0.02,
    palette: ['#e8e8e0', '#b8bcb0', '#f4f4ec'], atmosphereColor: '#d8f0f0',
    atmosphereIntensity: 0.3, surfaceTempK: 75, surfaceGravity: 0.11,
    description: 'Geysers vent water-ice plumes from a south-polar ocean.',
  },
  {
    id: 'titania', name: 'Titania', parentId: 'uranus', radiusKm: 788.4,
    orbitKm: 435910, orbitalPeriodDays: 8.706, rotationHours: 208.9,
    orbitDirection: 1, axialTiltDeg: 0.08,
    palette: ['#9a9284', '#6a6258', '#b8b0a0'], atmosphereColor: '#9a9284',
    atmosphereIntensity: 0.03, surfaceTempK: 70, surfaceGravity: 0.37,
    description: 'Largest Uranian moon; canyon systems up to 1500 km long.',
  },
  {
    id: 'triton', name: 'Triton', parentId: 'neptune', radiusKm: 1353.4,
    orbitKm: 354759, orbitalPeriodDays: 5.877, rotationHours: -141,
    orbitDirection: -1, axialTiltDeg: 156.9,
    palette: ['#c8b8a8', '#8a7868', '#e0d0c0'], atmosphereColor: '#c8b8a8',
    atmosphereIntensity: 0.1, surfaceTempK: 38, surfaceGravity: 0.78,
    description: 'Retrograde captured Kuiper object; nitrogen geysers.',
  },
  {
    id: 'charon', name: 'Charon', parentId: 'pluto', radiusKm: 606,
    orbitKm: 19596, orbitalPeriodDays: 6.387, rotationHours: 153.3,
    orbitDirection: 1, axialTiltDeg: 0,
    palette: ['#9a8a78', '#6a5c4c', '#b8a890'], atmosphereColor: '#9a8a78',
    atmosphereIntensity: 0.05, surfaceTempK: 45, surfaceGravity: 0.29,
    description: 'Pluto\'s largest moon; shares the barycenter of the system.',
  },
]

const MOON_INTERIORS: Record<string, BodyInterior> = {}

function buildMoonInterior(m: MoonData): BodyInterior {
  const icy = ['europa', 'ganymede', 'callisto', 'titan', 'enceladus', 'titania', 'triton'].includes(m.id)
  const specs: Record<string, [number, [number, number], [number, number], string, string]> = {
    // coreFrac, coreTempK, mantleTempK, crustNote, mantleLabel
    moon: [0.25, [1600, 1900], [1200, 1600], 'Anorthositic highlands + basalt maria.', ''],
    phobos: [0.4, [1000, 1300], [700, 1100], 'Rubble-pile regolith over fractured rock.', ''],
    deimos: [0.4, [1000, 1300], [700, 1100], 'Thick dust layer; craters mostly buried.', ''],
    io: [0.35, [1100, 1500], [900, 1400], 'Sulfur-rich volcanic plains.', ''],
    europa: [0.35, [1400, 1800], [800, 1300], 'Water-ice shell ~10-30 km thick over ocean.', ''],
    ganymede: [0.3, [1400, 1800], [800, 1300], 'Grooved dark terrain over ice-rock mantle.', ''],
    callisto: [0.35, [1400, 1800], [800, 1300], 'Heavily cratered ice-rock surface.', ''],
    titan: [0.4, [1300, 1700], [900, 1400], 'Water-ice bedrock under organic dunes.', ''],
    enceladus: [0.5, [1000, 1400], [600, 1100], 'Bright fresh ice; south-polar ocean contact.', ''],
    titania: [0.35, [900, 1300], [600, 1000], 'Icy mantle; possible cryovolcanic features.', ''],
    triton: [0.5, [900, 1300], [500, 900], 'Nitrogen-ice crust over rocky interior.', ''],
    charon: [0.45, [900, 1300], [500, 900], 'H₂O-ice crust; possible subsurface ocean.', ''],
  }
  const [cf, ct, mt, note] = specs[m.id] ?? [0.35, [1200, 1500], [800, 1200], 'Regolith over differentiated interior.', '']
  const b = smallBodyInterior(m.id, m.name, m.radiusKm, m.surfaceTempK, m.surfaceGravity, m.axialTiltDeg, icy ? 'icy' : 'rocky', cf, ct, mt, note)
  MOON_INTERIORS[m.id] = b
  return b
}

for (const m of MOONS) buildMoonInterior(m)

export function getMoonInterior(id: string): BodyInterior | undefined {
  return MOON_INTERIORS[id]
}

// Non-linear scene orbit radius for a moon: just outside the parent's visual
// radius, scaled sub-linearly with real distance so Galilean orbits stay legible.
export function moonOrbitUnits(parentRadiusUnits: number, orbitKm: number): number {
  // Minimum +0.9 units keeps even the smallest moons clear of the parent surface.
  return parentRadiusUnits + Math.max(0.9, 1.8 * Math.pow(orbitKm / 384400, 0.38))
}

export function moonRadiusUnits(m: MoonData): number {
  return Math.max(0.12, planetRadiusUnits(m.radiusKm))
}

// Texture path registry is in textureFiles.ts (kept separate for the Cesium
// surface explorer). Re-exported here for convenience.
export { EARTH_RADIUS_UNITS }
