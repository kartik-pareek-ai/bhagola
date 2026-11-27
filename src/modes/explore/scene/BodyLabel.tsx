import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useViewStore } from '../../../state/useViewStore'

const tmp = new THREE.Vector3()

function textTexture(name: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 96
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  g.font = '700 44px "Rajdhani", "Segoe UI", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = 'rgba(56,189,248,0.9)'
  g.shadowBlur = 14
  g.fillStyle = 'rgba(165,225,255,0.92)'
  g.fillText(name.toUpperCase(), 256, 48)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Camera-facing name sprite — distance-scaled each frame so labels stay
// readable from the overview without DOM portals. Hidden by VIEW > LABELS.
export function BodyLabel({ name, y = 0 }: { name: string; y?: number }) {
  const visible = useViewStore((s) => s.labels)
  const spriteRef = useRef<THREE.Sprite>(null)
  const map = useMemo(() => textTexture(name), [name])

  useFrame(({ camera }) => {
    const s = spriteRef.current
    if (!s) return
    s.getWorldPosition(tmp)
    const d = camera.position.distanceTo(tmp)
    const h = d * 0.028
    s.scale.set(h * (512 / 96), h, 1)
  })

  if (!visible) return null
  return (
    <sprite ref={spriteRef} position={[0, y, 0]} renderOrder={20}>
      <spriteMaterial
        map={map}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </sprite>
  )
}
