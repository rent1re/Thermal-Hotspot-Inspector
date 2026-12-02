import { describe, expect, it } from 'vitest'
import { detectHotspots, Grid } from '../src/engine'

const grid = () => new Grid({ lengthX: 0.04, lengthY: 0.03, thickness: 0.002, nx: 4, ny: 3 }, 25)

describe('hotspot detection', () => {
  it('groups adjacent cells and measures the hottest component', () => {
    const g = grid()
    g.T[g.index(0, 0)] = 80
    g.T[g.index(1, 0)] = 100
    g.T[g.index(1, 1)] = 90
    g.T[g.index(3, 2)] = 75
    const result = detectHotspots(g, 70, 25)
    expect(result.maximumTemperature).toBe(100)
    expect(result.hotspotCellCount).toBe(4)
    expect(result.hotspots).toHaveLength(2)
    expect(result.hotspots[0]).toMatchObject({ cellCount: 3, maxTemperature: 100, temperatureDifference: 75, status: 'critical' })
    expect(result.hotspots[0].area).toBeCloseTo(0.0003)
    expect(result.hotspots[1]).toMatchObject({ cellCount: 1, maxTemperature: 75, status: 'warning' })
  })

  it('includes cells exactly at threshold and reports no region below it', () => {
    const g = grid()
    g.T[g.index(2, 1)] = 60
    expect(detectHotspots(g, 60, 25).hotspots[0].cellCount).toBe(1)
    expect(detectHotspots(g, 60.01, 25).hotspots).toHaveLength(0)
  })

  it('rejects non-finite thresholds', () => {
    expect(() => detectHotspots(grid(), Number.NaN, 20)).toThrow(RangeError)
  })
})
