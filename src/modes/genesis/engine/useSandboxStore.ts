import { create } from 'zustand'
import * as THREE from 'three'
import {
  BODY_PRESETS,
  PRESET_ORDER,
  SCENARIOS,
  makeBody,
  resetIds,
  type BodyPreset,
} from './presets'
import {
  BASE_SIM_RATE,
  advance,
  circularVelocity,
  collidingPairs,
  mergeInto,
  predictPath,
  type BodyKind,
  type Shockwave,
  type SimBody,
} from './nbody'

// Live simulation clock — kept outside React state so the 60 fps integrator
// never re-renders the HUD. Panels poll it on a slow interval.
export const sandboxClock = { time: 0 }

export interface SpawnDrag {
  kind: BodyKind
  /** Plane-space anchor where the press began. */
  ax: number
  ay: number
  az: number
  /** Current pointer position on the plane. */
  bx: number
  by: number
  bz: number
  /** Predicted trajectory sampled from the drag vector. */
  path: THREE.Vector3[] | null
}

interface SandboxState {
  bodies: SimBody[]
  /** Bumped on every structural change (spawn/merge/delete/preset) so the
   *  scene can re-sync mesh lists without subscribing to positions. */
  version: number
  playing: boolean
  /** 0.1 – 100 multiplier on BASE_SIM_RATE. */
  speed: number
  collisions: boolean
  trails: boolean
  vectors: boolean
  armedKind: BodyKind | null
  selectedId: number | null
  spawnDrag: SpawnDrag | null
  /** Camera-focus requests: bump nonce to re-target. */
  focusId: number | null
  focusNonce: number
  shockwaves: Shockwave[]
  nextFxId: number

  loadScenario: (id: string) => void
  clearAll: () => void
  togglePlay: () => void
  setSpeed: (v: number) => void
  toggleCollisions: () => void
  toggleTrails: () => void
  toggleVectors: () => void
  armKind: (kind: BodyKind | null) => void
  beginSpawnDrag: (kind: BodyKind, p: THREE.Vector3) => void
  updateSpawnDrag: (p: THREE.Vector3) => void
  endSpawnDrag: () => void
  cancelSpawnDrag: () => void
  select: (id: number | null) => void
  removeBody: (id: number) => void
  updateBody: (id: number, patch: Partial<Pick<SimBody, 'mass' | 'radius' | 'color' | 'name'>>) => void
  requestFocus: (id: number) => void
}

function presetOf(kind: BodyKind): BodyPreset {
  return BODY_PRESETS[kind]
}

// Drag length (world units) → velocity gain. A ~35 u drag yields ~5 u/s,
// roughly circular-orbit speed at r≈100 around a 3200-mass star.
const VEL_GAIN = 0.14
const MAX_SPAWN_SPEED = 34

function dragVelocity(d: SpawnDrag): THREE.Vector3 {
  const v = new THREE.Vector3(d.bx - d.ax, d.by - d.ay, d.bz - d.az)
    .multiplyScalar(VEL_GAIN)
  if (v.length() > MAX_SPAWN_SPEED) v.setLength(MAX_SPAWN_SPEED)
  return v
}

// A click with (almost) no drag spawns into a circular orbit around the
// dominant mass — instant stable result instead of a dead drop.
function autoOrbitVelocity(
  pos: THREE.Vector3,
  bodies: SimBody[],
  mass: number
): THREE.Vector3 {
  let anchor: SimBody | null = null
  let best = -1
  for (const b of bodies) {
    if (b.mass > best) {
      best = b.mass
      anchor = b
    }
  }
  if (!anchor || anchor.mass < 1) return new THREE.Vector3()
  return circularVelocity(pos, anchor.pos, anchor.mass + mass * 0.001)
}

