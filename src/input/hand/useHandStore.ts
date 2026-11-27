import { create } from 'zustand'
import type { GestureMode, Landmark } from './gestureInterpreter'

export type HandTrackingStatus =
  | 'disabled'
  | 'requesting'
  | 'loading-model'
  | 'active'
  | 'denied'
  | 'error'

interface HandState {
  status: HandTrackingStatus
  mode: GestureMode
  landmarks: Landmark[][] | null
  pinchHeldMs: number
  /** 0→1 fist-hold progress toward the surface-view exit gesture. */
  exitProgress: number
  error: string | null
  previewStream: MediaStream | null
  setStatus: (status: HandTrackingStatus) => void
  setFrame: (mode: GestureMode, landmarks: Landmark[][] | null, pinchHeldMs: number, exitProgress?: number) => void
  setError: (error: string | null) => void
  setPreviewStream: (stream: MediaStream | null) => void
}

export const useHandStore = create<HandState>((set) => ({
  status: 'disabled',
  mode: 'idle',
  landmarks: null,
  pinchHeldMs: 0,
  exitProgress: 0,
  error: null,
  previewStream: null,
  setStatus: (status) => set({ status }),
  setFrame: (mode, landmarks, pinchHeldMs, exitProgress = 0) =>
    set({ mode, landmarks, pinchHeldMs, exitProgress }),
  setError: (error) => set({ error }),
  setPreviewStream: (previewStream) => set({ previewStream }),
}))
