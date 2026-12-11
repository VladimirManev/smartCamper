/**
 * Event table filters. Keys are the checkbox ids. Values are the stored names.
 */

const WHAT_FILTERS = {
  alarm: ["Alarm"],
  audio: ["Audio"],
  battery: ["Battery"],
  boiler: ["Boiler"],
  door: ["Door"],
  floor: ["Central 1 floor", "Central 2 floor", "Bathroom floor", "Podium floor"],
  "fresh-water": ["Fresh water"],
  fridge: ["Fridge"],
  "gray-water": ["Gray water"],
  heater: ["Heater"],
  inverter: ["Inverter"],
  lights: ["Kitchen light", "Main light", "Bathroom light", "Bedroom light", "Ambient light"],
  perimeter: ["Perimeter"],
  pump: ["Pump"],
  toilet: ["Toilet"],
  "wc-fan": ["WC Fan"],
};

const FROM_FILTERS = {
  auto: ["auto"],
  button: ["button"],
  dashboard: ["dashboard"],
  scenes: ["All Off", "Cinema", "Cooking", "Drive", "Normal", "Sleep"],
  warnings: ["warnings"],
};

function splitKeys(value) {
  if (value == null) return [];
  const raw = Array.isArray(value) ? value.join(",") : String(value);
  return raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function namesFor(keys, catalog, { passthrough = false } = {}) {
  const names = [];
  for (const key of keys) {
    if (catalog[key]) names.push(...catalog[key]);
    else if (passthrough) names.push(key);
  }
  return names;
}

function optionalTime(value) {
  if (value == null || value === "") return null;
  const time = Number(value);
  return Number.isFinite(time) ? time : null;
}

/**
 * @param {Object} [query]
 * @returns {{ names: string[], origins: string[], fromTs: number|null, toTs: number|null }}
 */
function parseEventFilter({ what, from, fromTs, toTs } = {}) {
  let start = optionalTime(fromTs);
  let end = optionalTime(toTs);
  if (start != null && end != null && end < start) {
    const swap = start;
    start = end;
    end = swap;
  }
  return {
    names: namesFor(splitKeys(what), WHAT_FILTERS),
    // Unknown From keys still match origin literally (e.g. "warnings").
    origins: namesFor(splitKeys(from), FROM_FILTERS, { passthrough: true }),
    fromTs: start,
    toTs: end,
  };
}

/**
 * @param {{ name?: string, origin?: string|null, ts: number }} row
 * @param {{ names: string[], origins: string[], fromTs: number|null, toTs: number|null }} filter
 */
function eventMatches(row, filter) {
  if (filter.names.length && !filter.names.includes(row.name)) return false;
  if (filter.origins.length && !filter.origins.includes(row.origin)) return false;
  if (filter.fromTs != null && row.ts < filter.fromTs) return false;
  if (filter.toTs != null && row.ts > filter.toTs) return false;
  return true;
}

module.exports = {
  WHAT_FILTERS,
  FROM_FILTERS,
  parseEventFilter,
  eventMatches,
};
