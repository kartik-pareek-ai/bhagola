import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { bodyRegistry } from './bodyRegistry'

const TAU = Math.PI * 2

// Highly elliptical orbit (Halley-class): a ≈ 110 scene units.
// Perihelion q = a(1-e) ≈ 9.5 — safely outside the Sun (radius 5 units) and
// its corona, so the comet visibly slingshots instead of clipping through.
const A = 110
const ECC = 0.914 // q ≈ 9.5, apoapsis ≈ 210
const PERIOD_S = 240 // full orbit loop for cinematic pacing
const VAPORIZE_DIST = 0.8 // extra clearance beyond a body's radiusUnits

function makeGlowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, inner)
  g.addColorStop(0.35, outer)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function makeTailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const ctx = c.getContext('2d')!
  // Horizontal gradient: bright at nucleus (bottom), fading to tail tip (top)
  const g = ctx.createLinearGradient(0, 256, 0, 0)
  g.addColorStop(0, 'rgba(160,220,255,0.9)')
  g.addColorStop(0.4, 'rgba(120,190,255,0.4)')
  g.addColorStop(1, 'rgba(80,140,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 256)
  // Soft horizontal falloff
  const side = ctx.createLinearGradient(0, 0, 64, 0)
  side.addColorStop(0, 'rgba(0,0,0,1)')
  side.addColorStop(0.5, 'rgba(0,0,0,0)')
  side.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = side
  ctx.fillRect(0, 0, 64, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const tmpSun = new THREE.Vector3()
const tmpDir = new THREE.Vector3()
const tmpBody = new THREE.Vector3()

// Sungrazer failsafe: if the comet ever enters a body's kill radius (Sun or
// any planet/moon), it vaporizes — fades + expands — then respawns on the
// opposite side of its orbit rather than tunneling through the mesh.
type VaporPhase = 'fly' | 'out' | 'hidden' | 'in'
const VAPOR_OUT_S = 0.5
const VAPOR_HIDDEN_S = 0.4
const VAPOR_IN_S = 0.6

// A comet on a Keplerian ellipse: bright nucleus, glowing coma sprite, and a
// sun-anticompressed ion tail that always points away from the Sun.
export function Comet() {
  const groupRef = useRef<THREE.Group>(null)
  const tailRef = useRef<THREE.Mesh>(null)
  const angle = useRef(Math.random() * TAU)
  const vapor = useRef<{ phase: VaporPhase; t: number }>({ phase: 'fly', t: 0 })
  const matsRef = useRef<THREE.Material[]>([])

  const comaTex = useMemo(() => makeGlowTexture('rgba(220,240,255,1)', 'rgba(110,170,255,0.55)'), [])
  const tailTex = useMemo(() => makeTailTexture(), [])

  // Collect every material once so the vaporize pass can fade them uniformly.
  useEffect(() => {
    const g = groupRef.current
    if (!g) return
    g.traverse((o) => {
      const mesh = o as THREE.Mesh
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (!mat) return
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        m.transparent = true
        matsRef.current.push(m)
      }
    })
  }, [])

  useFrame((_, dt) => {
    const v = vapor.current
    const g = groupRef.current
    if (!g) return

    // --- Vaporize state machine -------------------------------------------
    if (v.phase !== 'fly') {
      v.t += dt
      if (v.phase === 'out') {
        const k = Math.min(v.t / VAPOR_OUT_S, 1)
        for (const m of matsRef.current) m.opacity = 1 - k
        g.scale.setScalar(1 + k * 0.8)
        if (k >= 1) {
          v.phase = 'hidden'
          v.t = 0
          // Respawn on the opposite side of the orbit — always outside.
          angle.current += Math.PI
        }
      } else if (v.phase === 'hidden') {
        g.visible = false
        if (v.t >= VAPOR_HIDDEN_S) {
          v.phase = 'in'
          v.t = 0
          g.visible = true
        }
      } else {
        const k = Math.min(v.t / VAPOR_IN_S, 1)
        for (const m of matsRef.current) m.opacity = k
        g.scale.setScalar(1.8 - 0.8 * k)
        if (k >= 1) {
          v.phase = 'fly'
          v.t = 0
          g.scale.setScalar(1)
        }
      }
      if (v.phase !== 'fly') return
    }

    angle.current += (dt * TAU) / PERIOD_S
    const M = angle.current // mean anomaly (uniform for cinematic pacing)
    // Solve Kepler's equation E - e·sinE = M by iteration
    let E = M
    for (let i = 0; i < 6; i++) E = M + ECC * Math.sin(E)
    const x = A * (Math.cos(E) - ECC)
    const z = A * Math.sqrt(1 - ECC * ECC) * Math.sin(E)
    g.position.set(x, 0, z)

    // Kill check against every registered body (Sun, planets, moons).
    for (const body of bodyRegistry.values()) {
      body.object.getWorldPosition(tmpBody)
      const killR = body.radiusUnits + VAPORIZE_DIST
      if (tmpBody.distanceToSquared(g.position) < killR * killR) {
        v.phase = 'out'
        v.t = 0
        break
      }
    }
    if (v.phase !== 'fly') return

    // Tail points anti-sunward (away from origin)
    if (tailRef.current) {
      tailRef.current.getWorldPosition(tmpSun)
      tmpDir.copy(tmpSun).normalize()
      tailRef.current.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        tmpDir
      )
    }
  })

  return (
    <group ref={groupRef}>
      {/* Nucleus */}
      <mesh>
        <sphereGeometry args={[0.22, 24, 24]} />
        <meshStandardMaterial color="#c8b8a0" roughness={0.9} />
      </mesh>
      {/* Coma — soft glowing envelope */}
      <sprite scale={[3.2, 3.2, 1]} renderOrder={20}>
        <spriteMaterial map={comaTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      {/* Ion tail — elongated gradient plane behind the nucleus */}
      <mesh ref={tailRef} position={[0, 0, -2.2]} renderOrder={19}>
        <planeGeometry args={[1.4, 9]} />
        <meshBasicMaterial
          map={tailTex}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}
