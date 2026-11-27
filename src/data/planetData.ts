export interface PlanetData {
  id: string
  name: string
  radiusKm: number
  distanceAU: number
  orbitalPeriodDays: number
  rotationHours: number
  axialTiltDeg: number
  inclinationDeg: number
  eccentricity: number
  orbitDirection: 1 | -1
  palette: [string, string, string]
  atmosphereColor: string
  atmosphereIntensity: number
  hasRings?: boolean
  emissive?: number
  /** Icy limb-frost sheen strength (0–1) — used by Pluto's nitrogen frost. */
  iceSheen?: number
  description: string
}

// NASA planetary fact sheet values (approximate mean elements)
export const PLANETS: PlanetData[] = [
  {
    id: 'mercury', name: 'Mercury', radiusKm: 2439.7, distanceAU: 0.387,
    orbitalPeriodDays: 87.97, rotationHours: 1407.6, axialTiltDeg: 0.03,
    inclinationDeg: 7.0, eccentricity: 0.2056, orbitDirection: 1,
    palette: ['#8a8378', '#5c554c', '#b5ada0'], atmosphereColor: '#c8b8a0',
    atmosphereIntensity: 0.15, description: 'Cratered silicate world, extreme temperature swings.',
  },
  {
    id: 'venus', name: 'Venus', radiusKm: 6051.8, distanceAU: 0.723,
    orbitalPeriodDays: 224.7, rotationHours: -5832.5, axialTiltDeg: 177.4,
    inclinationDeg: 3.39, eccentricity: 0.0068, orbitDirection: -1,
    palette: ['#d9a45b', '#b5773a', '#e8c98f'], atmosphereColor: '#e8b06a',
    atmosphereIntensity: 0.5, description: 'Runaway CO₂ greenhouse, sulfuric acid clouds.',
  },
  {
    id: 'earth', name: 'Earth', radiusKm: 6371.0, distanceAU: 1.0,
    orbitalPeriodDays: 365.25, rotationHours: 23.93, axialTiltDeg: 23.44,
    inclinationDeg: 0.0, eccentricity: 0.0167, orbitDirection: 1,
    palette: ['#1d4e89', '#2e7d4f', '#c2b280'], atmosphereColor: '#5db4ff',
    atmosphereIntensity: 1.0, description: 'Only known world with liquid water & life.',
  },
  {
    id: 'mars', name: 'Mars', radiusKm: 3389.5, distanceAU: 1.524,
    orbitalPeriodDays: 686.98, rotationHours: 24.62, axialTiltDeg: 25.19,
    inclinationDeg: 1.85, eccentricity: 0.0934, orbitDirection: 1,
    palette: ['#b5533c', '#8a3a28', '#d98d6f'], atmosphereColor: '#d98d6f',
    atmosphereIntensity: 0.35, description: 'Rust-oxide desert world, home to Olympus Mons.',
  },
  {
    id: 'jupiter', name: 'Jupiter', radiusKm: 69911, distanceAU: 5.203,
    orbitalPeriodDays: 4332.6, rotationHours: 9.93, axialTiltDeg: 3.13,
    inclinationDeg: 1.3, eccentricity: 0.0484, orbitDirection: 1,
    palette: ['#c8a06a', '#8a5f3d', '#e8d5b0'], atmosphereColor: '#e8c98f',
    atmosphereIntensity: 0.4, description: 'Gas giant; Great Red Spot storm > Earth-sized.',
  },
  {
    id: 'saturn', name: 'Saturn', radiusKm: 58232, distanceAU: 9.537,
    orbitalPeriodDays: 10759, rotationHours: 10.66, axialTiltDeg: 26.73,
    inclinationDeg: 2.49, eccentricity: 0.0542, orbitDirection: 1,
    palette: ['#d9c08a', '#a8875a', '#efe0b8'], atmosphereColor: '#e8d5a0',
    atmosphereIntensity: 0.45, hasRings: true,
    description: 'Ringed gas giant; rings are water-ice particles.',
  },
  {
    id: 'uranus', name: 'Uranus', radiusKm: 25362, distanceAU: 19.19,
    orbitalPeriodDays: 30687, rotationHours: -17.24, axialTiltDeg: 97.77,
    inclinationDeg: 0.77, eccentricity: 0.0472, orbitDirection: -1,
    palette: ['#7fc4c9', '#4a8a96', '#b8e0e4'], atmosphereColor: '#8fd0d8',
    atmosphereIntensity: 0.5, description: 'Ice giant rolling on its side; methane blue.',
  },
  {
    id: 'neptune', name: 'Neptune', radiusKm: 24622, distanceAU: 30.07,
    orbitalPeriodDays: 60190, rotationHours: 16.11, axialTiltDeg: 28.32,
    inclinationDeg: 1.77, eccentricity: 0.0086, orbitDirection: 1,
    palette: ['#3a5fd9', '#1e3580', '#6a8ae8'], atmosphereColor: '#5a7ae0',
    atmosphereIntensity: 0.6, description: 'Windiest world; supersonic methane storms.',
  },
  {
    id: 'pluto', name: 'Pluto', radiusKm: 1188.3, distanceAU: 39.48,
    orbitalPeriodDays: 90560, rotationHours: -153.3, axialTiltDeg: 122.53,
    inclinationDeg: 17.16, eccentricity: 0.2488, orbitDirection: 1,
    palette: ['#b08a68', '#7a5c48', '#d0b090'], atmosphereColor: '#c8b8a0',
    atmosphereIntensity: 0.1, iceSheen: 0.4,
    description: 'Dwarf planet; Tombaugh Regio nitrogen-ice heart, Cthulhu Macula reddish terrain, 248-year orbit.',
  },
]

export const SUN = {
  name: 'Sun',
  radiusKm: 696340,
  color: '#ffdf8a',
}

// --- Scene scaling (non-linear for cinematic legibility) ---
export const EARTH_RADIUS_UNITS = 1.6
export const EARTH_DIST_UNITS = 22
const KM_PER_UNIT = 6371 / EARTH_RADIUS_UNITS // ~3982 km per scene unit

export function orbitDistanceAU(au: number): number {
  return EARTH_DIST_UNITS * Math.pow(au, 0.55)
}

export function planetRadiusUnits(radiusKm: number): number {
  return Math.max(0.35, EARTH_RADIUS_UNITS * Math.pow(radiusKm / 6371, 0.6))
}

export function orbitPeriodSeconds(days: number): number {
  // Majestic pacing: Earth ≈ 6 min/orbit, outer giants many minutes,
  // moons ≥45 s/orbit so targets stay clickable.
  return Math.max(45, 360 * Math.pow(days / 365.25, 0.5))
}

export function spinPeriodSeconds(hours: number): number {
  // Calm axial rotation: Earth ≈ 50 s/rev, tidally-locked moons barely turn.
  return Math.max(10, 50 * Math.pow(Math.abs(hours) / 23.93, 0.7))
}

export { KM_PER_UNIT }
