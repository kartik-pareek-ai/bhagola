import { describe, it, expect } from 'vitest'
import { PLANETS, orbitDistanceAU, planetRadiusUnits } from './planetData'
import { MOONS, moonOrbitUnits, moonRadiusUnits } from './moonData'
import { PLANET_TEXTURES } from './textureFiles'
import { BODY_CYCLE_ORDER } from './bodyOrder'
import { getBodyInterior } from '../modes/explore/interior/layerData'
import { getMoonInterior } from './moonData'
import { SURFACE_BODY_IDS } from '../modes/explore/earth-crossfade/surfaceBodies'

describe('Pluto & Charon outer-system integration', () => {
  const pluto = PLANETS.find((p) => p.id === 'pluto')!
  const charon = MOONS.find((m) => m.id === 'charon')!

  it('pluto is the 9th planet with realistic orbital elements', () => {
    expect(PLANETS[PLANETS.length - 1].id).toBe('pluto')
    expect(pluto.inclinationDeg).toBeCloseTo(17.16, 1)
    expect(pluto.eccentricity).toBeGreaterThan(0.2)
    expect(pluto.orbitalPeriodDays).toBeGreaterThan(89000) // ~248 yr
    expect(pluto.radiusKm).toBeCloseTo(1188.3, 0)
  })

  it('pluto is reachable in scene scale and clickable-sized', () => {
    const dist = orbitDistanceAU(pluto.distanceAU)
    const r = planetRadiusUnits(pluto.radiusKm)
    expect(dist).toBeGreaterThan(orbitDistanceAU(PLANETS.find((p) => p.id === 'neptune')!.distanceAU))
    expect(r).toBeGreaterThan(0.3)
  })

  it('charon forms a close binary orbit around pluto', () => {
    expect(charon.parentId).toBe('pluto')
    const plutoR = planetRadiusUnits(pluto.radiusKm)
    const orbit = moonOrbitUnits(plutoR, charon.orbitKm)
    expect(orbit).toBeLessThan(plutoR * 4)
    // Binary proportion: Charon is ~half Pluto's diameter — visually paired.
    expect(moonRadiusUnits(charon) / plutoR).toBeGreaterThan(0.4)
  })

  it('pluto has icy frost shading, texture, and interior model', () => {
    expect(pluto.iceSheen).toBeGreaterThan(0)
    expect(PLANET_TEXTURES.pluto?.map).toBeTruthy()
    expect(PLANET_TEXTURES.charon?.map).toBeTruthy()
    expect(getBodyInterior('pluto')).toBeDefined()
    expect(getMoonInterior('charon')).toBeDefined()
  })

  it('pluto is in the swipe cycle order and surface explorer registry', () => {
    expect(BODY_CYCLE_ORDER[BODY_CYCLE_ORDER.length - 1]).toBe('pluto')
    expect(SURFACE_BODY_IDS.has('pluto')).toBe(true)
    expect(SURFACE_BODY_IDS.has('charon')).toBe(true)
  })
})
