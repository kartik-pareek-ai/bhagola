import { Suspense, lazy, useMemo } from 'react'
import { createCameraCommandBus } from './input/CameraCommandBus'
import { MODES, DEFAULT_MODE } from './modes/mode.registry'
import { HudRoot } from './hud/HudRoot'
import { Launchpad } from './hud/Launchpad'
import { Preloader } from './hud/Preloader'
import { useModeStore } from './state/useModeStore'
import type { CameraCommandBus } from './input/CameraCommandBus'
import type { ComponentType } from 'react'

// Code-split each mode so heavy scene deps (Cesium, shaders) never enter the
// initial bundle.
const modeComponents = new Map<string, ComponentType<{ bus: CameraCommandBus }>>()
for (const m of MODES) {
  modeComponents.set(m.id, lazy(m.load))
}
const FallbackMode = modeComponents.get(DEFAULT_MODE)!

export default function App() {
  const bus = useMemo(() => createCameraCommandBus(), [])
  const phase = useModeStore((s) => s.phase)
  const mode = useModeStore((s) => s.mode)
  const ActiveMode = modeComponents.get(mode) ?? FallbackMode

  // Every phase mounts on the same deep-space base — the fade only smooths
  // the handoff; it can never expose a light/unstyled frame.
  if (phase === 'launchpad')
    return (
      <div className="app-fade-in h-full">
        <Launchpad />
      </div>
    )
  if (phase === 'preloading')
    return (
      <div className="app-fade-in h-full">
        <Preloader />
      </div>
    )

  return (
    <div className="app-fade-in relative h-full w-full">
      <Suspense fallback={null}>
        <ActiveMode key={mode} bus={bus} />
      </Suspense>
      <HudRoot bus={bus} />
    </div>
  )
}
