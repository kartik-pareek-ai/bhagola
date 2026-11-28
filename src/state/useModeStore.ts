import { create } from 'zustand'

export type AppMode = 'explore'
export type LaunchPhase = 'launchpad' | 'preloading' | 'active'

// QA/automation bypass: ?surface=<body> and ?autostart=1 skip the
// launchpad and preloader entirely so headless checks land directly in-app.
export function bypassesLaunchpad(): boolean {
  if (typeof window === 'undefined') return false
  const p = new URLSearchParams(window.location.search)
  return p.has('surface') || p.get('autostart') === '1'
}

interface ModeState {
  phase: LaunchPhase
  mode: AppMode
  pendingMode: AppMode | null
  dprMax: number
  selectMode: (mode: AppMode) => void
  launch: () => void
  enterApp: () => void
  exitToLaunchpad: () => void
  setDprMax: (dpr: number) => void
}

export const useModeStore = create<ModeState>((set, get) => ({
  phase: bypassesLaunchpad() ? 'active' : 'launchpad',
  mode: 'explore',
  pendingMode: null,
  dprMax: 1.75,
  selectMode: (mode) => set({ pendingMode: mode }),
  launch: () => {
    const { pendingMode } = get()
    set({
      mode: pendingMode ?? 'explore',
      pendingMode: null,
      phase: 'preloading',
    })
  },
  enterApp: () => set({ phase: 'active' }),
  exitToLaunchpad: () => set({ phase: 'launchpad', pendingMode: null }),
  setDprMax: (dpr) => set({ dprMax: dpr }),
}))
