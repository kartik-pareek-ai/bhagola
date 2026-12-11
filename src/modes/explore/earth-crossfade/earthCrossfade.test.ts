import { describe, it, expect } from 'vitest'
import {
  SURFACE_DIVE_RADIUS_FRAC,
  SURFACE_HANDOFF_FRAC,
  effectiveRadiusKm,
  computeBodyCesiumView,
  surfaceClearanceMeters,
  minOrbitRangeForAltitude,
} from './earthCrossfade'
import * as THREE from 'three'

describe('surface-explorer dive contract', () => {
  it('dive radius always lands inside the handoff band', () => {
    // The camera parks at ~SURFACE_DIVE_RADIUS_FRAC × radius; the probe fires
    // inside SURFACE_HANDOFF_FRAC × radius. If dive >= handoff the Cesium
    // transition never triggers (the EXPLORE SURFACE dead-button bug).
    expect(SURFACE_DIVE_RADIUS_FRAC).toBeLessThan(SURFACE_HANDOFF_FRAC)
  })

  it('tiny moons still produce a sane camera altitude', () => {
    // Phobos: radiusUnits ~0.12, camera settles just above the surface.
    const v = computeBodyCesiumView(
      new THREE.Vector3(0.2, 0, 0),
      new THREE.Vector3(0, 0, 0),
      0.12,
      11.3
    )
    // Effective radius floor (100 km) means altitude must be ≥ ~200 km? No —
    // min clamp is max(2000, effKm*2) = 200,000 m... verify it is above the
    // ellipsoid surface and below the far plane.
    expect(v.heightMeters).toBeGreaterThan(0)
    expect(v.heightMeters).toBeLessThanOrEqual(100 * 800)
  })

  it('effectiveRadiusKm floors small bodies at 100 km', () => {
    expect(effectiveRadiusKm(11.3)).toBe(100)
    expect(effectiveRadiusKm(3390)).toBe(3390)
    expect(effectiveRadiusKm(696340)).toBe(696340)
  })
})

describe('surface zoom altitude floor', () => {
  // Camera altitude for a lookAt() sitting `range` from a surface target on
  // a sphere: hypot(R + range·sin(pitch), range·cos(pitch)) - R.
  const altitudeForRange = (R: number, range: number, pitch: number) =>
    Math.hypot(R + range * Math.sin(Math.abs(pitch)), range * Math.cos(pitch)) - R

  it('Earth keeps a 120 m clearance', () => {
    expect(surfaceClearanceMeters(true, 6371000)).toBe(120)
  })

  it('small bodies scale the clearance but never drop below 50 m', () => {
    expect(surfaceClearanceMeters(false, 6371000)).toBeCloseTo(31855, 0)
    expect(surfaceClearanceMeters(false, 100000)).toBe(500)
    expect(surfaceClearanceMeters(false, 1000)).toBe(50)
  })

  it('the minimum pinched range stays above the surface', () => {
    const R = 6371000
    const pitch = -1.05
    const clearance = surfaceClearanceMeters(true, R)
    const range = minOrbitRangeForAltitude(R, clearance, pitch)
    expect(range).toBeGreaterThan(0)
    expect(altitudeForRange(R, range, pitch)).toBeCloseTo(clearance, 0)
  })
})
