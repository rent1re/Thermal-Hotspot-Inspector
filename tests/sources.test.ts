import { describe, expect, it } from 'vitest'
import { Grid, rasterizeSources, type HeatSource } from '../src/engine'

const g = new Grid({ lengthX: 0.1, lengthY: 0.08, thickness: 0.002, nx: 50, ny: 40 }, 20) // dx = dy = 2 mm
const src = (o: Partial<HeatSource>): HeatSource => ({ id: 's', x: 0.05, y: 0.04, width: 0.01, height: 0.01, power: 10, ...o })
const sum = (a: Float64Array) => a.reduce((s, v) => s + v, 0)

describe('rasterizeSources', () => {
  it('conserves total power for an aligned rectangle', () => {
    const out = new Float64Array(g.size)
    const r = rasterizeSources(g, [src({})], out)
    expect(sum(out)).toBeCloseTo(10, 12)
    expect(r.delivered).toBeCloseTo(10, 12)
  })

  it('conserves power for a rectangle that is not aligned with the cells', () => {
    const out = new Float64Array(g.size)
    rasterizeSources(g, [src({ x: 0.0313, y: 0.0277, width: 0.0071, height: 0.0123, power: 7.5 })], out)
    expect(sum(out)).toBeCloseTo(7.5, 12)
  })

  it('conserves power for a source smaller than one cell', () => {
    const out = new Float64Array(g.size)
    rasterizeSources(g, [src({ width: 0.0005, height: 0.0005, power: 3 })], out)
    expect(sum(out)).toBeCloseTo(3, 12)
  })

  it('puts the centre of power at the centre of the rectangle', () => {
    const out = new Float64Array(g.size)
    const s = src({ x: 0.0417, y: 0.0233, width: 0.012, height: 0.008 })
    rasterizeSources(g, [s], out)
    let mx = 0
    let my = 0
    for (let j = 0; j < g.ny; j++)
      for (let i = 0; i < g.nx; i++) {
        mx += out[g.index(i, j)] * g.centreX(i)
        my += out[g.index(i, j)] * g.centreY(j)
      }
    expect(mx / 10).toBeCloseTo(s.x, 4)
    expect(my / 10).toBeCloseTo(s.y, 4)
  })

  it('clips a source that sticks out of the plate and keeps the full power', () => {
    const out = new Float64Array(g.size)
    rasterizeSources(g, [src({ x: 0, y: 0, width: 0.02, height: 0.02, power: 5 })], out)
    expect(sum(out)).toBeCloseTo(5, 12)
    expect(out[g.index(0, 0)]).toBeGreaterThan(0)
  })

  it('skips sources fully outside the plate, with size 0, or disabled', () => {
    const out = new Float64Array(g.size)
    const r = rasterizeSources(
      g,
      [src({ id: 'out', x: 1, y: 1 }), src({ id: 'zero', width: 0 }), src({ id: 'off', enabled: false })],
      out,
    )
    expect(sum(out)).toBe(0)
    expect(r.skipped).toEqual(['out', 'zero'])
  })

  it('adds several sources together', () => {
    const out = new Float64Array(g.size)
    rasterizeSources(g, [src({ x: 0.03, power: 4 }), src({ x: 0.07, power: 6 })], out)
    expect(sum(out)).toBeCloseTo(10, 12)
  })
})
