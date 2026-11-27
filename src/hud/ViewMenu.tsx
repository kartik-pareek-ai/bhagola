import { useEffect, useRef, useState } from 'react'
import { useViewStore } from '../state/useViewStore'

const ITEMS: { key: 'orbitLines' | 'labels' | 'kuiperBelt'; label: string }[] = [
  { key: 'orbitLines', label: 'ORBIT LINES' },
  { key: 'labels', label: 'BODY LABELS' },
  { key: 'kuiperBelt', label: 'KUIPER BELT' },
]

// Compact VIEW toggle menu — orbit paths, floating labels, Kuiper field.
export function ViewMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { orbitLines, labels, kuiperBelt, toggle } = useViewStore()
  const state = { orbitLines, labels, kuiperBelt }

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
            ? 'border-hud-teal bg-hud-teal/20 text-hud-teal shadow-[0_0_14px_rgba(25,211,197,0.4)]'
            : 'border-hud-teal/40 bg-hud-teal/10 text-hud-teal hover:border-hud-teal hover:bg-hud-teal/20'
        }`}
        title="Toggle scene layers"
      >
        ▦ VIEW
      </button>
      {open && (
        <div className="hud-glass pointer-events-auto absolute right-0 top-11 z-40 w-48 rounded-lg border border-hud-teal/25 bg-[#040c14]/85 p-1.5 backdrop-blur-[16px]">
          {ITEMS.map((it) => (
            <button
              key={it.key}
              onClick={() => toggle(it.key)}
              className="flex w-full cursor-pointer items-center justify-between rounded px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-hud-text/85 hover:bg-hud-teal/15 hover:text-hud-teal"
            >
              {it.label}
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  state[it.key] ? 'bg-hud-teal shadow-[0_0_6px_rgba(25,211,197,0.9)]' : 'bg-hud-dim/40'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
