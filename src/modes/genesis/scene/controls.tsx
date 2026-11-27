import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useSandboxStore, stepSimulation } from '../engine/useSandboxStore'
import { bodyPickRoots } from './GenesisBody'
import { useHandStore } from '../../../input/hand/useHandStore'
import { useModeStore } from '../../../state/useModeStore'
import type { CameraCommandBus } from '../../../input/CameraCommandBus'
import type { BodyKind } from '../engine/nbody'

const ORBITAL_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const _ray = new THREE.Raycaster()
const _ndc = new THREE.Vector2()
const _hit = new THREE.Vector3()

function pointerToPlane(
  e: PointerEvent,
  camera: THREE.Camera,
  el: HTMLElement
): THREE.Vector3 | null {
  const rect = el.getBoundingClientRect()
  _ndc.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  )
  _ray.setFromCamera(_ndc, camera)
  return _ray.ray.intersectPlane(ORBITAL_PLANE, _hit) ? _hit.clone() : null
}

/**
 * Click/drag spawning on the y=0 orbital plane. Registered in the CAPTURE
 * phase so it runs before OrbitControls' own pointerdown — disabling
 * controls.enabled synchronously prevents the camera from rotating while
 * the user is aiming a velocity vector.
 */
export function SpawnController() {
  const { camera, gl, controls } = useThree()
  const dragRef = useRef(false)

  useEffect(() => {
    const el = gl.domElement
    const ctl = controls as OrbitControlsImpl | null

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const kind = useSandboxStore.getState().armedKind
      if (!kind) return
      // A press that lands on an existing body is an INSPECT click, not a
      // spawn — otherwise the armed preset would swallow every selection.
      if (bodyPickRoots.size > 0) {
        const rect = el.getBoundingClientRect()
        _ndc.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        )
        _ray.setFromCamera(_ndc, camera)
        if (_ray.intersectObjects([...bodyPickRoots], true).length > 0) return
      }
      const p = pointerToPlane(e, camera, el)
      if (!p) return
      dragRef.current = true
      useSandboxStore.getState().beginSpawnDrag(kind as BodyKind, p)
      if (ctl) ctl.enabled = false
      el.setPointerCapture(e.pointerId)
      e.stopPropagation()
    }
    const onMove = (e: PointerEvent) => {
      const d = useSandboxStore.getState().spawnDrag
      if (!d) return
      const p = pointerToPlane(e, camera, el)
      if (p) useSandboxStore.getState().updateSpawnDrag(p)
    }
    const onUp = (e: PointerEvent) => {
      if (!dragRef.current) return
      dragRef.current = false
      useSandboxStore.getState().endSpawnDrag()
      if (ctl) ctl.enabled = true
      try {
        el.releasePointerCapture(e.pointerId)
      } catch {
        /* already released */
      }
    }
    const onCancel = () => {
      if (!dragRef.current) return
      dragRef.current = false
      useSandboxStore.getState().cancelSpawnDrag()
      if (ctl) ctl.enabled = true
    }
    const onMenu = (e: Event) => {
      if (useSandboxStore.getState().armedKind) e.preventDefault()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useSandboxStore.getState().armKind(null)
    }

    el.addEventListener('pointerdown', onDown, { capture: true })
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onCancel)
    el.addEventListener('contextmenu', onMenu)
    window.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('pointerdown', onDown, { capture: true })
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onCancel)
      el.removeEventListener('contextmenu', onMenu)
      window.removeEventListener('keydown', onKey)
    }
  }, [camera, gl, controls])

  // Re-enable controls if the component unmounts mid-drag.
  useEffect(() => {
    const ctl = controls as OrbitControlsImpl | null
    return () => {
      if (ctl) ctl.enabled = true
    }
  }, [controls])

  return null
}

/** Per-frame N-body integrator. */
export function SimDriver() {
  useFrame((_, dt) => {
    stepSimulation(dt)
  })
  return null
}

/**
 * Smooth camera fly-to for inspector FOCUS requests, plus hand-gesture
 * camera control (orbit / zoom / pinch) drained from the shared bus so
 * Mode 02 stays fully gesture-compatible.
 */
export function CameraDirector({ bus }: { bus: CameraCommandBus }) {
  const { camera, controls } = useThree()
  const ctl = controls as OrbitControlsImpl | null
  const animRef = useRef<{
    t: number
    fromT: THREE.Vector3
    toT: THREE.Vector3
    fromP: THREE.Vector3
    toP: THREE.Vector3
    active: boolean
  } | null>(null)

  // Focus requests → start a 0.8 s eased fly-to.
  useEffect(() => {
    const unsub = useSandboxStore.subscribe((s, prev) => {
      if (s.focusNonce === prev.focusNonce || !s.focusId || !ctl) return
      const body = s.bodies.find((b) => b.id === s.focusId)
      if (!body) return
      const target = ctl.target as THREE.Vector3
      const dist = Math.max(body.radius * 7, 8)
      const dir = camera.position.clone().sub(target)
      if (dir.lengthSq() < 1e-6) dir.set(0, 0.4, 1)
      dir.normalize()
      animRef.current = {
        t: 0,
        fromT: target.clone(),
        toT: body.pos.clone(),
        fromP: camera.position.clone(),
        toP: body.pos.clone().addScaledVector(dir, dist),
        active: true,
      }
    })
    return unsub
  }, [camera, ctl])

  // Any user grab cancels an in-flight focus animation.
  useEffect(() => {
    if (!ctl) return
    const onStart = () => {
      animRef.current = null
    }
    ctl.addEventListener('start', onStart)
    return () => ctl.removeEventListener('start', onStart)
  }, [ctl])

  useFrame((_, dt) => {
    const anim = animRef.current
    if (anim?.active && ctl) {
      anim.t = Math.min(1, anim.t + dt / 0.8)
      const e = anim.t * anim.t * (3 - 2 * anim.t) // smoothstep
      ctl.target.lerpVectors(anim.fromT, anim.toT, e)
      camera.position.lerpVectors(anim.fromP, anim.toP, e)
      ctl.update()
      if (anim.t >= 1) animRef.current = null
    }

    // Hand-gesture camera: orbit deltas + pinch/wheel zoom via the bus.
    const handsLive = useHandStore.getState().status === 'active'
    const frame = bus.drain()
    const events = bus.drainEvents()
    if (!handsLive) return

    for (const ev of events) {
      if (ev === 'deselect') useSandboxStore.getState().select(null)
      if (ev === 'exit') {
        // Fist-hold = universal "leave this view" gesture.
        useModeStore.getState().exitToLaunchpad()
      }
    }
    if (!ctl) return
    if (Math.abs(frame.orbitX) > 1e-5 || Math.abs(frame.orbitY) > 1e-5) {
      const orbit = ctl as unknown as {
        rotateLeft: (a: number) => void
        rotateUp: (a: number) => void
      }
      orbit.rotateLeft(-frame.orbitX * 0.035)
      orbit.rotateUp(frame.orbitY * 0.035)
    }
    const zoomIn = frame.zoom + (frame.pinch ? 0.6 : 0)
    if (Math.abs(zoomIn) > 1e-5) {
      const target = ctl.target as THREE.Vector3
      const off = camera.position.clone().sub(target)
      const dist = off.length()
      const min = ctl.minDistance
      const max = ctl.maxDistance
      const factor = Math.exp(-zoomIn * 0.02)
      const next = Math.min(max, Math.max(min, dist * factor))
      off.setLength(next)
      camera.position.copy(target).add(off)
    }
    if (frame.orbitX || frame.orbitY || zoomIn) ctl.update()
  })

  return null
}
