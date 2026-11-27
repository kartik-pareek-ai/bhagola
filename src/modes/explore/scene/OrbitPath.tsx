import { useMemo } from 'react'
import * as THREE from 'three'
import type { PlanetData } from '../../../data/planetData'
import { orbitDistanceAU } from '../../../data/planetData'
import { useViewStore } from '../../../state/useViewStore'

export function OrbitPath({ data }: { data: PlanetData }) {
  const visible = useViewStore((s) => s.orbitLines)
  const geometry = useMemo(() => {
    const a = orbitDistanceAU(data.distanceAU)
    const e = data.eccentricity
    const pts: THREE.Vector3[] = []
    const incl = THREE.MathUtils.degToRad(data.inclinationDeg)
    for (let i = 0; i <= 256; i++) {
      const t = (i / 256) * Math.PI * 2
      const E = t + e * Math.sin(t)
      const x = a * (Math.cos(E) - e)
      const z = a * Math.sqrt(1 - e * e) * Math.sin(E)
      pts.push(new THREE.Vector3(x, 0, z))
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    geo.rotateX(incl)
    return geo
  }, [data])

  if (!visible) return null

  return (
    <lineLoop geometry={geometry}>
      <lineBasicMaterial color="#2a4a5f" transparent opacity={0.55} />
    </lineLoop>
  )
}
