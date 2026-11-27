import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { MoonData } from '../../../data/moonData'
import { moonOrbitUnits, moonRadiusUnits, getMoonInterior } from '../../../data/moonData'
import { orbitPeriodSeconds, spinPeriodSeconds, type PlanetData } from '../../../data/planetData'
import { createPlanetSurfaceMaterial, createAtmosphereMaterial } from './materials'
import { bodyRegistry } from './bodyRegistry'
import { useSimClock } from '../../../state/useSimClock'
import { PLANET_TEXTURES } from '../../../data/textureFiles'
import { loadTextureQueued } from '../../../utils/textureLoader'

const TAU = Math.PI * 2

const tmp = new THREE.Vector3()
const tmpParent = new THREE.Vector3()

function asPlanetData(m: MoonData): PlanetData {
  return {
    id: m.id,
    name: m.name,
    radiusKm: m.radiusKm,
    distanceAU: 0,
    orbitalPeriodDays: m.orbitalPeriodDays,
    rotationHours: m.rotationHours,
    axialTiltDeg: m.axialTiltDeg,
    inclinationDeg: m.orbitInclinationDeg ?? 0,
    eccentricity: 0,
    orbitDirection: m.orbitDirection,
    palette: m.palette,
    atmosphereColor: m.atmosphereColor,
    atmosphereIntensity: m.atmosphereIntensity,
    description: m.description,
  }
}

// A moon orbiting its parent body. The orbit center tracks the parent's live
// world position each frame, so moons stay glued to moving planets.
export function Moon({ data, onSelect }: { data: MoonData; onSelect?: (id: string) => void }) {
  const orbitAngle = useRef(Math.random() * TAU)
  const posGroup = useRef<THREE.Group>(null)
  const spinGroup = useRef<THREE.Group>(null)
  const meshRef = useRef<THREE.Mesh>(null)

  const pseudo = useMemo(() => asPlanetData(data), [data])
  const radius = moonRadiusUnits(data)
  const period = Math.max(90, orbitPeriodSeconds(data.orbitalPeriodDays))
  const spin = Math.max(30, spinPeriodSeconds(data.rotationHours)) * Math.sign(data.rotationHours || 1)

  const { surface, atmosphere, surfaceUniforms } = useMemo(() => {
    const { material, uniforms } = createPlanetSurfaceMaterial(pseudo)
    const atm = createAtmosphereMaterial(data.atmosphereColor, data.atmosphereIntensity)
    return { surface: material, atmosphere: atm, surfaceUniforms: uniforms }
  }, [pseudo, data])

  // NASA equirectangular texture into the shared surface shader.
  useEffect(() => {
    const tex = PLANET_TEXTURES[data.id]
    if (!tex?.map) return
    return loadTextureQueued(tex.map, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = THREE.RepeatWrapping
      surfaceUniforms.uMap.value = t
      surfaceUniforms.uUseMap.value = 1
      surface.needsUpdate = true
    })
  }, [data.id, surface, surfaceUniforms])

  // Register for raycast targeting / telemetry / surface explorer.
  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    bodyRegistry.register({
      id: data.id,
      object: mesh,
      radiusUnits: radius,
      planet: pseudo,
      telemetry: getMoonInterior(data.id),
      materials: [surface, atmosphere],
      worldPos: new THREE.Vector3(),
    })
    return () => bodyRegistry.unregister(data.id)
  }, [data.id, radius, pseudo, surface, atmosphere])

  useFrame((_, dt) => {
    const sim = useSimClock.getState()
    const sdt = sim.playing ? dt * sim.rate : 0
    orbitAngle.current =
      (orbitAngle.current + (sdt * TAU * data.orbitDirection) / period) % TAU
    const parent = bodyRegistry.get(data.parentId)
    if (parent) {
      parent.object.getWorldPosition(tmpParent)
    } else {
      tmpParent.set(0, 0, 0)
    }
    const parentR = parent ? parent.radiusUnits : 1.6
    const orbitR = moonOrbitUnits(parentR, data.orbitKm)
    const t = orbitAngle.current
    // Orbit in a plane tilted INCL_RAD about the X axis.
    const ox = orbitR * Math.cos(t)
    const oy = -orbitR * Math.sin(t) * Math.sin(INCL_RAD)
    const oz = orbitR * Math.sin(t) * Math.cos(INCL_RAD)
    if (posGroup.current) {
      posGroup.current.position.set(tmpParent.x + ox, tmpParent.y + oy, tmpParent.z + oz)
    }
    if (spinGroup.current) {
      spinGroup.current.rotation.y += (dt * TAU) / Math.abs(spin)
    }
    if (meshRef.current) {
      meshRef.current.getWorldPosition(tmp)
      const reg = bodyRegistry.get(data.id)
      if (reg) reg.worldPos.copy(tmp)
    }
  })

  return (
    <group ref={posGroup}>
      <group rotation-z={THREE.MathUtils.degToRad(data.axialTiltDeg)}>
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
            <sphereGeometry args={[radius, 32, 32]} />
          </mesh>
          <mesh material={atmosphere} scale={1.06}>
            <sphereGeometry args={[radius, 24, 24]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

const INCL_RAD = 0.12 // slight orbital plane tilt for visual depth
