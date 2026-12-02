import { STEFAN_BOLTZMANN, celsiusToKelvin } from './constants'
import type { Grid } from './grid'
import type { Material } from './materials'
import { rasterizeSources, type HeatSource, type RasterResult } from './sources'
import { maxStableDt, radiationCoefficient } from './stability'

export interface SolverConfig {
  material: Material
  /** ambient (surrounding air) temperature, deg C */
  ambient: number
  /** convection coefficient, W/(m^2 K); applies to both faces (and to the edges if edgeConvection) */
  h: number
  /** total emissivity of both faces for radiation; 0 switches radiation off */
  emissivity?: number
  /** true: plate edges lose heat by convection with the same h; false: edges are insulated */
  edgeConvection?: boolean
  /** fraction of the stability limit used for the recommended step (default 0.8) */
  safety?: number
}

/**
 * Explicit finite-difference solver (FTCS) for the 2D thin-plate heat equation:
 *
 *   rho cp dT/dt = k (d2T/dx2 + d2T/dy2) + q'''
 *                  - (2 h / L) (T - Ta)                       faces, convection
 *                  - (2 eps sigma / L) (T^4 - Ta^4)           faces, radiation (kelvin)
 *
 * plus, optionally, convection through the four edges. `power` holds the heat
 * source of each cell in watts. All energy that enters or leaves is counted
 * inside the step, so the energy balance can be tested exactly.
 * Radiation from the thin edge surfaces is neglected (very small area).
 */
export class HeatSolver {
  readonly grid: Grid
  readonly material: Material
  readonly safety: number
  ambient: number
  h: number
  emissivity: number
  edgeConvection: boolean
  /** heat source in each cell, W (same indexing as grid.T) */
  power: Float64Array
  /** simulated time, s */
  time = 0
  /** total energy added by the sources, J */
  energyIn = 0
  /** energy lost by convection through the two faces, J */
  lostFaceConvection = 0
  /** energy lost by radiation from the two faces, J */
  lostRadiation = 0
  /** energy lost by convection through the edges, J */
  lostEdges = 0
  private next: Float64Array

  constructor(grid: Grid, config: SolverConfig) {
    if (config.h < 0) throw new RangeError('h must be >= 0')
    const eps = config.emissivity ?? 0
    if (eps < 0 || eps > 1) throw new RangeError('emissivity must be between 0 and 1')
    this.grid = grid
    this.material = config.material
    this.ambient = config.ambient
    this.h = config.h
    this.emissivity = eps
    this.edgeConvection = config.edgeConvection ?? false
    this.safety = config.safety ?? 0.8
    this.power = new Float64Array(grid.size)
    this.next = new Float64Array(grid.size)
  }

  /** total energy lost to the surroundings, J */
  get energyLost(): number {
    return this.lostFaceConvection + this.lostRadiation + this.lostEdges
  }

  /** writes the heat sources into the power array */
  setSources(sources: HeatSource[]): RasterResult {
    return rasterizeSources(this.grid, sources, this.power)
  }

  /** highest temperature on the plate, deg C */
  maxTemperature(): number {
    let m = -Infinity
    const T = this.grid.T
    for (let c = 0; c < T.length; c++) if (T[c] > m) m = T[c]
    return m
  }

  /** stability limit for the current settings (and current temperatures if radiation is on), s */
  get maxDt(): number {
    const radiationH =
      this.emissivity > 0
        ? radiationCoefficient(this.emissivity, Math.max(this.maxTemperature(), this.ambient))
        : 0
    return maxStableDt(this.grid, this.material, this.h, {
      edgeH: this.edgeConvection ? this.h : 0,
      radiationH,
    })
  }

  /** recommended time step = safety * stability limit, s */
  get recommendedDt(): number {
    return this.maxDt * this.safety
  }

  /** heat stored in the plate relative to 0 deg C: sum of rho cp V T, J */
  internalEnergy(): number {
    const { rho, cp } = this.material
    let s = 0
    const T = this.grid.T
    for (let c = 0; c < T.length; c++) s += T[c]
    return rho * cp * this.grid.cellVolume * s
  }

