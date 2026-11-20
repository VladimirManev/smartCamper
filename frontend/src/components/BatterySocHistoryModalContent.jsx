/**
 * History chart for one metric, or several lines when series is set.
 * Fills a large modal. Range buttons pick the window. Pointer reads a sample.
 * Percent stays on 0–100. Amps scale to the data and always include 0.
 * Other units scale to the lowest and highest visible reading, plus a little margin.
 * A legend entry shows or hides that line. The last visible line stays on.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchHistoryReadings } from "../utils/fetchHistoryReadings";

const PAD = { top: 12, right: 16, bottom: 28, left: 42 };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatClock(ts) {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatMoment(ts) {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${formatClock(ts)}`;
}

function formatValue(value, unit, signed = false) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return "—";
  const sign = signed && n > 0 ? "+" : "";
  return `${sign}${n}${unit}`;
}

const NICE_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

function niceStep(span) {
  const raw = span / 4;
  for (const step of NICE_STEPS) {
    if (step >= raw - 1e-9) return step;
  }
  return Math.ceil(raw / 1000) * 1000;
}

function snapDown(value, step) {
  return Math.round(Math.floor((value + 1e-6) / step) * step);
}

function snapUp(value, step) {
  return Math.round(Math.ceil((value - 1e-6) / step) * step);
}

function ticksFor(yMin, yMax, step) {
  const count = Math.max(1, Math.round((yMax - yMin) / step));
  const ticks = [];
  for (let i = 0; i <= count; i += 1) {
    const tick = Math.round(yMin + i * step);
    if (ticks.length === 0 || ticks[ticks.length - 1] !== tick) ticks.push(tick);
  }
  if (ticks[ticks.length - 1] !== Math.round(yMax)) ticks.push(Math.round(yMax));
  return ticks;
}

/**
 * @param {Array<{ value: number }>} samples
 * @param {string} unit
 */
function resolveYAxis(samples, unit) {
  if (unit === "%") {
    return { yMin: 0, yMax: 100, yTicks: [0, 25, 50, 75, 100] };
  }

  const includeZero = unit === "A";
  const values = [];
  for (const point of samples) {
    const n = Number(point.value);
    if (Number.isFinite(n)) values.push(n);
  }
  if (values.length === 0) {
    const yMax = includeZero ? 4 : 20;
    return { yMin: 0, yMax, yTicks: ticksFor(0, yMax, yMax / 4) };
  }

  let dataMin = values[0];
  let dataMax = values[0];
  for (const value of values) {
    if (value < dataMin) dataMin = value;
    if (value > dataMax) dataMax = value;
  }

  const span = dataMax - dataMin;
  const pad = span > 0 ? span * 0.1 : 1;
  let low = dataMin - pad;
  let high = dataMax + pad;
  if (includeZero) {
    if (dataMin >= 0) low = 0;
    else low = Math.min(low, 0);
    if (dataMax <= 0) high = 0;
    else high = Math.max(high, 0);
  }

  if (high - low < 4) {
    if (includeZero && dataMin >= 0) {
      low = Math.min(low, 0);
      high = Math.max(high, 4);
    } else if (includeZero && dataMax <= 0) {
      high = Math.max(high, 0);
      low = Math.min(low, -4);
    } else {
      const mid = (dataMin + dataMax) / 2;
      low = Math.min(low, mid - 2);
      high = Math.max(high, mid + 2);
    }
  }

  let step = niceStep(high - low);
  let yMin = snapDown(low, step);
  let yMax = snapUp(high, step);
  if (yMax <= yMin) yMax = yMin + step;
  if (Object.is(yMin, -0)) yMin = 0;
  if (Object.is(yMax, -0)) yMax = 0;
  if (includeZero) {
    if (yMin > 0) yMin = 0;
    if (yMax < 0) yMax = 0;
  }
  if ((yMax - yMin) / step > 8) {
    step = niceStep(yMax - yMin);
    yMin = snapDown(yMin, step);
    yMax = snapUp(yMax, step);
    if (includeZero) {
      if (yMin > 0) yMin = 0;
      if (yMax < 0) yMax = 0;
    }
  }
  if (Object.is(yMin, -0)) yMin = 0;
  if (Object.is(yMax, -0)) yMax = 0;

  return { yMin, yMax, yTicks: ticksFor(yMin, yMax, step) };
}

