import { useEffect, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { CameraCommandBus } from './CameraCommandBus'

const ROT_PER_PX = 0.004
const ZOOM_GAIN = 0.03
const DAMP_RATE = 6
const MIN_RADIUS = 0.05
const MAX_RADIUS = 500
const PHI_MIN = 0.06
const PHI_MAX = Math.PI - 0.06
const TRANSITION_RATE = 2.2
const TRANSITION_EPS = 0.03

export interface CameraDirective {
  target: THREE.Vector3
  radius: number
  arrived: boolean
}

export interface CameraState {
  position: THREE.Vector3
  radius: number
  theta: number
  phi: number
}

interface RigState {
  theta: number
  phi: number
  radius: number
  velTheta: number
  velPhi: number
  velZoom: number
}

export function CameraRig({
  bus,
  target = [0, 0, 0],
  directiveRef,
  stateRef,
  minRadiusRef,
  onDive,
}: {
  bus: CameraCommandBus
  target?: [number, number, number]
  directiveRef?: MutableRefObject<CameraDirective | null>
  stateRef?: MutableRefObject<CameraState>
  /** Dynamic zoom floor (scene units) — keeps orbits outside the focused body. */
  minRadiusRef?: MutableRefObject<number>
  onDive?: () => void
}) {
  const { camera, gl } = useThree()
  const state = useRef<RigState>({
    theta: 0.8,
    phi: 1.05,
    radius: 34,
    velTheta: 0,
    velPhi: 0,
    velZoom: 0,
  })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchDist = useRef(0)
  const targetVec = useRef(new THREE.Vector3(...target))
  const tmpVec = useRef(new THREE.Vector3())

  useEffect(() => {
    const el = gl.domElement
    el.style.touchAction = 'none'

    const onPointerDown = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()]
        pinchDist.current = Math.hypot(a.x - b.x, a.y - b.y)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const prev = pointers.current.get(e.pointerId)
      if (!prev) return
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      // Aim pointer in screen-normalized coords for hover/reticle
      bus.pointer = {
        x: e.clientX / window.innerWidth,
        y: e.clientY / window.innerHeight,
      }

      if (pointers.current.size === 1) {
        bus.push({
          orbitX: e.clientX - prev.x,
          orbitY: e.clientY - prev.y,
          source: 'mouse',
        })
      } else if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinchDist.current > 0) {
          bus.push({ zoom: (d - pinchDist.current) * 0.01, source: 'mouse' })
        }
        pinchDist.current = d
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId)
      pinchDist.current = 0
    }

    // Hover aim works without pressing — tracks cursor even when idle
    const onHoverMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      bus.pointer = {
        x: e.clientX / window.innerWidth,
        y: e.clientY / window.innerHeight,
      }
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      // Distance-adaptive: zoom faster when far out, finer control up close.
      const adapt = THREE.MathUtils.clamp(state.current.radius / 34, 0.3, 4)
      bus.push({ zoom: -e.deltaY * 0.009 * adapt, source: 'mouse' })
    }

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('pointermove', onHoverMove)
    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerUp)
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('pointermove', onHoverMove)
    }
  }, [bus, gl])

  useFrame((_, dt) => {
    const frame = bus.drain()
    const s = state.current
    const directive = directiveRef?.current ?? null
    const transitioning = directive !== null && !directive.arrived

    if (transitioning && directive) {
      const k = 1 - Math.exp(-TRANSITION_RATE * dt)
      targetVec.current.lerp(directive.target, k)
      s.radius = THREE.MathUtils.lerp(s.radius, directive.radius, k)
      s.velTheta *= 0.9
      s.velPhi *= 0.9
      s.velZoom *= 0.9
      const distToTarget = tmpVec.current.copy(camera.position).sub(directive.target).length()
      if (
        targetVec.current.distanceTo(directive.target) < TRANSITION_EPS &&
        Math.abs(s.radius - directive.radius) < TRANSITION_EPS &&
        distToTarget < directive.radius * 2
      ) {
        directive.arrived = true
      }
    } else if (directive) {
      // Arrived: keep tracking the (possibly moving) target gently
      targetVec.current.lerp(directive.target, 1 - Math.exp(-1.5 * dt))
    } else {
      targetVec.current.set(...target)
    }

    s.velTheta += -frame.orbitX * ROT_PER_PX
    s.velPhi += -frame.orbitY * ROT_PER_PX
    s.velZoom += frame.zoom * ZOOM_GAIN

    if (frame.inspect) {
      s.velTheta *= 0.8
      s.velPhi *= 0.8
    }

    const dmp = Math.exp(-DAMP_RATE * dt)
    s.velTheta *= dmp
    s.velPhi *= dmp
    s.velZoom *= dmp

    s.theta += s.velTheta * dt * 60
    s.phi = THREE.MathUtils.clamp(s.phi + s.velPhi * dt * 60, PHI_MIN, PHI_MAX)
    const minR = Math.max(MIN_RADIUS, minRadiusRef?.current ?? MIN_RADIUS)
    s.radius = THREE.MathUtils.clamp(
      s.radius * Math.exp(-s.velZoom * dt * 60 * 0.02),
      minR,
      MAX_RADIUS
    )

    const sinPhiR = s.radius * Math.sin(s.phi)
    camera.position.set(
      targetVec.current.x + sinPhiR * Math.sin(s.theta),
      targetVec.current.y + s.radius * Math.cos(s.phi),
      targetVec.current.z + sinPhiR * Math.cos(s.theta)
    )
    camera.lookAt(targetVec.current)

    if (stateRef?.current) {
      stateRef.current.position.copy(camera.position)
      stateRef.current.radius = s.radius
      stateRef.current.theta = s.theta
      stateRef.current.phi = s.phi
    }

    if (frame.dive) onDive?.()
  })

  return null
}
