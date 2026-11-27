import { Suspense, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import type { CameraCommandBus } from '../../input/CameraCommandBus'
import { useModeStore } from '../../state/useModeStore'
import { useHudActionStore } from '../../state/useHudActionStore'
import { useSandboxStore } from './engine/useSandboxStore'
import { GenesisBody } from './scene/GenesisBody'
import {
  PredictedArc,
  ShockwaveLayer,
  TrailSystem,
  ForceVectors,
} from './scene/systems'
import { CameraDirector, SimDriver, SpawnController } from './scene/controls'
import { GenesisHud } from './GenesisHud'

function BodyLayer() {
  const bodies = useSandboxStore((s) => s.bodies)
  return (
    <>
      {bodies.map((b) => (
        <GenesisBody key={b.id} body={b} />
      ))}
    </>
  )
}

// QA/automation handle — same pattern as window.__cv in CesiumViewport.
function SandboxProbe() {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    ;(window as unknown as { __gs?: unknown }).__gs = {
      store: useSandboxStore,
      camera,
    }
  }, [camera])
  return null
}

export function GenesisMode({ bus }: { bus: CameraCommandBus }) {
  const dprMax = useModeStore((s) => s.dprMax)

  // Seed the sandbox once — an empty universe is a valid state too, so only
  // load the mini system when nothing exists yet (first visit / fresh mount).
  useEffect(() => {
    if (useSandboxStore.getState().bodies.length === 0) {
      useSandboxStore.getState().loadScenario('mini')
    }
    return () => {
      // Drop HUD publications owned by this mode.
      useHudActionStore.getState().setActions([])
      useHudActionStore.getState().setSurfaceActive(false)
    }
  }, [])

  // Header action: one-click return to Mode 01.
  useEffect(() => {
    const { setActions } = useHudActionStore.getState()
    setActions([
      {
        label: '◈ MODE 01',
        tone: 'cyan',
        onClick: () => {
          useModeStore.getState().selectMode('explore')
          useModeStore.getState().launch()
        },
      },
    ])
    return () => setActions([])
  }, [])

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, dprMax]}
        performance={{ min: 0.5 }}
        camera={{ fov: 55, near: 0.1, far: 6000, position: [0, 130, 210] }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#03060c']} />
        <Suspense fallback={null}>
          <ambientLight intensity={0.55} />
          <directionalLight position={[60, 90, 40]} intensity={1.6} color="#fff4e0" />
          <hemisphereLight args={['#28405e', '#05070d', 0.35]} />
          <Stars radius={800} depth={200} count={9000} factor={5} saturation={0} fade speed={0.3} />
        </Suspense>

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={6}
          maxDistance={900}
          maxPolarAngle={Math.PI * 0.52}
        />

        <SimDriver />
        <BodyLayer />
        <TrailSystem />
        <PredictedArc />
        <ForceVectors />
        <ShockwaveLayer />
        <SpawnController />
        <CameraDirector bus={bus} />
        <SandboxProbe />
      </Canvas>

      <GenesisHud />
    </div>
  )
}
