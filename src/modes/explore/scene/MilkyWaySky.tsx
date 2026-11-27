import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const SKY_RADIUS = 1400

// Equirectangular Milky Way + deep-star backdrop on an inside-out sphere.
// Uses the bundled Solar System Scope star map — zero external requests.
export function MilkyWaySky() {
  const meshRef = useRef<THREE.Mesh>(null)
  const tex = useMemo(() => {
    const t = new THREE.TextureLoader().load('/textures/milkyway_2k.jpg')
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])

  useFrame((_, dt) => {
    if (meshRef.current) meshRef.current.rotation.y += dt * 0.002
  })

  return (
    <mesh ref={meshRef} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[SKY_RADIUS, 48, 48]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  )
}
