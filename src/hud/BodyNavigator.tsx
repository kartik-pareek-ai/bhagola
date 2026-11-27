import { useEffect, useRef, useState } from 'react'
import { PLANETS } from '../data/planetData'
import { MOONS } from '../data/moonData'
import { useNavigatorStore } from '../state/useNavigatorStore'

interface NavGroup {
  label: string
  items: { id: string; name: string }[]
}

const GROUPS: NavGroup[] = [
  { label: 'STAR', items: [{ id: 'sun', name: 'Sun' }] },
  {
    label: 'PLANETS',
    items: PLANETS.filter((p) => p.id !== 'pluto').map((p) => ({ id: p.id, name: p.name })),
  },
  {
    label: 'DWARF & KUIPER',
    items: PLANETS.filter((p) => p.id === 'pluto').map((p) => ({ id: p.id, name: `${p.name} · Dwarf` })),
  },
  {
    label: 'MOONS',
    items: MOONS.map((m) => ({ id: m.id, name: m.name })),
  },
]

// Quick-jump target selector — posts a focus request the ExploreMode scene
// picks up to fly the camera and lock telemetry.
export function BodyNavigator() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const requestFocus = useNavigatorStore((s) => s.requestFocus)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`hud-btn hud-glass pointer-events-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3.5 font-hud text-[10px] font-bold tracking-[0.2em] ${
          open
            ? 'border-hud-sky bg-hud-sky/20 text-hud-sky shadow-[0_0_14px_rgba(56,189,248,0.4)]'
            : 'border-hud-sky/40 bg-hud-sky/10 text-hud-sky hover:border-hud-sky hover:bg-hud-sky/20'
        }`}
        title="Quick-jump to a celestial body"
      >
        ◈ TARGETS
      </button>
      {open && (
        <div className="hud-glass pointer-events-auto absolute right-0 top-11 z-40 w-64 max-h-[70vh] overflow-y-auto rounded-lg border border-hud-sky/25 bg-[#040c14]/85 p-2 backdrop-blur-[16px]">
          {GROUPS.map((g) => (
            <div key={g.label} className="mb-1.5">
              <div className="px-2 pb-1 pt-1.5 font-mono text-[8px] font-bold tracking-[0.3em] text-hud-dim">
                {g.label}
              </div>
              <div className="grid grid-cols-2 gap-0.5">
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => {
                      requestFocus(it.id)
                      setOpen(false)
                    }}
                    className="cursor-pointer rounded px-2 py-1 text-left font-mono text-[10.5px] tracking-wide text-hud-text/85 hover:bg-hud-sky/15 hover:text-hud-sky"
                  >
                    {it.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
