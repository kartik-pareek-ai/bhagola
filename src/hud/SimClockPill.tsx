import { useEffect, useState } from 'react'
import { SIM_RATES, simDateString, simTimeString, useSimClock } from '../state/useSimClock'

const RATE_LABELS = ['1×', '1K×', '50K×', '500K×']

// NASA-Eyes style mission clock — polls the frame-rate sim store on a slow
// interval so only this pill re-renders (~4 Hz), never the whole HUD.
export function SimClockPill() {
  const { rateIdx, playing, toggle, setRateIdx, reset } = useSimClock()
  const [date, setDate] = useState(simDateString())
  const [time, setTime] = useState(simTimeString())

  useEffect(() => {
    const id = setInterval(() => {
      setDate(simDateString())
      setTime(simTimeString())
    }, 250)
    return () => clearInterval(id)
  }, [])

  const chip = (active: boolean) =>
    `hud-btn hud-glass pointer-events-auto flex h-8 cursor-pointer items-center justify-center rounded-md border px-2.5 font-mono text-[10px] font-bold tracking-wider ${
      active
        ? 'border-hud-sky bg-hud-sky/20 text-hud-sky shadow-[0_0_12px_rgba(56,189,248,0.35)]'
        : 'border-hud-sky/25 bg-black/30 text-hud-dim hover:border-hud-sky/50 hover:text-hud-sky'
    }`

  return (
    <div className="hud-glass hud-corner pointer-events-auto absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-hud-sky/20 bg-[#040c14]/70 px-3 py-1.5 backdrop-blur-[14px]">
      <button
        onClick={toggle}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hud-teal/50 bg-hud-teal/10 text-hud-teal hover:bg-hud-teal/20"
        title={playing ? 'Pause Simulation' : 'Resume Simulation'}
      >
        {playing ? (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
        )}
      </button>
      <div className="flex flex-col leading-none">
        <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-hud-text">{date}</span>
        <span className="mt-0.5 font-mono text-[8.5px] tracking-[0.18em] text-hud-dim">{time}</span>
      </div>
      <div className="mx-1 h-6 w-px bg-hud-sky/20" />
      {SIM_RATES.map((r, i) => (
        <button key={r} onClick={() => setRateIdx(i)} className={chip(rateIdx === i)} title={`${r.toLocaleString()}×`}>
          {RATE_LABELS[i]}
        </button>
      ))}
      <button onClick={reset} className={chip(false)} title="Reset to present">
        NOW
      </button>
    </div>
  )
}
