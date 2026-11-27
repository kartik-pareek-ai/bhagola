// Local NASA-derived equirectangular surface maps (public/textures/).
// Sources: NASA planet maps via three.js / threex.planets collections —
// bundled locally so there are zero external hotlink requests.
export interface BodyTextures {
  map?: string
  night?: string
  clouds?: string
}

export const PLANET_TEXTURES: Record<string, BodyTextures> = {
  mercury: { map: '/textures/mercurymap.jpg' },
  venus: { map: '/textures/venusmap.jpg' },
  earth: {
    map: '/textures/earth_day_4096.jpg',
    night: '/textures/earth_night_4096.jpg',
    clouds: '/textures/earth_clouds_1024.png',
  },
  mars: { map: '/textures/marsmap1k.jpg' },
  jupiter: { map: '/textures/jupitermap.jpg' },
  saturn: { map: '/textures/saturnmap.jpg' },
  uranus: { map: '/textures/uranusmap.jpg' },
  neptune: { map: '/textures/neptunemap.jpg' },
  pluto: { map: '/textures/pluto_map.jpg' },
  // Moons — USGS/NASA equirectangular maps (Wikimedia Commons mirrors)
  moon: { map: '/textures/moon_2k.jpg' },
  phobos: { map: '/textures/phobos_map.png' },
  deimos: { map: '/textures/deimos_map.jpg' },
  io: { map: '/textures/io_map.jpg' },
  europa: { map: '/textures/europa_map.png' },
  ganymede: { map: '/textures/ganymede_map.jpg' },
  callisto: { map: '/textures/callisto_map.jpg' },
  titan: { map: '/textures/titan_map.png' },
  enceladus: { map: '/textures/enceladus_map.jpg' },
  titania: { map: '/textures/titania_map.jpg' },
  triton: { map: '/textures/triton_map.jpg' },
  charon: { map: '/textures/charon_map.jpg' },
}

export const SUN_TEXTURE = '/textures/sunmap.jpg'

// Single-image equirectangular map used by the Cesium surface explorer for
// non-Earth bodies (draped over the globe via SingleTileImageryProvider).
export function bodySurfaceTextureUrl(id: string): string | null {
  const t = PLANET_TEXTURES[id]?.map
  return t ? t : null
}