export const useSandboxStore = create<SandboxState>((set, get) => ({
  bodies: [],
  version: 0,
  playing: true,
  speed: 1,
  collisions: true,
  trails: true,
  vectors: false,
  armedKind: null,
  selectedId: null,
  spawnDrag: null,
  focusId: null,
  focusNonce: 0,
  shockwaves: [],
  nextFxId: 1,

  loadScenario: (id) => {
    const sc = SCENARIOS.find((s) => s.id === id)
    if (!sc) return
    resetIds()
    sandboxClock.time = 0
    set({
      bodies: sc.build(),
      version: get().version + 1,
      selectedId: null,
      spawnDrag: null,
      shockwaves: [],
      focusId: null,
    })
  },

  clearAll: () =>
    set((s) => ({
      bodies: [],
      version: s.version + 1,
      selectedId: null,
      spawnDrag: null,
      shockwaves: [],
    })),

  togglePlay: () => set((s) => ({ playing: !s.playing })),
  setSpeed: (v) => set({ speed: Math.min(100, Math.max(0.1, v)) }),
  toggleCollisions: () => set((s) => ({ collisions: !s.collisions })),
  toggleTrails: () => set((s) => ({ trails: !s.trails })),
  toggleVectors: () => set((s) => ({ vectors: !s.vectors })),

  armKind: (kind) => set({ armedKind: kind, spawnDrag: null }),

  beginSpawnDrag: (kind, p) => {
    set({
      spawnDrag: { kind, ax: p.x, ay: p.y, az: p.z, bx: p.x, by: p.y, bz: p.z, path: null },
    })
  },

  updateSpawnDrag: (p) => {
    const s = get()
    const d = s.spawnDrag
    if (!d) return
    d.bx = p.x
    d.by = p.y
    d.bz = p.z
    const vel = dragVelocity(d)
    const preset = presetOf(d.kind)
    d.path =
      vel.lengthSq() > 1e-4
        ? predictPath(s.bodies, new THREE.Vector3(d.ax, d.ay, d.az), vel, preset.mass)
        : null
    // No React update needed — the arc reads spawnDrag imperatively.
  },

  endSpawnDrag: () => {
    const s = get()
    const d = s.spawnDrag
    if (!d) return
    const preset = presetOf(d.kind)
    const pos = new THREE.Vector3(d.ax, d.ay, d.az)
    const dragLen = Math.hypot(d.bx - d.ax, d.by - d.ay, d.bz - d.az)
    const vel =
      dragLen > 0.6
        ? dragVelocity(d)
        : autoOrbitVelocity(pos, s.bodies, preset.mass)
    const body = makeBody(preset, pos, vel)
    set((st) => ({
      bodies: [...st.bodies, body],
      version: st.version + 1,
      spawnDrag: null,
    }))
  },

  cancelSpawnDrag: () => set({ spawnDrag: null }),

  select: (id) => set({ selectedId: id }),

  removeBody: (id) =>
    set((s) => ({
      bodies: s.bodies.filter((b) => b.id !== id),
      version: s.version + 1,
      selectedId: s.selectedId === id ? null : s.selectedId,
    })),

  updateBody: (id, patch) => {
    const b = get().bodies.find((x) => x.id === id)
    if (!b) return
    if (patch.mass !== undefined) b.mass = Math.max(0.05, patch.mass)
    if (patch.radius !== undefined) b.radius = Math.max(0.15, patch.radius)
    if (patch.color !== undefined) b.color = patch.color
    if (patch.name !== undefined) b.name = patch.name
    // No version bump — inspector edits are cosmetic/continuous.
  },

  requestFocus: (id) =>
    set((s) => ({ focusId: id, focusNonce: s.focusNonce + 1 })),
}))

/** Per-frame integrator — called from inside the R3F useFrame loop. */
export function stepSimulation(dtReal: number) {
  const s = useSandboxStore.getState()
  if (!s.playing || s.bodies.length === 0) return
  const simDt = Math.min(dtReal, 0.1) * s.speed * BASE_SIM_RATE
  advance(s.bodies, simDt)
  sandboxClock.time += simDt

  if (s.collisions) {
    const pairs = collidingPairs(s.bodies)
    if (pairs.length > 0) {
      const dead = new Set<number>()
      const fx: Shockwave[] = []
      for (const [a, b] of pairs) {
        if (dead.has(a.id) || dead.has(b.id)) continue
        const [keep, drop] = a.mass >= b.mass ? [a, b] : [b, a]
        mergeInto(keep, drop)
        dead.add(drop.id)
        fx.push({
          id: s.nextFxId++,
          pos: keep.pos.clone(),
          bornAt: performance.now() / 1000,
        })
      }
      if (dead.size > 0) {
        useSandboxStore.setState((st) => ({
          bodies: st.bodies.filter((b) => !dead.has(b.id)),
          version: st.version + 1,
          shockwaves: [...st.shockwaves, ...fx].slice(-24),
          selectedId: dead.has(st.selectedId ?? -1) ? null : st.selectedId,
        }))
      }
    }
  }

  // Expire shockwaves ~0.9 real seconds after they fired.
  const nowReal = performance.now() / 1000
  const cutoff = nowReal - 0.9
  if (s.shockwaves.length > 0 && s.shockwaves[0].bornAt < cutoff) {
    useSandboxStore.setState((st) => ({
      shockwaves: st.shockwaves.filter((w) => w.bornAt >= cutoff),
    }))
  }
}

export { PRESET_ORDER }
export type { BodyKind }
