import { create } from 'zustand'

// HUD → scene bridge: the navigator dropdown and the R hotkey post requests
// here; ExploreMode subscribes and flies the camera / resets the view.
interface NavigatorState {
  focusId: string | null
  focusNonce: number
  resetNonce: number
  requestFocus: (id: string) => void
  requestReset: () => void
}

export const useNavigatorStore = create<NavigatorState>((set) => ({
  focusId: null,
  focusNonce: 0,
  resetNonce: 0,
  requestFocus: (id) => set((s) => ({ focusId: id, focusNonce: s.focusNonce + 1 })),
  requestReset: () => set((s) => ({ resetNonce: s.resetNonce + 1 })),
}))
