/** Stefan-Boltzmann constant, W/(m^2 K^4) (CODATA value) */
export const STEFAN_BOLTZMANN = 5.670374419e-8
/** offset between Celsius and Kelvin */
export const KELVIN_OFFSET = 273.15

export const celsiusToKelvin = (c: number): number => c + KELVIN_OFFSET
export const kelvinToCelsius = (k: number): number => k - KELVIN_OFFSET
