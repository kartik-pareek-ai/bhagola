import * as THREE from 'three'
import {
  G,
  circularVelocity,
  escapeSpeed,
  type BodyKind,
  type SimBody,
} from './nbody'

export interface BodyPreset {
  kind: BodyKind
  name: string
  mass: number
  radius: number
  color: string
  glow: number
  /** 0..1 self-illumination — stars and compact objects glow on their own. */
  emissive: number
  desc: string
}

export const BODY_PRESETS: Record<BodyKind, BodyPreset> = {
  planet: {
    kind: 'planet', name: 'Terrestrial Planet', mass: 8, radius: 1.8,
    color: '#6f9fd8', glow: 0.25, emissive: 0.05,
    desc: 'Rocky world — balanced mass and radius.',
  },
  gas: {
    kind: 'gas', name: 'Gas Giant', mass: 160, radius: 4.6,
    color: '#d9a75f', glow: 0.2, emissive: 0.04,
    desc: 'Enormous atmosphere, gentle gravity well.',
  },
  ice: {
    kind: 'ice', name: 'Ice World', mass: 5, radius: 2.1,
    color: '#bfe0ff', glow: 0.3, emissive: 0.06,
    desc: 'Frozen shell over a hidden ocean.',
  },
  dwarf: {
    kind: 'dwarf', name: 'Dwarf / Moon', mass: 1.6, radius: 0.9,
    color: '#9aa3ad', glow: 0.18, emissive: 0.03,
    desc: 'Small companion — cheap to slingshot.',
  },
  star: {
    kind: 'star', name: 'Yellow Star', mass: 3200, radius: 6.2,
    color: '#ffd873', glow: 1.0, emissive: 0.9,
    desc: 'Main-sequence anchor — holds whole systems.',
  },
  redgiant: {
    kind: 'redgiant', name: 'Red Giant', mass: 2600, radius: 11,
    color: '#ff8a4d', glow: 0.95, emissive: 0.85,
    desc: 'Swollen star — huge visual, moderate pull.',
  },
  neutron: {
    kind: 'neutron', name: 'Neutron Star', mass: 2200, radius: 0.55,
    color: '#d6ecff', glow: 1.0, emissive: 1.0,
    desc: 'Tiny mass monster — extreme tidal shear.',
  },
  blackhole: {
    kind: 'blackhole', name: 'Black Hole', mass: 6200, radius: 1.7,
    color: '#05060a', glow: 1.0, emissive: 0.0,
    desc: 'Gravity well with no bottom — accretion glare.',
  },
}

export const PRESET_ORDER: BodyKind[] = [
  'star', 'redgiant', 'neutron', 'blackhole',
  'planet', 'gas', 'ice', 'dwarf',
]

let nextId = 1
export function resetIds() {
  nextId = 1
}
export function allocId(): number {
  return nextId++
}

export function makeBody(
  preset: BodyPreset,
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  name?: string
): SimBody {
  return {
    id: allocId(),
    name: name ?? preset.name.toUpperCase(),
    kind: preset.kind,
    pos: pos.clone(),
    vel: vel.clone(),
    mass: preset.mass,
    radius: preset.radius,
    color: preset.color,
    glow: preset.glow,
    emissive: preset.emissive,
    spin: 0.15 + Math.random() * 0.5,
  }
}

