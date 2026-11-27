import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PlanetData } from '../../../data/planetData'
import {
  orbitDistanceAU,
  planetRadiusUnits,
  orbitPeriodSeconds,
  spinPeriodSeconds,
} from '../../../data/planetData'
import {
  createPlanetSurfaceMaterial,
  createAtmosphereMaterial,
  createRingMaterial,
} from './materials'
import { bodyRegistry } from './bodyRegistry'
import { useSimClock } from '../../../state/useSimClock'
import { BodyLabel } from './BodyLabel'
import { getBodyInterior } from '../interior/layerData'
import { PLANET_TEXTURES } from '../../../data/textureFiles'
import { loadTextureQueued } from '../../../utils/textureLoader'

const TAU = Math.PI * 2

export interface PlanetProps {
  data: PlanetData
  positionReporter?: (pos: THREE.Vector3) => void
  onSelect?: (id: string) => void
}

export function Planet({ data, positionReporter, onSelect }: PlanetProps) {
  const orbitAngle = useRef(Math.random() * TAU)
  const posGroup = useRef<THREE.Group>(null)
  const spinGroup = useRef<THREE.Group>(null)
  const meshRef = useRef<THREE.Mesh>(null)
  const tmp = useMemo(() => new THREE.Vector3(), [])

  const dist = orbitDistanceAU(data.distanceAU)
  const radius = planetRadiusUnits(data.radiusKm)
  const period = orbitPeriodSeconds(data.orbitalPeriodDays)
  const spin = spinPeriodSeconds(data.rotationHours) * Math.sign(data.rotationHours || 1)

  const { surface, atmosphere, rings, surfaceUniforms } = useMemo(() => {
    const { material, uniforms } = createPlanetSurfaceMaterial(data)
    const atmosphereMaterial = createAtmosphereMaterial(
      data.atmosphereColor,
      data.atmosphereIntensity
    )
    const ringMaterial = data.hasRings ? createRingMaterial() : null
    return { surface: material, atmosphere: atmosphereMaterial, rings: ringMaterial, surfaceUniforms: uniforms }
  }, [data])

  // Load the bundled NASA equirectangular map (+ Earth night-lights) into the
  // surface shader once available; procedural palette remains as fallback.
  useEffect(() => {
    const tex = PLANET_TEXTURES[data.id]
    if (!tex) return
    const cancels: (() => void)[] = []
    const applyMap = (t: THREE.Texture) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = THREE.RepeatWrapping
      surfaceUniforms.uMap.value = t
      surfaceUniforms.uUseMap.value = 1
      surface.needsUpdate = true
    }
    if (tex.map) {
      cancels.push(loadTextureQueued(tex.map, applyMap))
    }
    if (tex.night) {
      cancels.push(
        loadTextureQueued(tex.night, (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          surfaceUniforms.uNightMap.value = t
          surfaceUniforms.uHasNight.value = 1
          surface.needsUpdate = true
        })
      )
    }
    return () => cancels.forEach((c) => c())
  }, [data.id, surface, surfaceUniforms])

  // Register body for raycast targeting / interior dives
  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    bodyRegistry.register({
      id: data.id,
      object: mesh,
      radiusUnits: radius,
      planet: data,
      telemetry: getBodyInterior(data.id),
      materials: [surface, atmosphere, ...(rings ? [rings] : [])],
      worldPos: new THREE.Vector3(),
    })
    return () => bodyRegistry.unregister(data.id)
  }, [data, radius, surface, atmosphere, rings])

  useFrame((_, dt) => {
    const sim = useSimClock.getState()
    const sdt = sim.playing ? dt * sim.rate : 0
    orbitAngle.current =
      (orbitAngle.current + (sdt * TAU * data.orbitDirection) / period) % TAU
    const t = orbitAngle.current
    const e = data.eccentricity
    const E = t + e * Math.sin(t) // first-order eccentric anomaly
    if (posGroup.current) {
      posGroup.current.position.set(
        dist * (Math.cos(E) - e),
        0,
        dist * Math.sqrt(1 - e * e) * Math.sin(E)
      )
    }
    if (spinGroup.current) {
      spinGroup.current.rotation.y += (dt * TAU) / Math.abs(spin)
    }
    if (meshRef.current && positionReporter) {
      meshRef.current.getWorldPosition(tmp)
      positionReporter(tmp)
    }
  })

  const tiltRad = THREE.MathUtils.degToRad(data.axialTiltDeg)
  const inclRad = THREE.MathUtils.degToRad(data.inclinationDeg)

  return (
    <group rotation-x={inclRad}>
      <group ref={posGroup} position={[dist, 0, 0]}>
        <group rotation-z={tiltRad}>
          <group ref={spinGroup}>
            <mesh
              ref={meshRef}
              material={surface}
              onClick={(e) => {
                e.stopPropagation()
                if (e.delta > 6) return
                onSelect?.(data.id)
              }}
            >
              <sphereGeometry args={[radius, 48, 48]} />
            </mesh>
            <mesh material={atmosphere} scale={1.045}>
              <sphereGeometry args={[radius, 32, 32]} />
            </mesh>
            {data.id === 'earth' && PLANET_TEXTURES.earth.clouds && (
              <CloudLayer radius={radius} textureUrl={PLANET_TEXTURES.earth.clouds} />
            )}
          </group>
          <BodyLabel name={data.name} y={radius * 1.9} />
          {rings && (
            <mesh material={rings} rotation-x={-Math.PI / 2} renderOrder={2}>
              <ringGeometry args={[radius * 1.35, radius * 2.35, 128]} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  )
}

// Earth's rotating cloud deck — a transparent textured shell just above the
// surface, spinning slightly faster than the surface for drift.
function CloudLayer({ radius, textureUrl }: { radius: number; textureUrl: string }) {
  const meshRef = useRef<THREE.Mesh>(null)
  const matRef = useRef<THREE.MeshBasicMaterial>(null)

  useEffect(() => {
    return loadTextureQueued(textureUrl, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      if (matRef.current) {
        matRef.current.map = t
        matRef.current.needsUpdate = true
      }
    })
  }, [textureUrl])

  useFrame((_, dt) => {
    if (meshRef.current) meshRef.current.rotation.y += dt * 0.012
  })

  return (
    <mesh ref={meshRef} renderOrder={3}>
      <sphereGeometry args={[radius * 1.012, 48, 48]} />
      <meshBasicMaterial
        ref={matRef}
        transparent
        opacity={0.8}
        depthWrite={false}
      />
    </mesh>
  )
}
