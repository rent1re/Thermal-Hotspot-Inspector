import type { Grid } from './grid'

/** Connected region whose cell temperature is at or above the alert threshold. */
export interface Hotspot {
  id: number
  cellCount: number
  area: number
  centroid: { x: number; y: number }
  bounds: { x: number; y: number; width: number; height: number }
  maxTemperature: number
  temperatureDifference: number
  status: 'warning' | 'critical'
}

export interface HotspotAnalysis {
  threshold: number
  maximumTemperature: number
  hotspotCellCount: number
  hotspots: Hotspot[]
}

/** Find 4-neighbour connected areas at/above threshold in the current simulation field. */
export function detectHotspots(grid: Grid, threshold: number, ambient: number, criticalAbove = 20): HotspotAnalysis {
  if (!Number.isFinite(threshold) || !Number.isFinite(ambient) || !Number.isFinite(criticalAbove)) {
    throw new RangeError('Hotspot temperatures must be finite numbers')
  }
  const seen = new Uint8Array(grid.size)
  const queue = new Int32Array(grid.size)
  const regions: Hotspot[] = []
  let maximumTemperature = -Infinity
  let hotspotCellCount = 0
  const T = grid.T

  for (let index = 0; index < T.length; index++) {
    maximumTemperature = Math.max(maximumTemperature, T[index])
    if (seen[index] || T[index] < threshold) continue
    let head = 0
    let tail = 0
    queue[tail++] = index
    seen[index] = 1
    let cellCount = 0
    let maxTemperature = -Infinity
    let sumX = 0
    let sumY = 0
    let minI = grid.nx
    let minJ = grid.ny
    let maxI = -1
    let maxJ = -1
    while (head < tail) {
      const cell = queue[head++]
      const i = cell % grid.nx
      const j = Math.floor(cell / grid.nx)
      cellCount++
      maxTemperature = Math.max(maxTemperature, T[cell])
      sumX += grid.centreX(i)
      sumY += grid.centreY(j)
      minI = Math.min(minI, i); maxI = Math.max(maxI, i)
      minJ = Math.min(minJ, j); maxJ = Math.max(maxJ, j)
      const neighbours = [i > 0 ? cell - 1 : -1, i + 1 < grid.nx ? cell + 1 : -1,
        j > 0 ? cell - grid.nx : -1, j + 1 < grid.ny ? cell + grid.nx : -1]
      for (const next of neighbours) {
        if (next >= 0 && !seen[next] && T[next] >= threshold) {
          seen[next] = 1
          queue[tail++] = next
        }
      }
    }
    hotspotCellCount += cellCount
    regions.push({
      id: regions.length + 1,
      cellCount,
      area: cellCount * grid.cellArea,
      centroid: { x: sumX / cellCount, y: sumY / cellCount },
      bounds: { x: minI * grid.dx, y: minJ * grid.dy, width: (maxI - minI + 1) * grid.dx, height: (maxJ - minJ + 1) * grid.dy },
      maxTemperature,
      temperatureDifference: maxTemperature - ambient,
      status: maxTemperature >= threshold + criticalAbove ? 'critical' : 'warning',
    })
  }
  regions.sort((a, b) => b.maxTemperature - a.maxTemperature)
  regions.forEach((region, index) => { region.id = index + 1 })
  return { threshold, maximumTemperature, hotspotCellCount, hotspots: regions }
}
