import type { Grid } from './grid'
import { STEFAN_BOLTZMANN, celsiusToKelvin } from './constants'
import { thermalDiffusivity, type Material } from './materials'

export interface ExtraLosses {
  /** convection coefficient on the four plate edges, W/(m^2 K); 0 = insulated edges */
  edgeH?: number
  /** linearized radiation coefficient of the faces, W/(m^2 K); see radiationCoefficient() */
  radiationH?: number
}

/**
 * Largest time step for which the explicit (FTCS) scheme is stable.
 *
 * The new temperature of a cell is a sum of the old values with weights. The
 * weight of the cell's own old value is
 *   1 - (conduction terms) - beta - (edge terms),
 * with rx = alpha dt/dx^2, ry = alpha dt/dy^2, beta = 2 h_total dt/(rho cp L).
 * All weights must stay >= 0 (this also keeps the field inside its initial
 * temperature range). Interior cells, edge cells and corner cells have
 * different weights, so the strictest of the four conditions is used:
 *
 *   interior: dt <= 1 / ( 2 alpha (1/dx^2 + 1/dy^2) + F )
 *   x-edge  : dt <= 1 / ( alpha (2/dx^2 + 1/dy^2) + F + hE/(rho cp dx) )
 *   y-edge  : dt <= 1 / ( alpha (1/dx^2 + 2/dy^2) + F + hE/(rho cp dy) )
 *   corner  : dt <= 1 / ( alpha (1/dx^2 + 1/dy^2) + F + hE/(rho cp) (1/dx + 1/dy) )
 *
 * where F = 2 (h + h_rad) / (rho cp L). `h` is the face convection coefficient.
 */
export function maxStableDt(
  grid: Grid,
  material: Material,
  h: number,
  extra: ExtraLosses = {},
): number {
  const alpha = thermalDiffusivity(material)
  const rc = material.rho * material.cp
  const ix = 1 / (grid.dx * grid.dx)
  const iy = 1 / (grid.dy * grid.dy)
  const F = (2 * (h + (extra.radiationH ?? 0))) / (rc * grid.thickness)
  const hE = extra.edgeH ?? 0
  const interior = 2 * alpha * (ix + iy) + F
  const worst = Math.max(
    interior,
    alpha * (2 * ix + iy) + F + hE / (rc * grid.dx),
    alpha * (ix + 2 * iy) + F + hE / (rc * grid.dy),
    alpha * (ix + iy) + F + (hE / rc) * (1 / grid.dx + 1 / grid.dy),
  )
  return 1 / worst
}

/**
 * Linearized radiation coefficient h_rad = 4 eps sigma T^3 (T in kelvin, from a
 * temperature in deg C). It is the slope of the radiated power, so it is what
 * the stability limit needs.
 */
export function radiationCoefficient(emissivity: number, temperatureC: number): number {
  const tk = celsiusToKelvin(temperatureC)
  return 4 * emissivity * STEFAN_BOLTZMANN * tk * tk * tk
}

/**
 * Biot number of a thin plate cooled from both faces: Bi = h (L/2) / k.
 * If Bi is small (below about 0.1) the temperature across the thickness is nearly
 * uniform, so the 2D thin-plate model is valid.
 */
export function biotNumber(h: number, thickness: number, k: number): number {
  return (h * (thickness / 2)) / k
}

export const BIOT_LIMIT = 0.1

/** time constant of a uniform plate cooled by its two faces: tau = rho cp L / (2 h), seconds */
export function faceTimeConstant(material: Material, thickness: number, h: number): number {
  return (material.rho * material.cp * thickness) / (2 * h)
}
