import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { orbitDistanceAU } from '../../../data/planetData'

const COUNT = 1400
const TAU = Math.PI * 2

interface Rock {
  angle: number
  radius: number
  speed: number
  y: number
  scale: number
  rot: number
}

const dummy = new THREE.Object3D()

// Main asteroid belt between Mars (~1.5 AU) and Jupiter (~5.2 AU), rendered as
// an InstancedMesh of tumbling rocks on Kepler-ish circular orbits.
export function AsteroidBelt() {
  const meshRef = useRef<THREE.InstancedMesh>(null)

  const rocks = useMemo<Rock[]>(() => {
    const out: Rock[] = []
    for (let i = 0; i < COUNT; i++) {
      const au = 2.1 + Math.random() * 1.1 // 2.1–3.2 AU
      out.push({
        angle: Math.random() * TAU,
        radius: orbitDistanceAU(au),
        speed: TAU / (200 * Math.pow(au, 1.5)), // relative orbital rate
        y: (Math.random() - 0.5) * 1.6,
        scale: 0.015 + Math.random() * Math.random() * 0.075,
        rot: Math.random() * TAU,
      })
    }
    return out
  }, [])

  useFrame((_, dt) => {
    const mesh = meshRef.current
    if (!mesh) return
    for (let i = 0; i < rocks.length; i++) {
      const r = rocks[i]
      r.angle += r.speed * dt
      r.rot += dt * 0.4
      dummy.position.set(
        r.radius * Math.cos(r.angle),
        r.y,
        r.radius * Math.sin(r.angle)
      )
      dummy.rotation.set(r.rot, r.rot * 0.7, 0)
      dummy.scale.setScalar(r.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#8a7a68" roughness={0.95} metalness={0.05} />
    </instancedMesh>
  )
}
