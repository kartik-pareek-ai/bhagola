import { useCallback, useEffect, useRef } from 'react'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { GestureInterpreter, type HandFrame } from './gestureInterpreter'
import { useHandStore } from './useHandStore'
import type { CameraCommandBus } from '../CameraCommandBus'

const TARGET_FPS = 30
const FRAME_INTERVAL = 1000 / TARGET_FPS
const HUD_UPDATE_INTERVAL = 100
// Lightweight detection surface — inference runs on a downscaled frame so the
// main thread stays responsive while the 3D scene holds 60 FPS.
const DETECT_W = 320
const DETECT_H = 240
const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'

export function useHandTracking(bus: CameraCommandBus) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const interpreterRef = useRef<GestureInterpreter | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number>(0)
  const lastTickRef = useRef(0)
  const lastHudRef = useRef(0)
  const detectCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const detectCtxRef = useRef<CanvasRenderingContext2D | null>(null)
  const frameErrorCountRef = useRef(0)
  const prevPinchRef = useRef(false)
  // Post-exit guard: after a fist-hold exit, ALL camera/gesture input is
  // ignored until the hand opens or leaves the frame — prevents the held
  // fist from becoming a solar-system zoom that re-triggers Surface Explore.
  const inputLockedRef = useRef(false)
  const { setStatus, setFrame, setError, setPreviewStream } = useHandStore()

  const teardown = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setPreviewStream(null)
    landmarkerRef.current?.close()
    landmarkerRef.current = null
    interpreterRef.current?.reset()
    videoRef.current = null
    frameErrorCountRef.current = 0
  }, [setPreviewStream])

  useEffect(() => teardown, [teardown])

  const stop = useCallback(() => {
    teardown()
    setStatus('disabled')
    setFrame('idle', null, 0)
  }, [teardown, setStatus, setFrame])

  const start = useCallback(async () => {
    teardown()
    setError(null)
    setStatus('requesting')

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      })
    } catch (err) {
      setStatus(err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'error')
      setError(err instanceof Error ? err.message : String(err))
      return
    }
    streamRef.current = stream
    setPreviewStream(stream)
    setStatus('loading-model')

    const video = document.createElement('video')
    video.srcObject = stream
    video.muted = true
    video.playsInline = true
    await video.play()
    videoRef.current = video

    // Hidden downscale surface for inference
    const detectCanvas = document.createElement('canvas')
    detectCanvas.width = DETECT_W
    detectCanvas.height = DETECT_H
    const detectCtx = detectCanvas.getContext('2d', { willReadFrequently: false })
    if (!detectCtx) {
      setStatus('error')
      setError('Could not create detection canvas')
      return
    }
    detectCanvasRef.current = detectCanvas
    detectCtxRef.current = detectCtx

    try {
      let fileset
      try {
        fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm')
      } catch (localErr) {
        console.warn('[hand-tracker] local wasm load failed, trying CDN:', localErr)
        fileset = await FilesetResolver.forVisionTasks(WASM_CDN)
      }
      const baseOptions = {
        modelAssetPath: '/models/hand_landmarker.task',
        delegate: 'GPU' as const,
      }
      const opts = {
        runningMode: 'VIDEO' as const,
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }
      let landmarker: HandLandmarker
      try {
        landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions,
          ...opts,
        })
      } catch (gpuErr) {
        console.warn('[hand-tracker] GPU delegate failed, retrying CPU:', gpuErr)
        landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: { ...baseOptions, delegate: 'CPU' },
          ...opts,
        })
      }
      landmarkerRef.current = landmarker
      interpreterRef.current = new GestureInterpreter({ smoothing: 0.55 })
      frameErrorCountRef.current = 0
      setStatus('active')
    } catch (err) {
      console.error('[hand-tracker] init failed:', err)
      setStatus('error')
      setError(err instanceof Error ? err.message : String(err))
      return
    }

    const loop = (nowMs: number) => {
      rafRef.current = requestAnimationFrame(loop)
      if (nowMs - lastTickRef.current < FRAME_INTERVAL) return
      lastTickRef.current = nowMs

      const v = videoRef.current
      const lm = landmarkerRef.current
      const interp = interpreterRef.current
      const ctx = detectCtxRef.current
      const canvas = detectCanvasRef.current
      if (!v || !lm || !interp || !ctx || !canvas || v.readyState < 2) return

      try {
        ctx.drawImage(v, 0, 0, DETECT_W, DETECT_H)
        const result = lm.detectForVideo(canvas, nowMs)
        const hands = (result.landmarks ?? []).map((hand) =>
          hand.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 }))
        )
        frameErrorCountRef.current = 0

        const frame: HandFrame = {
          hands,
          width: v.videoWidth || 640,
          height: v.videoHeight || 480,
          timestamp: nowMs,
        }
        const out = interp.push(frame, nowMs)

        // Release guard: stay locked while the fist (or any non-neutral pose)
        // is held; unlock only on a neutral frame — open palm or no hands.
        if (inputLockedRef.current) {
          const neutral = hands.length === 0 || out.mode === 'idle' || out.mode === 'inspect'
          if (neutral) {
            inputLockedRef.current = false
          } else {
            if (nowMs - lastHudRef.current > HUD_UPDATE_INTERVAL) {
              lastHudRef.current = nowMs
              setFrame(out.mode, out.handsVisible > 0 ? hands : null, out.pinchHeldMs, out.exitProgress)
            }
            return
          }
        }

        if (out.exitPulse) {
          // The exit frame's own fist-drag deltas must not leak into the
          // freshly-mounted solar-system camera either.
          inputLockedRef.current = true
        } else {
          bus.push({
            orbitX: out.orbitDelta.x,
            orbitY: out.orbitDelta.y,
            zoom: out.zoomDelta,
            dive: out.mode === 'dive',
            inspect: out.mode === 'inspect',
            pinch: out.pinchActive,
            source: 'hand',
          })
        }

        // Aim pointer: interpreter gives image-space coords (x grows left→right
        // in the raw frame); mirror x so the reticle matches the mirrored
        // webcam preview the user sees.
        bus.pointer = out.pointer
          ? { x: 1 - out.pointer.x, y: out.pointer.y }
          : null
        if (out.pinchActive && !prevPinchRef.current) bus.emit('pinch-start')
        prevPinchRef.current = out.pinchActive
        if (out.swipe === 1) bus.emit('swipe-right')
        else if (out.swipe === -1) bus.emit('swipe-left')
        if (out.deselectPulse) bus.emit('deselect')
        if (out.explorePulse) bus.emit('explore')
        if (out.exitPulse) bus.emit('exit')
        if (nowMs - lastHudRef.current > HUD_UPDATE_INTERVAL) {
          lastHudRef.current = nowMs
          setFrame(out.mode, out.handsVisible > 0 ? hands : null, out.pinchHeldMs, out.exitProgress)
        }
      } catch (err) {
        frameErrorCountRef.current += 1
        console.error('[hand-tracker] detection failed:', err)
        if (frameErrorCountRef.current >= 5) {
          setStatus('error')
          setError(err instanceof Error ? err.message : String(err))
        }
      }
    }
    rafRef.current = requestAnimationFrame(loop)
  }, [bus, setStatus, setFrame, setError, setPreviewStream, teardown])

  return { start, stop, videoRef }
}
