import { describe, expect, it } from 'vitest'
import { MATERIAL_LIST, MATERIALS, thermalDiffusivity } from '../src/engine'

describe('materials', () => {
  it('all properties are physically valid numbers', () => {
    for (const m of MATERIAL_LIST) {
      expect(m.k).toBeGreaterThan(0)
      expect(m.rho).toBeGreaterThan(0)
      expect(m.cp).toBeGreaterThan(0)
      expect(m.emissivity).toBeGreaterThan(0)
      expect(m.emissivity).toBeLessThanOrEqual(1)
      expect(m.source.length).toBeGreaterThan(0)
    }
  })

  // Independent check: alpha = k/(rho cp) must match the alpha column printed in
  // Incropera Table A.1 (in 1e-6 m^2/s). The table rounds, so allow 2 %.
  it.each([
    ['copper', 117e-6],
    ['aluminum', 97.1e-6],
    ['iron', 23.1e-6],
    ['steel', 18.8e-6],
  ] as const)('diffusivity of %s matches the book value', (id, alphaBook) => {
    const alpha = thermalDiffusivity(MATERIALS[id])
    expect(Math.abs(alpha - alphaBook) / alphaBook).toBeLessThan(0.02)
  })

  it('orders conductivity as expected: copper > aluminum > iron > steel > plastic', () => {
    const k = (id: keyof typeof MATERIALS) => MATERIALS[id].k
    expect(k('copper')).toBeGreaterThan(k('aluminum'))
    expect(k('aluminum')).toBeGreaterThan(k('iron'))
    expect(k('iron')).toBeGreaterThan(k('steel'))
    expect(k('steel')).toBeGreaterThan(k('plastic'))
  })

  it('plastic values lie inside the cited ABS ranges', () => {
    const p = MATERIALS.plastic
    expect(p.k).toBeGreaterThanOrEqual(0.15)
    expect(p.k).toBeLessThanOrEqual(0.2)
    expect(p.cp).toBeGreaterThanOrEqual(1260)
    expect(p.cp).toBeLessThanOrEqual(1680)
    expect(p.rho).toBeGreaterThanOrEqual(1030)
    expect(p.rho).toBeLessThanOrEqual(1070)
  })
})
