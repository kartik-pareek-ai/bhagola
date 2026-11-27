import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useSandboxStore } from '../engine/useSandboxStore'
import { computeAccelerations } from '../engine/nbody'

const TRAIL_MAX = 160

interface Trail {
  line: THREE.Line
  pos: Float32Array
  col: Float32Array
  head: number
  count: number
}

const tmpColor = new THREE.Color()

// Per-body fading trail ribbons — ring buffers written imperatively each
// frame; vertex colors darken toward the tail so additive blending fades
// the ribbon naturally without per-vertex alpha.
export function TrailSystem() {
  const groupRef = useRef<THREE.Group>(null)
  const trailsRef = useRef(new Map<number, Trail>())
  const trailsOn = useSandboxStore((s) => s.trails)
  const version = useSandboxStore((s) => s.version)

  useEffect(() => {
    const group = groupRef.current
    const map = trailsRef.current
    return () => {
      for (const t of map.values()) {
        t.line.geometry.dispose()
        ;(t.line.material as THREE.Material).dispose()
      }
      map.clear()
      if (group) group.clear()
    }
  }, [])

  useFrame(() => {
    const group = groupRef.current
    if (!group) return
    const bodies = useSandboxStore.getState().bodies
    const map = trailsRef.current

    // Sync trail objects to the live body set.
    for (const b of bodies) {
      if (map.has(b.id)) continue
      const pos = new Float32Array(TRAIL_MAX * 3)
      const col = new Float32Array(TRAIL_MAX * 3)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
      geo.setDrawRange(0, 0)
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const line = new THREE.Line(geo, mat)
      line.frustumCulled = false
      line.renderOrder = 4
      map.set(b.id, { line, pos, col, head: 0, count: 0 })
      group.add(line)
    }
    for (const [id, t] of map) {
      if (bodies.some((b) => b.id === id)) continue
      group.remove(t.line)
      t.line.geometry.dispose()
      ;(t.line.material as THREE.Material).dispose()
      map.delete(id)
    }

    group.visible = trailsOn
    if (!trailsOn) return

    for (const b of bodies) {
      const t = map.get(b.id)
      if (!t) continue
      // Ring push — one sample per rendered frame.
      const i = t.head
      t.pos[i * 3] = b.pos.x
      t.pos[i * 3 + 1] = b.pos.y
      t.pos[i * 3 + 2] = b.pos.z
      t.head = (t.head + 1) % TRAIL_MAX
      if (t.count < TRAIL_MAX) t.count++

      // Rewrite ordered oldest→newest with a head-bright gradient.
      tmpColor.set(b.color)
      const pa = t.line.geometry.getAttribute('position') as THREE.BufferAttribute
      const ca = t.line.geometry.getAttribute('color') as THREE.BufferAttribute
      for (let k = 0; k < t.count; k++) {
        const src = (t.head - t.count + k + TRAIL_MAX * 2) % TRAIL_MAX
        const f = t.count > 1 ? k / (t.count - 1) : 1
        const shade = 0.12 + 0.88 * f * f
        pa.setXYZ(k, t.pos[src * 3], t.pos[src * 3 + 1], t.pos[src * 3 + 2])
        ca.setXYZ(k, tmpColor.r * shade, tmpColor.g * shade, tmpColor.b * shade)
      }
      pa.needsUpdate = true
      ca.needsUpdate = true
      t.line.geometry.setDrawRange(0, t.count)
    }
  })

  // version referenced so structural changes re-run this component's frame
  // sync promptly (the map itself is imperative, this just keeps React honest).
  void version
  return <group ref={groupRef} />
}

// Live predicted-trajectory arc while aiming a spawn drag.
export function PredictedArc() {
  const obj = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const mat = new THREE.LineDashedMaterial({
      color: '#7fd4ff',
      dashSize: 1.6,
      gapSize: 1.1,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const line = new THREE.Line(geo, mat)
    line.frustumCulled = false
    line.renderOrder = 12
    line.visible = false
    return line
  }, [])

  useEffect(() => () => {
    obj.geometry.dispose()
    ;(obj.material as THREE.Material).dispose()
  }, [obj])

  useFrame(() => {
    const d = useSandboxStore.getState().spawnDrag
    const path = d?.path
    if (!path || path.length < 2) {
      obj.visible = false
      return
    }
    obj.geometry.setFromPoints(path)
    ;(obj as unknown as { computeLineDistances: () => void }).computeLineDistances()
    obj.visible = true
  })

  return <primitive object={obj} />
}

