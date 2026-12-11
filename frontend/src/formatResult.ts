const SIGNIFICANT_DIGITS = 12

/** Display text for an API number. Hides binary floating-point noise. */
export function formatResult(value: number): string {
  if (!Number.isFinite(value)) {
    return String(value)
  }
  const rounded = Number(value.toPrecision(SIGNIFICANT_DIGITS))
  if (Object.is(rounded, -0)) {
    return '0'
  }
  return String(rounded)
}
