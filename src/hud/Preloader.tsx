import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useModeStore } from '../state/useModeStore'
import { collectTextureUrls, preloadTexture } from '../utils/preloadTextures'
import { createCoronaMaterial, createRingMaterial } from '../modes/explore/scene/materials'
import { LaunchpadScene } from './LaunchpadScene'
import { audioEngine } from '../audio/audioEngine'

const STAGES = [
  'INITIALIZING WEBGL PIPELINE',
  'PRE-WARMING CELESTIAL TEXTURES & SHADERS',
  'CALIBRATING NAVIGATION & PERFORMANCE',
]

const MIN_DISPLAY_MS = 1400

function detectTier(): 'high' | 'low' {
  const cores = navigator.hardwareConcurrency ?? 8
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  return cores <= 4 || mem <= 4 ? 'low' : 'high'
}

// Best-effort shader precompile: renders the shared shader materials once in
// a throwaway context so the first real frame doesn't compile them inline.
function warmShaders(): void {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
    const scene = new THREE.Scene()
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
    cam.position.z = 3
    const corona = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      createCoronaMaterial()
    )
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.4, 48),
      createRingMaterial()
    )
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 16, 12),
      new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 })
    )
    const cloud = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 16, 12),
      new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5, depthWrite: false })
    )
    // Same fresnel rim shader family used by the launchpad atmosphere shells.
    const rim = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 24, 24),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        uniforms: {
          uColorA: { value: new THREE.Color('#38bdf8') },
          uColorB: { value: new THREE.Color('#1d4ed8') },
          uIntensity: { value: 1.35 },
          uTime: { value: 0 },
        },
        vertexShader: `varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `uniform vec3 uColorA;uniform vec3 uColorB;uniform float uIntensity;uniform float uTime;varying vec3 vN;varying vec3 vV;void main(){float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.6);vec3 col=mix(uColorA,uColorB,rim);gl_FragColor=vec4(col*rim*uIntensity,rim*.85);}`,
      })
    )
    scene.add(corona, ring, body, cloud, rim)
    renderer.compile(scene, cam)
    renderer.dispose()
  } catch {
    /* shader warm is opportunistic — never block launch on it */
  }
}

export function Preloader() {
  const enterApp = useModeStore((s) => s.enterApp)
  const setDprMax = useModeStore((s) => s.setDprMax)
  const [pct, setPct] = useState(0)
  const [stage, setStage] = useState(0)
  const doneRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    const t0 = performance.now()

    const finish = () => {
      if (doneRef.current) return
      doneRef.current = true
      const wait = Math.max(0, MIN_DISPLAY_MS - (performance.now() - t0))
      setTimeout(() => {
        if (!cancelled) enterApp()
      }, wait)
    }

    const run = async () => {
      // Stage 1 — WebGL probe + device tier (0 → 15%)
      let webglOk = false
      try {
        const c = document.createElement('canvas')
        webglOk = !!(c.getContext('webgl2') ?? c.getContext('webgl'))
      } catch {
        webglOk = false
      }
      const tier = detectTier()
      setDprMax(tier === 'low' ? 1.25 : 1.75)
      setStage(0)
      setPct(15)
      await new Promise((r) => setTimeout(r, 350))
      if (cancelled) return

      // Stage 2 — texture + shader warm (15 → 85%)
      setStage(1)
      const urls = collectTextureUrls()
      let loaded = 0
      const bump = () => {
        loaded++
        const p = 15 + Math.round((loaded / urls.length) * 70)
        setPct(Math.min(p, 85))
      }
      await Promise.all(urls.map((u) => preloadTexture(u).then(bump)))
      warmShaders()
      if (cancelled) return
      setPct(85)
      await new Promise((r) => setTimeout(r, 250))
      if (cancelled) return

      // Stage 3 — calibration settle (85 → 100%)
      setStage(2)
      setPct(100)
      // Warm the heavy Cesium chunk + Web Audio graph while the bar sits at
      // 100% — both are lazy-loaded otherwise and would hitch the first
      // Surface Explorer entry / first narration.
      void import('cesium').catch(() => {})
      audioEngine.init()
      await new Promise((r) => setTimeout(r, 400))
      if (cancelled || !webglOk) return
      finish()
    }

    void run()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] overflow-hidden bg-[#03060c] font-hud text-hud-text">
      {/* Same live deep-space backdrop as the launchpad */}
      <LaunchpadScene />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,6,12,0.45)_0%,rgba(2,6,12,0.8)_100%)]" />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-6">
        <div className="lp-fade-up text-center">
          <svg
            viewBox="0 0 32 32"
            className="hud-pulse-dot mx-auto h-10 w-10 text-hud-sky"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          >
            <circle cx="16" cy="16" r="5.5" />
            <ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(-24 16 16)" opacity="0.7" />
            <circle cx="24.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
          </svg>

          <h2 className="mt-5 font-display text-xl font-black tracking-[0.3em] text-hud-sky drop-shadow-[0_0_16px_rgba(56,189,248,0.5)]">
            BHA<span className="text-hud-amber">GOLA</span>
          </h2>
          <p className="mt-1 font-mono text-[9px] tracking-[0.42em] text-hud-dim">
            MISSION INITIALIZATION
          </p>
        </div>

        {/* Hexagonal progress frame */}
        <div
          className="lp-hex lp-fade-up mt-9 w-[22rem] max-w-[88vw] border border-hud-sky/30 bg-[#040c14]/70 px-8 py-6 backdrop-blur-[14px]"
          style={{ animationDelay: '0.25s' }}
        >
          <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.2em] text-hud-dim">
            <span className="text-hud-sky">{STAGES[stage]}</span>
            <span className="text-hud-text">{pct}%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full border border-hud-sky/20 bg-black/50">
            <div
              className="h-full rounded-full bg-gradient-to-r from-hud-sky to-hud-teal transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-4 space-y-1.5">
            {STAGES.map((s, i) => (
              <div
                key={s}
                className={`font-mono text-[8px] tracking-[0.18em] ${
                  i < stage ? 'text-hud-teal/70' : i === stage ? 'text-hud-sky' : 'text-hud-dim/40'
                }`}
              >
                {i < stage ? '✓' : i === stage ? '▸' : '○'} {s}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
