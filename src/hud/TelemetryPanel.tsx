import { useTelemetryStore } from '../state/useTelemetryStore'
import { formatPressure, type LayerData } from '../modes/explore/interior/layerData'
import { MOONS } from '../data/moonData'
import { useNavigatorStore } from '../state/useNavigatorStore'
import { audioEngine } from '../audio/audioEngine'

const ELEMENT_LABELS: Record<string, string> = {
  Fe: 'Iron', Ni: 'Nickel', S: 'Sulfur', Si: 'Silicon', O: 'Oxygen',
  Mg: 'Magnesium', Al: 'Aluminium', H: 'Hydrogen', He: 'Helium',
  C: 'Carbon', N: 'Nitrogen', 'NH₃': 'Ammonia', 'CH₄': 'Methane',
  'H₂O': 'Water', Ca: 'Calcium', Na: 'Sodium', K: 'Potassium',
}

function parseElements(composition: string) {
  const out: { symbol: string; label: string; pct: number | null }[] = []
  const pctRe = /([A-Z][a-z]?|H₂O|NH₃|CH₄)\s*[~≈]?\s*(\d+(?:\.\d+)?)\s*%/g
  let m: RegExpExecArray | null
  while ((m = pctRe.exec(composition)) !== null) {
    out.push({ symbol: m[1], label: ELEMENT_LABELS[m[1]] ?? m[1], pct: parseFloat(m[2]) })
  }
  if (out.length === 0) {
    // No percentages — extract known element symbols in order of appearance.
    const symRe = /H₂O|NH₃|CH₄|[A-Z][a-z]?/g
    const seen = new Set<string>()
    while ((m = symRe.exec(composition)) !== null && out.length < 6) {
      const s = m[0]
      if (!seen.has(s) && ELEMENT_LABELS[s]) {
        seen.add(s)
        out.push({ symbol: s, label: ELEMENT_LABELS[s], pct: null })
      }
    }
  }
  return out.slice(0, 6)
}

