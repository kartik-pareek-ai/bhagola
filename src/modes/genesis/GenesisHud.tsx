import { useEffect, useState } from 'react'
import {
  useSandboxStore,
  sandboxClock,
} from './engine/useSandboxStore'
import { BODY_PRESETS, PRESET_ORDER, SCENARIOS } from './engine/presets'
import type { BodyKind } from './engine/nbody'

const SPEEDS = [0.1, 1, 10, 100]
const MASS_MIN = 0.1
const MASS_MAX = 9000
const RADIUS_MIN = 0.3
const RADIUS_MAX = 14

function massFromSlider(t: number): number {
  // Log scale — a linear slider can't cover 0.1 → 9000 usefully.
  const v = MASS_MIN * Math.pow(MASS_MAX / MASS_MIN, t)
  return Math.round(v * 100) / 100
}
function sliderFromMass(m: number): number {
  return Math.log(m / MASS_MIN) / Math.log(MASS_MAX / MASS_MIN)
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`hud-glass hud-corner pointer-events-auto rounded-xl border border-white/10 p-3 ${className}`}>
      {children}
    </div>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1.5 font-mono text-[8px] font-bold tracking-[0.28em] text-hud-dim">
      {children}
    </div>
  )
}

export function GenesisHud() {
  const bodies = useSandboxStore((s) => s.bodies)
  const playing = useSandboxStore((s) => s.playing)
  const speed = useSandboxStore((s) => s.speed)
  const collisions = useSandboxStore((s) => s.collisions)
  const trails = useSandboxStore((s) => s.trails)
  const vectors = useSandboxStore((s) => s.vectors)
  const armedKind = useSandboxStore((s) => s.armedKind)
  const selectedId = useSandboxStore((s) => s.selectedId)
  const [clockText, setClockText] = useState('T+0.0')

  // Slow poll of the sim clock — never re-render at frame rate.
  useEffect(() => {
    const id = setInterval(() => {
      setClockText(`T+${sandboxClock.time.toFixed(1)}s`)
    }, 250)
    return () => clearInterval(id)
  }, [])

  const selected = selectedId != null ? bodies.find((b) => b.id === selectedId) ?? null : null

  return (
    <div className="pointer-events-none absolute inset-0 z-10 font-hud text-hud-text">
      {/* Armed-spawn hint */}
      {armedKind && (
        <div className="absolute left-1/2 top-20 -translate-x-1/2">
          <div className="hud-glass rounded-full border border-hud-amber/50 bg-hud-amber/10 px-5 py-2 font-mono text-[10px] font-bold tracking-[0.22em] text-hud-amber">
            ◈ AIMING {BODY_PRESETS[armedKind].name.toUpperCase()} — CLICK + DRAG ON THE PLANE · RELEASE TO SPAWN · ESC CANCEL
          </div>
        </div>
      )}

      {/* Left command stack */}
      <div className="absolute left-4 top-20 flex max-h-[calc(100vh-6rem)] w-60 flex-col gap-2.5 overflow-y-auto pr-1">
        <Panel>
          <SectionLabel>SCENARIOS</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                onClick={() => useSandboxStore.getState().loadScenario(sc.id)}
                title={sc.desc}
                className="hud-btn cursor-pointer rounded-md border border-hud-sky/30 bg-hud-sky/5 px-2 py-1.5 font-mono text-[8px] font-bold tracking-[0.12em] text-hud-sky transition-colors hover:border-hud-sky/60 hover:bg-hud-sky/15"
              >
                {sc.name}
              </button>
            ))}
          </div>
        </Panel>

        <Panel>
          <SectionLabel>SPAWN · PICK A CLASS</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_ORDER.map((kind: BodyKind) => {
              const p = BODY_PRESETS[kind]
              const armed = armedKind === kind
              return (
                <button
                  key={kind}
                  onClick={() =>
                    useSandboxStore.getState().armKind(armed ? null : kind)
                  }
                  title={p.desc}
                  className={`hud-btn flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-left transition-colors ${
                    armed
                      ? 'border-hud-amber bg-hud-amber/20 text-hud-amber'
                      : 'border-white/10 bg-white/[0.03] text-hud-dim hover:border-hud-sky/40 hover:text-hud-sky'
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: p.color, boxShadow: `0 0 6px ${p.color}` }}
                  />
                  <span className="font-mono text-[8px] font-bold tracking-[0.08em]">
                    {p.name.toUpperCase()}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-2 font-mono text-[8px] leading-relaxed tracking-[0.08em] text-hud-dim/70">
            {armedKind ? BODY_PRESETS[armedKind].desc : 'Select a class, then click the orbital plane.'}
          </div>
        </Panel>

        <Panel>
          <SectionLabel>TELEMETRY OVERLAYS</SectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['TRAILS', trails, 'toggleTrails'],
                ['COLLIDE', collisions, 'toggleCollisions'],
                ['VECTORS', vectors, 'toggleVectors'],
              ] as const
            ).map(([label, on, action]) => (
              <button
                key={label}
                onClick={() => useSandboxStore.getState()[action]()}
                className={`hud-btn cursor-pointer rounded-md border px-1 py-1.5 font-mono text-[8px] font-bold tracking-[0.1em] transition-colors ${
                  on
                    ? 'border-hud-teal/60 bg-hud-teal/15 text-hud-teal'
                    : 'border-white/10 bg-white/[0.03] text-hud-dim/60 hover:text-hud-dim'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Panel>

        <Panel>
          <SectionLabel>TIME DILATION</SectionLabel>
          <div className="grid grid-cols-4 gap-1.5">
            {SPEEDS.map((v) => (
              <button
                key={v}
                onClick={() => useSandboxStore.getState().setSpeed(v)}
                className={`hud-btn cursor-pointer rounded-md border px-1 py-1.5 font-mono text-[9px] font-bold transition-colors ${
                  speed === v
                    ? 'border-hud-amber/70 bg-hud-amber/20 text-hud-amber'
                    : 'border-white/10 bg-white/[0.03] text-hud-dim/70 hover:text-hud-dim'
                }`}
              >
                {v}×
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            <button
              onClick={() => useSandboxStore.getState().togglePlay()}
              className={`hud-btn flex-1 cursor-pointer rounded-md border px-2 py-1.5 font-mono text-[9px] font-bold tracking-[0.14em] transition-colors ${
                playing
                  ? 'border-hud-solar/60 bg-hud-solar/15 text-hud-solar hover:bg-hud-solar/25'
                  : 'border-hud-teal/60 bg-hud-teal/15 text-hud-teal hover:bg-hud-teal/25'
              }`}
            >
              {playing ? '❚❚ PAUSE' : '▶ RUN'}
            </button>
            <button
              onClick={() => useSandboxStore.getState().loadScenario('mini')}
              className="hud-btn flex-1 cursor-pointer rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5 font-mono text-[9px] font-bold tracking-[0.14em] text-hud-dim transition-colors hover:border-hud-sky/40 hover:text-hud-sky"
            >
              ↺ RESET
            </button>
            <button
              onClick={() => useSandboxStore.getState().clearAll()}
              className="hud-btn flex-1 cursor-pointer rounded-md border border-hud-danger/50 bg-hud-danger/10 px-2 py-1.5 font-mono text-[9px] font-bold tracking-[0.14em] text-hud-danger transition-colors hover:bg-hud-danger/20"
            >
              ✕ CLEAR
            </button>
          </div>
        </Panel>
      </div>

      {/* Body inspector */}
      {selected && (
        <Inspector key={selected.id} bodyId={selected.id} />
      )}

      {/* Bottom-center telemetry strip */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
        <div className="hud-glass flex items-center gap-4 rounded-full border border-white/10 px-5 py-2 font-mono text-[9px] font-bold tracking-[0.22em] text-hud-dim">
          <span className="text-hud-sky">{clockText}</span>
          <span>{bodies.length} BODIES</span>
          <span>{speed}× TIME</span>
          <span className={playing ? 'text-hud-teal' : 'text-hud-amber'}>
            {playing ? '● RUNNING' : '❚❚ HELD'}
          </span>
        </div>
      </div>
    </div>
  )
}

function Inspector({ bodyId }: { bodyId: number }) {
  const body = useSandboxStore((s) => s.bodies.find((b) => b.id === bodyId))
  const [massT, setMassT] = useState(0.5)
  const [radT, setRadT] = useState(0.5)
  const [, setTick] = useState(0)

  // Live telemetry refresh — body pos/vel mutate at 60 fps outside React.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 400)
    return () => clearInterval(id)
  }, [])

  // Re-sync sliders when a different body is inspected.
  useEffect(() => {
    if (!body) return
    setMassT(sliderFromMass(body.mass))
    setRadT((body.radius - RADIUS_MIN) / (RADIUS_MAX - RADIUS_MIN))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bodyId])

  if (!body) return null

  const speed = body.vel.length()
  const dist = Math.hypot(body.pos.x, body.pos.y, body.pos.z)

  return (
    <div className="absolute right-4 top-20 w-64">
      <Panel className="border-hud-sky/25">
        <div className="flex items-center justify-between">
          <SectionLabel>INSPECTOR</SectionLabel>
          <button
            onClick={() => useSandboxStore.getState().select(null)}
            className="hud-btn cursor-pointer font-mono text-[10px] text-hud-dim hover:text-hud-text"
          >
            ✕
          </button>
        </div>
        <div className="font-display text-[13px] font-bold tracking-[0.14em] text-hud-text">
          {body.name}
        </div>
        <div className="mt-0.5 font-mono text-[8px] tracking-[0.2em] text-hud-dim">
          {body.kind.toUpperCase()} · ID {body.id}
        </div>

        <div className="mt-3 space-y-2.5">
          <label className="block">
            <div className="mb-1 flex justify-between font-mono text-[8px] tracking-[0.16em] text-hud-dim">
              <span>MASS</span>
              <span className="text-hud-sky">{body.mass.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(massT * 1000)}
              onChange={(e) => {
                const t = Number(e.target.value) / 1000
                setMassT(t)
                useSandboxStore.getState().updateBody(bodyId, { mass: massFromSlider(t) })
              }}
              className="h-1 w-full cursor-pointer accent-hud-sky"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between font-mono text-[8px] tracking-[0.16em] text-hud-dim">
              <span>RADIUS</span>
              <span className="text-hud-sky">{body.radius.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(radT * 1000)}
              onChange={(e) => {
                const t = Number(e.target.value) / 1000
                setRadT(t)
                useSandboxStore
                  .getState()
                  .updateBody(bodyId, { radius: RADIUS_MIN + t * (RADIUS_MAX - RADIUS_MIN) })
              }}
              className="h-1 w-full cursor-pointer accent-hud-sky"
            />
          </label>

          <div>
            <div className="mb-1 font-mono text-[8px] tracking-[0.16em] text-hud-dim">TINT</div>
            <div className="flex flex-wrap gap-1.5">
              {['#6f9fd8', '#d9a75f', '#bfe0ff', '#9aa3ad', '#ffd873', '#ff8a4d', '#d6ecff', '#7CFC9A', '#ff6b9d', '#c084fc'].map((c) => (
                <button
                  key={c}
                  onClick={() => useSandboxStore.getState().updateBody(bodyId, { color: c })}
                  className="hud-btn h-5 w-5 cursor-pointer rounded-full border transition-transform hover:scale-110"
                  style={{
                    background: c,
                    borderColor: body.color === c ? '#58e6ff' : 'rgba(255,255,255,0.15)',
                    boxShadow: body.color === c ? `0 0 8px ${c}` : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1 font-mono text-[8px] tracking-[0.12em] text-hud-dim">
          <div className="rounded border border-white/10 bg-black/30 px-2 py-1.5">
            VEL <span className="text-hud-text">{speed.toFixed(2)} u/s</span>
          </div>
          <div className="rounded border border-white/10 bg-black/30 px-2 py-1.5">
            R <span className="text-hud-text">{dist.toFixed(0)} u</span>
          </div>
        </div>

        <div className="mt-3 flex gap-1.5">
          <button
            onClick={() => useSandboxStore.getState().requestFocus(bodyId)}
            className="hud-btn flex-1 cursor-pointer rounded-md border border-hud-sky/50 bg-hud-sky/10 px-2 py-1.5 font-mono text-[9px] font-bold tracking-[0.14em] text-hud-sky transition-colors hover:bg-hud-sky/20"
          >
            ⌖ FOCUS
          </button>
          <button
            onClick={() => useSandboxStore.getState().removeBody(bodyId)}
            className="hud-btn flex-1 cursor-pointer rounded-md border border-hud-danger/50 bg-hud-danger/10 px-2 py-1.5 font-mono text-[9px] font-bold tracking-[0.14em] text-hud-danger transition-colors hover:bg-hud-danger/20"
          >
            ✕ DELETE
          </button>
        </div>
      </Panel>
    </div>
  )
}
