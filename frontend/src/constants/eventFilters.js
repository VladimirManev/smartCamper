/**
 * Checkbox ids for the events filter. Labels match the history table.
 */

export const WHAT_OPTIONS = [
  { id: "alarm", label: "Alarm" },
  { id: "audio", label: "Audio" },
  { id: "battery", label: "Battery" },
  { id: "boiler", label: "Boiler" },
  { id: "door", label: "Door" },
  { id: "floor", label: "Floor" },
  { id: "fresh-water", label: "Fresh water" },
  { id: "fridge", label: "Fridge" },
  { id: "gray-water", label: "Gray water" },
  { id: "heater", label: "Heater" },
  { id: "inverter", label: "Inverter" },
  { id: "lights", label: "Lights" },
  { id: "perimeter", label: "Perimeter" },
  { id: "pump", label: "Pump" },
  { id: "toilet", label: "Toilet" },
  { id: "wc-fan", label: "WC Fan" },
];

export const FROM_OPTIONS = [
  { id: "auto", label: "Auto" },
  { id: "button", label: "Button" },
  { id: "dashboard", label: "Dashboard" },
  { id: "scenes", label: "Scenes" },
  { id: "warnings", label: "Warnings" },
];

export const EMPTY_EVENT_FILTER = {
  what: [],
  from: [],
  fromDate: "",
  fromHour: "",
  fromMinute: "",
  toDate: "",
  toHour: "",
  toMinute: "",
};

/** Today, from 00:00 through 23:59. */
export function defaultEventFilter(now = new Date()) {
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  return {
    what: [],
    from: [],
    fromDate: date,
    fromHour: "0",
    fromMinute: "0",
    toDate: date,
    toHour: "23",
    toMinute: "59",
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function pad2(n) {
  return String(n).padStart(2, "0");
}

/** Dates still inside the 30-day log, newest first. */
export function eventFilterDates(now = new Date()) {
  const days = [];
  for (let ago = 0; ago <= 30; ago += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago);
    const value = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    days.push({ value, label: `${date.getDate()} ${MONTHS[date.getMonth()]}` });
  }
  return days;
}

export const EVENT_FILTER_HOURS = Array.from({ length: 24 }, (_, hour) => ({
  value: String(hour),
  label: pad2(hour),
}));

export const EVENT_FILTER_MINUTES = Array.from({ length: 60 }, (_, minute) => ({
  value: String(minute),
  label: pad2(minute),
}));

/**
 * From is the start of the chosen minute. To includes that whole minute.
 * @param {typeof EMPTY_EVENT_FILTER} filter
 * @returns {{ fromTs: number|null, toTs: number|null }}
 */
export function eventFilterRange(filter) {
  const fromTs = bound(filter.fromDate, filter.fromHour, filter.fromMinute, false);
  const toTs = bound(filter.toDate, filter.toHour, filter.toMinute, true);
  if (fromTs != null && toTs != null && toTs < fromTs) {
    return { fromTs: toTs, toTs: fromTs };
  }
  return { fromTs, toTs };
}

function clockPart(value, max, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : fallback;
}

function bound(date, hour, minute, end) {
  if (!date) return null;
  const parts = date.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
  const h = clockPart(hour, 23, end ? 23 : 0);
  const min = clockPart(minute, 59, end ? 59 : 0);
  const [year, month, day] = parts;
  if (end) return new Date(year, month - 1, day, h, min, 59, 999).getTime();
  return new Date(year, month - 1, day, h, min, 0, 0).getTime();
}

export function eventFilterIsActive(filter) {
  return (
    filter.what.length > 0 ||
    filter.from.length > 0 ||
    Boolean(filter.fromDate) ||
    Boolean(filter.toDate)
  );
}
