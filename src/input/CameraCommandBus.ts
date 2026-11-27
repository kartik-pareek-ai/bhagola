export type InputSource = 'hand' | 'mouse' | 'none'

export interface CameraFrame {
  orbitX: number
  orbitY: number
  zoom: number
  dive: boolean
  inspect: boolean
  /** Thumb+index pinch held — surface view uses it as smooth zoom-in. */
  pinch: boolean
  source: InputSource
}

export type GestureEvent =
  | 'pinch-start'
  | 'swipe-left'
  | 'swipe-right'
  | 'deselect'
  | 'explore'
  | 'exit'

interface PendingCommands {
  orbitX: number
  orbitY: number
  zoom: number
  dive: boolean
  inspect: boolean
  pinch: boolean
  source: InputSource
}

export interface CameraCommandBus {
  push: (partial: Partial<Omit<PendingCommands, 'source'>> & { source?: InputSource }) => void
  drain: () => CameraFrame
  /** Latest aim pointer in screen-normalized coords (0-1, y down). Not drained. */
  pointer: { x: number; y: number } | null
  /** Queue discrete gesture events for the mode layer to consume once. */
  emit: (event: GestureEvent) => void
  drainEvents: () => GestureEvent[]
}

export function createCameraCommandBus(): CameraCommandBus {
  let pending: PendingCommands = {
    orbitX: 0,
    orbitY: 0,
    zoom: 0,
    dive: false,
    inspect: false,
    pinch: false,
    source: 'none',
  }
  const events: GestureEvent[] = []
  const bus: CameraCommandBus = {
    pointer: null,
    push(partial) {
      pending = {
        orbitX: pending.orbitX + (partial.orbitX ?? 0),
        orbitY: pending.orbitY + (partial.orbitY ?? 0),
        zoom: pending.zoom + (partial.zoom ?? 0),
        dive: pending.dive || (partial.dive ?? false),
        inspect: pending.inspect || (partial.inspect ?? false),
        pinch: pending.pinch || (partial.pinch ?? false),
        source: partial.source ?? pending.source,
      }
    },
    drain() {
      const frame: CameraFrame = { ...pending }
      pending = {
        orbitX: 0,
        orbitY: 0,
        zoom: 0,
        dive: false,
        inspect: false,
        pinch: false,
        source: 'none',
      }
      return frame
    },
    emit(event) {
      events.push(event)
    },
    drainEvents() {
      return events.splice(0, events.length)
    },
  }
  return bus
}