const _acc: THREE.Vector3[] = []

// Optional gravity-field arrows — one ArrowHelper per body, updated per frame.
export function ForceVectors() {
  const groupRef = useRef<THREE.Group>(null)
  const arrowsRef = useRef(new Map<number, THREE.ArrowHelper>())
  const vectorsOn = useSandboxStore((s) => s.vectors)
  const version = useSandboxStore((s) => s.version)

  useEffect(() => {
    const group = groupRef.current
    const map = arrowsRef.current
    return () => {
      for (const a of map.values()) a.dispose()
      map.clear()
      if (group) group.clear()
    }
  }, [])

  useFrame(() => {
    const group = groupRef.current
    if (!group) return
    const bodies = useSandboxStore.getState().bodies
    const map = arrowsRef.current

    for (const b of bodies) {
      if (map.has(b.id)) continue
      const arrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(),
        4,
        '#58e6ff',
        1.4,
        0.8
      )
      ;(arrow.line.material as THREE.LineBasicMaterial).transparent = true
      ;(arrow.line.material as THREE.LineBasicMaterial).opacity = 0.75
      ;(arrow.cone.material as THREE.MeshBasicMaterial).transparent = true
      ;(arrow.cone.material as THREE.MeshBasicMaterial).opacity = 0.75
      arrow.renderOrder = 6
      map.set(b.id, arrow)
      group.add(arrow)
    }
    for (const [id, a] of map) {
      if (bodies.some((b) => b.id === id)) continue
      group.remove(a)
      a.dispose()
      map.delete(id)
    }

    group.visible = vectorsOn && bodies.length > 0 && bodies.length <= 80
    if (!group.visible) return

    while (_acc.length < bodies.length) {
      _acc.push(new THREE.Vector3())
    }
    computeAccelerations(bodies, _acc.slice(0, bodies.length))

    for (let bi = 0; bi < bodies.length; bi++) {
      const b = bodies[bi]
      const a = _acc[bi]
      const arrow = map.get(b.id)
      if (!arrow || !a) continue
      const mag = a.length()
      if (mag < 1e-6) {
        arrow.visible = false
        continue
      }
      arrow.visible = true
      const len = Math.min(3 + mag * 0.55, 22)
      arrow.position.copy(b.pos)
      arrow.setDirection(a.clone().normalize())
      arrow.setLength(len, len * 0.35, len * 0.2)
    }
  })

  void version
  return <group ref={groupRef} />
}

// Expanding collision shockwaves — real-time fade (~0.9 s) regardless of
// sim speed so merges always read visually.
export function ShockwaveLayer() {
  const groupRef = useRef<THREE.Group>(null)
  const shockwaves = useSandboxStore((s) => s.shockwaves)
  const meshRefs = useRef(new Map<number, THREE.Mesh>())

  useFrame(() => {
    const group = groupRef.current
    if (!group) return
    const now = performance.now() / 1000
    for (const w of shockwaves) {
      let m = meshRefs.current.get(w.id)
      if (!m) {
        const geo = new THREE.RingGeometry(0.9, 1.0, 48)
        const mat = new THREE.MeshBasicMaterial({
          color: '#ffd9a0',
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        m = new THREE.Mesh(geo, mat)
        m.rotation.x = -Math.PI / 2
        m.renderOrder = 14
        meshRefs.current.set(w.id, m)
        group.add(m)
      }
      const age = now - w.bornAt
      const t = Math.min(1, age / 0.9)
      const scale = 2 + t * 26
      m.position.set(w.pos.x, w.pos.y + 0.4, w.pos.z)
      m.scale.setScalar(scale)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t)
      m.visible = t < 1
    }
  })

  // Prune meshes for expired shockwaves.
  useEffect(() => {
    const map = meshRefs.current
    const live = new Set(shockwaves.map((w) => w.id))
    for (const [id, m] of map) {
      if (!live.has(id)) {
        m.parent?.remove(m)
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
        map.delete(id)
      }
    }
  }, [shockwaves])

  return <group ref={groupRef} />
}
