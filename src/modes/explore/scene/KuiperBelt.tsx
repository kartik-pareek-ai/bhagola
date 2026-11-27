import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { orbitDistanceAU } from '../../../data/planetData'
import { useViewStore } from '../../../state/useViewStore'

const COUNT = 700
const TAU = Math.PI * 2

interface Rock {
  angle: number
  incl: number
  radius: number
  speed: number
  scale: number
  rot: number
  tint: THREE.Color
}

const dummy = new THREE.Object3D()

// Kuiper belt beyond Neptune — a cold classical disc (~36–48 AU, ~3°
// inclination) plus a scattered population on eccentric, high-inclination
// orbits. One InstancedMesh = one draw call; per-instance ice tints give
// the faint glint of volatile ices with zero extra passes.
export function KuiperBelt() {
  const visible = useViewStore((s) => s.kuiperBelt)
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const colorsApplied = useRef(false)

  const rocks = useMemo<Rock[]>(() => {
    const out: Rock[] = []
    for (let i = 0; i < COUNT; i++) {
      const scattered = Math.random() < 0.15
      const au = scattered ? 30 + Math.random() * 26 : 36 + Math.random() * 12
      const radius = orbitDistanceAU(au)
      // Pale ice palette: dirty snow → bright N₂/CH₄ frost glints.
      const tint = new THREE.Color().setHSL(
        0.55 + Math.random() * 0.08,
        0.12 + Math.random() * 0.3,
        0.5 + Math.random() * 0.35
      )
      out.push({
        angle: Math.random() * TAU,
        incl: scattered ? (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 0.09,
        radius,
        speed: TAU / (1400 * Math.pow(au / 40, 1.5)),
        scale: 0.025 + Math.random() * Math.random() * 0.1,
        rot: Math.random() * TAU,
        tint,
      })
    }
    return out
  }, [])

  useFrame((_, dt) => {
    const mesh = meshRef.current
    if (!mesh) return

    if (!colorsApplied.current) {
      colorsApplied.current = true
      for (let i = 0; i < rocks.length; i++) mesh.setColorAt(i, rocks[i].tint)
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }

    for (let i = 0; i < rocks.length; i++) {
      const r = rocks[i]
      r.angle += r.speed * dt
      r.rot += dt * 0.15
      const ca = Math.cos(r.angle)
      const sa = Math.sin(r.angle)
      const ci = Math.cos(r.incl)
      const si = Math.sin(r.incl)
      dummy.position.set(r.radius * ca, r.radius * si * sa, r.radius * ci * sa)
      dummy.rotation.set(r.rot, r.rot * 0.5, 0)
      dummy.scale.setScalar(r.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  if (!visible) return null

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#8a9ab0" roughness={0.85} metalness={0.05} />
    </instancedMesh>
  )
}
