/**
 * Safely rounds a floating-point number to a specified number of decimal places.
 * Uses Number.EPSILON to avoid floating-point binary drift errors.
 *
 * @param value - The number to round
 * @param decimals - Number of decimal places (defaults to 4)
 * @returns The rounded number
 */
export function roundTo(value: number, decimals: number = 4): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Convenience helper specifically locked to 4 decimal places
 */
export function round4(value: number): number {
  return roundTo(value, 4);
}
