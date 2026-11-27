import { create } from 'zustand'
import type { BodyInterior, LayerData } from '../modes/explore/interior/layerData'

interface TelemetryState {
  body: BodyInterior | null
  layer: LayerData | null
  depthFrac: number
  diving: boolean
  setFocus: (body: BodyInterior | null, diving: boolean) => void
  setLayer: (layer: LayerData | null, depthFrac: number) => void
  clear: () => void
}

export const useTelemetryStore = create<TelemetryState>((set) => ({
  body: null,
  layer: null,
  depthFrac: 1,
  diving: false,
  setFocus: (body, diving) => set({ body, diving, layer: null, depthFrac: 1 }),
  setLayer: (layer, depthFrac) => set({ layer, depthFrac }),
  clear: () => set({ body: null, layer: null, depthFrac: 1, diving: false }),
}))