const RANGES = [
  { id: "30m", hours: 0.5, label: "30m" },
  { id: "1h", hours: 1, label: "1h" },
  { id: "6h", hours: 6, label: "6h" },
  { id: "12h", hours: 12, label: "12h" },
  { id: "24h", hours: 24, label: "24h" },
  { id: "7d", hours: 24 * 7, label: "7d" },
];

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

function pushTicks(startTs, maxTs, stepMs) {
  const ticks = [];
  let ts = startTs;
  while (ts <= maxTs && ticks.length < 48) {
    ticks.push(ts);
    ts += stepMs;
  }
  return ticks;
}

function firstMinuteTick(minTs, stepMinutes) {
  const d = new Date(minTs);
  d.setSeconds(0, 0);
  const rounded = Math.ceil(d.getMinutes() / stepMinutes) * stepMinutes;
  d.setMinutes(rounded);
  if (d.getTime() < minTs) d.setMinutes(d.getMinutes() + stepMinutes);
  return d.getTime();
}

function firstHourTick(minTs, hourStep) {
  const d = new Date(minTs);
  d.setMinutes(0, 0, 0);
  const aligned = Math.ceil(d.getHours() / hourStep) * hourStep;
  d.setHours(aligned);
  if (d.getTime() < minTs) d.setHours(d.getHours() + hourStep);
  return d.getTime();
}

/**
 * Tick timestamps and short labels for the selected window.
 * @param {number} hours
 * @returns {Array<{ ts: number, label: string }>}
 */
function axisTicks(minTs, maxTs, hours) {
  if (hours >= 24 * 6) {
    const d = new Date(minTs);
    d.setHours(0, 0, 0, 0);
    if (d.getTime() < minTs) d.setDate(d.getDate() + 1);
    const ticks = [];
    while (d.getTime() <= maxTs && ticks.length < 14) {
      ticks.push({
        ts: d.getTime(),
        label: `${d.getDate()}.${d.getMonth() + 1}`,
      });
      d.setDate(d.getDate() + 1);
    }
    return ticks;
  }

  if (hours <= 0.5) {
    return pushTicks(firstMinuteTick(minTs, 10), maxTs, 10 * MINUTE_MS).map((ts) => ({
      ts,
      label: formatClock(ts),
    }));
  }
  if (hours <= 1) {
    return pushTicks(firstMinuteTick(minTs, 15), maxTs, 15 * MINUTE_MS).map((ts) => ({
      ts,
      label: formatClock(ts),
    }));
  }
  if (hours <= 6) {
    return pushTicks(firstHourTick(minTs, 1), maxTs, HOUR_MS).map((ts) => ({
      ts,
      label: String(new Date(ts).getHours()),
    }));
  }
  return pushTicks(firstHourTick(minTs, 2), maxTs, 2 * HOUR_MS).map((ts) => ({
    ts,
    label: String(new Date(ts).getHours()),
  }));
}

/**
 * @param {Array<{ ts: number, value: number }>} points
 * @param {number} ts
 */
function nearestIndex(points, ts) {
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (points[mid].ts < ts) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(points[lo - 1].ts - ts) <= Math.abs(points[lo].ts - ts)) {
    return lo - 1;
  }
  return lo;
}

/**
 * @param {Object} props
 * @param {string} [props.metric]
 * @param {string} [props.unit]
 * @param {number|null} [props.liveValue]
 * @param {boolean} [props.signed] - Show a plus on positive readings.
 * @param {Array<{ metric: string, label: string, line: string }>|null} [props.series]
 *   Several lines on one chart. When set, metric is ignored.
 * @param {string[]|null} [props.initialHidden] - Metrics hidden when the chart opens.
 */