  /**
   * One explicit time step of size dt. Refuses a step above the stability limit
   * unless `unsafe` is true (only used by the stability tests).
   */
  step(dt: number, unsafe = false): void {
    if (!(dt > 0)) throw new RangeError('dt must be positive')
    if (!unsafe && dt > this.maxDt * (1 + 1e-12)) {
      throw new RangeError(`dt = ${dt} exceeds the stable limit ${this.maxDt}`)
    }
    this.stepUnchecked(dt)
  }

  private stepUnchecked(dt: number): void {
    const g = this.grid
    const { nx, ny } = g
    const { k, rho, cp } = this.material
    const rc = rho * cp
    const alpha = k / rc
    const rx = (alpha * dt) / (g.dx * g.dx)
    const ry = (alpha * dt) / (g.dy * g.dy)
    const beta = (2 * this.h * dt) / (rc * g.thickness)
    const qCoef = dt / (rc * g.cellVolume)
    const useRad = this.emissivity > 0
    const radCoef = useRad ? (2 * this.emissivity * STEFAN_BOLTZMANN * dt) / (rc * g.thickness) : 0
    const taK = celsiusToKelvin(this.ambient)
    const ta4 = taK * taK * taK * taK
    const useEdge = this.edgeConvection && this.h > 0
    const eX = useEdge ? (this.h * dt) / (rc * g.dx) : 0
    const eY = useEdge ? (this.h * dt) / (rc * g.dy) : 0
    const T = g.T
    const out = this.next
    const P = this.power
    const Ta = this.ambient
    let powerSum = 0
    let excessSum = 0 // sum of (T - Ta) over cells, before the step
    let radSum = 0 // sum of (T^4 - Ta^4), kelvin, before the step
    let edgeSum = 0 // sum of edge area * (T - Ta), before the step

    for (let j = 0; j < ny; j++) {
      const row = j * nx
      const edgeY = (j === 0 ? 1 : 0) + (j === ny - 1 ? 1 : 0)
      for (let i = 0; i < nx; i++) {
        const c = row + i
        const t = T[c]
        // insulated edge: the missing neighbour is replaced by the cell itself
        const left = i > 0 ? T[c - 1] : t
        const right = i < nx - 1 ? T[c + 1] : t
        const up = j > 0 ? T[c - nx] : t
        const down = j < ny - 1 ? T[c + nx] : t
        let v =
          t +
          rx * (left + right - 2 * t) +
          ry * (up + down - 2 * t) -
          beta * (t - Ta) +
          qCoef * P[c]
        if (useRad) {
          const tk = t + 273.15
          const tk2 = tk * tk
          const d4 = tk2 * tk2 - ta4
          v -= radCoef * d4
          radSum += d4
        }
        if (useEdge) {
          const edgeX = (i === 0 ? 1 : 0) + (i === nx - 1 ? 1 : 0)
          if (edgeX + edgeY > 0) {
            v -= (eX * edgeX + eY * edgeY) * (t - Ta)
            edgeSum += (edgeX * g.dy + edgeY * g.dx) * g.thickness * (t - Ta)
          }
        }
        out[c] = v
        powerSum += P[c]
        excessSum += t - Ta
      }
    }

    this.energyIn += powerSum * dt
    // face loss power of one cell = 2 h A (T - Ta); radiation = 2 eps sigma A (T^4 - Ta^4)
    this.lostFaceConvection += 2 * this.h * g.cellArea * excessSum * dt
    if (useRad) this.lostRadiation += 2 * this.emissivity * STEFAN_BOLTZMANN * g.cellArea * radSum * dt
    if (useEdge) this.lostEdges += this.h * edgeSum * dt
    this.next = g.T
    g.T = out
    this.time += dt
  }

  /**
   * Advance by `duration` seconds using equal stable steps. With radiation on
   * the stability limit depends on the temperature, so it is re-evaluated every
   * 50 steps. Returns the number of steps taken.
   */
  advance(duration: number): number {
    if (!(duration > 0)) return 0
    const chunkSize = this.emissivity > 0 ? 50 : Infinity
    let remaining = duration
    let steps = 0
    while (remaining > 0) {
      const n = Math.max(1, Math.ceil(remaining / this.recommendedDt))
      const dt = remaining / n
      const m = Math.min(n, chunkSize)
      for (let s = 0; s < m; s++) this.stepUnchecked(dt)
      steps += m
      remaining = m === n ? 0 : remaining - m * dt
    }
    return steps
  }
}
