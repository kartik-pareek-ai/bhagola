import { create } from 'zustand'

interface ViewState {
  orbitLines: boolean
  labels: boolean
  kuiperBelt: boolean
  toggle: (key: 'orbitLines' | 'labels' | 'kuiperBelt') => void
}

export const useViewStore = create<ViewState>((set) => ({
  orbitLines: true,
  labels: true,
  kuiperBelt: true,
  toggle: (key) => set((s) => ({ [key]: !s[key] })),
}))
