import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SimBody } from '../engine/nbody'
import { useSandboxStore } from '../engine/useSandboxStore'

// POT radial-gradient sprite shared by every glowing body — additive blend
// gives the hot core → haze falloff without a real bloom pass.
let glowTex: THREE.CanvasTexture | null = null
export function getGlowTexture(): THREE.CanvasTexture {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  glowTex = new THREE.CanvasTexture(c)
  glowTex.colorSpace = THREE.SRGBColorSpace
  return glowTex
}

const tmpColor = new THREE.Color()

// Live registry of body root groups — SpawnController raycasts ONLY these
// so a click on a body selects it instead of starting a spawn drag.
export const bodyPickRoots = new Set<THREE.Object3D>()

export function GenesisBody({ body }: { body: SimBody }) {
  const groupRef = useRef<THREE.Group>(null)
  const spinRef = useRef<THREE.Mesh>(null)
  const selected = useSandboxStore((s) => s.selectedId === body.id)

  useEffect(() => {
    const g = groupRef.current
    if (g) bodyPickRoots.add(g)
    return () => {
      if (g) bodyPickRoots.delete(g)
    }
  }, [])

  useFrame((_, dt) => {
    const g = groupRef.current
    if (!g) return
    g.position.copy(body.pos)
    if (spinRef.current) spinRef.current.rotation.y += body.spin * dt
  })

  const isHole = body.kind === 'blackhole'
  const glowColor = isHole ? '#ff9a3c' : body.color
  const glowScale = body.radius * (isHole ? 7.5 : 4.2 + body.glow * 5)

  return (
    <group ref={groupRef}>
      {/* Solid core */}
      <mesh
        ref={spinRef}
        onClick={(e) => {
          if (e.delta > 6) return // was a camera drag, not a click
          e.stopPropagation()
          useSandboxStore.getState().select(body.id)
        }}
      >
        <sphereGeometry args={[body.radius, isHole ? 24 : 40, isHole ? 16 : 28]} />
        <meshStandardMaterial
          color={isHole ? '#000000' : body.color}
          emissive={isHole ? '#000000' : body.color}
          emissiveIntensity={isHole ? 0 : body.emissive ?? 0}
          roughness={isHole ? 1 : 0.85}
          metalness={isHole ? 0 : 0.05}
        />
      </mesh>

      {/* Black-hole accretion disk — flat glowing ring, slowly rotating */}
      {isHole && (
        <mesh rotation-x={-Math.PI / 2} renderOrder={5}>
          <ringGeometry args={[body.radius * 1.5, body.radius * 3.4, 72]} />
          <meshBasicMaterial
            color="#ffb066"
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Glow sprite */}
      <sprite scale={[glowScale, glowScale, 1]} renderOrder={10}>
        <spriteMaterial
          map={getGlowTexture()}
          color={tmpColor.set(glowColor)}
          transparent
          opacity={isHole ? 0.55 : 0.35 + body.glow * 0.45}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Selection ring */}
      {selected && (
        <mesh rotation-x={-Math.PI / 2} renderOrder={15}>
          <ringGeometry args={[body.radius * 1.45, body.radius * 1.6, 64]} />
          <meshBasicMaterial
            color="#58e6ff"
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  )
}
