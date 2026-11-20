/**
 * Fetch one page of on/off events, newest first.
 * @param {Object} [options]
 * @param {AbortSignal} [options.signal]
 * @param {number} [options.beforeTs]
 * @param {number} [options.beforeId]
 * @param {string[]} [options.what]
 * @param {string[]} [options.from]
 * @param {number|null} [options.fromTs]
 * @param {number|null} [options.toTs]
 */
import { getBackendHttpBase } from "./getBackendHttpBase";

export const EVENTS_PAGE_SIZE = 100;

export async function fetchHistoryEvents({
  signal,
  beforeTs,
  beforeId,
  what,
  from,
  fromTs,
  toTs,
} = {}) {
  const base = getBackendHttpBase();
  const params = new URLSearchParams({ limit: String(EVENTS_PAGE_SIZE) });
  if (Number.isFinite(beforeTs) && Number.isFinite(beforeId)) {
    params.set("beforeTs", String(beforeTs));
    params.set("beforeId", String(beforeId));
  }
  if (what?.length) params.set("what", what.join(","));
  if (from?.length) params.set("from", from.join(","));
  if (Number.isFinite(fromTs)) params.set("fromTs", String(fromTs));
  if (Number.isFinite(toTs)) params.set("toTs", String(toTs));
  const response = await fetch(`${base}/api/history/events?${params}`, { signal });
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      if (body?.error) detail = body.error;
    } catch (_) {
      // ignore
    }
    throw new Error(detail || `HTTP ${response.status}`);
  }
  return response.json();
}
