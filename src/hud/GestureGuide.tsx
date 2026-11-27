import { useEffect, useState } from 'react'
import { useHudActionStore } from '../state/useHudActionStore'
import { GestureGlyph, type GestureGlyphId } from './GestureGlyph'

interface GuideItem {
  glyph: GestureGlyphId
  keys: string
  desc: string
}

const SOLAR_ITEMS: GuideItem[] = [
  { glyph: 'point', keys: '☝️ POINT', desc: 'Aim reticle at a planet — pinch to lock telemetry' },
  { glyph: 'pinch', keys: '🤏 PINCH', desc: 'Select focused body · hold to dive into interior layers' },
  { glyph: 'swipe', keys: '👉 SWIPE', desc: 'Flick left / right to cycle through the solar system' },
  { glyph: 'palm', keys: '🖐️ OPEN PALM', desc: 'Hold ~0.5s to deselect and reset the camera' },
  { glyph: 'spread', keys: '🤲 TWO-HAND SPREAD', desc: 'Zoom in / out with both palms' },
  { glyph: 'victory', keys: '✌️ VICTORY', desc: 'Open the 3D Surface Explorer for the aimed body' },
]

const SURFACE_ITEMS: GuideItem[] = [
  { glyph: 'point', keys: '☝️ POINT & DRAG', desc: 'Rotate / orbit around the planet surface' },
  { glyph: 'pinch', keys: '🤏 PINCH', desc: 'Smooth zoom toward the surface · tap a marker to recenter' },
  { glyph: 'open', keys: '🖐️ MOVE CLOSER / AWAY', desc: 'Hand-depth zoom — push forward to dive, pull back to rise' },
  { glyph: 'spread', keys: '🤲 TWO-HAND SPREAD', desc: 'Zoom in / out with both palms' },
  { glyph: 'fist', keys: '✊ FIST HOLD 1.5s', desc: 'Exit Surface Explorer — progress ring shows the hold' },
]

function GuideSection({
  title,
  accent,
  items,
}: {
  title: string
  accent: string
  items: GuideItem[]
}) {
  return (
    <div>
      <div className={`font-mono text-[9px] font-bold tracking-[0.3em] ${accent}`}>{title}</div>
      <div className="mt-3 space-y-2.5">
        {items.map((item) => (
          <div key={item.keys} className="flex items-start gap-3">
            <GestureGlyph id={item.glyph} className="mt-0.5 h-5 w-5 shrink-0 text-hud-sky/90" />
            <div>
              <div className="font-mono text-[10px] font-bold tracking-[0.14em] text-hud-text">
                {item.keys}
              </div>
              <div className="text-[11px] font-medium leading-snug text-hud-dim">
                {item.desc}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function GestureGuide({ onClose }: { onClose: (dontShowAgain: boolean) => void }) {
  const surfaceActive = useHudActionStore((s) => s.surfaceActive)
  const [dontShow, setDontShow] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(dontShow)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, dontShow])

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px]"
      onClick={() => onClose(dontShow)}
    >
      <div
        className="hud-glass hud-corner hud-fade-up w-full max-w-lg rounded-2xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="font-display text-sm font-bold tracking-[0.24em] text-hud-sky">
              GESTURE CONTROL GUIDE
            </div>
            <div className="mt-0.5 font-mono text-[9px] tracking-[0.24em] text-hud-dim">
              NEURAL LINK · HAND TRACKING V2.0
            </div>
          </div>
          <button
            onClick={() => onClose(dontShow)}
            className="hud-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 text-hud-dim transition-colors hover:border-hud-sky/50 hover:text-hud-sky"
            title="Close guide"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <GuideSection
            title="SOLAR SYSTEM NAVIGATION"
            accent={surfaceActive ? 'text-hud-dim/60' : 'text-hud-sky'}
            items={SOLAR_ITEMS}
          />
          <GuideSection
            title="SURFACE EXPLORER"
            accent={surfaceActive ? 'text-hud-amber' : 'text-hud-dim/60'}
            items={SURFACE_ITEMS}
          />
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <label className="flex cursor-pointer items-center gap-2 font-mono text-[9px] tracking-[0.14em] text-hud-dim/80">
            <input
              type="checkbox"
              checked={dontShow}
              onChange={(e) => setDontShow(e.target.checked)}
              className="h-3 w-3 accent-hud-sky"
            />
            DON'T SHOW AGAIN THIS SESSION
          </label>
          <button
            onClick={() => onClose(dontShow)}
            className="hud-btn pointer-events-auto cursor-pointer rounded-md border border-hud-sky/60 bg-hud-sky/15 px-6 py-2 font-hud text-[11px] font-bold tracking-[0.22em] text-hud-sky hover:border-hud-sky hover:bg-hud-sky/25 hover:shadow-[0_0_18px_rgba(56,189,248,0.4)]"
          >
            GOT IT — START CONTROLLING
          </button>
        </div>
      </div>
    </div>
  )
}
