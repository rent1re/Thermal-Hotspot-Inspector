/**
 * Regular 2D grid of cells. Temperatures are stored in a flat Float64Array in
 * degrees Celsius, row by row: index = j * nx + i, where i is the column (x)
 * and j is the row (y). Row 0 is at y = 0 (the top of the screen in the UI).
 * Each value is the temperature at the CENTRE of a cell.
 */
export interface GridSpec {
  /** plate size in x, metres */
  lengthX: number
  /** plate size in y, metres */
  lengthY: number
  /** plate thickness, metres (used later for heat loss from the faces) */
  thickness: number
  nx: number
  ny: number
}

export class Grid {
  readonly nx: number
  readonly ny: number
  readonly lengthX: number
  readonly lengthY: number
  readonly thickness: number
  readonly dx: number
  readonly dy: number
  /** current temperatures, deg C */
  T: Float64Array

  constructor(spec: GridSpec, initialTemperature: number) {
    const { lengthX, lengthY, thickness, nx, ny } = spec
    if (!(lengthX > 0 && lengthY > 0 && thickness > 0)) {
      throw new RangeError('Plate sizes and thickness must be positive')
    }
    if (!Number.isInteger(nx) || !Number.isInteger(ny) || nx < 3 || ny < 3) {
      throw new RangeError('nx and ny must be integers of at least 3')
    }
    this.nx = nx
    this.ny = ny
    this.lengthX = lengthX
    this.lengthY = lengthY
    this.thickness = thickness
    this.dx = lengthX / nx
    this.dy = lengthY / ny
    this.T = new Float64Array(nx * ny).fill(initialTemperature)
  }

  get size(): number {
    return this.nx * this.ny
  }

  /** area of one cell, m^2 */
  get cellArea(): number {
    return this.dx * this.dy
  }

  /** volume of one cell, m^3 */
  get cellVolume(): number {
    return this.dx * this.dy * this.thickness
  }

  index(i: number, j: number): number {
    return j * this.nx + i
  }

  /** x coordinate of the centre of column i, metres */
  centreX(i: number): number {
    return (i + 0.5) * this.dx
  }

  /** y coordinate of the centre of row j, metres */
  centreY(j: number): number {
    return (j + 0.5) * this.dy
  }

  /** cell column and row that contain the point (x, y); clamped to the plate */
  cellAt(x: number, y: number): { i: number; j: number } {
    const i = Math.min(this.nx - 1, Math.max(0, Math.floor(x / this.dx)))
    const j = Math.min(this.ny - 1, Math.max(0, Math.floor(y / this.dy)))
    return { i, j }
  }

  fill(value: number): void {
    this.T.fill(value)
  }
}
