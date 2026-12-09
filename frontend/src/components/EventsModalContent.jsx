/**
 * On/off history as a table: when, what, state, and where it came from.
 */

import { Fragment, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { defaultEventFilter, eventFilterIsActive, eventFilterRange } from "../constants/eventFilters";
import { ModalHeaderSlotContext } from "./CardModal";
import { EventsFilterSheet } from "./EventsFilterSheet";
import { EVENTS_PAGE_SIZE, fetchHistoryEvents } from "../utils/fetchHistoryEvents";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const STATE_LABEL = {
  on: "On",
  off: "Off",
  start: "Start",
  armed: "Armed",
  disarmed: "Disarmed",
  siren: "Siren",
  error: "Error",
  open: "Open",
  closed: "Closed",
  motion: "Motion",
};

const ORIGIN_LABEL = {
  dashboard: "Dashboard",
  button: "Button",
  auto: "Auto",
  warnings: "Warnings",
};

function pad2(n) {
  return String(n).padStart(2, "0");
}

function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDay(ts) {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function formatTime(ts) {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function sortNewest(rows) {
  return rows
    .filter((row) => Number.isFinite(Number(row?.ts)) && Number.isFinite(Number(row?.id)))
    .sort((a, b) => b.ts - a.ts || b.id - a.id);
}

function groupByDay(events) {
  const groups = [];
  for (const event of events) {
    const key = dayKey(event.ts);
    const last = groups[groups.length - 1];
    if (!last || last.key !== key) {
      groups.push({ key, label: formatDay(event.ts), rows: [event] });
    } else {
      last.rows.push(event);
    }
  }
  return groups;
}

function queryFor(filter) {
  const range = eventFilterRange(filter);
  return { what: filter.what, from: filter.from, fromTs: range.fromTs, toTs: range.toTs };
}

/**
 * @param {Object} [props]
 * @param {ReturnType<typeof defaultEventFilter>|null} [props.initialFilter]
 */
export function EventsModalContent({ initialFilter = null } = {}) {
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [filter, setFilter] = useState(() => initialFilter || defaultEventFilter());
  const [filterOpen, setFilterOpen] = useState(false);
  const filterKey = JSON.stringify(filter);

  useEffect(() => {
    const controller = new AbortController();
    const applied = JSON.parse(filterKey);
    setStatus("loading");
    fetchHistoryEvents({ signal: controller.signal, ...queryFor(applied) })
      .then((body) => {
        const rows = sortNewest(Array.isArray(body?.events) ? body.events : []);
        setEvents(rows);
        setHasMore(rows.length === EVENTS_PAGE_SIZE);
        setStatus("ready");
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setStatus("error");
      });
    return () => controller.abort();
  }, [filterKey]);

  async function loadOlder() {
    const oldest = events[events.length - 1];
    if (!oldest || loadingMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const body = await fetchHistoryEvents({
        beforeTs: oldest.ts,
        beforeId: oldest.id,
        ...queryFor(filter),
      });
      const rows = sortNewest(Array.isArray(body?.events) ? body.events : []);
      setEvents((current) => {
        const seen = new Set(current.map((row) => row.id));
        return [...current, ...rows.filter((row) => !seen.has(row.id))];
      });
      setHasMore(rows.length === EVENTS_PAGE_SIZE);
    } catch (_) {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const groups = groupByDay(events);
  const filtered = eventFilterIsActive(filter);
  const headerSlot = useContext(ModalHeaderSlotContext);
  const filterButton = (
    <button
      type="button"
      className={`events-modal__filter${filtered ? " events-modal__filter--on" : ""}`}
      onClick={() => setFilterOpen(true)}
    >
      Filter
    </button>
  );

  return (
    <div className="events-modal">
      {headerSlot ? createPortal(filterButton, headerSlot) : filterButton}
      <div className="events-modal__scroll">
        {status === "loading" ? <p className="events-modal__status">Loading…</p> : null}
        {status === "error" ? <p className="events-modal__status">Could not load events.</p> : null}
        {status === "ready" && events.length === 0 ? (
          <p className="events-modal__status">
            {filtered ? "No events for this filter." : "No events yet."}
          </p>
        ) : null}
        {status === "ready" && events.length > 0 ? (
        <>
        <table className="events-modal__table">
          <thead>
            <tr>
              <th>Time</th>
              <th>What</th>
              <th>State</th>
              <th>From</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.key}>
                <tr className="events-modal__day">
                  <td colSpan={5}>{group.label}</td>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatTime(row.ts)}</td>
                    <td>{row.name}</td>
                    <td
                      className={
                        row.state === "on"
                          ? "events-modal__state events-modal__state--on"
                          : row.state === "off"
                            ? "events-modal__state events-modal__state--off"
                            : row.state === "error"
                              ? "events-modal__state events-modal__state--error"
                              : "events-modal__state"
                      }
                    >
                      {STATE_LABEL[row.state] || row.state || "—"}
                    </td>
                    <td>{ORIGIN_LABEL[row.origin] || row.origin || ""}</td>
                    <td className="events-modal__details">{row.details || ""}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        {hasMore ? (
          <button
            type="button"
            className="events-modal__older"
            onClick={loadOlder}
            disabled={loadingMore}
          >
            {loadingMore ? "Loading…" : "Older"}
          </button>
        ) : null}
        {moreError ? <p className="events-modal__status">Could not load older events.</p> : null}
        </>
        ) : null}
      </div>
      {filterOpen ? (
        <EventsFilterSheet
          initial={filter}
          onClose={(next) => {
            setFilter(next);
            setFilterOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