export function BatterySocHistoryModalContent({
  metric = "soc",
  unit = "%",
  liveValue = null,
  signed = false,
  series = null,
  initialHidden = null,
}) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);
  const readoutRef = useRef(null);
  const geometryRef = useRef(null);

  const [rangeId, setRangeId] = useState("24h");
  const range = RANGES.find((item) => item.id === rangeId) || RANGES[4];
  const [status, setStatus] = useState("loading");
  const [points, setPoints] = useState([]);
  const [seriesPoints, setSeriesPoints] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [plotSize, setPlotSize] = useState({ w: 640, h: 360 });
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [selectedTs, setSelectedTs] = useState(null);
  const [hiddenMetrics, setHiddenMetrics] = useState(() =>
    Array.isArray(initialHidden) ? initialHidden : []
  );
  const multi = Array.isArray(series) && series.length > 0;
  const seriesKey = multi ? series.map((item) => item.metric).join("|") : "";
  const hiddenKey = Array.isArray(initialHidden) ? initialHidden.join("|") : "";
  const [axisFont, setAxisFont] = useState(13);

  useEffect(() => {
    setHiddenMetrics(hiddenKey ? hiddenKey.split("|") : []);
  }, [seriesKey, hiddenKey]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      setStatus((prev) => (prev === "ready" ? prev : "loading"));
      setErrorMessage("");
      try {
        if (multi) {
          const results = await Promise.all(
            series.map((item) =>
              fetchHistoryReadings({
                metric: item.metric,
                hours: range.hours,
                signal: controller.signal,
              })
            )
          );
          if (cancelled) return;
          const next = series.map((item, index) => ({
            ...item,
            points: Array.isArray(results[index]?.points) ? results[index].points : [],
          }));
          const stamps = next.flatMap((item) =>
            item.points.length ? [item.points[item.points.length - 1].ts] : []
          );
          setSeriesPoints(next);
          setPoints([]);
          setSelectedIndex(null);
          setSelectedTs(stamps.length ? Math.max(...stamps) : null);
          setStatus(next.every((item) => item.points.length === 0) ? "empty" : "ready");
        } else {
          const data = await fetchHistoryReadings({
            metric,
            hours: range.hours,
            signal: controller.signal,
          });
          if (cancelled) return;
          const next = Array.isArray(data?.points) ? data.points : [];
          setSeriesPoints([]);
          setPoints(next);
          setSelectedIndex(next.length > 0 ? next.length - 1 : null);
          setSelectedTs(next.length > 0 ? next[next.length - 1].ts : null);
          setStatus(next.length === 0 ? "empty" : "ready");
        }
      } catch (err) {
        if (cancelled || err?.name === "AbortError") return;
        setErrorMessage(err?.message || "Failed to load");
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [metric, multi, range.hours, series]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || status !== "ready") return undefined;

    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 40 || h < 40) return;
      setPlotSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [status]);

  const chart = useMemo(() => {
    const allDrawn = seriesPoints.filter((item) => item.points.length > 0);
    const drawn = allDrawn.filter((item) => !hiddenMetrics.includes(item.metric));
    const single = !multi;
    if (single && points.length === 0) return null;
    if (multi && allDrawn.length === 0) return null;

    const width = plotSize.w;
    const height = plotSize.h;
    const innerH = Math.max(height - PAD.top - PAD.bottom, 1);
    const timed = single
      ? points
      : allDrawn.flatMap((item) => [item.points[0], item.points[item.points.length - 1]]);
    const minTs = Math.min(...timed.map((point) => point.ts));
    const maxTs = Math.max(...timed.map((point) => point.ts));
    const span = Math.max(maxTs - minTs, 1);
    const samples = single ? points : drawn.flatMap((item) => item.points);
    const { yMin, yMax, yTicks } = resolveYAxis(samples, unit);
    const longestTick = yTicks.reduce((n, tick) => Math.max(n, String(tick).length), 1);
    const padLeft = longestTick >= 4 ? 52 : PAD.left;
    const innerW = Math.max(width - padLeft - PAD.right, 1);

    const toX = (ts) => padLeft + ((ts - minTs) / span) * innerW;
    const toY = (value) => {
      const clamped = Math.min(yMax, Math.max(yMin, Number(value)));
      return PAD.top + ((yMax - clamped) / (yMax - yMin)) * innerH;
    };

    const pathFor = (samples) => {
      const deltas = [];
      for (let i = 1; i < samples.length; i += 1) {
        deltas.push(samples[i].ts - samples[i - 1].ts);
      }
      const sorted = [...deltas].sort((a, b) => a - b);
      const median = sorted.length
        ? sorted[Math.floor((sorted.length - 1) / 2)]
        : Infinity;
      const gap = Math.max(median * 3, 2 * 60 * 1000);
      return samples
        .map((p, i) => {
          const broken = i > 0 && p.ts - samples[i - 1].ts > gap;
          const cmd = i === 0 || broken ? "M" : "L";
          return `${cmd}${toX(p.ts).toFixed(1)},${toY(p.value).toFixed(1)}`;
        })
        .join(" ");
    };

    const lines = single
      ? [{ key: "value", className: "soc-history-modal__line", d: pathFor(points) }]
      : drawn.map((item) => ({
          key: item.metric,
          className: `soc-history-modal__line soc-history-modal__line--${item.line}`,
          d: pathFor(item.points),
        }));

    const baseline = PAD.top + innerH;
    const spanHours = span / HOUR_MS;
    const edge = spanHours >= 24 * 6 ? 28 : 16;
    const xLabels = axisTicks(minTs, maxTs, spanHours)
      .map((tick) => ({
        ts: tick.ts,
        x: toX(tick.ts),
        label: tick.label,
      }))
      .filter((item) => item.x >= edge && item.x <= width - edge);

    return {
      width,
      height,
      innerW,
      minTs,
      span,
      points,
      lines,
      toX,
      toY,
      yTicks,
      yMin,
      yMax,
      xLabels,
      baseline,
      padLeft,
    };
  }, [hiddenMetrics, multi, points, plotSize, seriesPoints, unit]);

  useEffect(() => {
    if (status !== "ready" || !chart) return undefined;
    const readout = readoutRef.current;
    const svg = svgRef.current;
    if (!readout || !svg) return undefined;

    const px = parseFloat(getComputedStyle(readout).fontSize);
    const vb = svg.viewBox.baseVal;
    const scale = vb.width > 0 ? svg.clientWidth / vb.width : 1;
    if (!px || scale < 0.5) return undefined;

    let next = (px / scale) * 0.8;
    const xs = chart.xLabels.map((item) => item.x);
    if (xs.length >= 2) {
      let minGap = Infinity;
      for (let i = 1; i < xs.length; i++) {
        minGap = Math.min(minGap, xs[i] - xs[i - 1]);
      }
      const longest = chart.xLabels.reduce(
        (n, item) => Math.max(n, String(item.label).length),
        1
      );
      // 0.6em per character matches the two-digit hour labels, then the 0.8 shrink.
      const fitted = ((minGap - 10) / (0.6 * longest)) * 0.8;
      if (fitted > 6) next = Math.min(next, fitted);
    }
    setAxisFont((prev) => (Math.abs(prev - next) < 0.3 ? prev : next));
    return undefined;
  }, [chart, status]);

  geometryRef.current = chart;

  const selectAtClientX = (clientX) => {
    const geometry = geometryRef.current;
    const svg = svgRef.current;
    if (!geometry || !svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((clientX - rect.left) / rect.width) * geometry.width;
    const ratio = (x - geometry.padLeft) / geometry.innerW;
    const ts = geometry.minTs + Math.min(1, Math.max(0, ratio)) * geometry.span;
    setSelectedTs(ts);
    if (geometry.points.length > 0) {
      setSelectedIndex(nearestIndex(geometry.points, ts));
    }
  };

  const liveText =
    liveValue != null && !Number.isNaN(Number(liveValue))
      ? formatValue(liveValue, unit, signed)
      : null;

  const selected =
    chart && selectedIndex != null ? chart.points[selectedIndex] : null;
  const markerTs = multi ? selectedTs : selected?.ts ?? null;
  const legend = multi
    ? seriesPoints.map((item) => {
        const point =
          markerTs != null && item.points.length > 0
            ? item.points[nearestIndex(item.points, markerTs)]
            : null;
        return {
          key: item.metric,
          label: item.label,
          line: item.line,
          value: point ? point.value : null,
        };
      })
    : null;

  const toggleLegend = (key) => {
    setHiddenMetrics((prev) => {
      if (prev.includes(key)) return prev.filter((item) => item !== key);
      const visible = (series || []).filter((item) => !prev.includes(item.metric));
      if (visible.length <= 1) return prev;
      return [...prev, key];
    });
  };

  return (
    <div className="soc-history-modal">
      {status === "ready" && markerTs != null && (selected || legend) && (
        <div className="soc-history-modal__header">
          <p className="soc-history-modal__readout" ref={readoutRef}>
            {legend
              ? formatMoment(markerTs)
              : `${formatMoment(selected.ts)} · ${formatValue(selected.value, unit, signed)}`}
          </p>
          {!legend && liveText && (
            <span className="soc-history-modal__live">Now {liveText}</span>
          )}
        </div>
      )}

      <div className="soc-history-modal__ranges" role="group" aria-label="Time range">
        {RANGES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              item.id === range.id
                ? "soc-history-modal__range soc-history-modal__range--active"
                : "soc-history-modal__range"
            }
            onClick={() => setRangeId(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {status === "loading" && (
        <p className="soc-history-modal__status">Loading…</p>
      )}
      {status === "empty" && (
        <p className="soc-history-modal__status">
          No history yet. Data appears after the backend logger runs.
        </p>
      )}
      {status === "error" && (
        <p className="soc-history-modal__status soc-history-modal__status--error">
          {errorMessage}
        </p>
      )}

      {status === "ready" && chart && markerTs != null && (selected || legend) && (
        <div className="soc-history-modal__chart-wrap" ref={wrapRef}>
            <svg
              ref={svgRef}
              className="soc-history-modal__chart"
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              role="img"
              aria-label={
                legend
                  ? legend
                      .filter((item) => !hiddenMetrics.includes(item.key))
                      .map(
                        (item) =>
                          `${item.label} ${item.value == null ? "none" : formatValue(item.value, unit)}`
                      )
                      .join(", ") + ` at ${formatMoment(markerTs)}`
                  : `${formatValue(selected.value, unit, signed)} at ${formatMoment(selected.ts)}`
              }
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                selectAtClientX(event.clientX);
              }}
              onPointerMove={(event) => {
                if (event.pointerType === "mouse" || event.buttons > 0) {
                  selectAtClientX(event.clientX);
                }
              }}
            >
              {chart.yTicks.map((tick) => {
                const y = chart.toY(tick);
                return (
                  <g key={tick}>
                    <line
                      className={
                        tick === 0 && chart.yMin < 0 && chart.yMax > 0
                          ? "soc-history-modal__grid soc-history-modal__grid--zero"
                          : "soc-history-modal__grid"
                      }
                      x1={chart.padLeft}
                      y1={y}
                      x2={chart.width - PAD.right}
                      y2={y}
                    />
                    <text
                      className="soc-history-modal__axis-label"
                      fontSize={axisFont}
                      x={chart.padLeft - 8}
                      y={y}
                      textAnchor="end"
                      dominantBaseline="middle"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}
              {chart.lines.map((item) => (
                <path key={item.key} className={item.className} d={item.d} fill="none" />
              ))}
              <line
                className="soc-history-modal__guide"
                x1={chart.toX(markerTs)}
                y1={PAD.top}
                x2={chart.toX(markerTs)}
                y2={chart.baseline}
              />
              {legend
                ? legend.map((item) =>
                    item.value == null || hiddenMetrics.includes(item.key) ? null : (
                      <circle
                        key={item.key}
                        className={`soc-history-modal__dot soc-history-modal__dot--${item.line}`}
                        cx={chart.toX(markerTs)}
                        cy={chart.toY(item.value)}
                        r="4"
                      />
                    )
                  )
                : (
                    <circle
                      className="soc-history-modal__dot"
                      cx={chart.toX(selected.ts)}
                      cy={chart.toY(selected.value)}
                      r="5"
                    />
                  )}
              {chart.xLabels.map((item) => (
                <text
                  key={item.ts}
                  className="soc-history-modal__axis-label"
                  fontSize={axisFont}
                  x={item.x}
                  y={chart.height - 8}
                  textAnchor="middle"
                >
                  {item.label}
                </text>
              ))}
              <rect
                className="soc-history-modal__hit"
                x="0"
                y="0"
                width={chart.width}
                height={chart.height}
              />
            </svg>
        </div>
      )}

      {legend && legend.length > 0 && (
        <div className="soc-history-modal__legend" role="list" aria-label="Chart series">
          {legend.map((item) => {
            const isHidden = hiddenMetrics.includes(item.key);
            return (
              <button
                type="button"
                className={
                  isHidden
                    ? "soc-history-modal__legend-item soc-history-modal__legend-item--hidden"
                    : "soc-history-modal__legend-item"
                }
                role="listitem"
                key={item.key}
                aria-pressed={!isHidden}
                onClick={() => toggleLegend(item.key)}
              >
                <span
                  className={`soc-history-modal__swatch soc-history-modal__swatch--${item.line}`}
                  aria-hidden="true"
                />
                <span className="soc-history-modal__legend-label">{item.label}</span>
                <span className="soc-history-modal__legend-value">
                  {item.value == null ? "—" : formatValue(item.value, unit)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
