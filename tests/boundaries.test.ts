import { describe, expect, it } from 'vitest'
import { STEFAN_BOLTZMANN, Grid, HeatSolver, MATERIALS, celsiusToKelvin } from '../src/engine'

const mk = (nx: number, ny: number, lx: number, ly: number, th: number, t0: number) =>
  new Grid({ lengthX: lx, lengthY: ly, thickness: th, nx, ny }, t0)
const mean = (a: Float64Array) => a.reduce((s, v) => s + v, 0) / a.length

describe('Test 6: steady state with convection', () => {
  it('uniform source over the whole plate: T = Tamb + P / (2 h A)', () => {
    const g = mk(20, 20, 0.1, 0.1, 0.002, 20)
    const s = new HeatSolver(g, { material: MATERIALS.aluminum, ambient: 20, h: 25 })
    s.setSources([{ id: 'all', x: 0.05, y: 0.05, width: 0.1, height: 0.1, power: 20 }])
    s.advance(1000) // about 10 time constants (tau = 98 s)
    const expected = 20 + 20 / (2 * 25 * 0.01)
    for (const t of g.T) expect(Math.abs(t - expected)).toBeLessThan(0.01)
  })

  it('localized source: at steady state the loss rate equals the source power', () => {
    const g = mk(30, 30, 0.1, 0.1, 0.002, 20)
    const s = new HeatSolver(g, { material: MATERIALS.aluminum, ambient: 20, h: 25, edgeConvection: true })
    s.setSources([{ id: 'a', x: 0.03, y: 0.04, width: 0.01, height: 0.01, power: 8 }])
    s.advance(1500)
    const lost0 = s.energyLost
    s.advance(100)
    const lossRate = (s.energyLost - lost0) / 100
    expect(Math.abs(lossRate - 8) / 8).toBeLessThan(2e-3)
  })
})

describe('Test 7: radiation', () => {
  const sigma = STEFAN_BOLTZMANN
  it('uniform plate cooling by radiation matches an independent RK4 integration', () => {
    const m = MATERIALS.aluminum
    const g = mk(10, 10, 0.1, 0.1, 0.002, 300)
    const eps = 0.9
    const s = new HeatSolver(g, { material: m, ambient: 20, h: 0, emissivity: eps })
    s.advance(300)
    // independent reference: dT/dt = -(2 eps sigma / (rho cp L)) (Tk^4 - Ta^4)
    const ta4 = celsiusToKelvin(20) ** 4
    const f = (tk: number) => (-2 * eps * sigma * (tk ** 4 - ta4)) / (m.rho * m.cp * 0.002)
    let tk = celsiusToKelvin(300)
    const h = 0.01
    for (let n = 0; n < 30000; n++) {
      const k1 = f(tk)
      const k2 = f(tk + (h / 2) * k1)
      const k3 = f(tk + (h / 2) * k2)
      const k4 = f(tk + h * k3)
      tk += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
    }
    expect(Math.abs(g.T[0] - (tk - 273.15))).toBeLessThan(0.2)
    expect(s.lostRadiation).toBeGreaterThan(0)
  })

  it('steady state with radiation only: Tk^4 = Ta^4 + P / (2 eps sigma A)', () => {
    const g = mk(20, 20, 0.1, 0.1, 0.002, 20)
    const eps = 0.9
    const s = new HeatSolver(g, { material: MATERIALS.aluminum, ambient: 20, h: 0, emissivity: eps })
    s.setSources([{ id: 'all', x: 0.05, y: 0.05, width: 0.1, height: 0.1, power: 20 }])
    s.advance(6000)
    const tk = (celsiusToKelvin(20) ** 4 + 20 / (2 * eps * sigma * 0.01)) ** 0.25
    expect(Math.abs(mean(g.T) - (tk - 273.15))).toBeLessThan(0.05)
  })
})

