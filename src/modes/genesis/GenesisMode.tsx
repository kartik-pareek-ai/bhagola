import { useModeStore } from '../../state/useModeStore'
import type { CameraCommandBus } from '../../input/CameraCommandBus'
import { LaunchpadScene } from '../../hud/LaunchpadScene'

const MODULES = [
  'N-BODY GRAVITY SOLVER',
  'CUSTOM CELESTIAL SPAWNER',
  'ORBITAL & COLLISION TELEMETRY',
]

export function GenesisMode({ bus: _bus }: { bus: CameraCommandBus }) {
  const exitToLaunchpad = useModeStore((s) => s.exitToLaunchpad)

  return (
    <div className="fixed inset-0 z-20 h-[100dvh] overflow-hidden bg-[#03060c] font-hud text-hud-text">
      {/* Live deep-space tour backdrop — same cinematic scene as the launchpad */}
      <LaunchpadScene />

      {/* Animated gravity-well / orbital vector field overlay */}
      <svg
        viewBox="0 0 800 800"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[130vmin] w-[130vmin] -translate-x-1/2 -translate-y-1/2 animate-[spin_90s_linear_infinite] text-hud-sky/10"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.7"
      >
        <circle cx="400" cy="400" r="60" opacity="0.5" />
        <circle cx="400" cy="400" r="140" opacity="0.35" />
        <circle cx="400" cy="400" r="230" opacity="0.22" />
        <circle cx="400" cy="400" r="330" opacity="0.14" />
        <ellipse cx="400" cy="400" rx="370" ry="120" opacity="0.18" transform="rotate(-18 400 400)" />
        <ellipse cx="400" cy="400" rx="370" ry="120" opacity="0.12" transform="rotate(24 400 400)" />
        <circle cx="400" cy="70" r="4" fill="currentColor" stroke="none" opacity="0.8" />
        <circle cx="730" cy="330" r="3" fill="currentColor" stroke="none" opacity="0.6" />
        <circle cx="180" cy="560" r="2.5" fill="currentColor" stroke="none" opacity="0.5" />
      </svg>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(3,7,13,0.35)_0%,rgba(3,7,13,0.82)_100%)]" />

      {/* Mission panel */}
      <div className="relative z-10 flex h-full items-center justify-center px-6">
        <div className="hud-glass hud-corner hud-slide-in w-full max-w-2xl rounded-2xl p-8 text-center sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-hud-amber/50 bg-hud-amber/10 px-4 py-1.5 font-mono text-[10px] font-bold tracking-[0.24em] text-hud-amber shadow-[0_0_16px_rgba(255,179,71,0.25)]">
            <span className="hud-pulse-dot h-1.5 w-1.5 rounded-full bg-hud-amber" />
            STATUS · IN ACTIVE DEVELOPMENT — V2.0 PHASE
          </span>

          <h1 className="mt-6 font-display text-3xl font-black tracking-[0.18em] text-hud-sky drop-shadow-[0_0_18px_rgba(56,189,248,0.45)] sm:text-4xl">
            GENESIS PHYSICS SANDBOX
          </h1>

          <p className="mx-auto mt-5 max-w-lg text-[13px] font-medium leading-relaxed tracking-[0.08em] text-hud-dim">
            The N-Body Gravitational Physics Engine, custom star/planet/black-hole
            spawner, and orbital collision simulator are currently in the active
            working phase. Mission systems are being engineered for the v2.0
            sandbox release.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            {MODULES.map((m) => (
              <span
                key={m}
                className="rounded-full border border-hud-sky/30 bg-hud-sky/5 px-3.5 py-1.5 font-mono text-[9px] font-semibold tracking-[0.18em] text-hud-sky/80"
              >
                {m}
              </span>
            ))}
          </div>

          <button
            onClick={exitToLaunchpad}
            className="lp-hex hud-btn pointer-events-auto mt-9 inline-flex h-12 w-64 cursor-pointer items-center justify-center border border-hud-sky/70 bg-gradient-to-b from-hud-sky/25 to-hud-sky/10 font-hud text-[11px] font-bold tracking-[0.2em] text-hud-sky transition-all duration-200 hover:from-hud-sky/40 hover:to-hud-sky/20 hover:shadow-[0_0_24px_rgba(56,189,248,0.45)]"
            style={{ filter: 'drop-shadow(0 0 12px rgba(56,189,248,0.3))' }}
          >
            ← BACK TO LAUNCHPAD
          </button>
        </div>
      </div>
    </div>
  )
}
