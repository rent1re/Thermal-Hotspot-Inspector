import { describe, expect, it } from 'vitest'
import {
  BIOT_LIMIT,
  Grid,
  HeatSolver,
  MATERIALS,
  biotNumber,
  faceTimeConstant,
  maxStableDt,
  thermalDiffusivity,
} from '../src/engine'

const makeGrid = (nx: number, ny: number, lx: number, ly: number, thick: number, t0: number) =>
  new Grid({ lengthX: lx, lengthY: ly, thickness: thick, nx, ny }, t0)

describe('stability helpers', () => {
  it('maxStableDt equals the hand formula', () => {
    const g = makeGrid(20, 20, 0.1, 0.1, 0.002, 20) // dx = dy = 5 mm
    const m = MATERIALS.aluminum
    const a = thermalDiffusivity(m)
    const expected = 1 / (2 * a * 2 / (0.005 * 0.005) + (2 * 25) / (m.rho * m.cp * 0.002))
    expect(maxStableDt(g, m, 25)).toBeCloseTo(expected, 12)
  })

  it('Biot number: thin metal plate is thin, thick plastic is not', () => {
    expect(biotNumber(25, 0.002, MATERIALS.aluminum.k)).toBeLessThan(BIOT_LIMIT)
    expect(biotNumber(25, 0.02, MATERIALS.plastic.k)).toBeGreaterThan(BIOT_LIMIT)
  })

  it('step() refuses a time step above the limit', () => {
    const s = new HeatSolver(makeGrid(10, 10, 0.1, 0.1, 0.002, 20), {
      material: MATERIALS.copper, ambient: 20, h: 10,
    })
    expect(() => s.step(s.maxDt * 1.5)).toThrow(RangeError)
  })
})

describe('Test 1: lumped cooling (uniform plate, exact formula)', () => {
  // T(t) = Tamb + (T0 - Tamb) exp(-t / tau), tau = rho cp L / (2 h)
  it('matches the exponential after one time constant', () => {
    const m = MATERIALS.aluminum
    const g = makeGrid(20, 20, 0.1, 0.1, 0.002, 100)
    const s = new HeatSolver(g, { material: m, ambient: 20, h: 25 })
    const tau = faceTimeConstant(m, 0.002, 25)
    s.advance(tau)
    const expected = 20 + 80 * Math.exp(-1)
    for (const t of g.T) expect(Math.abs(t - expected) / 80).toBeLessThan(1e-4)
    expect(s.time).toBeCloseTo(tau, 9)
  })
})

describe('Test 2: energy conservation', () => {
  it('insulated plate with a source: stored energy = P t', () => {
    const g = makeGrid(30, 30, 0.1, 0.1, 0.003, 20)
    const s = new HeatSolver(g, { material: MATERIALS.steel, ambient: 20, h: 0 })
    s.power[g.index(3, 4)] = 2 // 2 W in one corner-ish cell
    s.power[g.index(15, 15)] = 3 // 3 W in the middle
    const e0 = s.internalEnergy()
    s.advance(20)
    const gained = s.internalEnergy() - e0
    expect(Math.abs(gained - 5 * 20) / (5 * 20)).toBeLessThan(1e-10)
    expect(s.energyLost).toBe(0)
  })

  it('with convection: stored change = energy in - energy lost (exact discrete balance)', () => {
    const g = makeGrid(30, 20, 0.15, 0.1, 0.003, 60) // plate starts hotter than the 25 C air
    g.T[g.index(10, 10)] = 120 // extra hot spot
    const s = new HeatSolver(g, { material: MATERIALS.aluminum, ambient: 25, h: 15 })
    s.power[g.index(5, 5)] = 4
    const e0 = s.internalEnergy()
    s.advance(60)
    const dU = s.internalEnergy() - e0
    const balance = s.energyIn - s.energyLost
    expect(s.energyLost).toBeGreaterThan(0)
    expect(Math.abs(dU - balance) / Math.abs(dU)).toBeLessThan(1e-9)
  })
})

describe('Test 3: conduction against an analytic solution', () => {
  // A 1D Gaussian temperature bump spreads as
  // T = T0 + A s0 / s(t) exp(-x^2 / (2 s(t)^2)),  s(t)^2 = s0^2 + 2 alpha t
  it('Gaussian diffusion in steel matches the exact solution', () => {
    const m = MATERIALS.steel
    const nx = 400
    const g = makeGrid(nx, 3, 0.2, 0.03, 0.002, 20)
    const s0 = 0.005
    const A = 50
    const xc = 0.1
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < nx; i++)
        g.T[g.index(i, j)] = 20 + A * Math.exp(-((g.centreX(i) - xc) ** 2) / (2 * s0 * s0))
    const s = new HeatSolver(g, { material: m, ambient: 20, h: 0 })
    const tEnd = 5
    s.advance(tEnd)
    const sig2 = s0 * s0 + 2 * thermalDiffusivity(m) * tEnd
    let num = 0
    let den = 0
    for (let i = 0; i < nx; i++) {
      const x = g.centreX(i) - xc
      const exact = 20 + (A * s0 / Math.sqrt(sig2)) * Math.exp(-(x * x) / (2 * sig2))
      const d = g.T[g.index(i, 1)] - exact
      num += d * d
      den += (exact - 20) ** 2
    }
    expect(Math.sqrt(num / den)).toBeLessThan(0.005) // relative L2 error below 0.5 %
  })
})

describe('Test 4: stability limit', () => {
  const checker = (dtFactor: number, steps: number) => {
    const g = makeGrid(20, 20, 0.1, 0.1, 0.002, 0)
    for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) g.T[g.index(i, j)] = (i + j) % 2 ? 100 : 0
    const s = new HeatSolver(g, { material: MATERIALS.copper, ambient: 0, h: 0 })
    const dt = s.maxDt * dtFactor
    for (let n = 0; n < steps; n++) s.step(dt, true)
    return g.T
  }

  it('below the limit the temperatures stay inside the initial range (0..100)', () => {
    const T = checker(0.95, 300)
    expect(Math.min(...T)).toBeGreaterThanOrEqual(-1e-9)
    expect(Math.max(...T)).toBeLessThanOrEqual(100 + 1e-9)
  })

  it('above the limit the solution blows up', () => {
    const T = checker(1.2, 300)
    expect(Math.max(...T.map(Math.abs))).toBeGreaterThan(1e6)
  })
})

describe('Test 5: symmetry', () => {
  it('a centred source gives a left-right and top-bottom symmetric field', () => {
    const g = makeGrid(41, 41, 0.1, 0.1, 0.002, 20)
    const s = new HeatSolver(g, { material: MATERIALS.aluminum, ambient: 20, h: 10 })
    s.power[g.index(20, 20)] = 5
    s.advance(10)
    let maxAsym = 0
    for (let j = 0; j < 41; j++)
      for (let i = 0; i < 41; i++) {
        const t = g.T[g.index(i, j)]
        maxAsym = Math.max(maxAsym, Math.abs(t - g.T[g.index(40 - i, j)]), Math.abs(t - g.T[g.index(i, 40 - j)]))
      }
    expect(maxAsym).toBeLessThan(1e-9)
  })
})