describe('Test 8: edge convection', () => {
  it('copper plate with face + edge convection follows the lumped formula', () => {
    // lumped: tau = rho cp A L / (h (2 A + P L)); copper has a tiny Biot number
    const m = MATERIALS.copper
    const g = mk(20, 20, 0.1, 0.1, 0.002, 100)
    const h = 100
    const s = new HeatSolver(g, { material: m, ambient: 20, h, edgeConvection: true })
    const A = 0.01
    const PL = 0.4 * 0.002 // perimeter x thickness = edge area
    const tau = (m.rho * m.cp * A * 0.002) / (h * (2 * A + PL))
    s.advance(tau)
    expect(Math.abs(mean(g.T) - (20 + 80 * Math.exp(-1)))).toBeLessThan(1)
    expect(s.lostEdges).toBeGreaterThan(0)
  })

  it('edge cells cool faster than the centre when the edges convect', () => {
    const g = mk(20, 20, 0.1, 0.1, 0.002, 100)
    const s = new HeatSolver(g, { material: MATERIALS.copper, ambient: 20, h: 50, edgeConvection: true })
    s.advance(5)
    expect(s.lostEdges).toBeGreaterThan(0)
    expect(g.T[g.index(0, 0)]).toBeLessThan(g.T[g.index(10, 10)])
  })
})

describe('Test 9: exact energy balance with everything switched on', () => {
  it('stored energy change = energy in - (faces + radiation + edges)', () => {
    const g = mk(30, 24, 0.15, 0.12, 0.003, 90)
    g.T[g.index(12, 9)] = 250
    const s = new HeatSolver(g, {
      material: MATERIALS.steel, ambient: 25, h: 20, emissivity: 0.7, edgeConvection: true,
    })
    s.setSources([
      { id: 'a', x: 0.04, y: 0.03, width: 0.01, height: 0.01, power: 6 },
      { id: 'b', x: 0.1, y: 0.08, width: 0.02, height: 0.01, power: 3 },
    ])
    const e0 = s.internalEnergy()
    s.advance(80)
    const dU = s.internalEnergy() - e0
    const balance = s.energyIn - s.energyLost
    expect(s.lostRadiation).toBeGreaterThan(0)
    expect(s.lostEdges).toBeGreaterThan(0)
    expect(Math.abs(dU - balance) / Math.abs(dU)).toBeLessThan(1e-9)
  })
})

describe('Test 10: stability with edges and radiation', () => {
  it('corner cell weight is exactly zero at the limit when edge loss dominates', () => {
    const g = mk(20, 20, 0.1, 0.1, 0.002, 0)
    g.T[g.index(0, 0)] = 100
    const s = new HeatSolver(g, { material: MATERIALS.plastic, ambient: 0, h: 1e4, edgeConvection: true })
    s.step(s.maxDt)
    expect(Math.abs(g.T[g.index(0, 0)])).toBeLessThan(1e-7)
  })

  it('max limit is lower with edge convection than without', () => {
    const g = mk(20, 20, 0.1, 0.1, 0.002, 20)
    const a = new HeatSolver(g, { material: MATERIALS.plastic, ambient: 20, h: 1e4 })
    const b = new HeatSolver(g, { material: MATERIALS.plastic, ambient: 20, h: 1e4, edgeConvection: true })
    expect(b.maxDt).toBeLessThan(a.maxDt)
  })

  it('a hot plate cooled by radiation never drops below ambient or oscillates', () => {
    const g = mk(15, 15, 0.1, 0.1, 0.001, 700)
    const s = new HeatSolver(g, { material: MATERIALS.copper, ambient: 20, h: 5, emissivity: 0.95 })
    let prev = Infinity
    for (let n = 0; n < 40; n++) {
      s.advance(5)
      const t = g.T[0]
      expect(t).toBeLessThanOrEqual(prev + 1e-9)
      expect(t).toBeGreaterThanOrEqual(20 - 1e-9)
      prev = t
    }
  })
})
