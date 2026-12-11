import * as THREE from 'three'
import { KM_PER_UNIT, EARTH_RADIUS_UNITS } from '../../../data/planetData'

export const ORBIT_RADIUS = 34

// Dive/handoff contract: the armed camera directive parks the camera at
// SURFACE_DIVE_RADIUS_FRAC × body radius, and SurfaceProbe fires the Cesium
// handoff inside SURFACE_HANDOFF_FRAC × body radius. Dive MUST be < handoff
// or EXPLORE SURFACE silently never transitions.
export const SURFACE_DIVE_RADIUS_FRAC = 1.3
export const SURFACE_HANDOFF_FRAC = 1.5

export interface CesiumViewState {
  lon: number
  lat: number
  heightMeters: number
}

// Map the Three.js camera position (relative to Earth center) onto a
// Cesium camera view: lat/lon from direction, height from altitude.
export function computeCesiumView(
  camPos: THREE.Vector3,
  earthPos: THREE.Vector3
): CesiumViewState {
  const dir = tmpDir.copy(camPos).sub(earthPos).normalize()
  const lat = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)))
  const lon = THREE.MathUtils.radToDeg(Math.atan2(dir.x, dir.z))
  const distUnits = camPos.distanceTo(earthPos)
  const altitudeKm = Math.max(0, (distUnits - EARTH_RADIUS_UNITS) * KM_PER_UNIT)
  const heightMeters = THREE.MathUtils.clamp(altitudeKm * 1000 * 0.35, 50_000, 1_500_000)
  return { lon, lat: THREE.MathUtils.clamp(lat, -89, 89), heightMeters }
}

const tmpDir = new THREE.Vector3()

// Bodies smaller than ~100 km get an inflated Cesium ellipsoid for numerical
// stability; camera altitude math must use the SAME effective radius or the
// view starts inside the globe (black screen on Phobos/Deimos/etc).
export function effectiveRadiusKm(radiusKm: number): number {
  return Math.max(100, radiusKm)
}

// Minimum camera altitude above the sampled ground in the surface explorer.
// Zooming is only limited by distance-from-pick in a naive setup, so an
// oblique camera could reach ~0 km altitude, sink into the 3D Tiles/terrain
// and the globe seemed to vanish. The Earth floor is aerial but close enough
// to read streets (Google Photorealistic detail holds up here).
export const EARTH_SURFACE_CLEARANCE_M = 120
export const BODY_SURFACE_CLEARANCE_FRAC = 0.005

export function surfaceClearanceMeters(
  isEarth: boolean,
  radiusMeters: number
): number {
  return isEarth
    ? EARTH_SURFACE_CLEARANCE_M
    : Math.max(50, radiusMeters * BODY_SURFACE_CLEARANCE_FRAC)
}

// Smallest lookAt range that keeps the camera `altitudeMeters` above a
// spherical body of `radiusMeters` at the given pitch. Exact for a sphere:
// with s = sin(|pitch|), altitude(r) = hypot(R + r·s, r·cos(pitch)) - R.
// Solving altitude(r) = h gives this root (the other one is negative).
export function minOrbitRangeForAltitude(
  radiusMeters: number,
  altitudeMeters: number,
  pitchRad: number
): number {
  const s = Math.sin(Math.abs(pitchRad))
  const rs = radiusMeters * s
  return (
    -rs +
    Math.sqrt(rs * rs + 2 * radiusMeters * altitudeMeters + altitudeMeters * altitudeMeters)
  )
}

// Generic body→Cesium view for non-Earth surface exploration. Scene units are
// non-linearly scaled, so altitude is approximated from the approach fraction
// of the body radius rather than absolute km.
export function computeBodyCesiumView(
  camPos: THREE.Vector3,
  bodyPos: THREE.Vector3,
  radiusUnits: number,
  radiusKm: number
): CesiumViewState {
  const dir = tmpDir.copy(camPos).sub(bodyPos).normalize()
  const lat = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)))
  const lon = THREE.MathUtils.radToDeg(Math.atan2(dir.x, dir.z))
  const distUnits = camPos.distanceTo(bodyPos)
  const frac = distUnits / Math.max(1e-4, radiusUnits)
  const effKm = effectiveRadiusKm(radiusKm)
  const heightMeters = THREE.MathUtils.clamp(
    Math.max(0, frac - 1) * effKm * 500,
    Math.max(2_000, effKm * 0.5),
    effKm * 800
  )
  return { lon, lat: THREE.MathUtils.clamp(lat, -89, 89), heightMeters }
}
