import { describe, expect, it } from 'vitest'
import { Grid } from '../src/engine'

const spec = { lengthX: 0.2, lengthY: 0.1, thickness: 0.002, nx: 100, ny: 50 }

describe('Grid', () => {
  it('computes cell sizes, area and volume', () => {
    const g = new Grid(spec, 25)
    expect(g.dx).toBeCloseTo(0.002, 12)
    expect(g.dy).toBeCloseTo(0.002, 12)
    expect(g.cellArea).toBeCloseTo(4e-6, 15)
    expect(g.cellVolume).toBeCloseTo(8e-9, 18)
    expect(g.size).toBe(5000)
  })

  it('starts with the initial temperature everywhere', () => {
    const g = new Grid(spec, 30)
    expect(g.T.every((t) => t === 30)).toBe(true)
  })

  it('maps (i, j) to a flat index row by row', () => {
    const g = new Grid(spec, 0)
    expect(g.index(0, 0)).toBe(0)
    expect(g.index(99, 0)).toBe(99)
    expect(g.index(0, 1)).toBe(100)
    expect(g.index(99, 49)).toBe(4999)
  })

  it('gives cell centres and finds the cell of a point', () => {
    const g = new Grid(spec, 0)
    expect(g.centreX(0)).toBeCloseTo(0.001, 12)
    expect(g.centreY(49)).toBeCloseTo(0.099, 12)
    expect(g.cellAt(0.0505, 0.0205)).toEqual({ i: 25, j: 10 })
  })

  it('clamps points outside the plate to the edge cells', () => {
    const g = new Grid(spec, 0)
    expect(g.cellAt(-1, -1)).toEqual({ i: 0, j: 0 })
    expect(g.cellAt(5, 5)).toEqual({ i: 99, j: 49 })
  })

  it('rejects invalid specifications', () => {
    expect(() => new Grid({ ...spec, nx: 2 }, 0)).toThrow(RangeError)
    expect(() => new Grid({ ...spec, lengthX: 0 }, 0)).toThrow(RangeError)
    expect(() => new Grid({ ...spec, ny: 10.5 }, 0)).toThrow(RangeError)
  })
})
