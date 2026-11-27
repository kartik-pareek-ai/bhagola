import { useEffect, useRef, useState } from 'react'
import { useHandTracking } from '../input/hand/useHandTracking'
import { useHandStore } from '../input/hand/useHandStore'
import { useAudio } from '../audio/useAudio'
import { audioEngine } from '../audio/audioEngine'
import { useTelemetryStore } from '../state/useTelemetryStore'
import { useHudActionStore } from '../state/useHudActionStore'
import { useModeStore } from '../state/useModeStore'
import { GestureIndicator } from './GestureIndicator'
import { GestureGuide } from './GestureGuide'
import { AimReticle } from './AimReticle'
import { TelemetryPanel } from './TelemetryPanel'
import { SimClockPill } from './SimClockPill'
import { BodyNavigator } from './BodyNavigator'
import { ViewMenu } from './ViewMenu'
import { useNavigatorStore } from '../state/useNavigatorStore'
import type { CameraCommandBus } from '../input/CameraCommandBus'

const STATUS_TEXT: Record<string, string> = {
  disabled: 'STANDBY',
  requesting: 'ACQUIRING FEED',
  'loading-model': 'LOADING VISION CORE',
  active: 'NEURAL LINK ACTIVE',
  denied: 'PERMISSION DENIED',
  error: 'LINK FAULT',
}

