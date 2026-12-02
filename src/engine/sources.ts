import type { Grid } from './grid'

/** Rectangular heat source. x, y is the CENTRE of the rectangle, in metres. */
export interface HeatSource {
  id: string
  x: number
  y: number
  width: number
  height: number
  /** heat power, W */
  power: number
  enabled?: boolean
}

export interface RasterResult {
  /** total power written into the grid, W */
  delivered: number
  /** ids of sources that were ignored (no part of them lies on the plate, or size <= 0) */
  skipped: string[]
}

/**
 * Converts the list of sources into a power-per-cell array (W per cell).
 *
 * Each source spreads its power uniformly over its rectangle. A cell that is
 * only partly covered gets the matching fraction (exact overlap area), so the
 * total power is conserved even for rectangles smaller than one cell. If a
 * rectangle sticks out of the plate, it is clipped to the plate and the full
 * power is spread over the part that remains.
 */
export function rasterizeSources(grid: Grid, sources: HeatSource[], out: Float64Array): RasterResult {
  out.fill(0)
  const skipped: string[] = []
  let delivered = 0
  for (const s of sources) {
    if (s.enabled === false || s.power === 0) continue
    const x0 = Math.max(0, s.x - s.width / 2)
    const x1 = Math.min(grid.lengthX, s.x + s.width / 2)
    const y0 = Math.max(0, s.y - s.height / 2)
    const y1 = Math.min(grid.lengthY, s.y + s.height / 2)
    if (!(s.width > 0 && s.height > 0) || x1 <= x0 || y1 <= y0) {
      skipped.push(s.id)
      continue
    }
    const area = (x1 - x0) * (y1 - y0)
    const iMin = Math.floor(x0 / grid.dx)
    const iMax = Math.min(grid.nx - 1, Math.ceil(x1 / grid.dx) - 1)
    const jMin = Math.floor(y0 / grid.dy)
    const jMax = Math.min(grid.ny - 1, Math.ceil(y1 / grid.dy) - 1)
    for (let j = jMin; j <= jMax; j++) {
      const oy = Math.min(y1, (j + 1) * grid.dy) - Math.max(y0, j * grid.dy)
      if (oy <= 0) continue
      for (let i = iMin; i <= iMax; i++) {
        const ox = Math.min(x1, (i + 1) * grid.dx) - Math.max(x0, i * grid.dx)
        if (ox <= 0) continue
        const p = (s.power * (ox * oy)) / area
        out[grid.index(i, j)] += p
        delivered += p
      }
    }
  }
  return { delivered, skipped }
}
