import { useEffect, useRef } from 'react'
import type { CameraCommandBus } from '../input/CameraCommandBus'

// Screen-space holographic reticle driven by bus.pointer (hand fingertip or
// mouse). Updates via rAF so it tracks at full frame rate without React state.
export function AimReticle({ bus }: { bus: CameraCommandBus }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const el = ref.current
      if (!el) return
      const p = bus.pointer
      if (!p) {
        el.style.opacity = '0'
        return
      }
      el.style.opacity = '1'
      el.style.left = `${p.x * 100}%`
      el.style.top = `${p.y * 100}%`
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [bus])

  return (
    <div
      ref={ref}
      className="pointer-events-none fixed left-0 top-0 z-40 h-9 w-9 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-150"
    >
      {/* Corner brackets */}
      <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l-2 border-t-2 border-hud-cyan" />
      <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r-2 border-t-2 border-hud-cyan" />
      <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 border-hud-cyan" />
      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b-2 border-r-2 border-hud-cyan" />
      <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-hud-cyan shadow-[0_0_6px_#46e0ff]" />
    </div>
  )
}
