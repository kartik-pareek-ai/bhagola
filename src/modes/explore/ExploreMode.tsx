import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Stars, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { CameraRig, type CameraDirective, type CameraState } from '../../input/CameraRig'
import type { CameraCommandBus } from '../../input/CameraCommandBus'
import { SolarSystem } from './scene/SolarSystem'
import { bodyRegistry } from './scene/bodyRegistry'
import { CesiumViewport } from './earth-crossfade/CesiumViewport'
import {
  computeCesiumView,
  computeBodyCesiumView,
  ORBIT_RADIUS,
  SURFACE_DIVE_RADIUS_FRAC,
  SURFACE_HANDOFF_FRAC,
  type CesiumViewState,
} from './earth-crossfade/earthCrossfade'
import { SURFACE_BODY_IDS } from './earth-crossfade/surfaceBodies'
import { FocusProbe } from './interior/FocusProbe'
import { telemetryFor } from './scene/bodyTelemetry'
import { GestureProbe } from './scene/GestureProbe'
import { BODY_CYCLE_ORDER } from '../../data/bodyOrder'
import { useTelemetryStore } from '../../state/useTelemetryStore'
import { useHudActionStore } from '../../state/useHudActionStore'
import { useModeStore } from '../../state/useModeStore'
import { useNavigatorStore } from '../../state/useNavigatorStore'
import { useSimClock, simClock, SIM_DAYS_PER_SEC } from '../../state/useSimClock'
import { audioEngine } from '../../audio/audioEngine'

const ORBIT_TARGET = new THREE.Vector3(0, 0, 0)

// Advances the mission clock once per frame; the HUD pill polls simClock.days
// on a slow interval so React never re-renders at frame rate.
function SimClockDriver() {
  useFrame((_, dt) => {
    const sim = useSimClock.getState()
    if (sim.playing) simClock.days += dt * sim.rate * SIM_DAYS_PER_SEC
  })
  return null
}

interface ProbeProps {
  camState: React.MutableRefObject<CameraState>
  armedId: React.MutableRefObject<string | null>
  onHandoff: (id: string, view: CesiumViewState) => void
}

const tmpBodyPos = new THREE.Vector3()

// Watches camera distance to the armed body; fires the Cesium handoff once
// the camera has descended inside ~1.5 body radii.
function SurfaceProbe({ camState, armedId, onHandoff }: ProbeProps) {
  const fired = useRef(false)
  useFrame(() => {
    const id = armedId.current
    if (!id || fired.current) return
    const body = bodyRegistry.get(id)
    if (!body) return
    body.object.getWorldPosition(tmpBodyPos)
    const d = camState.current.position.distanceTo(tmpBodyPos)
    if (d < body.radiusUnits * SURFACE_HANDOFF_FRAC) {
      fired.current = true
      armedId.current = null
      const view =
        id === 'earth'
          ? computeCesiumView(camState.current.position, tmpBodyPos)
          : computeBodyCesiumView(
              camState.current.position,
              tmpBodyPos,
              body.radiusUnits,
              telemetryFor(id)?.radiusKm ?? 6371
            )
      onHandoff(id, view)
    }
    // Re-arm the one-shot latch whenever no body is armed.
    if (!armedId.current) fired.current = false
  })
  return null
}

