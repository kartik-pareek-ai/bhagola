import { create } from 'zustand'

export interface HudAction {
  label: string
  tone: 'cyan' | 'amber' | 'teal'
  onClick: () => void
}

interface HudActionState {
  actions: HudAction[]
  /** True while a Cesium surface globe owns the screen (drives legend swap). */
  surfaceActive: boolean
  setActions: (actions: HudAction[]) => void
  setSurfaceActive: (v: boolean) => void
}

// Lets the active mode publish its contextual actions (e.g. "EXPLORE SURFACE
// MAP", "SLICE INTERIOR") so they render inside the single unified HUD header
// instead of as floating second bars.
export const useHudActionStore = create<HudActionState>((set) => ({
  actions: [],
  surfaceActive: false,
  setActions: (actions) => set({ actions }),
  setSurfaceActive: (surfaceActive) => set({ surfaceActive }),
}))
