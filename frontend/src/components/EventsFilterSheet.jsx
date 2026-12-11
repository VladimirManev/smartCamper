/**
 * Period, What, and From for the events table. Search applies the choices.
 */

import { useEffect, useRef, useState } from "react";
import {
  EMPTY_EVENT_FILTER,
  EVENT_FILTER_HOURS,
  EVENT_FILTER_MINUTES,
  FROM_OPTIONS,
  WHAT_OPTIONS,
  eventFilterDates,
} from "../constants/eventFilters";

function toggle(list, id) {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function Check({ checked, label, onClick }) {
  return (
    <button
      type="button"
      className={`events-filter__check${checked ? " events-filter__check--on" : ""}`}
      aria-pressed={checked}
      onClick={onClick}
    >
      <span className="events-filter__mark" aria-hidden>
        {checked ? "✓" : ""}
      </span>
      {label}
    </button>
  );
}

function centeredValue(scroller) {
  if (!scroller) return null;
  const mid = scroller.scrollTop + scroller.clientHeight / 2;
  let best = null;
  let bestDist = Infinity;
  for (const item of scroller.querySelectorAll("[data-value]")) {
    const center = item.offsetTop + item.offsetHeight / 2;
    const dist = Math.abs(center - mid);
    if (dist < bestDist) {
      best = item;
      bestDist = dist;
    }
  }
  return best ? best.getAttribute("data-value") : null;
}

function alignScroller(scroller, value) {
  const item = [...scroller.querySelectorAll("[data-value]")].find(
    (entry) => entry.getAttribute("data-value") === String(value)
  );
  if (!item) return;
  scroller.scrollTop = item.offsetTop - (scroller.clientHeight - item.offsetHeight) / 2;
}

function DrumColumn({ items, value, columnRef }) {
  const dragRef = useRef(null);

  useEffect(() => {
    const scroller = columnRef.current;
    if (!scroller) return;
    const block = (event) => event.preventDefault();
    scroller.addEventListener("touchmove", block, { passive: false });
    return () => scroller.removeEventListener("touchmove", block);
  }, [columnRef]);

  useEffect(() => {
    let frame = 0;
    let tries = 0;
    const align = () => {
      const scroller = columnRef.current;
      if (!scroller || scroller.clientHeight === 0) {
        if (tries++ > 8) return;
        frame = requestAnimationFrame(align);
        return;
      }
      alignScroller(scroller, value);
    };
    align();
    return () => cancelAnimationFrame(frame);
  }, [columnRef, value]);

  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const scroller = columnRef.current;
    if (!scroller) return;
    try {
      scroller.setPointerCapture(event.pointerId);
    } catch (_) {
      // A pointer the browser does not track can still drag while it stays on the column.
    }
    scroller.classList.add("events-filter__drum-scroll--drag");
    dragRef.current = {
      id: event.pointerId,
      y: event.clientY,
      top: scroller.scrollTop,
      moved: false,
      target: event.target,
    };
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const scroller = columnRef.current;
    if (!scroller) return;
    const dy = event.clientY - drag.y;
    if (Math.abs(dy) > 6) drag.moved = true;
    scroller.scrollTop = drag.top - dy;
  }

  function onPointerUp(event) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    const scroller = columnRef.current;
    if (!scroller) return;
    scroller.classList.remove("events-filter__drum-scroll--drag");
    if (!drag.moved) {
      const item = drag.target?.closest?.("[data-value]");
      if (item && scroller.contains(item)) {
        alignScroller(scroller, item.getAttribute("data-value"));
        return;
      }
    }
    const picked = centeredValue(scroller);
    if (picked != null) alignScroller(scroller, picked);
  }

  return (
    <div className="events-filter__drum-window">
      <div className="events-filter__drum-band" aria-hidden />
      <div
        className="events-filter__drum-scroll"
        ref={columnRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {items.map((item) => (
          <div key={item.value} className="events-filter__drum-item" data-value={item.value}>
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}

function Drum({ title, columns, wide, onDone }) {
  const firstRef = useRef(null);
  const secondRef = useRef(null);
  const columnRefs = [firstRef, secondRef];

  function commit() {
    const values = columns.map((_, index) => centeredValue(columnRefs[index].current));
    if (values.every((value) => value != null)) onDone(values);
  }

  return (
    <div className="events-filter__drum-layer" onClick={commit}>
      <div
        className={`events-filter__drum${wide ? " events-filter__drum--wide" : ""}`}
        role="dialog"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="events-filter__drum-cols">
          {columns.map((column, index) => (
            <DrumColumn
              key={column.key}
              items={column.items}
              value={column.value}
              columnRef={columnRefs[index]}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function clockLabel(hour, minute) {
  const hh = EVENT_FILTER_HOURS.find((item) => item.value === String(hour)) || EVENT_FILTER_HOURS[0];
  const mm = EVENT_FILTER_MINUTES.find((item) => item.value === String(minute)) || EVENT_FILTER_MINUTES[0];
  return `${hh.label}:${mm.label}`;
}

function PeriodRow({ date, hour, minute, onPick }) {
  const days = eventFilterDates();
  const day = days.find((entry) => entry.value === date) || days[0];

  return (
    <div className="events-filter__period">
      <button type="button" className="events-filter__field" onClick={() => onPick("date")}>
        {day.label}
      </button>
      <button type="button" className="events-filter__field events-filter__field--hour" onClick={() => onPick("time")}>
        {clockLabel(hour, minute)}
      </button>
    </div>
  );
}

function RangeArrows() {
  return (
    <div className="events-filter__arrows" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="4" y1="12" x2="18" y2="12" />
        <polyline points="13 7 18 12 13 17" />
      </svg>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="20" y1="12" x2="6" y2="12" />
        <polyline points="11 7 6 12 11 17" />
      </svg>
    </div>
  );
}

export function EventsFilterSheet({ initial, onClose }) {
  const [draft, setDraft] = useState(initial || EMPTY_EVENT_FILTER);
  const [picker, setPicker] = useState(null);

  function patch(next) {
    setDraft((current) => ({ ...current, ...(typeof next === "function" ? next(current) : next) }));
  }

  return (
    <div className={`events-filter${picker ? " events-filter--picking" : ""}`}>
      <div className="events-filter__range">
        <PeriodRow
          date={draft.fromDate}
          hour={draft.fromHour}
          minute={draft.fromMinute}
          onPick={(kind) => setPicker({ side: "from", kind })}
        />
        <RangeArrows />
        <PeriodRow
          date={draft.toDate}
          hour={draft.toHour}
          minute={draft.toMinute}
          onPick={(kind) => setPicker({ side: "to", kind })}
        />
        <button type="button" className="events-filter__done events-filter__search" onClick={() => onClose(draft)}>
          Search
        </button>
      </div>

      <div className="events-filter__section">
      <p className="events-filter__heading">What</p>
      <div className="events-filter__grid events-filter__grid--what">
        {WHAT_OPTIONS.map((option) => (
          <Check
            key={option.id}
            label={option.label}
            checked={draft.what.includes(option.id)}
            onClick={() => patch((current) => ({ what: toggle(current.what, option.id) }))}
          />
        ))}
      </div>
      </div>

      <div className="events-filter__section">
      <p className="events-filter__heading">From</p>
      <div className="events-filter__grid events-filter__grid--from">
        {FROM_OPTIONS.map((option) => (
          <Check
            key={option.id}
            label={option.label}
            checked={draft.from.includes(option.id)}
            onClick={() => patch((current) => ({ from: toggle(current.from, option.id) }))}
          />
        ))}
      </div>
      </div>
      {picker ? (
        <Drum
          title={picker.kind === "date" ? "Date" : "Time"}
          wide={picker.kind === "time"}
          columns={
            picker.kind === "date"
              ? [
                  {
                    key: "date",
                    items: [...eventFilterDates()].reverse(),
                    value: draft[picker.side === "from" ? "fromDate" : "toDate"],
                  },
                ]
              : [
                  {
                    key: "hour",
                    items: EVENT_FILTER_HOURS,
                    value: draft[picker.side === "from" ? "fromHour" : "toHour"],
                  },
                  {
                    key: "minute",
                    items: EVENT_FILTER_MINUTES,
                    value: draft[picker.side === "from" ? "fromMinute" : "toMinute"],
                  },
                ]
          }
          onDone={(values) => {
            if (picker.kind === "date") {
              patch({ [picker.side === "from" ? "fromDate" : "toDate"]: values[0] });
            } else {
              patch({
                [picker.side === "from" ? "fromHour" : "toHour"]: values[0],
                [picker.side === "from" ? "fromMinute" : "toMinute"]: values[1],
              });
            }
            setPicker(null);
          }}
        />
      ) : null}
    </div>
  );
}
