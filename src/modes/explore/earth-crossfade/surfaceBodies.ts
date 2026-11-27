// Per-body surface explorer config: equirectangular texture + landmark markers.
// Coordinates are approximate published locations (NASA/USGS fact sheets).

export interface SurfaceMarker {
  name: string
  lat: number
  lon: number
  kind: 'landmark' | 'storm' | 'site'
}

export interface SurfaceBodyConfig {
  textureUrl: string | null
  markers: SurfaceMarker[]
}

export const SURFACE_BODIES: Record<string, SurfaceBodyConfig> = {
  sun: {
    textureUrl: '/textures/sunmap.jpg',
    markers: [
      { name: 'Solar Equator', lat: 0, lon: 0, kind: 'landmark' },
      { name: 'Active Region', lat: 15, lon: 60, kind: 'storm' },
    ],
  },
  mars: {
    textureUrl: '/textures/marsmap1k.jpg',
    markers: [
      { name: 'Olympus Mons', lat: 18.65, lon: -133.8, kind: 'landmark' },
      { name: 'Valles Marineris', lat: -10.5, lon: -60.0, kind: 'landmark' },
      { name: 'Syrtis Major', lat: 9.6, lon: 69.5, kind: 'landmark' },
      { name: 'Jezero Crater', lat: 18.4, lon: 77.5, kind: 'site' },
    ],
  },
  venus: {
    textureUrl: '/textures/venusmap.jpg',
    markers: [
      { name: 'Maxwell Montes', lat: 63.4, lon: 29.3, kind: 'landmark' },
      { name: 'Aphrodite Terra', lat: -5.5, lon: 165.0, kind: 'landmark' },
      { name: 'Ishtar Terra', lat: 60.0, lon: 25.0, kind: 'landmark' },
    ],
  },
  mercury: {
    textureUrl: '/textures/mercurymap.jpg',
    markers: [
      { name: 'Caloris Basin', lat: 20.1, lon: 179.8, kind: 'landmark' },
      { name: 'Beethoven Basin', lat: -20.5, lon: 122.0, kind: 'landmark' },
    ],
  },
  moon: {
    textureUrl: '/textures/moon_2k.jpg',
    markers: [
      { name: 'Tranquility Base (Apollo 11)', lat: 0.67, lon: 23.47, kind: 'site' },
      { name: 'Apollo 17 Valley', lat: 20.19, lon: 30.77, kind: 'site' },
      { name: 'Tycho Crater', lat: -43.3, lon: -11.4, kind: 'landmark' },
      { name: 'Oceanus Procellarum', lat: 18.0, lon: -57.0, kind: 'landmark' },
    ],
  },
  phobos: {
    textureUrl: '/textures/phobos_map.png',
    markers: [
      { name: 'Stickney Crater', lat: -10.9, lon: 306.0, kind: 'landmark' },
      { name: 'Phobos (USGS map)', lat: 0, lon: 0, kind: 'site' },
    ],
  },
  deimos: {
    textureUrl: '/textures/deimos_map.jpg',
    markers: [],
  },
  io: {
    textureUrl: '/textures/io_map.jpg',
    markers: [
      { name: 'Pele', lat: -18.7, lon: 255.0, kind: 'storm' },
      { name: 'Loki Patera', lat: -55.2, lon: 310.0, kind: 'storm' },
      { name: 'Tvashtar Paterae', lat: 19.0, lon: 122.0, kind: 'storm' },
    ],
  },
  europa: {
    textureUrl: '/textures/europa_map.png',
    markers: [
      { name: 'Conamara Chaos', lat: 10.0, lon: -86.0, kind: 'landmark' },
      { name: 'Pwyll Crater', lat: -25.0, lon: -271.0, kind: 'landmark' },
      { name: 'Thera Macula', lat: -45.0, lon: 180.0, kind: 'site' },
    ],
  },
  ganymede: {
    textureUrl: '/textures/ganymede_map.jpg',
    markers: [
      { name: 'Galileo Regio', lat: -15.0, lon: -130.0, kind: 'landmark' },
      { name: 'Uruk Sulcus', lat: 0.0, lon: -230.0, kind: 'landmark' },
    ],
  },
  callisto: {
    textureUrl: '/textures/callisto_map.jpg',
    markers: [
      { name: 'Valhalla Basin', lat: 16.0, lon: -57.0, kind: 'landmark' },
      { name: 'Asgard Basin', lat: -32.0, lon: 139.0, kind: 'landmark' },
    ],
  },
  titan: {
    textureUrl: '/textures/titan_map.png',
    markers: [
      { name: 'Huygens Landing Site', lat: -10.3, lon: 192.7, kind: 'site' },
      { name: 'Kraken Mare', lat: -68.0, lon: 150.0, kind: 'landmark' },
      { name: 'Ligeia Mare', lat: 78.0, lon: 290.0, kind: 'landmark' },
    ],
  },
  enceladus: {
    textureUrl: '/textures/enceladus_map.jpg',
    markers: [
      { name: 'South Polar Terrains', lat: -87.0, lon: 0.0, kind: 'storm' },
      { name: 'Baghdad Sulcus', lat: -80.0, lon: 60.0, kind: 'landmark' },
    ],
  },
  titania: {
    textureUrl: '/textures/titania_map.jpg',
    markers: [
      { name: 'Messina Chasma', lat: -33.0, lon: 5.0, kind: 'landmark' },
      { name: 'Urban Regio', lat: -25.0, lon: -80.0, kind: 'landmark' },
    ],
  },
  triton: {
    textureUrl: '/textures/triton_map.jpg',
    markers: [
      { name: 'Leviathan Patera', lat: -20.0, lon: -90.0, kind: 'storm' },
      { name: 'Cantaloupe Terrain', lat: -10.0, lon: 0.0, kind: 'landmark' },
    ],
  },
  pluto: {
    textureUrl: '/textures/pluto_map.jpg',
    markers: [
      { name: 'Tombaugh Regio (Heart)', lat: 20.0, lon: -120.0, kind: 'landmark' },
      { name: 'Sputnik Planitia', lat: 29.0, lon: -120.0, kind: 'landmark' },
      { name: 'Voyager Terra', lat: 15.0, lon: 180.0, kind: 'landmark' },
    ],
  },
  charon: {
    textureUrl: '/textures/charon_map.jpg',
    markers: [
      { name: 'Mordor Macula', lat: -15.0, lon: -10.0, kind: 'landmark' },
      { name: 'Vulcan Planitia', lat: -10.0, lon: 90.0, kind: 'landmark' },
    ],
  },
  jupiter: {
    textureUrl: '/textures/jupitermap.jpg',
    markers: [
      { name: 'Great Red Spot', lat: -20.0, lon: 285.0, kind: 'storm' },
      { name: 'North Equatorial Belt', lat: 10.0, lon: 0.0, kind: 'storm' },
    ],
  },
  saturn: {
    textureUrl: '/textures/saturnmap.jpg',
    markers: [
      { name: 'North Polar Hexagon', lat: 77.0, lon: 0.0, kind: 'storm' },
      { name: 'Great White Spot', lat: 40.0, lon: 200.0, kind: 'storm' },
    ],
  },
  uranus: {
    textureUrl: '/textures/uranusmap.jpg',
    markers: [
      { name: 'Polar Hood', lat: 80.0, lon: 0.0, kind: 'storm' },
    ],
  },
  neptune: {
    textureUrl: '/textures/neptunemap.jpg',
    markers: [
      { name: 'Great Dark Spot', lat: -30.0, lon: 30.0, kind: 'storm' },
      { name: 'South Polar Vortex', lat: -80.0, lon: 0.0, kind: 'storm' },
    ],
  },
}

// Bodies that can open the surface explorer — every planet, Pluto, and all
// major moons (everything except the Sun).
export const SURFACE_BODY_IDS = new Set([
  'sun',
  'earth',
  'mars',
  'venus',
  'mercury',
  'moon',
  'phobos',
  'deimos',
  'io',
  'europa',
  'ganymede',
  'callisto',
  'titan',
  'enceladus',
  'titania',
  'triton',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'charon',
])

export function surfaceConfigFor(id: string): SurfaceBodyConfig | null {
  return SURFACE_BODIES[id] ?? null
}
