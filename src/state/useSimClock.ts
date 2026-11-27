import { create } from 'zustand'
import { orbitPeriodSeconds } from '../data/planetData'

export const SIM_RATES = [1, 1000, 50_000, 500_000] as const

// Calibrated so Earth's compressed orbit (~360 s) maps to one year: at 1× the
// mission clock advances ~1.015 days per real second.
export const SIM_DAYS_PER_SEC = 365.25 / orbitPeriodSeconds(365.25)

// High-frequency clock state lives outside React — the HUD pill polls it on a
// slow interval so the store never re-renders at frame rate.
export const simClock = { days: 0 }

interface SimClockState {
  rateIdx: number
  rate: number
  playing: boolean
  epochMs: number
  cycleRate: (dir: 1 | -1) => void
  setRateIdx: (i: number) => void
  toggle: () => void
  reset: () => void
}

export const useSimClock = create<SimClockState>((set, get) => ({
  rateIdx: 0,
  rate: SIM_RATES[0],
  playing: true,
  epochMs: Date.now(),
  cycleRate: (dir) => {
    const i = (get().rateIdx + dir + SIM_RATES.length) % SIM_RATES.length
    set({ rateIdx: i, rate: SIM_RATES[i] })
  },
  setRateIdx: (i) => {
    const idx = ((i % SIM_RATES.length) + SIM_RATES.length) % SIM_RATES.length
    set({ rateIdx: idx, rate: SIM_RATES[idx] })
  },
  toggle: () => set((s) => ({ playing: !s.playing })),
  reset: () => {
    simClock.days = 0
    set({ epochMs: Date.now(), playing: true })
  },
}))

export function simDateString(): string {
  const s = useSimClock.getState()
  const d = new Date(s.epochMs + simClock.days * 86_400_000)
  return d.toISOString().slice(0, 10)
}

export function simTimeString(): string {
  const s = useSimClock.getState()
  const d = new Date(s.epochMs + simClock.days * 86_400_000)
  return d.toISOString().slice(11, 19) + ' UTC'
}