function DepthBar({ body, activeId }: { body: NonNullable<ReturnType<typeof useTelemetryStore.getState>['body']>; activeId?: string }) {
  return (
    <div className="mt-2">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-hud-cyan/20">
        {body.layers.map((l: LayerData) => (
          <div
            key={l.id}
            className="h-full transition-all duration-500"
            style={{
              width: `${(l.outerFrac - l.innerFrac) * 100}%`,
              background: `linear-gradient(180deg, ${l.color}, ${l.emissive})`,
              opacity: activeId === l.id ? 1 : 0.45,
            }}
            title={l.name}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[8px] tracking-wider text-hud-dim">
        <span>CORE</span><span>SURFACE</span>
      </div>
    </div>
  )
}

export function TelemetryPanel() {
  const { body, layer } = useTelemetryStore()
  const requestFocus = useNavigatorStore((s) => s.requestFocus)

  if (!body) {
    return (
      <div className="hud-glass hud-corner hud-slide-in pointer-events-none absolute left-4 top-20 z-10 max-h-[calc(100vh-6rem)] w-64 overflow-y-auto rounded-md px-3.5 py-2.5">
        <div className="flex items-center gap-2 font-hud text-[10px] font-semibold tracking-[0.28em] text-hud-dim">
          <span className="hud-pulse-dot h-1 w-1 rounded-full bg-hud-dim text-hud-dim" />
          TELEMETRY
        </div>
        <div className="mt-1 font-mono text-[11px] text-hud-teal">AWAITING TARGET LOCK…</div>
      </div>
    )
  }

  const active = layer ?? body.layers[body.layers.length - 1]
  const elements = parseElements(active.composition)
  const earthRatio = body.radiusKm / 6371
  const moons = MOONS.filter((m) => m.parentId === body.id)

  return (
    <div className="hud-glass hud-corner hud-slide-in pointer-events-none absolute left-4 top-20 z-10 w-80 max-w-[85vw] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-lg px-4 py-3.5 shadow-hud">
      {/* Header */}
      <div className="mb-2.5 flex items-baseline justify-between border-b border-hud-sky/15 pb-2">
        <div>
          <div className="font-display text-base font-bold tracking-[0.14em] text-hud-sky">
            {body.name.toUpperCase()}
          </div>
          <div className="mt-0.5 font-mono text-[9px] tracking-wider text-hud-dim">
            R {body.radiusKm.toLocaleString()} KM · TARGET LOCK
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => audioEngine.replay()}
            className="pointer-events-auto flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-hud-teal/40 bg-hud-teal/10 text-hud-teal hover:bg-hud-teal/20"
            title="Replay Voice"
          >
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" />
            </svg>
          </button>
          <span className="hud-pulse-dot font-mono text-[8px] tracking-[0.2em] text-hud-sky">
            ● LIVE
          </span>
        </div>
      </div>

      {/* Size vs Earth */}
      <div className="mb-2.5 rounded-md border border-hud-sky/15 bg-black/30 px-2.5 py-1.5">
        <div className="flex items-baseline justify-between font-mono text-[8px] tracking-widest text-hud-dim">
          <span>SIZE VS EARTH</span>
          <span className="text-hud-text">{earthRatio >= 1 ? `${earthRatio.toFixed(1)}×` : `${(1 / earthRatio).toFixed(1)}× SMALLER`}</span>
        </div>
        <div className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-hud-dim/20">
          <div
            className="h-full rounded-full bg-gradient-to-r from-hud-sky/60 to-hud-cyan"
            style={{ width: `${Math.min(100, Math.max(2, earthRatio * 100))}%` }}
          />
          <div className="absolute inset-y-0 right-0 w-px bg-hud-amber/70" title="Earth = 1×" />
        </div>
      </div>

      {/* Vital stats */}
      <div className="mb-2.5 grid grid-cols-3 gap-1.5">
        {[
          ['SURF TEMP', `${body.surfaceTempK} K`],
          ['GRAVITY', `${body.surfaceGravity} m/s²`],
          ['AXIAL TILT', `${body.axialTiltDeg}°`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-md border border-hud-sky/15 bg-black/30 px-2 py-1.5 text-center backdrop-blur-sm">
            <div className="font-mono text-[8px] tracking-widest text-hud-dim">{k}</div>
            <div className="font-mono text-[11px] font-semibold text-hud-text">{v}</div>
          </div>
        ))}
      </div>

      <DepthBar body={body} activeId={active?.id} />

      {/* Active layer card */}
      <div className="mt-2 rounded-md border border-hud-sky/20 bg-black/40 p-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ background: active.color, boxShadow: `0 0 8px ${active.emissive}` }}
          />
          <span className="font-hud text-[12px] font-semibold tracking-[0.15em] text-hud-text">
            {active.name.toUpperCase()}
          </span>
          <span className="ml-auto font-mono text-[9px] text-hud-dim">
            {(active.innerFrac * 100).toFixed(0)}–{(active.outerFrac * 100).toFixed(0)}% R
          </span>
        </div>

        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[10px]">
          <span className="text-hud-dim">TEMP</span>
          <span className="text-right text-hud-text">{active.tempK[0].toLocaleString()}–{active.tempK[1].toLocaleString()} K</span>
          <span className="text-hud-dim">PRESSURE</span>
          <span className="text-right text-hud-text">{formatPressure(active.pressureGPa)}</span>
        </div>

        {/* Element badges: Fe · Iron 32.1% */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {elements.map((el, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 rounded-md border border-hud-teal/50 bg-gradient-to-b from-hud-teal/20 to-hud-teal/5 px-2 py-1 font-mono text-[9.5px] text-hud-teal shadow-[0_0_8px_rgba(25,211,197,0.15)]"
            >
              {el.symbol && (
                <span className="font-bold text-hud-cyan">{el.symbol}</span>
              )}
              <span className="tracking-wide text-hud-text/90">{el.label}</span>
              {el.pct !== null && (
                <span className="font-semibold text-hud-cyan">{el.pct}%</span>
              )}
            </span>
          ))}
        </div>

        <div className="mt-1.5 font-mono text-[9.5px] italic leading-snug text-hud-dim/90">
          {active.note}
        </div>
      </div>

      {/* All layers mini-list */}
      <div className="mt-2 space-y-0.5">
        {[...body.layers].reverse().map((l) => (
          <div
            key={l.id}
            className={`flex items-center gap-1.5 px-1 font-mono text-[9px] ${
              l.id === active.id ? 'text-hud-cyan' : 'text-hud-dim/70'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.color }} />
            <span className="tracking-wider">{l.name}</span>
          </div>
        ))}
      </div>

      {/* Moons roster — click to jump the camera straight to the moon */}
      {moons.length > 0 && (
        <div className="mt-2">
          <div className="mb-1 font-mono text-[8px] font-bold tracking-[0.28em] text-hud-dim">
            MOONS · {moons.length}
          </div>
          <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
            {moons.map((m) => (
              <button
                key={m.id}
                onClick={() => requestFocus(m.id)}
                className="pointer-events-auto cursor-pointer rounded border border-hud-sky/25 bg-black/30 px-2 py-0.5 font-mono text-[9px] tracking-wide text-hud-text/80 hover:border-hud-sky/60 hover:text-hud-sky"
                title={`Jump to ${m.name}`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2.5 border-t border-hud-solar/25 pt-2">
        <div className="font-mono text-[9px] font-semibold tracking-[0.18em] text-hud-solar">
          ▸ EXPLORE SURFACE — DIVE PAST SURFACE
        </div>
      </div>
    </div>
  )
}
