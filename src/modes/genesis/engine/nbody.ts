import * as THREE from 'three'

// Dimensionless sandbox units: G = 1, distances in world units, masses tuned
// so a star (~3000) holds planets at r≈40-160 with orbital speeds ≈3-9 u/s.
export const G = 1
export const SOFTENING = 2.5
export const DT_MAX = 0.025
export const MAX_SUBSTEPS = 512
export const BASE_SIM_RATE = 6 // sim-seconds per real second at 1x

export type BodyKind =
  | 'planet'
  | 'gas'
  | 'ice'
  | 'dwarf'
  | 'star'
  | 'redgiant'
  | 'neutron'
  | 'blackhole'

export interface SimBody {
  id: number
  name: string
  kind: BodyKind
  pos: THREE.Vector3
  vel: THREE.Vector3
  mass: number
  /** World-unit radius — drives both the mesh scale and collision tests. */
  radius: number
  color: string
  /** 0..1 glow-sprite intensity; stars/neutron/black-hole accretion push high. */
  glow: number
  /** 0..1 mesh self-illumination for luminous kinds. */
  emissive: number
  /** Visual spin rate (rad/s) — cosmetic only. */
  spin: number
}

export interface Shockwave {
  id: number
  pos: THREE.Vector3
  /** Real-time seconds (performance.now()/1000) — effects fade in wall time
   *  so they stay visible even at 100x sim speed. */
  bornAt: number
}

// Scratch acceleration buffers — reused across substeps to avoid GC churn.
let accA: THREE.Vector3[] = []
let accB: THREE.Vector3[] = []

function ensureScratch(n: number) {
  while (accA.length < n) {
    accA.push(new THREE.Vector3())
    accB.push(new THREE.Vector3())
  }
}

export function computeAccelerations(
  bodies: SimBody[],
  out: THREE.Vector3[],
  g: number = G,
  eps: number = SOFTENING
) {
  const n = bodies.length
  for (let i = 0; i < n; i++) out[i].set(0, 0, 0)
  const d = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const bi = bodies[i]
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j]
      d.subVectors(bj.pos, bi.pos)
      const r2 = d.lengthSq() + eps * eps
      const inv = g / (r2 * Math.sqrt(r2))
      out[i].addScaledVector(d, inv * bj.mass)
      out[j].addScaledVector(d, -inv * bi.mass)
    }
  }
}

function verletSubstep(
  bodies: SimBody[],
  acc: THREE.Vector3[],
  accNew: THREE.Vector3[],
  h: number,
  g: number,
  eps: number
) {
  const h2 = h * h
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i]
    b.pos.addScaledVector(b.vel, h).addScaledVector(acc[i], 0.5 * h2)
  }
  computeAccelerations(bodies, accNew, g, eps)
  const half = 0.5 * h
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i]
    b.vel.addScaledVector(acc[i], half).addScaledVector(accNew[i], half)
  }
}

/**
 * Advance the whole system by `simSeconds` of simulation time using
 * sub-stepped velocity Verlet — frame-rate independent and symplectic, so
 * orbits stay stable. Softening keeps close encounters finite.
 */
export function advance(
  bodies: SimBody[],
  simSeconds: number,
  opts: { g?: number; softening?: number; dtMax?: number; maxSubsteps?: number } = {}
) {
  if (bodies.length < 2 || simSeconds <= 0) return
  const g = opts.g ?? G
  const eps = opts.softening ?? SOFTENING
  const dtMax = opts.dtMax ?? DT_MAX
  const maxSub = opts.maxSubsteps ?? MAX_SUBSTEPS
  ensureScratch(bodies.length)
  computeAccelerations(bodies, accA, g, eps)
  let remaining = simSeconds
  let guard = 0
  while (remaining > 1e-9 && guard++ < maxSub) {
    const h = Math.min(dtMax, remaining)
    verletSubstep(bodies, accA, accB, h, g, eps)
    const tmp = accA
    accA = accB
    accB = tmp
    remaining -= h
  }
}

