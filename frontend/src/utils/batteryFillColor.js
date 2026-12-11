/**
 * Battery fill color by state of charge (%).
 * ≤20 red, 21–50 yellow, >50 green.
 */

export const BATTERY_CRITICAL_MAX = 20;

/**
 * @param {number|null|undefined} percent
 * @returns {boolean}
 */
export function isBatteryCritical(percent) {
  return (
    percent !== null &&
    percent !== undefined &&
    !Number.isNaN(Number(percent)) &&
    Number(percent) <= BATTERY_CRITICAL_MAX
  );
}

export function getBatteryFillColor(percent) {
  if (percent === null || percent === undefined || Number.isNaN(Number(percent))) {
    return null;
  }
  const p = Math.min(100, Math.max(0, Number(percent)));
  if (p <= BATTERY_CRITICAL_MAX) return "#ef4444";
  if (p <= 50) return "#eab308";
  return "#22c55e";
}
