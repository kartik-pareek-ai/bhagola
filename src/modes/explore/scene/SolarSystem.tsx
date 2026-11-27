import { useMemo } from 'react'
import { MOONS } from '../../../data/moonData'
import { PLANETS } from '../../../data/planetData'
import { Planet } from './Planet'
import { Moon } from './Moon'
import { OrbitPath } from './OrbitPath'
import { Sun } from './Sun'
import { AsteroidBelt } from './AsteroidBelt'
import { KuiperBelt } from './KuiperBelt'
import { Comet } from './Comet'
import { MilkyWaySky } from './MilkyWaySky'

const planetIds = new Set(PLANETS.map((p) => p.id))

export function SolarSystem({
  onSelectBody,
}: {
  onSelectBody?: (id: string) => void
}) {
  const moonsByParent = useMemo(() => {
    const map = new Map<string, typeof MOONS>()
    for (const m of MOONS) {
      if (!planetIds.has(m.parentId)) continue
      const arr = map.get(m.parentId) ?? []
      arr.push(m)
      map.set(m.parentId, arr)
    }
    return map
  }, [])

  return (
    <group>
      <MilkyWaySky />
      <Sun onSelect={onSelectBody} />
      <AsteroidBelt />
      <KuiperBelt />
      <Comet />
      {PLANETS.map((p) => (
        <group key={p.id}>
          <OrbitPath data={p} />
          <Planet data={p} onSelect={onSelectBody} />
          {(moonsByParent.get(p.id) ?? []).map((m) => (
            <Moon key={m.id} data={m} onSelect={onSelectBody} />
          ))}
        </group>
      ))}
    </group>
  )
}
