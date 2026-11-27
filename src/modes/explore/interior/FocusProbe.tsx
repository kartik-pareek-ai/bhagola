import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { CameraDirective } from '../../../input/CameraRig'
import { bodyRegistry } from '../scene/bodyRegistry'
import { telemetryFor } from '../scene/bodyTelemetry'
import { useTelemetryStore } from '../../../state/useTelemetryStore'

const APPROACH_RADIUS_FRAC = 2.6

interface Props {
  directiveRef: MutableRefObject<CameraDirective | null>
  focusedId: MutableRefObject<string | null>
  diveQueued: MutableRefObject<boolean>
}

const raycaster = new THREE.Raycaster()

// Tracks the focused body: keeps the camera directive glued to its live world
// position (planets orbit, moons orbit their parents), handles the dive
// gesture raycast, and publishes telemetry to the HUD store.
export function FocusProbe({ directiveRef, focusedId, diveQueued }: Props) {
  const { camera } = useThree()
  const setFocus = useTelemetryStore((s) => s.setFocus)
  const clearTelemetry = useTelemetryStore((s) => s.clear)

  useFrame(() => {
    // --- Dive gesture: raycast through screen center, focus nearest body ---
    if (diveQueued.current) {
      diveQueued.current = false
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera)
      raycaster.far = 4000
      let best: { id: string; dist: number; worldPos: THREE.Vector3 } | null = null
      for (const body of bodyRegistry.values()) {
        const hits = raycaster.intersectObject(body.object, false)
        if (hits.length > 0 && (!best || hits[0].distance < best.dist)) {
          best = { id: body.id, dist: hits[0].distance, worldPos: body.worldPos.clone() }
        }
      }
      if (best) {
        focusedId.current = best.id
        directiveRef.current = {
          target: best.worldPos,
          radius: (bodyRegistry.get(best.id)?.radiusUnits ?? 1) * APPROACH_RADIUS_FRAC,
          arrived: false,
        }
        const tel = telemetryFor(best.id)
        if (tel) setFocus(tel, false)
      }
    }

    const fid = focusedId.current
    if (!fid) {
      clearTelemetry()
      return
    }

    const body = bodyRegistry.get(fid)
    if (!body) return

    body.object.getWorldPosition(body.worldPos)

    // Keep directive tracking the (moving) body
    if (directiveRef.current) {
      directiveRef.current.target.copy(body.worldPos)
    }

    // Refresh telemetry once per focus (cheap guard via store body id)
    const tel = telemetryFor(fid)
    if (tel) {
      const cur = useTelemetryStore.getState().body
      if (cur?.id !== tel.id) setFocus(tel, false)
    }
  })

  return null
}
