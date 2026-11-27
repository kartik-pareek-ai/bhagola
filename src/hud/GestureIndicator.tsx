import { useEffect, useRef } from 'react'
import { useHandStore } from '../input/hand/useHandStore'
import type { Landmark } from '../input/hand/gestureInterpreter'

const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
]

export function GestureIndicator() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const landmarks = useHandStore((s) => s.landmarks)
  const status = useHandStore((s) => s.status)
  const mode = useHandStore((s) => s.mode)
  const previewStream = useHandStore((s) => s.previewStream)

  useEffect(() => {
    const v = videoRef.current
    if (v && previewStream) {
      v.srcObject = previewStream
      void v.play().catch(() => {})
    }
  }, [previewStream])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)

    if (!landmarks || landmarks.length === 0 || status !== 'active') return

    ctx.save()
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
    ctx.strokeStyle = 'rgba(70, 224, 255, 0.9)'
    ctx.fillStyle = 'rgba(70, 224, 255, 0.9)'
    ctx.lineWidth = 1.5

    for (const hand of landmarks) {
      for (const [a, b] of BONES) {
        const pa = hand[a] as Landmark
        const pb = hand[b] as Landmark
        if (!pa || !pb) continue
        ctx.beginPath()
        ctx.moveTo(pa.x * w, pa.y * h)
        ctx.lineTo(pb.x * w, pb.y * h)
        ctx.stroke()
      }
      for (const lm of hand) {
        ctx.beginPath()
        ctx.arc(lm.x * w, lm.y * h, 2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }, [landmarks, status])

  const MODE_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
    idle: { label: 'IDLE', cls: 'text-hud-dim border-hud-dim/40', dot: 'bg-hud-dim' },
    orbit: { label: 'ORBIT', cls: 'text-hud-cyan border-hud-cyan/60', dot: 'bg-hud-cyan shadow-[0_0_6px_#46e0ff]' },
    zoom: { label: 'ZOOM', cls: 'text-hud-teal border-hud-teal/60', dot: 'bg-hud-teal shadow-[0_0_6px_#2dd4bf]' },
    dive: { label: 'DIVE', cls: 'text-hud-amber border-hud-amber/60', dot: 'bg-hud-amber shadow-[0_0_6px_#fbbf24]' },
    inspect: { label: 'INSPECT', cls: 'text-hud-violet border-hud-violet/60', dot: 'bg-hud-violet shadow-[0_0_6px_#a78bfa]' },
    explore: { label: 'EXPLORE', cls: 'text-hud-amber border-hud-amber/60', dot: 'bg-hud-amber shadow-[0_0_6px_#fbbf24]' },
  }
  const modeStyle = MODE_STYLE[mode] ?? MODE_STYLE.idle

  const statusLabel =
    status === 'disabled'
      ? 'CAMERA OFF · MOUSE+TOUCH CONTROL'
      : status === 'requesting' || status === 'loading-model'
        ? 'INITIALIZING HAND TRACKING…'
        : status === 'denied'
          ? 'CAMERA DENIED · MOUSE FALLBACK'
          : status === 'error'
            ? 'TRACKING ERROR · MOUSE FALLBACK'
            : `LINK: ${modeStyle.label}`

  return (
    <div className="hud-glass hud-corner pointer-events-none rounded-lg px-3 py-2 backdrop-blur-[14px]">
      <div className="mb-1.5 flex items-center gap-2">
        <span className={`inline-block h-2 w-2 rounded-full ${status === 'active' ? modeStyle.dot : 'bg-hud-dim'}`} />
        <span className="font-hud text-[11px] tracking-[0.2em] text-hud-text">{statusLabel}</span>
        {status === 'active' && (
          <span className={`ml-1 border px-1.5 py-0.5 font-hud text-[10px] font-bold tracking-[0.2em] ${modeStyle.cls}`}>
            {modeStyle.label}
          </span>
        )}
      </div>
      <div className="relative">
        <video
          ref={videoRef}
          muted
          playsInline
          className="h-[90px] w-[120px] -scale-x-100 rounded-sm bg-black object-cover"
        />
        <canvas
          ref={canvasRef}
          width={120}
          height={90}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      </div>
    </div>
  )
}