export function ExploreMode({ bus }: { bus: CameraCommandBus }) {
  const dprMax = useModeStore((s) => s.dprMax)
  const directiveRef = useRef<CameraDirective | null>(null)
  const camState = useRef<CameraState>({
    position: new THREE.Vector3(0, 12, 34),
    radius: ORBIT_RADIUS,
    theta: 0.8,
    phi: 1.05,
  })
  const surfaceArmedId = useRef<string | null>(null)
  const focusedId = useRef<string | null>(null)
  const diveQueued = useRef(false)
  // Zoom floor handed to CameraRig: keeps inspection orbits outside the
  // focused body's surface (and outside the Sun in overview).
  const minRadiusRef = useRef(6)

  const [cesiumView, setCesiumView] = useState<CesiumViewState | null>(null)
  const [cesiumMounted, setCesiumMounted] = useState(false)
  const [cesiumBodyId, setCesiumBodyId] = useState('earth')
  const [focusedBodyId, setFocusedBodyId] = useState<string | null>(null)

  const focusBody = useCallback((id: string) => {
    focusedId.current = id
    setFocusedBodyId(id)
    surfaceArmedId.current = null
    const body = bodyRegistry.get(id)
    if (body) {
      body.object.getWorldPosition(body.worldPos)
      directiveRef.current = {
        target: body.worldPos.clone(),
        radius: Math.max(body.radiusUnits * 2.2, 0.8),
        arrived: false,
      }
      minRadiusRef.current = Math.max(body.radiusUnits * 1.15, 0.2)
    }
    const tel = telemetryFor(id)
    if (tel) useTelemetryStore.getState().setFocus(tel, false)
  }, [])

  const clearFocus = useCallback(() => {
    focusedId.current = null
    surfaceArmedId.current = null
    setFocusedBodyId(null)
    minRadiusRef.current = 6 // just outside the Sun's visual radius
    useTelemetryStore.getState().clear()
    directiveRef.current = {
      target: ORBIT_TARGET.clone(),
      radius: ORBIT_RADIUS,
      arrived: false,
    }
  }, [])

  // Universal surface map: fly the camera into the focused body; SurfaceProbe
  // fires the Cesium handoff when close enough.
  const focusSurfaceMap = useCallback((id: string) => {
    const body = bodyRegistry.get(id)
    if (!body || !SURFACE_BODY_IDS.has(id)) return
    focusBody(id)
    body.object.getWorldPosition(body.worldPos)
    surfaceArmedId.current = id
    // Dive radius must settle INSIDE the SurfaceProbe handoff band
    // (< radiusUnits * SURFACE_HANDOFF_FRAC) or Cesium never mounts.
    directiveRef.current = {
      target: body.worldPos.clone(),
      radius: Math.max(
        body.radiusUnits * SURFACE_DIVE_RADIUS_FRAC,
        body.radiusUnits + 0.05
      ),
      arrived: false,
    }
    // Allow the armed dive to reach the handoff band but no deeper.
    minRadiusRef.current = body.radiusUnits * 0.9
    setCesiumView(null)
    setCesiumBodyId(id)
  }, [focusBody])

  const handleHandoff = useCallback((id: string, view: CesiumViewState) => {
    setCesiumBodyId(id)
    setCesiumView(view)
    setCesiumMounted(true)
  }, [])

  const exitToOrbit = useCallback(() => {
    clearFocus()
    setCesiumMounted(false)
    setCesiumView(null)
  }, [clearFocus])

  // Swipe cycling through bodies in orbital order.
  const cycleBody = useCallback(
    (dir: -1 | 1) => {
      const order = BODY_CYCLE_ORDER as readonly string[]
      const cur = focusedId.current
      const idx = cur ? order.indexOf(cur) : -1
      const next = order[((idx < 0 ? (dir === 1 ? -1 : 0) : idx) + dir + order.length) % order.length]
      focusBody(next)
    },
    [focusBody]
  )

  // Victory-sign gesture: open the surface explorer for the focused body,
  // falling back to whatever body the reticle is hovering.
  const handleExplore = useCallback(
    (hoveredId: string | null) => {
      if (cesiumMounted) return
      const target =
        focusedId.current && SURFACE_BODY_IDS.has(focusedId.current)
          ? focusedId.current
          : hoveredId && SURFACE_BODY_IDS.has(hoveredId)
            ? hoveredId
            : null
      if (target) focusSurfaceMap(target)
    },
    [cesiumMounted, focusSurfaceMap]
  )

  // Open-palm deselect: exits Cesium if active, otherwise clears focus.
  const handleDeselect = useCallback(() => {
    if (cesiumMounted) {
      exitToOrbit()
    } else {
      clearFocus()
    }
  }, [cesiumMounted, exitToOrbit, clearFocus])

  const scene = useMemo(
    () => (
      <>
        <color attach="background" args={['#03060c']} />
        <SimClockDriver />
        <Suspense fallback={null}>
          <Stars radius={500} depth={100} count={7000} factor={6} saturation={0} fade speed={0.4} />
          <ambientLight intensity={0.1} />
          <SolarSystem onSelectBody={focusBody} />
        </Suspense>
        {/* Strict view isolation: while the Cesium surface globe is mounted,
            every solar-system interaction probe is unmounted so hand/mouse
            input can never leak into the background scene (and vice versa —
            CesiumGestureRig is the sole bus consumer inside the globe). */}
        {!cesiumMounted && (
          <>
            <SurfaceProbe
              camState={camState}
              armedId={surfaceArmedId}
              onHandoff={handleHandoff}
            />
            <GestureProbe
              bus={bus}
              onSelect={focusBody}
              onCycle={cycleBody}
              onDeselect={handleDeselect}
              onExplore={handleExplore}
            />
            <FocusProbe
              directiveRef={directiveRef}
              focusedId={focusedId}
              diveQueued={diveQueued}
            />
            <CameraRig
              bus={bus}
              directiveRef={directiveRef}
              stateRef={camState}
              minRadiusRef={minRadiusRef}
              onDive={() => {
                // Dive gesture only retargets to the body under the reticle —
                // it must NEVER auto-open Surface Explore. Entry is reserved
                // for the explicit button / victory gesture.
                diveQueued.current = true
              }}
            />
          </>
        )}
      </>
    ),
    [bus, focusBody, cesiumMounted, handleHandoff, cycleBody, handleDeselect, handleExplore]
  )

  // Cut narration the moment the view swaps between orbit and surface globe.
  useEffect(() => {
    audioEngine.cancelSpeech()
  }, [cesiumMounted])

  // Context flag for the gesture legend: surface-globe gestures differ from
  // solar-system gestures, so the HUD key switches with the active view.
  useEffect(() => {
    useHudActionStore.getState().setSurfaceActive(cesiumMounted)
    return () => useHudActionStore.getState().setSurfaceActive(false)
  }, [cesiumMounted])

  // HUD navigator requests: fly to a body, or reset to the system overview.
  const focusNonce = useNavigatorStore((s) => s.focusNonce)
  const focusId = useNavigatorStore((s) => s.focusId)
  const resetNonce = useNavigatorStore((s) => s.resetNonce)
  const lastFocusNonce = useRef(0)
  const lastResetNonce = useRef(0)
  useEffect(() => {
    if (focusNonce === lastFocusNonce.current || !focusId) return
    lastFocusNonce.current = focusNonce
    focusBody(focusId)
  }, [focusNonce, focusId, focusBody])
  useEffect(() => {
    if (resetNonce === lastResetNonce.current) return
    lastResetNonce.current = resetNonce
    if (cesiumMounted) exitToOrbit()
    else clearFocus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetNonce])

  // Dev/verification hook: ?surface=<bodyId> auto-opens the surface globe.
  // The param is consumed only AFTER the globe opens: StrictMode re-runs
  // effects (setup → cleanup → setup), so consuming it up front made the
  // second setup find nothing and the globe never opened. The body registry
  // also fills late (lazily loaded planet meshes), so poll briefly.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('surface')
    if (!id || !SURFACE_BODY_IDS.has(id)) return
    let attempts = 0
    let timer = 0
    const consumeParam = () => {
      const params = new URLSearchParams(window.location.search)
      if (params.get('surface') !== id) return
      params.delete('surface')
      const qs = params.toString()
      window.history.replaceState(
        null,
        '',
        window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash
      )
    }
    const tryOpen = () => {
      if (bodyRegistry.get(id)) {
        consumeParam()
        focusSurfaceMap(id)
        return
      }
      if (++attempts < 40) timer = window.setTimeout(tryOpen, 500)
    }
    timer = window.setTimeout(tryOpen, 1500)
    return () => clearTimeout(timer)
  }, [focusSurfaceMap])

  // Publish the contextual surface-explorer action into the unified HUD header.
  useEffect(() => {
    const { setActions } = useHudActionStore.getState()
    if (cesiumMounted) {
      setActions([])
    } else if (focusedBodyId && SURFACE_BODY_IDS.has(focusedBodyId)) {
      const name = (telemetryFor(focusedBodyId)?.name ?? focusedBodyId).toUpperCase()
      setActions([
        {
          label: `◈ EXPLORE ${name} SURFACE`,
          tone: 'amber',
          onClick: () => focusSurfaceMap(focusedBodyId),
        },
      ])
    } else {
      setActions([])
    }
    return () => setActions([])
  }, [cesiumMounted, focusedBodyId, focusSurfaceMap])

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, dprMax]}
        performance={{ min: 0.5 }}
        camera={{ fov: 55, near: 0.05, far: 4000, position: [0, 12, 34] }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 1.15
        }}
        onPointerMissed={() => {
          if (focusedId.current) clearFocus()
        }}
      >
        {scene}
        <PerformanceMonitor
          onIncline={() => {
            /* DPR auto-degrades via Canvas performance prop bounds */
          }}
        />
      </Canvas>

      {cesiumMounted && (
        <CesiumViewport
          view={cesiumView}
          onExit={exitToOrbit}
          bodyId={cesiumBodyId}
          bodyName={(telemetryFor(cesiumBodyId)?.name ?? 'EARTH').toUpperCase()}
          radiusKm={telemetryFor(cesiumBodyId)?.radiusKm ?? 6371}
          bus={bus}
        />
      )}
    </div>
  )
}
