import { bodyRegistry } from './bodyRegistry'
import { getBodyInterior } from '../interior/layerData'
import { getMoonInterior } from '../../../data/moonData'

// Unified telemetry lookup: registry-carried telemetry first (covers moons
// registered by Moon.tsx), then the planetary interior models.
export function telemetryFor(id: string) {
  return (
    bodyRegistry.get(id)?.telemetry ??
    getBodyInterior(id) ??
    getMoonInterior(id) ??
    null
  )
}
