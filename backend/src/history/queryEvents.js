/**
 * Recent on/off events for the history table.
 */

const { getHistoryDb } = require("./db");
const { parseEventFilter } = require("./eventFilters");

const DEFAULT_LIMIT = 100;

/**
 * @param {Object} [options]
 * @param {number} [options.limit=100]
 * @param {number} [options.beforeTs] Newest timestamp already shown
 * @param {number} [options.beforeId] Id of that row, so equal timestamps stay in order
 * @param {string} [options.what] Comma-separated What keys
 * @param {string} [options.from] Comma-separated From keys
 * @param {number} [options.fromTs] Inclusive range start, ms
 * @param {number} [options.toTs] Inclusive range end, ms
 * @returns {{ events: Array<{ id: number, ts: number, name: string, state: string|null, origin: string|null, details: string|null }> }}
 */
function queryEvents({ limit = DEFAULT_LIMIT, beforeTs, beforeId, what, from, fromTs, toTs } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_LIMIT, 1), 500);
  const hasCursor = Number.isFinite(beforeTs) && Number.isFinite(beforeId);
  const filter = parseEventFilter({ what, from, fromTs, toTs });
  const where = [];
  const params = [];

  if (filter.names.length) {
    where.push(`summary IN (${filter.names.map(() => "?").join(", ")})`);
    params.push(...filter.names);
  }
  if (filter.origins.length) {
    where.push(`origin IN (${filter.origins.map(() => "?").join(", ")})`);
    params.push(...filter.origins);
  }
  if (filter.fromTs != null) {
    where.push("ts >= ?");
    params.push(filter.fromTs);
  }
  if (filter.toTs != null) {
    where.push("ts <= ?");
    params.push(filter.toTs);
  }
  if (hasCursor) {
    where.push("(ts < ? OR (ts = ? AND id < ?))");
    params.push(beforeTs, beforeTs, beforeId);
  }

  const db = getHistoryDb();
  const rows = db
    .prepare(
      `SELECT id, ts, type, origin, summary, payload_json
       FROM events
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY ts DESC, id DESC
       LIMIT ?`
    )
    .all(...params, safeLimit);

  return {
    events: rows.map((row) => {
      let details = null;
      if (row.payload_json) {
        try {
          const payload = JSON.parse(row.payload_json);
          if (typeof payload?.details === "string" && payload.details) {
            details = payload.details;
          }
        } catch (_) {
          details = null;
        }
      }
      return {
        id: row.id,
        ts: row.ts,
        name: row.summary || row.type || "—",
        state: row.type || null,
        origin: row.origin || null,
        details,
      };
    }),
  };
}

module.exports = {
  queryEvents,
};
