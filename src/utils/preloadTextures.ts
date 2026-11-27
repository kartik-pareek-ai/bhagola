import * as THREE from 'three'
import { PLANET_TEXTURES, SUN_TEXTURE } from '../data/textureFiles'

// Every celestial texture the Explore scene can request. Preloading these
// through THREE.TextureLoader populates THREE.Cache, so the queued loaders in
// Planet/Sun/Moon resolve synchronously on first render — zero decode stutter.
export function collectTextureUrls(): string[] {
  const urls = new Set<string>([SUN_TEXTURE, '/textures/milkyway_2k.jpg'])
  for (const t of Object.values(PLANET_TEXTURES)) {
    if (t.map) urls.add(t.map)
    if (t.night) urls.add(t.night)
    if (t.clouds) urls.add(t.clouds)
  }
  return [...urls]
}

export function preloadTexture(url: string): Promise<void> {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load(url, () => resolve(), undefined, () => resolve())
  })
}
