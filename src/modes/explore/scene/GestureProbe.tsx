import { useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import type { CameraCommandBus } from '../../../input/CameraCommandBus'
import { bodyRegistry } from './bodyRegistry'
import { telemetryFor } from './bodyTelemetry'

const tmp = new THREE.Vector3()
const tmpHit = new THREE.Vector3()
const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()

interface Props {
  bus: CameraCommandBus
  onSelect: (id: string) => void
  onCycle: (dir: -1 | 1) => void
  onDeselect: () => void
  onExplore?: (hoveredId: string | null) => void
}

function bodyDisplayName(id: string): string {
  const body = bodyRegistry.get(id)
  return body?.planet?.name ?? telemetryFor(id)?.name ?? id.toUpperCase()
}

// Aims the hand/mouse pointer at scene bodies: raycasts each frame, shows a
// target ring + name tag on hover, and turns discrete gesture events (pinch
// select, swipe cycle, open-palm deselect) into mode actions.
export function GestureProbe({ bus, onSelect, onCycle, onDeselect, onExplore }: Props) {
  const { camera } = useThree()
  const hoveredRef = useRef<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const labelRef = useRef<THREE.Group>(null)

  useFrame(() => {
    // --- Discrete gesture events -------------------------------------------
    for (const ev of bus.drainEvents()) {
      if (ev === 'pinch-start' && hoveredRef.current) {
        onSelect(hoveredRef.current)
      } else if (ev === 'swipe-left') {
        onCycle(-1)
      } else if (ev === 'swipe-right') {
        onCycle(1)
      } else if (ev === 'deselect') {
        onDeselect()
      } else if (ev === 'explore') {
        onExplore?.(hoveredRef.current)
      }
    }

    // --- Hover raycast -------------------------------------------------------
    const p = bus.pointer
    let hitId: string | null = null
    if (p) {
      ndc.set(p.x * 2 - 1, 1 - p.y * 2)
      raycaster.setFromCamera(ndc, camera)
      raycaster.far = 4000
      let bestDist = Infinity
      for (const body of bodyRegistry.values()) {
        const hits = raycaster.intersectObject(body.object, false)
        if (hits.length > 0 && hits[0].distance < bestDist) {
          bestDist = hits[0].distance
          hitId = body.id
        }
      }
    }
    if (hitId !== hoveredRef.current) {
      hoveredRef.current = hitId
      setHoverId(hitId)
    }

    // --- Target ring + label follow the hovered body -------------------------
    const ring = ringRef.current
    const label = labelRef.current
    const hovId = hoveredRef.current
    if (hovId && (ring || label)) {
      const body = bodyRegistry.get(hovId)
      if (body) {
        body.object.getWorldPosition(tmp)
        if (ring) {
          ring.visible = true
          ring.position.copy(tmp)
          ring.quaternion.copy(camera.quaternion)
          ring.scale.setScalar(body.radiusUnits * 1.22)
          if (ringMatRef.current) ringMatRef.current.opacity = 0.8
        }
        if (label) {
          label.visible = true
          label.position.copy(tmp).add(tmpHit.set(0, body.radiusUnits * 1.55, 0))
          label.quaternion.copy(camera.quaternion)
        }
      }
    } else {
      if (ring) ring.visible = false
      if (label) label.visible = false
    }
  })

  return (
    <>
      <mesh ref={ringRef} visible={false} renderOrder={25} frustumCulled={false}>
        <ringGeometry args={[0.9, 1, 64]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color="#46e0ff"
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {hoverId && (
        <group ref={labelRef} visible={false}>
          <Html center distanceFactor={8} style={{ pointerEvents: 'none' }} zIndexRange={[5, 0]}>
            <div className="hud-layer-label whitespace-nowrap" style={{ color: '#46e0ff', borderColor: '#46e0ff' }}>
              ◎ {bodyDisplayName(hoverId)}
            </div>
          </Html>
        </group>
      )}
    </>
  )
}
