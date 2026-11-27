import { describe, it, expect } from 'vitest'
import { MOONS, moonOrbitUnits, moonRadiusUnits, getMoonInterior } from './moonData'
import { PLANETS, planetRadiusUnits } from './planetData'
import { PLANET_TEXTURES } from './textureFiles'
import { SURFACE_BODY_IDS } from '../modes/explore/earth-crossfade/surfaceBodies'

const planetIds = new Set(PLANETS.map((p) => p.id))

describe('moonData integrity', () => {
  it('covers the required major moons', () => {
    const ids = MOONS.map((m) => m.id)
    for (const id of [
      'moon', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto',
      'titan', 'enceladus', 'titania', 'triton', 'charon',
    ]) {
      expect(ids).toContain(id)
    }
  })

  it('every moon has a valid parent and NASA-sane values', () => {
    for (const m of MOONS) {
      expect(planetIds.has(m.parentId), `${m.id} parent`).toBe(true)
      expect(m.radiusKm).toBeGreaterThan(0)
      expect(m.orbitKm).toBeGreaterThan(m.radiusKm * 2)
      expect(m.orbitalPeriodDays).toBeGreaterThan(0)
      expect(m.surfaceTempK).toBeGreaterThan(0)
      expect(SURFACE_BODY_IDS.has(m.id)).toBe(true)
      expect(PLANET_TEXTURES[m.id]?.map, `${m.id} texture`).toBeTruthy()
    }
  })

  it('every moon has a contiguous interior model', () => {
    for (const m of MOONS) {
      const interior = getMoonInterior(m.id)
      expect(interior, m.id).toBeDefined()
      const layers = [...interior!.layers].sort((a, b) => a.innerFrac - b.innerFrac)
      expect(layers[0].innerFrac).toBe(0)
      expect(layers[layers.length - 1].outerFrac).toBeCloseTo(1)
      for (let i = 0; i < layers.length; i++) {
        if (i > 0) expect(layers[i].innerFrac).toBeCloseTo(layers[i - 1].outerFrac)
      }
    }
  })

  it('moon orbit radii sit just outside the parent visual radius', () => {
    for (const m of MOONS) {
      const parent = PLANETS.find((p) => p.id === m.parentId)!
      const parentR = planetRadiusUnits(parent.radiusKm)
      const orbit = moonOrbitUnits(parentR, m.orbitKm)
      expect(orbit).toBeGreaterThan(parentR)
      expect(orbit).toBeLessThan(parentR * 4)
    }
    // Sanity: Earth's moon orbit is compact but outside the planet
    const earthR = planetRadiusUnits(6371)
    expect(moonOrbitUnits(earthR, 384400)).toBeGreaterThan(earthR)
  })

  it('moon radii stay visible but smaller than their parent', () => {
    for (const m of MOONS) {
      const r = moonRadiusUnits(m)
      expect(r).toBeGreaterThan(0.1)
      const parent = PLANETS.find((p) => p.id === m.parentId)!
      expect(r).toBeLessThan(planetRadiusUnits(parent.radiusKm))
    }
  })
})
