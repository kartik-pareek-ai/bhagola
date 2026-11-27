import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  advance,
  circularVelocity,
  collidingPairs,
  escapeSpeed,
  mergeInto,
  predictPath,
  type SimBody,
} from './nbody'
import { BODY_PRESETS, SCENARIOS, makeBody } from './presets'

let idSeq = 1000
function body(
  pos: [number, number, number],
  vel: [number, number, number],
  mass: number,
  radius = 1
): SimBody {
  return {
    id: idSeq++,
    name: 't',
    kind: 'planet',
    pos: new THREE.Vector3(...pos),
    vel: new THREE.Vector3(...vel),
    mass,
    radius,
    color: '#fff',
    glow: 0,
    emissive: 0,
    spin: 0,
  }
}

describe('nbody integrator', () => {
  it('keeps a circular orbit bound over many steps', () => {
    const star = body([0, 0, 0], [0, 0, 0], 3200, 6)
    const r = 80
    const planet = body(
      [r, 0, 0],
      [0, 0, Math.sqrt(3200 / r)],
      8
    )
    const sys = [star, planet]
    advance(sys, 200) // ~2.4 orbits at BASE rate units
    const dist = planet.pos.length()
    // Orbit should stay near r=80 — Verlet + softening keeps it bounded.
    expect(dist).toBeGreaterThan(60)
    expect(dist).toBeLessThan(105)
    // And it should still be moving (not collapsed or ejected).
    expect(planet.vel.length()).toBeGreaterThan(3)
    expect(planet.vel.length()).toBeLessThan(9)
  })

  it('is frame-rate independent (same result for split steps)', () => {
    const mk = () => [
      body([0, 0, 0], [0, 0, 0], 3000, 6),
      body([60, 0, 0], [0, 0, Math.sqrt(3000 / 60)], 5),
      body([-90, 10, 30], [2, 0.5, -1], 20, 3),
    ]
    const a = mk()
    const b = mk()
    advance(a, 10)
    advance(b, 5)
    advance(b, 5)
    for (let i = 0; i < 3; i++) {
      expect(a[i].pos.distanceTo(b[i].pos)).toBeLessThan(1e-6)
      expect(a[i].vel.distanceTo(b[i].vel)).toBeLessThan(1e-6)
    }
  })

  it('softening prevents close-encounter blowup', () => {
    // Two bodies on a near-head-on pass — without softening this explodes.
    const a = body([-50, 0, 0], [8, 0, 0], 500, 2)
    const b = body([50, 0, 0], [-8, 0, 0], 500, 2)
    const sys = [a, b]
    advance(sys, 30)
    for (const p of sys) {
      expect(Number.isFinite(p.pos.x)).toBe(true)
      expect(p.vel.length()).toBeLessThan(500)
    }
  })

  it('conserves momentum on merge', () => {
    const heavy = body([0, 0, 0], [0, 0, 0], 100, 4)
    const light = body([2, 0, 0], [0, 0, 10], 10, 1)
    mergeInto(heavy, light)
    expect(heavy.mass).toBeCloseTo(110)
    // COM velocity = (100*0 + 10*10)/110 = 0.909 in z
    expect(heavy.vel.z).toBeCloseTo(100 / 110, 5)
    // COM position stays at origin (heavy at 0 dominates)
    expect(Math.abs(heavy.pos.z)).toBeLessThan(1e-9)
    // Volume-conserving radius
    expect(heavy.radius).toBeCloseTo(Math.cbrt(64 + 1), 5)
  })

  it('detects collision pairs by radius sum', () => {
    const a = body([0, 0, 0], [0, 0, 0], 10, 3)
    const b = body([5, 0, 0], [0, 0, 0], 10, 3) // dist 5 < 3+3
    const c = body([20, 0, 0], [0, 0, 0], 10, 3)
    const pairs = collidingPairs([a, b, c])
    expect(pairs).toHaveLength(1)
    expect(pairs[0]).toContain(a)
    expect(pairs[0]).toContain(b)
  })

  it('computes circular velocity tangentially', () => {
    const pos = new THREE.Vector3(100, 0, 0)
    const center = new THREE.Vector3(0, 0, 0)
    const v = circularVelocity(pos, center, 4000)
    const expected = Math.sqrt(4000 / 100)
    expect(v.length()).toBeCloseTo(expected, 5)
    // Tangent to the radius → dot with radial ≈ 0
    expect(v.clone().normalize().dot(pos.clone().normalize())).toBeCloseTo(0, 5)
  })

  it('escape speed formula', () => {
    expect(escapeSpeed(1000, 100)).toBeCloseTo(Math.sqrt(20), 5)
  })

  it('predictPath returns a bounded arc', () => {
    const star = body([0, 0, 0], [0, 0, 0], 3200, 6)
    const pts = predictPath(
      [star],
      new THREE.Vector3(80, 0, 0),
      new THREE.Vector3(0, 0, Math.sqrt(3200 / 80)),
      8,
      { seconds: 20, steps: 100 }
    )
    expect(pts.length).toBeGreaterThan(10)
    for (const p of pts) {
      expect(Number.isFinite(p.x)).toBe(true)
      expect(p.length()).toBeLessThan(400)
    }
  })
})

describe('presets & scenarios', () => {
  it('every preset produces a valid body', () => {
    for (const kind of Object.keys(BODY_PRESETS) as (keyof typeof BODY_PRESETS)[]) {
      const b = makeBody(BODY_PRESETS[kind], new THREE.Vector3(10, 0, 0), new THREE.Vector3())
      expect(b.mass).toBeGreaterThan(0)
      expect(b.radius).toBeGreaterThan(0)
      expect(b.id).toBeGreaterThan(0)
    }
  })

  it('all scenarios build non-empty stable systems', () => {
    for (const sc of SCENARIOS) {
      const bodies = sc.build()
      expect(bodies.length).toBeGreaterThan(0)
      for (const b of bodies) {
        expect(Number.isFinite(b.pos.x)).toBe(true)
        expect(b.mass).toBeGreaterThan(0)
      }
      // Smoke-step each scenario — nothing should NaN or explode.
      advance(bodies, 30)
      for (const b of bodies) {
        expect(Number.isFinite(b.pos.x)).toBe(true)
        expect(Number.isFinite(b.vel.x)).toBe(true)
        expect(b.pos.length()).toBeLessThan(2000)
      }
    }
  })

  it('mini solar system planets stay roughly bound', () => {
    const sc = SCENARIOS.find((s) => s.id === 'mini')!
    const bodies = sc.build()
    advance(bodies, 120)
    const star = bodies[0]
    for (const p of bodies.slice(1, 6)) {
      const d = p.pos.distanceTo(star.pos)
      expect(d).toBeLessThan(400)
      expect(d).toBeGreaterThan(10)
    }
  })
})
