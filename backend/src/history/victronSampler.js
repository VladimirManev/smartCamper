/**
 * Extract key Victron metrics and decide which readings to write.
 * Thresholds: SOC ≥ 1 pp, V ≥ 0.1 V, A ≥ 0.5 A, solar ≥ 10 W,
 * charging currents ≥ 0.5 A, or ≥ 60 s since last sample for that metric.
 */

const MAX_INTERVAL_MS = 60_000;

const THRESHOLDS = {
  soc: 1,
  voltage: 0.1,
  current: 0.5,
  solar_w: 10,
  solar_a: 0.5,
  orion_output_a: 0.5,
  shore_a: 0.5,
  charge_a: 0.5,
};

const UNITS = {
  soc: "%",
  voltage: "V",
  current: "A",
  solar_w: "W",
  solar_a: "A",
  orion_output_a: "A",
  shore_a: "A",
  charge_a: "A",
};

/**
 * @param {Object|null|undefined} data - Victron status JSON (module-6)
 * @returns {{ soc: number|null, voltage: number|null, current: number|null, solar_w: number|null, solar_a: number|null, orion_output_a: number|null, shore_a: number|null, charge_a: number|null }}
 */
function num(value) {
  return typeof value === "number" && !Number.isNaN(value) ? value : null;
}

function extractVictronMetrics(data) {
  if (!data || typeof data !== "object") {
    return {
      soc: null,
      voltage: null,
      current: null,
      solar_w: null,
      solar_a: null,
      orion_output_a: null,
      shore_a: null,
      charge_a: null,
    };
  }

  const shunt = data.smartshunt;
  const mppt1 = data.mppt1;
  const mppt2 = data.mppt2;
  const orion = data.orion;
  const acCharger = data.acCharger;

  let solar_w = null;
  const p1 = num(mppt1?.pvPower);
  const p2 = num(mppt2?.pvPower);
  if (p1 != null || p2 != null) {
    solar_w = (p1 || 0) + (p2 || 0);
  }

  let solar_a = null;
  const a1 = num(mppt1?.batteryCurrent);
  const a2 = num(mppt2?.batteryCurrent);
  if (a1 != null || a2 != null) {
    solar_a = (a1 || 0) + (a2 || 0);
  }

  const orion_output_a = num(orion?.outputCurrent);
  const shore_a = num(acCharger?.current);

  let charge_a = null;
  if (solar_a != null || orion_output_a != null || shore_a != null) {
    charge_a = (solar_a || 0) + (orion_output_a || 0) + (shore_a || 0);
  }

  return {
    soc: num(shunt?.soc),
    voltage: num(shunt?.voltage),
    current: num(shunt?.current),
    solar_w,
    solar_a,
    orion_output_a,
    shore_a,
    charge_a,
  };
}

/**
 * @param {string} metric
 * @param {number} value
 * @param {{ value: number, ts: number }|undefined} last
 * @param {number} now
 * @returns {boolean}
 */
function shouldWriteMetric(metric, value, last, now) {
  if (value == null || Number.isNaN(value)) {
    return false;
  }
  if (!last) {
    return true;
  }
  if (now - last.ts >= MAX_INTERVAL_MS) {
    return true;
  }
  const threshold = THRESHOLDS[metric];
  if (threshold == null) {
    return true;
  }
  return Math.abs(value - last.value) >= threshold;
}

/**
 * Decide which Victron metrics to persist now.
 * @param {Object} data - Victron status JSON
 * @param {Map<string, { value: number, ts: number }>} lastByMetric
 * @param {number} [now]
 * @returns {Array<{ metric: string, value: number, unit: string, source: string }>}
 */
function selectVictronReadings(data, lastByMetric, now = Date.now()) {
  const metrics = extractVictronMetrics(data);
  const out = [];

  for (const [metric, value] of Object.entries(metrics)) {
    if (!shouldWriteMetric(metric, value, lastByMetric.get(metric), now)) {
      continue;
    }
    out.push({
      metric,
      value,
      unit: UNITS[metric] || null,
      source: "module-6",
    });
  }

  return out;
}

module.exports = {
  extractVictronMetrics,
  selectVictronReadings,
  THRESHOLDS,
  MAX_INTERVAL_MS,
};
