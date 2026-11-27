import { useModeStore, type AppMode } from '../state/useModeStore'
import { LaunchpadScene } from './LaunchpadScene'

interface ModeCard {
  id: AppMode
  index: string
  title: string
  desc: string
  badge: string
  badgeClass: string
  ring: string
  locked?: boolean
}

const MODES: ModeCard[] = [
  {
    id: 'explore',
    index: '01',
    title: 'EXPLORE REALITY',
    desc: 'Live NASA solar system & 22-body 3D surface explorer',
    badge: 'LIVE',
    badgeClass: 'border-hud-sky/50 bg-hud-sky/10 text-hud-sky',
    ring: 'hover:border-hud-sky/60 data-[sel=true]:border-hud-sky data-[sel=true]:shadow-[0_0_28px_rgba(56,189,248,0.25)]',
  },
  {
    id: 'genesis',
    index: '02',
    title: 'GENESIS SANDBOX',
    desc: 'N-Body gravity & custom universe simulator',
    badge: 'IN DEVELOPMENT',
    badgeClass: 'border-hud-amber/50 bg-hud-amber/10 text-hud-amber',
    ring: 'hover:border-hud-amber/60 data-[sel=true]:border-hud-amber data-[sel=true]:shadow-[0_0_28px_rgba(255,179,71,0.25)]',
    locked: true,
  },
]

// Staggered cinematic entrance — delays pair with the 3D scene's own intro.
const rise = (delay: number): React.CSSProperties => ({
  animation: `lp-rise 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s both`,
})

export function Launchpad() {
  const pendingMode = useModeStore((s) => s.pendingMode)
  const selectMode = useModeStore((s) => s.selectMode)
  const launch = useModeStore((s) => s.launch)

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] overflow-hidden bg-[#03060c] font-hud text-hud-text">
      {/* Live 3D space hero backdrop */}
      <LaunchpadScene />
      {/* Readability vignette — keeps UI crisp over the scene */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,12,0.55)_100%)]" />

      {/* Mission content */}
      <div className="relative z-10 flex h-full flex-col items-center justify-center gap-7 px-6 py-10">
        {/* Emblem + brand */}
        <div className="text-center" style={rise(0.45)}>
          <svg
            viewBox="0 0 32 32"
            className="mx-auto h-11 w-11 text-hud-sky drop-shadow-[0_0_12px_rgba(56,189,248,0.8)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          >
            <circle cx="16" cy="16" r="5.5" />
            <ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(-24 16 16)" opacity="0.7" />
            <circle cx="24.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
          </svg>
          <h1 className="mt-4 font-display text-4xl font-black tracking-[0.3em] text-hud-sky drop-shadow-[0_0_18px_rgba(56,189,248,0.55)] sm:text-5xl">
            BHA<span className="text-hud-amber drop-shadow-[0_0_18px_rgba(255,179,71,0.5)]">GOLA</span>
          </h1>
          <p className="mt-3 font-mono text-[10px] font-medium tracking-[0.42em] text-hud-dim">
            3D CELESTIAL OBSERVATORY &amp; PHYSICS SANDBOX
          </p>
        </div>

        {/* Mode selection cards */}
        <div className="flex flex-col items-stretch justify-center gap-4 sm:flex-row" style={rise(0.9)}>
          {MODES.map((m) => {
            const sel = pendingMode === m.id
            return (
              <button
                key={m.id}
                data-sel={sel}
                disabled={m.locked}
                onClick={() => !m.locked && selectMode(m.id)}
                className={`hud-glass hud-corner hud-btn pointer-events-auto w-64 rounded-xl border p-5 text-left transition-all duration-150 ${
                  m.locked
                    ? 'cursor-not-allowed border-white/10 opacity-50'
                    : `cursor-pointer ${m.ring} ${sel ? 'bg-white/[0.06]' : 'border-white/10'}`
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] tracking-[0.3em] text-hud-dim">
                    MODE {m.index}
                  </span>
                  <span
                    className={`rounded-sm border px-1.5 py-px font-mono text-[8px] font-bold tracking-[0.14em] ${m.badgeClass}`}
                  >
                    {m.badge}
                  </span>
                </div>
                <div className="mt-3 font-display text-sm font-bold tracking-[0.16em] text-hud-text">
                  {m.title}
                </div>
                <div className="mt-1.5 text-[11px] font-medium leading-snug tracking-[0.06em] text-hud-dim">
                  {m.desc}
                </div>
                <div
                  className={`mt-4 font-mono text-[9px] tracking-[0.2em] ${
                    sel ? 'text-hud-sky' : 'text-hud-dim/50'
                  }`}
                >
                  {m.locked ? '🔒 UNDER DEVELOPMENT' : sel ? '▸ SELECTED' : '○ TAP TO SELECT'}
                </div>
              </button>
            )
          })}
        </div>

        {/* Hexagonal START badge — locked until a mode is chosen */}
        <div style={rise(1.2)}>
          <button
            onClick={launch}
            disabled={!pendingMode}
            className={`lp-hex hud-btn pointer-events-auto flex h-[3.4rem] w-[13.5rem] cursor-pointer items-center justify-center border font-hud text-[12px] font-bold tracking-[0.24em] transition-all duration-200 ${
              pendingMode
                ? 'border-hud-sky/80 bg-gradient-to-b from-hud-sky/30 to-hud-sky/10 text-hud-sky hover:from-hud-sky/45 hover:to-hud-sky/20 hover:shadow-[0_0_30px_rgba(56,189,248,0.55)]'
                : 'cursor-not-allowed border-white/10 bg-white/[0.03] text-hud-dim/50'
            }`}
            style={pendingMode ? { filter: 'drop-shadow(0 0 14px rgba(56,189,248,0.35))' } : undefined}
          >
            {pendingMode ? '▶ START' : 'SELECT MODE'}
          </button>
        </div>
      </div>

      {/* Developer credit */}
      <div
        className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 font-mono text-[9px] tracking-[0.4em] text-hud-dim/60"
        style={rise(1.4)}
      >
        ENGINEERED BY KARTIK PAREEK
      </div>
    </div>
  )
}