export interface Scenario {
  id: string
  name: string
  desc: string
  build: () => SimBody[]
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export const SCENARIOS: Scenario[] = [
  {
    id: 'void',
    name: 'EMPTY VOID',
    desc: 'A single red dwarf adrift in nothing — your canvas.',
    build: () => {
      const p = BODY_PRESETS.redgiant
      const star = makeBody(
        { ...p, mass: 700, radius: 4.5, color: '#ff9a5c', glow: 0.9, emissive: 0.8, name: 'LONE DWARF' },
        V(0, 0, 0),
        V(0, 0, 0),
        'LONE DWARF'
      )
      return [star]
    },
  },
  {
    id: 'binary',
    name: 'BINARY STAR',
    desc: 'Twin suns locked in a mutual orbit.',
    build: () => {
      const m = 2200
      const d = 55
      // Equal masses: each circles the barycenter at radius d with
      // v = sqrt(G*m / (4d)) — derived from the two-body reduction.
      const v = Math.sqrt((G * m) / (4 * d))
      const a = makeBody(
        { ...BODY_PRESETS.star, mass: m, name: 'ALPHA' },
        V(-d, 0, 0), V(0, 0, v), 'ALPHA'
      )
      const b = makeBody(
        { ...BODY_PRESETS.star, mass: m, name: 'BETA' },
        V(d, 0, 0), V(0, 0, -v), 'BETA'
      )
      return [a, b]
    },
  },
  {
    id: 'rogue',
    name: 'ROGUE BLACK HOLE',
    desc: 'A star system visited by a gravity monster on a flyby.',
    build: () => {
      const bodies: SimBody[] = []
      const starMass = 3000
      bodies.push(
        makeBody(
          { ...BODY_PRESETS.star, mass: starMass, name: 'HOME STAR' },
          V(0, 0, 0), V(0, 0, 0), 'HOME STAR'
        )
      )
      // Planet on a stable 70-unit orbit.
      const pp = BODY_PRESETS.planet
      const ppos = V(70, 0, 0)
      bodies.push(
        makeBody(pp, ppos, circularVelocity(ppos, V(0, 0, 0), starMass), 'HOMEWORLD')
      )
      // Rogue black hole: placed far out, moving faster than escape speed so
      // it whips through on a hyperbolic pass and slingshots the planet.
      const bhMass = 6200
      const bhPos = V(170, 26, -60)
      const r = bhPos.length()
      const vInf = escapeSpeed(starMass + bhMass, r) * 1.15
      // Aim roughly at the star: velocity = tangential component + inward.
      const toStar = V(0, 0, 0).sub(bhPos).normalize()
      const tangent = new THREE.Vector3(-toStar.z, 0, toStar.x).normalize()
      const vel = tangent.multiplyScalar(vInf * 0.92).addScaledVector(toStar, vInf * 0.39)
      bodies.push(
        makeBody(
          { ...BODY_PRESETS.blackhole, mass: bhMass, name: 'ROGUE' },
          bhPos, vel, 'ROGUE'
        )
      )
      return bodies
    },
  },
  {
    id: 'mini',
    name: 'MINI SOLAR SYSTEM',
    desc: 'A star with five worlds on nested orbits.',
    build: () => {
      const bodies: SimBody[] = []
      const starMass = 3200
      bodies.push(
        makeBody(
          { ...BODY_PRESETS.star, mass: starMass, name: 'HELIO' },
          V(0, 0, 0), V(0, 0, 0), 'HELIO'
        )
      )
      const planets: { p: BodyPreset; r: number; name: string; incl: number }[] = [
        { p: BODY_PRESETS.planet, r: 38, name: 'MERIDIAN', incl: 0.0 },
        { p: BODY_PRESETS.ice, r: 56, name: 'FROSTLINE', incl: 0.22 },
        { p: BODY_PRESETS.gas, r: 82, name: 'JOVIAN', incl: -0.12 },
        { p: BODY_PRESETS.ice, r: 112, name: 'RIME', incl: 0.3 },
        { p: BODY_PRESETS.dwarf, r: 148, name: 'PIT', incl: -0.2 },
      ]
      for (const pl of planets) {
        const ang = pl.r * 0.7 + pl.incl * 3
        const pos = V(Math.cos(ang) * pl.r, Math.sin(pl.incl) * pl.r * 0.4, Math.sin(ang) * pl.r)
        const vel = circularVelocity(pos, V(0, 0, 0), starMass)
        // Slight inclination: tilt the velocity out of the XZ plane.
        vel.y += pl.incl * vel.length() * 0.35
        bodies.push(makeBody(pl.p, pos, vel, pl.name))
      }
      // One captured dwarf on a wide, eccentric-ish pass.
      const dp = BODY_PRESETS.dwarf
      const dpos = V(-190, 40, 90)
      const dvel = circularVelocity(dpos, V(0, 0, 0), starMass).multiplyScalar(0.82)
      bodies.push(makeBody(dp, dpos, dvel, 'DRIFTER'))
      return bodies
    },
  },
]