export function HudRoot({ bus }: { bus: CameraCommandBus }) {
  const { start, stop } = useHandTracking(bus)
  const status = useHandStore((s) => s.status)
  const active = status === 'active' || status === 'requesting' || status === 'loading-model'
  const { muted, toggleMute, ensureInit } = useAudio()
  const actions = useHudActionStore((s) => s.actions)
  const exitToLaunchpad = useModeStore((s) => s.exitToLaunchpad)
  const appMode = useModeStore((s) => s.mode)
  const [guideOpen, setGuideOpen] = useState(false)
  const guideSuppressed = useRef(false)
  // Auto-show the gesture guide the moment hand tracking goes live — once
  // per session unless the user ticks "don't show again".
  const wasActive = useRef(false)
  const handsLive = status === 'active'
  useEffect(() => {
    if (handsLive && !wasActive.current && !guideSuppressed.current) {
      setGuideOpen(true)
    }
    wasActive.current = handsLive
  }, [handsLive])
  const closeGuide = (dontShowAgain: boolean) => {
    if (dontShowAgain) guideSuppressed.current = true
    setGuideOpen(false)
  }

  // Sci-fi voice telemetry: announce body lock + layer changes
  const body = useTelemetryStore((s) => s.body)
  const layer = useTelemetryStore((s) => s.layer)
  useEffect(() => {
    if (body) {
      ensureInit()
      audioEngine.speak(`Target lock. ${body.name}. ${body.layers.length} internal layers resolved.`)
      audioEngine.whoosh(0.7)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body?.id])
  useEffect(() => {
    if (layer && body) {
      audioEngine.speak(`${layer.name}. ${layer.tempK[0].toLocaleString()} to ${layer.tempK[1].toLocaleString()} kelvin.`)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer?.id])

  // R hotkey — smooth reset back to the full solar-system overview.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') useNavigatorStore.getState().requestReset()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Tone → glass button skin. Amber = primary surface-dive action.
  const btnSkin = (tone: 'cyan' | 'amber' | 'teal') =>
    tone === 'amber'
      ? 'border-hud-solar/60 bg-hud-solar/10 text-hud-solar hover:border-hud-solar hover:bg-hud-solar/20 hover:shadow-[0_0_18px_rgba(245,158,11,0.35)]'
      : tone === 'teal'
        ? 'border-hud-teal/50 bg-hud-teal/10 text-hud-teal hover:border-hud-teal hover:bg-hud-teal/20 hover:shadow-[0_0_14px_rgba(25,211,197,0.3)]'
        : 'border-hud-sky/50 bg-hud-sky/10 text-hud-sky hover:border-hud-sky hover:bg-hud-sky/20 hover:shadow-[0_0_14px_rgba(56,189,248,0.3)]'

  return (
    <div className="pointer-events-none absolute inset-0 font-hud text-hud-text">
      {/* Scanline overlay — painted beneath all HUD content */}
      <div className="hud-scanlines absolute inset-0" />

      {/* Single unified top command bar — the ONLY top HUD row */}
      <header className="absolute inset-x-0 top-0 z-30 border-b border-hud-sky/15 bg-[#040c14]/65 backdrop-blur-[14px]">
        <div className="flex h-14 items-center justify-between gap-4 px-5">
          {/* Left: launchpad return */}
          <button
            onClick={() => {
              audioEngine.cancelSpeech()
              exitToLaunchpad()
            }}
            className="hud-btn hud-glass pointer-events-auto flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-hud-sky/40 bg-hud-sky/10 px-3.5 py-1.5 font-hud text-[10px] font-bold tracking-[0.2em] text-hud-sky hover:border-hud-sky hover:bg-hud-sky/20 hover:shadow-[0_0_14px_rgba(56,189,248,0.35)]"
          >
            ← MENU
          </button>

          {/* Right: navigator, view, status, contextual action, audio, hands */}
          <div className="flex shrink-0 items-center gap-2.5 text-[11px] font-semibold leading-none tracking-[0.18em]">
            {appMode === 'explore' && (
              <>
                <BodyNavigator />
                <ViewMenu />
              </>
            )}
            <span className="hud-pulse-dot hidden items-center gap-1.5 text-hud-dim md:inline-flex">
              <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-hud-teal text-hud-teal' : 'bg-hud-dim text-hud-dim'}`} />
              {STATUS_TEXT[status]}
            </span>
            {actions.map((a) => (
              <button
                key={a.label}
                onClick={a.onClick}
                className={`hud-btn hud-glass pointer-events-auto inline-flex h-9 cursor-pointer items-center justify-center rounded-md border px-4 font-hud ${btnSkin(a.tone)}`}
              >
                {a.label}
              </button>
            ))}
            <button
              onClick={() => {
                ensureInit()
                toggleMute()
              }}
              className={`hud-btn hud-glass pointer-events-auto inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border ${
                muted
                  ? 'border-hud-amber/60 bg-hud-amber/15 text-hud-amber hover:border-hud-amber hover:bg-hud-amber/25 hover:shadow-[0_0_14px_rgba(255,179,71,0.35)]'
                  : 'border-hud-sky/40 bg-hud-sky/10 text-hud-sky hover:border-hud-sky hover:bg-hud-sky/20 hover:shadow-[0_0_14px_rgba(56,189,248,0.3)]'
              }`}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H3v6h3l5 4V5z" />
                  <path d="m16 9 5 6M21 9l-5 6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H3v6h3l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M18.5 5.5a9 9 0 0 1 0 13" />
                </svg>
              )}
            </button>
            {/* Gesture guide toggle */}
            <button
              onClick={() => setGuideOpen((v) => !v)}
              className={`hud-btn hud-glass pointer-events-auto inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border font-mono text-[13px] font-bold ${
                guideOpen
                  ? 'border-hud-sky bg-hud-sky/25 text-hud-sky shadow-[0_0_14px_rgba(56,189,248,0.4)]'
                  : 'border-hud-sky/40 bg-hud-sky/10 text-hud-sky hover:border-hud-sky hover:bg-hud-sky/20 hover:shadow-[0_0_14px_rgba(56,189,248,0.3)]'
              }`}
              title="Gesture Guide (?)"
            >
              ?
            </button>
            <button
              onClick={active ? stop : start}
              className={`hud-btn hud-glass pointer-events-auto inline-flex h-9 cursor-pointer items-center justify-center rounded-md border px-4 font-hud ${
                active
                  ? 'border-hud-teal/50 bg-hud-teal/10 text-hud-teal hover:border-hud-teal hover:bg-hud-teal/20'
                  : 'border-hud-sky/50 bg-hud-sky/10 text-hud-sky hover:border-hud-sky hover:bg-hud-sky/20 hover:shadow-[0_0_14px_rgba(56,189,248,0.3)]'
              }`}
            >
              {active ? 'DISABLE HANDS' : 'ENABLE HANDS'}
            </button>
          </div>
        </div>
      </header>

      {/* Bottom-left gesture indicator */}
      <div className="absolute bottom-4 left-4 z-10">
        <GestureIndicator />
      </div>

      {/* Mode-01-only widgets — Mode 02 renders its own HUD stack */}
      {appMode === 'explore' && (
        <>
          {/* Bottom-center mission clock */}
          <SimClockPill />

          {/* Bottom-right telemetry */}
          <TelemetryPanel />
        </>
      )}

      {/* Holographic aim reticle (hand fingertip / mouse) */}
      <AimReticle bus={bus} />

      {/* Gesture control guide modal — Mode 01 gestures only */}
      {guideOpen && appMode === 'explore' && <GestureGuide onClose={closeGuide} />}
    </div>
  )
}
