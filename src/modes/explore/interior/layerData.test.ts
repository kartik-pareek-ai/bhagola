import { describe, it, expect } from 'vitest'
import {
  BODY_INTERIORS,
  getBodyInterior,
  layerAtFraction,
  formatPressure,
} from './layerData'

describe('layerData integrity', () => {
  it('covers all 8 planets + pluto + sun', () => {
    const ids = Object.keys(BODY_INTERIORS)
    expect(ids).toHaveLength(10)
    for (const id of ['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune','pluto','sun']) {
      expect(BODY_INTERIORS[id]).toBeDefined()
    }
  })

  it('layers are contiguous, ordered, and span 0→1', () => {
    for (const body of Object.values(BODY_INTERIORS)) {
      const layers = [...body.layers].sort((a, b) => a.innerFrac - b.innerFrac)
      expect(layers[0].innerFrac).toBe(0)
      expect(layers[layers.length - 1].outerFrac).toBeCloseTo(1)
      for (let i = 0; i < layers.length; i++) {
        expect(layers[i].innerFrac).toBeLessThan(layers[i].outerFrac)
        if (i > 0) expect(layers[i].innerFrac).toBeCloseTo(layers[i - 1].outerFrac)
        expect(layers[i].tempK[0]).toBeLessThan(layers[i].tempK[1])
        expect(layers[i].pressureGPa).toBeGreaterThan(0)
      }
    }
  })

  it('layerAtFraction resolves boundaries correctly', () => {
    const earth = getBodyInterior('earth')!
    expect(layerAtFraction(earth, 0.05)?.id).toBe('ic')
    expect(layerAtFraction(earth, 0.4)?.id).toBe('oc')
    expect(layerAtFraction(earth, 0.8)?.id).toBe('mantle')
    expect(layerAtFraction(earth, 0.999)?.id).toBe('crust')
    expect(layerAtFraction(earth, 1.5)?.id).toBe('crust') // clamps to last
  })

  it('formatPressure produces sane strings', () => {
    expect(formatPressure(330)).toContain('GPa')
    expect(formatPressure(23000000)).toContain('10')
    expect(formatPressure(0.001)).toContain('MPa')
  })
})
