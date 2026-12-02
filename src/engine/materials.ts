/**
 * Material database.
 *
 * Metals: Incropera & DeWitt, "Fundamentals of Heat and Mass Transfer",
 * Appendix A, Table A.1 (properties at 300 K). Values were cross-checked against
 * several copies of that table.
 *   Copper (pure):   k 401,  rho 8933, cp 385
 *   Aluminum (pure): k 237,  rho 2702, cp 903
 *   Iron (pure):     k 80.2, rho 7870, cp 447
 *   Steel AISI 1010: k 63.9, rho 7832, cp 434
 *
 * Plastic: there is no generic "plastic" row in Incropera, so one real polymer is
 * used: ABS. Manufacturer data (NETZSCH polymer page) gives ranges:
 *   k 0.15-0.20 W/(m K), cp 1.26-1.68 J/(g K), density 1.03-1.07 g/cm3.
 * The values below are the midpoints of those ranges. A Roechling ABS datasheet
 * also lists k = 0.17 W/(m K) and cp = 1.20 kJ/(kg K) for one grade, so the
 * real spread between grades is wide.
 *
 * Emissivity values are reference values for total emissivity near room
 * temperature from published emissivity tables (Omega, Testo, Engineering
 * Toolbox). They depend strongly on surface condition, so they are
 * only defaults and the user can change them in the interface.
 */

export type MaterialId = 'copper' | 'aluminum' | 'steel' | 'iron' | 'plastic'

export interface Material {
  id: MaterialId
  name: string
  /** thermal conductivity, W/(m K) */
  k: number
  /** density, kg/m^3 */
  rho: number
  /** specific heat capacity, J/(kg K) */
  cp: number
  /** default total emissivity of the surface (0..1) */
  emissivity: number
  /** where k, rho and cp come from */
  source: string
  /** meaning of the default emissivity */
  emissivityNote: string
}

export const MATERIALS: Record<MaterialId, Material> = {
  copper: {
    id: 'copper',
    name: 'Copper (pure)',
    k: 401,
    rho: 8933,
    cp: 385,
    emissivity: 0.03,
    source: 'Incropera & DeWitt, Table A.1, 300 K',
    emissivityNote: 'polished copper, about 0.03 (oxidized copper is about 0.6-0.8)',
  },
  aluminum: {
    id: 'aluminum',
    name: 'Aluminum (pure)',
    k: 237,
    rho: 2702,
    cp: 903,
    emissivity: 0.09,
    source: 'Incropera & DeWitt, Table A.1, 300 K',
    emissivityNote: 'commercial aluminum sheet, 0.09 (heavily oxidized 0.20-0.31)',
  },
  steel: {
    id: 'steel',
    name: 'Steel (AISI 1010)',
    k: 63.9,
    rho: 7832,
    cp: 434,
    emissivity: 0.66,
    source: 'Incropera & DeWitt, Table A.1, 300 K',
    emissivityNote: 'rolled sheet steel, 0.66 (polished steel is about 0.07)',
  },
  iron: {
    id: 'iron',
    name: 'Iron (pure)',
    k: 80.2,
    rho: 7870,
    cp: 447,
    emissivity: 0.77,
    source: 'Incropera & DeWitt, Table A.1, 300 K',
    emissivityNote: 'iron with mill scale, 0.77 (sanded iron is about 0.24)',
  },
  plastic: {
    id: 'plastic',
    name: 'Plastic (ABS)',
    k: 0.17,
    rho: 1050,
    cp: 1470,
    emissivity: 0.94,
    source: 'Midpoints of ABS ranges from manufacturer data (NETZSCH); k also matches a Roechling datasheet',
    emissivityNote: 'typical plastics 0.90-0.97 (not measured for ABS specifically)',
  },
}

export const MATERIAL_LIST: Material[] = Object.values(MATERIALS)

/** thermal diffusivity alpha = k / (rho cp), m^2/s */
export function thermalDiffusivity(m: Material): number {
  return m.k / (m.rho * m.cp)
}

/** volumetric heat capacity rho cp, J/(m^3 K) */
export function volumetricHeatCapacity(m: Material): number {
  return m.rho * m.cp
}
