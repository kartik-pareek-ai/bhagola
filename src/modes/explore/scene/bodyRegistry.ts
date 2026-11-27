import type * as THREE from 'three'
import type { PlanetData } from '../../../data/planetData'
import type { BodyInterior } from '../interior/layerData'

export interface RegisteredBody {
  id: string
  object: THREE.Object3D
  radiusUnits: number
  planet?: PlanetData
  telemetry?: BodyInterior
  materials: THREE.Material[]
  worldPos: THREE.Vector3
}

const registry = new Map<string, RegisteredBody>()

export const bodyRegistry = {
  register(body: RegisteredBody) {
    registry.set(body.id, body)
  },
  unregister(id: string) {
    registry.delete(id)
  },
  get(id: string) {
    return registry.get(id)
  },
  values(): RegisteredBody[] {
    return [...registry.values()]
  },
}
