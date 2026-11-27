import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createCoronaMaterial } from './materials'
import { bodyRegistry } from './bodyRegistry'
import { BodyLabel } from './BodyLabel'
import { getBodyInterior } from '../interior/layerData'
import { SUN_TEXTURE } from '../../../data/textureFiles'
import { loadTextureQueued } from '../../../utils/textureLoader'

const SUN_RADIUS_UNITS = 5

export function Sun({ onSelect }: { onSelect?: (id: string) => void }) {
  const coronaMat = useMemo(() => createCoronaMaterial(), [])
  const sphereMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffdf8a' }),
    []
  )
  const meshRef = useRef<THREE.Mesh>(null)

  // NASA solar surface map over the procedural base color
  useEffect(() => {
    return loadTextureQueued(SUN_TEXTURE, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      sphereMat.map = t
      sphereMat.needsUpdate = true
    })
  }, [sphereMat])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    bodyRegistry.register({
      id: 'sun',
      object: mesh,
      radiusUnits: SUN_RADIUS_UNITS,
      telemetry: getBodyInterior('sun'),
      materials: [sphereMat],
      worldPos: new THREE.Vector3(),
    })
    return () => bodyRegistry.unregister('sun')
  }, [sphereMat])

  useFrame((state) => {
    coronaMat.uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <group>
      <mesh
        ref={meshRef}
        material={sphereMat}
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta > 6) return
          onSelect?.('sun')
        }}
      >
        <sphereGeometry args={[SUN_RADIUS_UNITS, 48, 48]} />
      </mesh>
      <pointLight intensity={2.4} distance={0} decay={0} color="#fff2d8" />
      <CoronaBillboard material={coronaMat} />
      <BodyLabel name="Sun" y={SUN_RADIUS_UNITS * 1.7} />
    </group>
  )
}

// Camera-facing corona layer
function CoronaBillboard({ material }: { material: THREE.ShaderMaterial }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ camera }) => {
    if (ref.current) ref.current.quaternion.copy(camera.quaternion)
  })
  return (
    <mesh ref={ref} material={material} renderOrder={10}>
      <planeGeometry args={[26, 26]} />
    </mesh>
  )
}