/** Pairs of bodies whose surfaces overlap — caller decides merge policy. */
export function collidingPairs(bodies: SimBody[]): [SimBody, SimBody][] {
  const out: [SimBody, SimBody][] = []
  const n = bodies.length
  for (let i = 0; i < n; i++) {
    const a = bodies[i]
    for (let j = i + 1; j < n; j++) {
      const b = bodies[j]
      const rr = a.radius + b.radius
      if (a.pos.distanceToSquared(b.pos) < rr * rr) out.push([a, b])
    }
  }
  return out
}

/**
 * Merge `b` into `a` conserving mass, momentum and center of mass. `a` keeps
 * its identity (id/kind/color) so selections and labels stay stable; the
 * merged radius conserves volume.
 */
export function mergeInto(a: SimBody, b: SimBody) {
  const M = a.mass + b.mass
  a.pos.multiplyScalar(a.mass).addScaledVector(b.pos, b.mass).divideScalar(M)
  a.vel.multiplyScalar(a.mass).addScaledVector(b.vel, b.mass).divideScalar(M)
  a.mass = M
  a.radius = Math.cbrt(a.radius ** 3 + b.radius ** 3)
  a.spin *= 0.6
}

/**
 * Circular-orbit speed around a point mass: v = sqrt(G*M/r).
 * Returns a tangential velocity vector in the XZ plane.
 */
export function circularVelocity(
  from: THREE.Vector3,
  center: THREE.Vector3,
  mass: number,
  g: number = G
): THREE.Vector3 {
  const r = Math.max(1e-3, from.distanceTo(center))
  const speed = Math.sqrt((g * mass) / r)
  // Tangent = up × radial, normalized, then scaled.
  const radial = new THREE.Vector3().subVectors(from, center).setY(0)
  if (radial.lengthSq() < 1e-8) radial.set(1, 0, 0)
  radial.normalize()
  const tangent = new THREE.Vector3(-radial.z, 0, radial.x)
  return tangent.multiplyScalar(speed)
}

/** Speed needed to escape `mass` from distance `r`: sqrt(2GM/r). */
export function escapeSpeed(mass: number, r: number, g: number = G): number {
  return Math.sqrt((2 * g * mass) / Math.max(1e-3, r))
}

export interface PredictOptions {
  seconds?: number
  steps?: number
}

/**
 * Forward-integrate a candidate body through the live system and return the
 * sampled path — used for the live trajectory arc while aiming a spawn.
 * Semi-implicit Euler at a fixed small step is plenty for a preview.
 */
export function predictPath(
  bodies: SimBody[],
  ghostPos: THREE.Vector3,
  ghostVel: THREE.Vector3,
  ghostMass: number,
  opts: PredictOptions = {}
): THREE.Vector3[] {
  const seconds = opts.seconds ?? 45
  const steps = opts.steps ?? 480
  const h = seconds / steps
  const n = bodies.length + 1
  const all: SimBody[] = bodies.concat([
    {
      id: -1,
      name: 'ghost',
      kind: 'planet',
      pos: ghostPos.clone(),
      vel: ghostVel.clone(),
      mass: ghostMass,
      radius: 0,
      color: '#ffffff',
      glow: 0,
      emissive: 0,
      spin: 0,
    },
  ])
  ensureScratch(n)
  const acc = accA.slice(0, n)
  const accNew = accB.slice(0, n)
  computeAccelerations(all, acc, G, SOFTENING)
  const pts: THREE.Vector3[] = [ghostPos.clone()]
  const p = ghostPos.clone()
  const v = ghostVel.clone()
  const d = new THREE.Vector3()
  for (let s = 0; s < steps; s++) {
    // Only the ghost needs integrating; field bodies stay frozen for the
    // preview (their motion over 45 sim-s is negligible at sandbox scale).
    p.addScaledVector(v, h).addScaledVector(acc[n - 1], 0.5 * h * h)
    // Recompute ghost acceleration against frozen field bodies.
    accNew[n - 1].set(0, 0, 0)
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]
      d.subVectors(b.pos, p)
      const r2 = d.lengthSq() + SOFTENING * SOFTENING
      accNew[n - 1].addScaledVector(d, (G * b.mass) / (r2 * Math.sqrt(r2)))
    }
    v.addScaledVector(acc[n - 1], 0.5 * h).addScaledVector(accNew[n - 1], 0.5 * h)
    acc[n - 1].copy(accNew[n - 1])
    if (s % 4 === 0 || s === steps - 1) pts.push(p.clone())
  }
  return pts
}
