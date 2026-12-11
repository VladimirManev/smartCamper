/**
 * Minimal Socket.io server that emits the same events as the real backend,
 * with static payloads so the frontend can be developed without MQTT / ESP32.
 *
 * Run from repo root:
 *   cd backend && node scripts/mockFrontendSocket.js
 *
 * Frontend: from localhost (e.g. http://localhost:5175) the dev app uses this
 * mock by default. Optional .env.local overrides:
 *   VITE_MOCK_BACKEND=false  +  VITE_USE_PI_BACKEND=true  →  http://192.168.4.1:3000
 *
 * Default URL: http://localhost:3100 (override with MOCK_SOCKET_PORT)
 * Also serves GET /api/history/readings?metric=soc|solar_w|current|indoor_temp&hours=24.
 * MOCK_CONNECT_DELAY_MS — wait before first emit burst (default 450).
 * MOCK_AUTOTERM_SCENARIO — locked-vent | locked-thermo | error (optional start state).
 */

const http = require("http");
const { Server } = require("socket.io");
const { parseEventFilter, eventMatches } = require("../src/history/eventFilters");

const PORT = Number(process.env.MOCK_SOCKET_PORT || 3100);
const AC_CHARGER_CYCLE_MS = 15000;
const VICTRON_STALE_MS = 6000;
const HISTORY_STEP_MS = 10 * 60 * 1000;
const PERIMETER_SENSORS = [
  "front",
  "rear",
  "left_front",
  "left_rear",
  "right_front",
  "right_rear",
];
let lastLoggedAcPhase = null;

/**
 * Synthetic SOC readings for local chart testing (same shape as real API).
 * @param {number} hours
 * @returns {Array<{ ts: number, value: number }>}
 */
function buildMockSocPoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const points = [];

  for (let ts = start; ts <= now; ts += stepMs) {
    const t = ts / 1000;
    const soc = Math.round(
      72 + Math.sin(t / 9000) * 16 + Math.sin(t / 3200) * 5
    );
    points.push({
      ts,
      value: Math.min(98, Math.max(12, soc)),
    });
  }

  if (points.length === 0 || points[points.length - 1].ts !== now) {
    const t = now / 1000;
    points.push({
      ts: now,
      value: Math.min(
        98,
        Math.max(12, Math.round(72 + Math.sin(t / 9000) * 16 + Math.sin(t / 3200) * 5))
      ),
    });
  }

  return points;
}

/**
 * Synthetic indoor humidity (%).
 * @param {number} hours
 * @returns {Array<{ ts: number, value: number }>}
 */
function buildMockHumidityPoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const points = [];

  const humidityAt = (ts) => {
    const value = Math.round(52 + Math.sin(ts / 8000000) * 14 + Math.sin(ts / 1800000) * 4);
    return Math.min(90, Math.max(25, value));
  };

  for (let ts = start; ts <= now; ts += stepMs) {
    points.push({ ts, value: humidityAt(ts) });
  }
  if (points.length === 0 || points[points.length - 1].ts !== now) {
    points.push({ ts: now, value: humidityAt(now) });
  }
  return points;
}

/**
 * Synthetic solar power (W). Zero at night, a midday peak.
 * @param {number} hours
 * @returns {Array<{ ts: number, value: number }>}
 */
function buildMockSolarPoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const points = [];

  const wattsAt = (ts) => {
    const d = new Date(ts);
    const hour = d.getHours() + d.getMinutes() / 60;
    const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const cloud = 0.82 + 0.18 * Math.sin(ts / 1800000);
    return Math.round(460 * daylight * cloud);
  };

  for (let ts = start; ts <= now; ts += stepMs) {
    points.push({ ts, value: wattsAt(ts) });
  }

  if (points.length === 0 || points[points.length - 1].ts !== now) {
    points.push({ ts: now, value: wattsAt(now) });
  }

  return points;
}

/**
 * Synthetic battery current (A). Positive charges, negative discharges.
 * @param {number} hours
 * @returns {Array<{ ts: number, value: number }>}
 */
function buildMockCurrentPoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const points = [];

  const ampsAt = (ts) => {
    const t = ts / 1000;
    const amps = Math.round(-25 + Math.sin(t / 4800) * 85 + Math.sin(t / 1300) * 35);
    return Math.max(-190, Math.min(90, amps));
  };

  for (let ts = start; ts <= now; ts += stepMs) {
    points.push({ ts, value: ampsAt(ts) });
  }

  if (points.length === 0 || points[points.length - 1].ts !== now) {
    points.push({ ts: now, value: ampsAt(now) });
  }

  return points;
}

/**
 * Charging currents (A) that share one timeline: solar, DC-DC, shore, total.
 * @param {number} hours
 * @returns {{ solar_a: Array<{ts:number,value:number}>, orion_output_a: Array<{ts:number,value:number}>, shore_a: Array<{ts:number,value:number}>, charge_a: Array<{ts:number,value:number}> }}
 */
function buildMockChargingPoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const series = {
    solar_a: [],
    orion_output_a: [],
    shore_a: [],
    charge_a: [],
  };

  const push = (ts) => {
    const d = new Date(ts);
    const hour = d.getHours() + d.getMinutes() / 60;
    const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const solar = Math.round(26 * sun);
    const dc = Math.max(0, Math.round(10 + Math.sin(ts / 5000000) * 8));
    const shore = Math.max(0, Math.round(7 + Math.sin(ts / 8000000) * 6));
    series.solar_a.push({ ts, value: solar });
    series.orion_output_a.push({ ts, value: dc });
    series.shore_a.push({ ts, value: shore });
    series.charge_a.push({ ts, value: solar + dc + shore });
  };

  for (let ts = start; ts <= now; ts += stepMs) {
    push(ts);
  }
  if (series.solar_a.length === 0 || series.solar_a[series.solar_a.length - 1].ts !== now) {
    push(now);
  }
  return series;
}

/**
 * Temperatures (°C) on one timeline: cabin, outside, battery, boiler bottom.
 * @param {number} hours
 * @returns {{ indoor_temp: Array<{ts:number,value:number}>, outdoor_temp: Array<{ts:number,value:number}>, battery_temp: Array<{ts:number,value:number}>, boiler_bottom: Array<{ts:number,value:number}> }}
 */
function buildMockTemperaturePoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const series = {
    indoor_temp: [],
    outdoor_temp: [],
    battery_temp: [],
    boiler_bottom: [],
  };

  const push = (ts) => {
    const d = new Date(ts);
    const hour = d.getHours() + d.getMinutes() / 60;
    const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const outdoor = Math.round((-6 + daylight * 22) * 10) / 10;
    const indoor = Math.round((21 + Math.sin(ts / 7000000) * 1.6) * 10) / 10;
    const battery = Math.round((23 + Math.sin(ts / 9000000) * 5) * 10) / 10;
    const boiler = Math.round((40 + Math.sin(ts / 4000000) * 18) * 10) / 10;
    series.indoor_temp.push({ ts, value: indoor });
    series.outdoor_temp.push({ ts, value: outdoor });
    series.battery_temp.push({ ts, value: battery });
    series.boiler_bottom.push({ ts, value: boiler });
  };

  for (let ts = start; ts <= now; ts += stepMs) {
    push(ts);
  }
  if (series.indoor_temp.length === 0 || series.indoor_temp[series.indoor_temp.length - 1].ts !== now) {
    push(now);
  }
  return series;
}

/**
 * Tank levels (%). Fresh has a gap so the chart leaves that stretch blank.
 * @param {number} hours
 */
function buildMockTankPoints(hours = 24) {
  const safeHours = Math.min(Math.max(Number(hours) || 24, 0.5), 24 * 30);
  const now = Date.now();
  const spanMs = safeHours * 60 * 60 * 1000;
  const start = now - spanMs;
  const stepMs = safeHours <= 1 ? 60 * 1000 : safeHours <= 6 ? 5 * 60 * 1000 : HISTORY_STEP_MS;
  const holeStart = start + spanMs * 0.35;
  const holeEnd = holeStart + Math.min(3 * 60 * 60 * 1000, spanMs * 0.25);
  const series = { fresh_level: [], gray_level: [], toilet_level: [] };

  const push = (ts) => {
    const fresh = Math.round(70 - ((ts - start) / spanMs) * 28);
    const gray = Math.round(20 + ((ts - start) / spanMs) * 35);
    const toilet = Math.round(40 + Math.sin(ts / 8000000) * 15);
    if (ts < holeStart || ts > holeEnd) {
      series.fresh_level.push({ ts, value: Math.max(0, Math.min(100, fresh)) });
    }
    series.gray_level.push({ ts, value: Math.max(0, Math.min(100, gray)) });
    series.toilet_level.push({ ts, value: Math.max(0, Math.min(100, toilet)) });
  };

  for (let ts = start; ts <= now; ts += stepMs) push(ts);
  if (series.gray_level.length === 0 || series.gray_level[series.gray_level.length - 1].ts !== now) {
    push(now);
  }
  return series;
}

/**
 * Sample on/off rows so the events table can be reviewed locally.
 * @returns {Array<{ ts: number, name: string, state: "on"|"off", origin: "dashboard"|"button"|"auto" }>}
 */
function buildMockEvents() {
  const now = Date.now();
  const at = (hoursAgo, minutesAgo) => now - (hoursAgo * 60 + minutesAgo) * 60 * 1000;
  const rows = [
    { ts: at(0, 12), name: "Main light", state: "off", origin: "Cinema" },
    { ts: at(0, 12), name: "Pump", state: "off", origin: "Cinema" },
    { ts: at(0, 45), name: "Toilet", state: "100%", origin: "warnings" },
    { ts: at(0, 50), name: "Fresh water", state: "12%", origin: "warnings" },
    { ts: at(0, 55), name: "Gray water", state: "80%", origin: "warnings" },
    { ts: at(1, 2), name: "Battery", state: "18%", origin: "warnings" },
    { ts: at(1, 4), name: "Gray water", state: "3.2°C", origin: "warnings" },
    { ts: at(1, 6), name: "Alarm", state: "siren", origin: null, details: "Driver" },
    { ts: at(1, 6), name: "Door", state: "open", origin: null, details: "Driver" },
    { ts: at(2, 20), name: "Heater", state: "error", origin: null, details: "Flame sensor" },
    { ts: at(2, 35), name: "Heater", state: "on", origin: "auto" },
    { ts: at(3, 10), name: "Heater", state: "Comfort", origin: "dashboard" },
    { ts: at(4, 12), name: "Boiler", state: "off", origin: "auto", details: "Thermostat" },
    { ts: at(8, 20), name: "Fridge", state: "on", origin: "button" },
    { ts: at(20, 40), name: "Perimeter", state: "motion", origin: null, details: "Left rear" },
    { ts: at(22, 5), name: "Alarm", state: "armed", origin: "dashboard" },
  ];
  for (let i = 0; i < 110; i += 1) {
    rows.push({
      ts: at(30 + Math.floor(i / 3), (i % 3) * 15),
      name: i % 2 === 0 ? "Door" : "Pump",
      state: i % 2 === 0 ? "closed" : "off",
      origin: "button",
      details: i % 2 === 0 ? "Rear" : "",
    });
  }
  return rows.map((row, index) => ({ ...row, id: rows.length - index }));
}

/**
 * Minimal HTTP handler for history API (Socket.io uses the same server).
 * @returns {boolean} true if the request was handled
 */
function handleHistoryHttp(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return true;
  }

  let url;
  try {
    url = new URL(req.url || "/", `http://localhost:${PORT}`);
  } catch (_) {
    res.writeHead(400);
    res.end("Bad request");
    return true;
  }

  if (url.pathname === "/api/history/events") {
    if (req.method !== "GET") {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return true;
    }
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 100, 1), 500);
    const beforeTsRaw = url.searchParams.get("beforeTs");
    const beforeIdRaw = url.searchParams.get("beforeId");
    const filter = parseEventFilter({
      what: url.searchParams.get("what"),
      from: url.searchParams.get("from"),
      fromTs: url.searchParams.get("fromTs"),
      toTs: url.searchParams.get("toTs"),
    });
    let events = buildMockEvents()
      .filter((row) => eventMatches(row, filter))
      .sort((a, b) => b.ts - a.ts || b.id - a.id);
    if (beforeTsRaw != null && beforeIdRaw != null) {
      const beforeTs = Number(beforeTsRaw);
      const beforeId = Number(beforeIdRaw);
      if (Number.isFinite(beforeTs) && Number.isFinite(beforeId)) {
        events = events.filter(
          (row) => row.ts < beforeTs || (row.ts === beforeTs && row.id < beforeId)
        );
      }
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ events: events.slice(0, limit) }));
    return true;
  }

  if (url.pathname !== "/api/history/readings") {
    return false;
  }

  if (req.method !== "GET") {
    res.writeHead(405, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return true;
  }

  const metric = (url.searchParams.get("metric") || "").trim();
  const hours = Number(url.searchParams.get("hours") || 24);

  const series =
    metric === "soc"
      ? { unit: "%", points: buildMockSocPoints }
      : metric === "solar_w"
        ? { unit: "W", points: buildMockSolarPoints }
        : metric === "current"
          ? { unit: "A", points: buildMockCurrentPoints }
          : metric === "indoor_humidity"
            ? { unit: "%", points: buildMockHumidityPoints }
            : null;

  const charging = buildMockChargingPoints(hours);
  const chargingSeries =
    metric === "solar_a" ||
    metric === "orion_output_a" ||
    metric === "shore_a" ||
    metric === "charge_a"
      ? { unit: "A", points: charging[metric] }
      : null;

  const temps = buildMockTemperaturePoints(hours);
  const tempSeries =
    metric === "indoor_temp" ||
    metric === "outdoor_temp" ||
    metric === "battery_temp" ||
    metric === "boiler_bottom"
      ? { unit: "°C", points: temps[metric] }
      : null;

  const tanks = buildMockTankPoints(hours);
  const tankSeries =
    metric === "fresh_level" || metric === "gray_level" || metric === "toilet_level"
      ? { unit: "%", points: tanks[metric] }
      : null;

  const resolved = series
    ? {
        unit: series.unit,
        points: series.points(Math.min(Math.max(hours || 24, 0.5), 24 * 30)),
      }
      : chargingSeries || tempSeries || tankSeries;

  if (!resolved) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        error:
          "Mock history supports the logged metrics, including tank levels and indoor humidity",
      })
    );
    return true;
  }

  const safeHours = Math.min(Math.max(hours || 24, 0.5), 24 * 30);
  const body = {
    metric,
    unit: resolved.unit,
    hours: safeHours,
    points: resolved.points,
  };

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
  return true;
}

function isMockAcChargerLive() {
  return Math.floor(Date.now() / AC_CHARGER_CYCLE_MS) % 2 === 0;
}

/** Victron charger phases: Bulk → Absorption → Float while active. */
function mockChargerDeviceState(isActive, t, offset = 0) {
  if (!isActive) return 0;
  const phases = [3, 4, 5];
  return phases[Math.floor(t / 14 + offset) % phases.length];
}

function isVictronDeviceStale(publishedAt, updatedAt) {
  if (publishedAt == null || updatedAt == null) return true;
  return publishedAt - updatedAt > VICTRON_STALE_MS;
}

/** Refresh publishedAt/updatedAt so frontend stale checks stay LIVE. */
function withFreshVictronTimestamps(data) {
  const publishedAt = Date.now();
  const updatedAt = publishedAt - 200;
  const copy = JSON.parse(JSON.stringify(data));
  copy.publishedAt = publishedAt;
  for (const [key, device] of Object.entries(copy)) {
    if (key === "publishedAt") continue;
    if (device && typeof device === "object" && "updatedAt" in device) {
      device.updatedAt = updatedAt;
    }
  }
  return copy;
}

function buildStaticVictronPayload() {
  return withFreshVictronTimestamps(STATIC.victronStatusUpdate.data);
}

function ts() {
  return new Date().toISOString();
}

function buildModuleStatuses() {
  const modules = {};
  for (let i = 1; i <= 8; i++) {
    const moduleId = `module-${i}`;
    const now = Date.now();
    modules[moduleId] = {
      moduleId,
      status: "online",
      lastSeen: new Date(now).toISOString(),
      lastHeartbeat: now,
      uptime: 3600 + i * 120,
      wifiRSSI: -48 - i * 4,
      metadata: {
        moduleId,
        uptime: 3600,
        wifiRSSI: -48 - i * 4,
        timestamp: ts(),
      },
    };
  }
  return modules;
}

const STATIC = {
  sensorUpdate: {
    indoorTemperature: 22.4,
    indoorHumidity: 46,
    outdoorTemperature: 7.5,
    grayWaterLevel: 42,
    grayWaterTemperature: 17.2,
    cleanWaterLevel: 72,
    toiletUrineLevel: 50,
    timestamp: ts(),
  },
  ledStatusUpdate: {
    type: "full",
    data: {
      strips: {
        0: {
          state: "ON",
          brightness: 72,
          mode: "WHITE",
          channels: { r: 255, g: 255, b: 255, w: 255 },
          effect: "normal",
        },
        1: {
          state: "OFF",
          brightness: 0,
          mode: "OFF",
          channels: { r: 255, g: 255, b: 255, w: 255 },
          effect: "normal",
        },
        3: {
          state: "ON",
          brightness: 40,
          mode: "RGB",
          channels: { r: 200, g: 120, b: 40, w: 0 },
          effect: "normal",
        },
        4: {
          state: "ON",
          brightness: 55,
          mode: "RGB",
          channels: { r: 255, g: 230, b: 190, w: 0 },
          effect: "normal",
        },
      },
      relays: {
        0: { state: "OFF" },
      },
    },
    timestamp: ts(),
  },
  floorHeatingStatusUpdate: {
    type: "full",
    data: {
      circles: {
        0: { mode: "TEMP_CONTROL", relay: "ON", temperature: 23.1, error: false },
        1: { mode: "OFF", relay: "OFF", temperature: 20.5, error: false },
        2: { mode: "MANUAL", relay: "ON", temperature: 24.0, error: false },
        3: { mode: "OFF", relay: "OFF", temperature: 19.8, error: false },
      },
    },
    timestamp: ts(),
  },
  levelingData: {
    pitch: 1.35,
    roll: -0.82,
    timestamp: ts(),
  },
  tableStatusUpdate: {
    type: "table",
    direction: "stopped",
    autoMoving: false,
    timestamp: ts(),
  },
  autotermStatusUpdate: {
    type: "autoterm",
    state: "off",
    mode: "by-power",
    power: 5,
    errorCode: 0,
    error: null,
    heaterTemp: 28,
    battery: 13.4,
    controlLocked: false,
    lockReason: null,
    timestamp: ts(),
  },
  applianceStatusUpdate: {
    type: "full",
    data: {
      relays: {
        0: { state: "ON" },
        1: { state: "OFF" },
        2: { state: "ON" },
        3: { state: "OFF" },
        4: { state: "OFF" },
        5: { state: "ON" },
        6: { state: "ON" },
      },
    },
    timestamp: ts(),
  },
  fridgeStatusUpdate: {
    type: "full",
    data: {
      connected: true,
      powerRelay: "ON",
      mode: "eco",
      zone1: { temp: 4, setpoint: 5 },
      zone2: { temp: -12, setpoint: -18 },
      updatedAt: 12000,
    },
    timestamp: ts(),
  },
  victronStatusUpdate: {
    type: "full",
    data: {
      publishedAt: 45230,
      smartshunt: {
        voltage: 13.9,
        current: 7.31,
        soc: 99,
        consumedAh: -2.4,
        timeToGoMin: null,
        temperature: 24.5,
        alarmReason: 0,
        updatedAt: 45100,
      },
      mppt1: {
        deviceState: 3,
        errorCode: 0,
        batteryVoltage: 13.9,
        batteryCurrent: 4.3,
        pvPower: 62,
        yieldTodayKwh: 0.22,
        updatedAt: 45080,
      },
      mppt2: {
        deviceState: 4,
        errorCode: 0,
        batteryVoltage: 13.9,
        batteryCurrent: 3.85,
        pvPower: 48,
        yieldTodayKwh: 0.18,
        updatedAt: 45110,
      },
      orion: {
        deviceState: 0,
        errorCode: 0,
        outputVoltage: 13.8,
        outputCurrent: 0,
        inputVoltage: 12.5,
        inputCurrent: 0,
        offReason: 129,
        updatedAt: 45120,
      },
      acCharger: {
        deviceState: 5,
        errorCode: 0,
        current: 8.2,
        voltage: 13.9,
        acCurrent: 2.1,
        updatedAt: 45140,
      },
    },
    timestamp: ts(),
  },
};

function damperUpdates() {
  const angles = [45, 90, 45, 45, 0];
  return angles.map((angle, index) => ({
    type: "damper",
    index,
    angle,
    timestamp: ts(),
  }));
}

function createInitialAutotermState() {
  return {
    type: "autoterm",
    state: STATIC.autotermStatusUpdate.state,
    mode: STATIC.autotermStatusUpdate.mode,
    power: STATIC.autotermStatusUpdate.power,
    errorCode: STATIC.autotermStatusUpdate.errorCode,
    error: STATIC.autotermStatusUpdate.error,
    heaterTemp: STATIC.autotermStatusUpdate.heaterTemp,
    battery: STATIC.autotermStatusUpdate.battery,
    controlLocked: STATIC.autotermStatusUpdate.controlLocked,
    lockReason: STATIC.autotermStatusUpdate.lockReason,
  };
}

function emitAutotermStatus(socket, state) {
  socket.emit("autotermStatusUpdate", {
    ...state,
    timestamp: ts(),
  });
}

/**
 * Mock Autoterm by-power control (same events as real backend).
 * Optional: MOCK_AUTOTERM_SCENARIO=locked-vent|locked-thermo|error
 */
function applyAutotermScenario(state) {
  const scenario = process.env.MOCK_AUTOTERM_SCENARIO || "";
  if (scenario === "locked-vent") {
    state.state = "vent";
    state.mode = "by-power";
    state.controlLocked = true;
    state.lockReason = "vent";
    state.errorCode = 0;
    state.error = null;
  } else if (scenario === "locked-thermo") {
    state.state = "running";
    state.mode = "by-panel-T";
    state.controlLocked = true;
    state.lockReason = "thermostat";
    state.errorCode = 0;
    state.error = null;
  } else if (scenario === "error") {
    state.state = "shutdown";
    state.mode = "by-power";
    state.controlLocked = false;
    state.lockReason = null;
    state.errorCode = 13;
    state.error = "Battery undervoltage";
  }
  return state;
}

function createInitialClimateState() {
  return { mode: "manual", targetTemp: 20, manualPower: 5, enabled: true };
}

function emitClimateSettings(socket, climate) {
  socket.emit("climateSettings", { ...climate });
}

function applyClimateSettings(climate, partial, heaterState) {
  if (!partial || typeof partial !== "object") {
    return false;
  }
  const next = { ...climate };
  if (partial.mode === "manual" || partial.mode === "eco" || partial.mode === "comfort") {
    next.mode = partial.mode;
  }
  if (
    (partial.mode === "eco" || partial.mode === "comfort") &&
    partial.mode !== climate.mode
  ) {
    const active =
      heaterState === "starting" ||
      heaterState === "running" ||
      heaterState === "running?";
    next.enabled = active;
  }
  if (Number.isInteger(partial.targetTemp) && partial.targetTemp >= 5 && partial.targetTemp <= 30) {
    next.targetTemp = partial.targetTemp;
  }
  if (Number.isInteger(partial.manualPower) && partial.manualPower >= 1 && partial.manualPower <= 10) {
    next.manualPower = partial.manualPower;
  }
  if (typeof partial.enabled === "boolean" && partial.mode !== "eco" && partial.mode !== "comfort") {
    next.enabled = partial.enabled;
  }
  const changed =
    next.mode !== climate.mode ||
    next.targetTemp !== climate.targetTemp ||
    next.manualPower !== climate.manualPower ||
    next.enabled !== climate.enabled;
  if (!changed) {
    return false;
  }
  climate.mode = next.mode;
  climate.targetTemp = next.targetTemp;
  climate.manualPower = next.manualPower;
  climate.enabled = next.enabled;
  return true;
}

function handleMockAutotermCommand(socket, state, climate, payload) {
  if (!payload || payload.type !== "autoterm" || !payload.action) {
    return;
  }

  const action = payload.action;

  if (action === "stop") {
    state.state = "off";
    state.controlLocked = false;
    state.lockReason = null;
    state.errorCode = 0;
    state.error = null;
    climate.enabled = false;
    emitAutotermStatus(socket, state);
    emitClimateSettings(socket, climate);
    return;
  }

  if (state.controlLocked) {
    return;
  }

  if (action === "start") {
    const power =
      typeof payload.power === "number" && payload.power >= 1 && payload.power <= 10
        ? payload.power
        : state.power || 5;
    state.power = power;
    state.mode = "by-power";
    state.state = "running";
    state.heaterTemp = Math.max(state.heaterTemp || 28, 35);
    state.errorCode = 0;
    state.error = null;
    climate.enabled = true;
    emitAutotermStatus(socket, state);
    emitClimateSettings(socket, climate);
    return;
  }

  if (action === "set_power") {
    if (state.state === "off") {
      return;
    }
    if (state.mode !== "by-power") {
      return;
    }
    const power = payload.power;
    if (typeof power !== "number" || power < 1 || power > 10) {
      return;
    }
    state.power = power;
    emitAutotermStatus(socket, state);
  }
}

/**
 * Fresh/gray/battery: 0→100→0 in these steps, one full trip per LEVEL_CYCLE_MS.
 * Urine keeps 0 / 50 / 100 and is full once per the same 5 minute cycle.
 */
const LEVEL_TRIP = [0, 15, 30, 45, 60, 75, 90, 100, 90, 75, 60, 45, 30, 15];
const LEVEL_CYCLE_MS = 5 * 60 * 1000;
const LEVEL_STEP_MS = LEVEL_CYCLE_MS / LEVEL_TRIP.length;
const URINE_LEVELS = [0, 50, 100];
const URINE_CYCLE_MS = 5 * 60 * 1000;
const URINE_SLOT_MS = URINE_CYCLE_MS / URINE_LEVELS.length;

function positiveMod(n, m) {
  return ((n % m) + m) % m;
}

function phaseDistance(a, b, steps) {
  const d = Math.abs(a - b) % steps;
  return Math.min(d, steps - d);
}

/** Spread channels so their 0 and 100 steps never land on the same tick. */
function pickSpreadPhases(count, steps) {
  const gap = Math.floor(steps / count);
  const start = Math.floor(Math.random() * steps);
  const phases = [];
  for (let i = 0; i < count; i++) {
    const jitter = Math.floor(Math.random() * 3) - 1;
    let phase = positiveMod(start + i * gap + jitter, steps);
    let guard = 0;
    while (
      phases.some((existing) => phaseDistance(existing, phase, steps) < 2) &&
      guard < steps
    ) {
      phase = positiveMod(phase + 1, steps);
      guard += 1;
    }
    phases.push(phase);
  }
  return phases;
}

const [cleanPhase, grayPhase, batteryPhase] = pickSpreadPhases(3, LEVEL_TRIP.length);
const urinePhaseMs = Math.floor(Math.random() * URINE_CYCLE_MS);

function levelOnTrip(nowMs, phaseSteps) {
  const index = positiveMod(Math.floor(nowMs / LEVEL_STEP_MS) + phaseSteps, LEVEL_TRIP.length);
  return LEVEL_TRIP[index];
}

function urineLevel(nowMs) {
  const slot = positiveMod(
    Math.floor((nowMs + urinePhaseMs) / URINE_SLOT_MS),
    URINE_LEVELS.length
  );
  return URINE_LEVELS[slot];
}

function randomSensorPayload() {
  const t = Date.now() / 1000;
  const now = Date.now();
  return {
    indoorTemperature: Math.round((21.5 + Math.sin(t / 17) * 1.8) * 10) / 10,
    indoorHumidity: Math.min(75, Math.max(30, Math.round(45 + Math.sin(t / 13) * 12))),
    outdoorTemperature: Math.round((7 + Math.cos(t / 19) * 4) * 10) / 10,
    grayWaterLevel: levelOnTrip(now, grayPhase),
    grayWaterTemperature: Math.round((17 + Math.sin(t / 21) * 2) * 10) / 10,
    cleanWaterLevel: levelOnTrip(now, cleanPhase),
    toiletUrineLevel: urineLevel(now),
    timestamp: ts(),
  };
}

function randomVictronPayload() {
  const t = Date.now() / 1000;
  const round1 = (v) => Math.round(v * 10) / 10;
  const round2 = (v) => Math.round(v * 100) / 100;

  const soc = levelOnTrip(Date.now(), batteryPhase);
  const scenario = Math.floor(t / 18) % 5;
  const sun = 0.55 + 0.45 * Math.max(0, Math.sin(t / 25));

  let solar1Power = Math.round(320 * sun + Math.sin(t / 5) * 20);
  let solar2Power = Math.round(290 * sun + Math.cos(t / 6) * 15);
  let alternatorCurrent = Math.round((18 + Math.sin(t / 6) * 12) * 10) / 10;
  let orionOutputCurrent = Math.round((12 + Math.sin(t / 7) * 8) * 10) / 10;
  let acCurrent = Math.round((2.2 + Math.sin(t / 11) * 1.4) * 10) / 10;
  let loadsPower = Math.round(120 + 80 * (1 - soc / 100) + Math.sin(t / 4) * 30);

  switch (scenario) {
    case 0:
      solar1Power = 0;
      solar2Power = 0;
      alternatorCurrent = 0;
      orionOutputCurrent = 0;
      acCurrent = 0;
      break;
    case 1:
      alternatorCurrent = 0;
      orionOutputCurrent = 0;
      acCurrent = 0;
      break;
    case 2:
      solar1Power = 0;
      solar2Power = 0;
      alternatorCurrent = 0;
      orionOutputCurrent = 0;
      acCurrent = 0;
      loadsPower = Math.round(260 + Math.sin(t / 4) * 35);
      break;
    case 3:
      loadsPower = 0;
      break;
    case 4:
    default:
      if (Math.sin(t / 9) < 0) solar2Power = 0;
      if (Math.cos(t / 11) < 0) {
        alternatorCurrent = 0;
        orionOutputCurrent = 0;
      }
      if (Math.sin(t / 13) < -0.2) acCurrent = 0;
      if (Math.cos(t / 7) < 0) loadsPower = 0;
      break;
  }

  if (alternatorCurrent <= 0) orionOutputCurrent = 0;

  const acChargerLive = isMockAcChargerLive();
  const mockAcChargerCurrent = acChargerLive
    ? round2(8 + Math.sin(t / 4) * 2)
    : round2(8.5);

  const batteryVoltage = round1(12.6 + Math.sin(t / 15) * 0.4);
  const mppt1BatteryCurrent =
    solar1Power > 0 && batteryVoltage > 0
      ? round2((solar1Power / batteryVoltage) * 0.95)
      : 0;
  const mppt2BatteryCurrent =
    solar2Power > 0 && batteryVoltage > 0
      ? round2((solar2Power / batteryVoltage) * 0.95)
      : 0;
  const loadsCurrent =
    loadsPower > 0 && batteryVoltage > 0 ? round2(loadsPower / batteryVoltage) : 0;
  const publishedAt = Date.now();
  const baseUpdatedAt = publishedAt - Math.floor(Math.random() * 600);
  const acChargerUpdatedAt = acChargerLive
    ? baseUpdatedAt + 60
    : publishedAt - 12000;

  const shuntCurrent = round2(
    mppt1BatteryCurrent +
      mppt2BatteryCurrent +
      orionOutputCurrent +
      (acChargerLive ? mockAcChargerCurrent : 0) -
      loadsCurrent
  );
  const orionOutputVoltage = round1(14.1 + Math.sin(t / 9) * 0.3);
  const alternatorVoltage = round1(13.8 + Math.sin(t / 8) * 0.4);

  return {
    publishedAt,
    smartshunt: {
      voltage: batteryVoltage,
      current: shuntCurrent,
      soc,
      consumedAh: round1(-2.4 + Math.sin(Date.now() / 50000)),
      timeToGoMin: null,
      temperature: round1(24.5 + Math.sin(Date.now() / 120000) * 1.5),
      alarmReason: 0,
      updatedAt: baseUpdatedAt,
    },
    mppt1: {
      deviceState: mockChargerDeviceState(solar1Power > 0, t, 0),
      errorCode: 0,
      batteryVoltage,
      batteryCurrent: mppt1BatteryCurrent,
      pvPower: Math.max(0, solar1Power),
      yieldTodayKwh: round2(0.15 + solar1Power / 2000),
      updatedAt: baseUpdatedAt + 20,
    },
    mppt2: {
      deviceState: mockChargerDeviceState(solar2Power > 0, t, 1),
      errorCode: 0,
      batteryVoltage,
      batteryCurrent: mppt2BatteryCurrent,
      pvPower: Math.max(0, solar2Power),
      yieldTodayKwh: round2(0.12 + solar2Power / 2000),
      updatedAt: baseUpdatedAt + 35,
    },
    orion: {
      deviceState: mockChargerDeviceState(
        orionOutputCurrent > 0 || alternatorCurrent > 0,
        t,
        2
      ),
      errorCode: 0,
      outputVoltage: orionOutputVoltage,
      outputCurrent: orionOutputCurrent,
      inputVoltage: alternatorVoltage,
      inputCurrent: alternatorCurrent,
      offReason: orionOutputCurrent > 0 ? 0 : 129,
      updatedAt: baseUpdatedAt + 50,
    },
    acCharger: {
      deviceState: acChargerLive
        ? mockChargerDeviceState(true, t, 3)
        : 0,
      errorCode: 0,
      current: mockAcChargerCurrent,
      voltage: batteryVoltage,
      acCurrent: acChargerLive ? round2(2.4 + Math.sin(t / 5) * 0.6) : 0,
      updatedAt: acChargerUpdatedAt,
    },
  };
}

function logAcChargerMockPhase(data) {
  const publishedAt = data?.publishedAt;
  const updatedAt = data?.acCharger?.updatedAt;
  const phase = isVictronDeviceStale(publishedAt, updatedAt) ? "OFF (stale)" : "LIVE";
  if (phase !== lastLoggedAcPhase) {
    lastLoggedAcPhase = phase;
    console.log(`[mock] AC charger signal: ${phase}`);
  }
}

function emitVictronStatus(socket, data) {
  logAcChargerMockPhase(data);
  if (process.env.DEBUG_MOCK_VICTRON) {
    const shunt = data?.smartshunt;
    console.log(
      `[mock] victron smartshunt ${shunt?.voltage ?? "—"}V ${shunt?.current ?? "—"}A ${shunt?.soc ?? "—"}% ${shunt?.temperature ?? "—"}°C`
    );
  }
  socket.emit("victronStatusUpdate", {
    type: "full",
    data,
    timestamp: ts(),
  });
}

function createInitialLedState() {
  return JSON.parse(JSON.stringify(STATIC.ledStatusUpdate.data));
}

function emitLedStatus(socket, ledState) {
  socket.emit("ledStatusUpdate", {
    type: "full",
    data: ledState,
    timestamp: ts(),
  });
}

function handleMockLedCommand(socket, ledState, payload) {
  if (!payload || typeof payload !== "object") {
    return;
  }

  if (payload.type === "relay" && payload.action === "toggle") {
    const current = ledState.relays?.[0]?.state === "ON";
    if (!ledState.relays) ledState.relays = {};
    ledState.relays[0] = { state: current ? "OFF" : "ON" };
    emitLedStatus(socket, ledState);
    return;
  }

  if (payload.type !== "strip" || typeof payload.index !== "number" || !payload.action) {
    return;
  }

  const idx = String(payload.index);
  const strip = ledState.strips?.[idx];
  if (!strip) {
    return;
  }

  if (payload.action === "on") {
    strip.state = "ON";
    if ((strip.brightness ?? 0) <= 0) {
      strip.brightness = 60;
    }
  } else if (payload.action === "off") {
    strip.state = "OFF";
  } else if (payload.action === "toggle") {
    strip.state = strip.state === "ON" ? "OFF" : "ON";
  } else if (payload.action === "brightness" && typeof payload.value === "number") {
    strip.brightness = Math.max(0, Math.min(100, Math.round(payload.value)));
    strip.state = strip.brightness > 0 ? "ON" : "OFF";
  } else if (payload.action === "mode" && typeof payload.value === "string") {
    strip.mode = payload.value.toUpperCase();
    strip.state = strip.mode === "OFF" ? "OFF" : "ON";
  } else if (payload.action === "apply" && payload.payload && typeof payload.payload === "object") {
    Object.assign(strip, payload.payload);
    if (typeof strip.mode === "string") {
      strip.mode = strip.mode.toUpperCase();
    }
    if (strip.state !== "ON" && strip.state !== "OFF") {
      strip.state = "ON";
    }
  }

  emitLedStatus(socket, ledState);
}

function createInitialSecurityState() {
  return {
    zone1: {
      armed: false,
      phase: "idle",
      ignoreInteriorPir: false,
      siren: false,
      smoke: false,
    },
    zone2: { armed: false },
    inputs: {
      spareOpen: false,
      interiorPir: false,
      doors: {
        driver: false,
        passenger: false,
        sliding: false,
        rear: false,
      },
      perimeter: Object.fromEntries(
        PERIMETER_SENSORS.map((sensor) => [sensor, false])
      ),
      perimeterLastMotion: Object.fromEntries(
        PERIMETER_SENSORS.map((sensor) => [sensor, null])
      ),
    },
  };
}

function emitSecurityStatus(socket, securityState) {
  socket.emit("securityStatusUpdate", {
    type: "full",
    data: JSON.parse(JSON.stringify(securityState)),
    timestamp: ts(),
  });
}

function clearPerimeterMotion(securityState) {
  for (const sensor of PERIMETER_SENSORS) {
    securityState.inputs.perimeter[sensor] = false;
    securityState.inputs.perimeterLastMotion[sensor] = null;
  }
}

function simulatePerimeterMotion(securityState, sensorId) {
  const sensor = PERIMETER_SENSORS.includes(sensorId)
    ? sensorId
    : PERIMETER_SENSORS[Math.floor(Math.random() * PERIMETER_SENSORS.length)];
  const now = Date.now();
  securityState.inputs.perimeter[sensor] = true;
  securityState.inputs.perimeterLastMotion[sensor] = now;
  return sensor;
}

const MOCK_ALARM_PIN = process.env.MOCK_ALARM_PIN || "1234";
const MOCK_EXIT_DELAY_MS = Number(process.env.MOCK_EXIT_DELAY_MS || 30000);
const MOCK_ENTRY_DELAY_MS = Number(process.env.MOCK_ENTRY_DELAY_MS || 30000);

function createZone1DelayController(socket, securityState) {
  let timer = null;

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function resetIdle() {
    clearTimer();
    securityState.zone1.armed = false;
    securityState.zone1.phase = "idle";
    securityState.zone1.ignoreInteriorPir = false;
    securityState.zone1.siren = false;
    securityState.zone1.smoke = false;
  }

  return {
    clearTimer,
    arm(ignoreInteriorPir) {
      clearTimer();
      securityState.zone1.armed = true;
      securityState.zone1.phase = "exit_delay";
      securityState.zone1.ignoreInteriorPir = !!ignoreInteriorPir;
      securityState.zone1.siren = false;
      securityState.zone1.smoke = false;
      emitSecurityStatus(socket, securityState);

      timer = setTimeout(() => {
        timer = null;
        if (securityState.zone1.phase !== "exit_delay") return;
        securityState.zone1.phase = "armed";
        emitSecurityStatus(socket, securityState);
      }, MOCK_EXIT_DELAY_MS);
    },
    disarm(pin) {
      if (pin !== MOCK_ALARM_PIN) {
        if (process.env.DEBUG_MOCK_SOCKET) {
          console.log("[mock] zone1 disarm rejected (bad PIN)");
        }
        // Re-emit current status so UI can clear and retry
        emitSecurityStatus(socket, securityState);
        return false;
      }
      resetIdle();
      emitSecurityStatus(socket, securityState);
      return true;
    },
    /** Bench: trip while armed → entry_delay → alarm */
    trip() {
      if (securityState.zone1.phase !== "armed") return;
      clearTimer();
      securityState.zone1.phase = "entry_delay";
      emitSecurityStatus(socket, securityState);
      timer = setTimeout(() => {
        timer = null;
        if (securityState.zone1.phase !== "entry_delay") return;
        securityState.zone1.phase = "alarm";
        securityState.zone1.siren = true;
        emitSecurityStatus(socket, securityState);
      }, MOCK_ENTRY_DELAY_MS);
    },
    stop() {
      clearTimer();
    },
  };
}

function handleMockSecurityCommand(socket, securityState, zone1Ctrl, payload) {
  if (!payload || typeof payload !== "object") {
    return;
  }

  if (payload.zone === 1 && payload.action === "on") {
    zone1Ctrl.arm(payload.ignoreInteriorPir);
    return;
  }

  if (payload.zone === 1 && payload.action === "off") {
    zone1Ctrl.disarm(String(payload.pin || ""));
    return;
  }

  if (payload.zone === 1 && payload.action === "simulate_trip") {
    zone1Ctrl.trip();
    return;
  }

  if (payload.zone === 2 && payload.action === "on") {
    securityState.zone2.armed = true;
    emitSecurityStatus(socket, securityState);
    return;
  }

  if (payload.zone === 2 && payload.action === "off") {
    securityState.zone2.armed = false;
    clearPerimeterMotion(securityState);
    emitSecurityStatus(socket, securityState);
    return;
  }

  if (payload.zone === 2 && payload.action === "simulate_motion") {
    simulatePerimeterMotion(securityState, payload.sensor);
    emitSecurityStatus(socket, securityState);
  }
}

/** Cycle door combos for alarm door-marker tests */
function createDoorSimulator(socket, securityState) {
  const stepMs = Number(process.env.MOCK_DOOR_STEP_MS || 60000);
  const SCENES = [
    {
      driver: false,
      passenger: false,
      sliding: false,
      rear: false,
      label: "all closed",
    },
    {
      driver: true,
      passenger: false,
      sliding: false,
      rear: false,
      label: "driver",
    },
    {
      driver: false,
      passenger: true,
      sliding: false,
      rear: false,
      label: "passenger",
    },
    {
      driver: true,
      passenger: true,
      sliding: false,
      rear: false,
      label: "both front",
    },
    {
      driver: false,
      passenger: false,
      sliding: true,
      rear: false,
      label: "sliding",
    },
    {
      driver: false,
      passenger: false,
      sliding: false,
      rear: true,
      label: "rear",
    },
    {
      driver: true,
      passenger: false,
      sliding: true,
      rear: false,
      label: "driver + sliding",
    },
    {
      driver: false,
      passenger: true,
      sliding: false,
      rear: true,
      label: "passenger + rear",
    },
    {
      driver: true,
      passenger: true,
      sliding: true,
      rear: true,
      label: "all open",
    },
  ];
  let timer = null;
  let index = 0;

  function applyScene(scene) {
    securityState.inputs.doors.driver = !!scene.driver;
    securityState.inputs.doors.passenger = !!scene.passenger;
    securityState.inputs.doors.sliding = !!scene.sliding;
    securityState.inputs.doors.rear = !!scene.rear;
    console.log(`[mock] doors: ${scene.label}`);
    emitSecurityStatus(socket, securityState);
  }

  function tick() {
    index = (index + 1) % SCENES.length;
    applyScene(SCENES[index]);
    timer = setTimeout(tick, stepMs);
  }

  return {
    start() {
      if (timer) return;
      applyScene(SCENES[0]);
      timer = setTimeout(tick, stepMs);
    },
    stop() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}

function createRoundMinuteMotionSimulator(socket, securityState, zone1Ctrl) {
  let timeout = null;
  let interval = null;

  function fireMotion() {
    const now = new Date();
    const sensor = simulatePerimeterMotion(securityState);
    securityState.inputs.interiorPir = true;

    console.log(
      `[mock] :${String(now.getMinutes()).padStart(2, "0")} motion (perimeter=${sensor}, zone1=${securityState.zone1.phase})`
    );

    if (securityState.zone1.phase === "armed") {
      zone1Ctrl.trip();
    } else {
      emitSecurityStatus(socket, securityState);
    }

    setTimeout(() => {
      if (securityState.inputs.interiorPir) {
        securityState.inputs.interiorPir = false;
        emitSecurityStatus(socket, securityState);
      }
    }, 800);
  }

  function msUntilNextRoundMinute() {
    const now = Date.now();
    return 60_000 - (now % 60_000);
  }

  return {
    start() {
      if (timeout || interval) return;
      const waitMs = msUntilNextRoundMinute();
      console.log(
        `[mock] Next motion pulse in ${Math.ceil(waitMs / 1000)}s (every round minute)`
      );
      timeout = setTimeout(() => {
        timeout = null;
        fireMotion();
        interval = setInterval(fireMotion, 60_000);
      }, waitMs);
    },
    stop() {
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    },
  };
}

function createInitialApplianceState() {
  return JSON.parse(JSON.stringify(STATIC.applianceStatusUpdate.data));
}

function createInitialFridgeState() {
  return JSON.parse(JSON.stringify(STATIC.fridgeStatusUpdate.data));
}

function emitFridgeStatus(socket, fridgeState) {
  const powerRelay = fridgeState.powerRelay === "OFF" ? "OFF" : "ON";
  socket.emit("fridgeStatusUpdate", {
    type: "full",
    data: {
      ...fridgeState,
      powerRelay,
      haveStatus: true,
      updatedAt: Date.now() % 1000000,
      receivedAt: Date.now(),
    },
    timestamp: ts(),
  });
  // Mirror mains relay into appliance index 2 (same as real backend).
  socket.emit("applianceStatusUpdate", {
    type: "full",
    data: { relays: { 2: { state: powerRelay } } },
    timestamp: ts(),
  });
}

function clampFridgeTemp(temp) {
  const n = Math.round(Number(temp));
  if (Number.isNaN(n)) {
    return null;
  }
  return Math.max(-20, Math.min(20, n));
}

function handleMockFridgeCommand(socket, fridgeState, payload) {
  if (!payload || typeof payload !== "object") {
    return;
  }

  if (payload.type === "mode") {
    if (payload.action === "eco") {
      fridgeState.mode = "eco";
    } else if (payload.action === "max") {
      fridgeState.mode = "max";
    } else if (payload.action === "toggle") {
      fridgeState.mode = fridgeState.mode === "eco" ? "max" : "eco";
    } else {
      return;
    }
    fridgeState.connected = true;
    emitFridgeStatus(socket, fridgeState);
    return;
  }

  if (
    payload.type === "zone" &&
    payload.action === "set" &&
    (payload.index === 1 || payload.index === 2)
  ) {
    const temp = clampFridgeTemp(payload.temp);
    if (temp === null) {
      return;
    }
    const key = payload.index === 1 ? "zone1" : "zone2";
    if (!fridgeState[key]) {
      fridgeState[key] = { temp: null, setpoint: null };
    }
    fridgeState[key].setpoint = temp;
    // Nudge displayed temp slightly toward setpoint for nicer mock UX
    const cur = fridgeState[key].temp;
    if (typeof cur === "number") {
      fridgeState[key].temp =
        cur < temp ? Math.min(temp, cur + 1) : Math.max(temp, cur - 1);
    } else {
      fridgeState[key].temp = temp;
    }
    fridgeState.connected = true;
    emitFridgeStatus(socket, fridgeState);
  }
}

function emitApplianceStatus(socket, applianceState) {
  socket.emit("applianceStatusUpdate", {
    type: "full",
    data: applianceState,
    timestamp: ts(),
  });
}

function randomBoilerCelsius() {
  return 10 + Math.floor(Math.random() * 56);
}

function createInitialBoilerState() {
  return {
    enabled: false,
    mode: "off",
    once: null,
    relay: false,
    setpoint: 60,
    top: 22,
    bottom: 18,
    full: false,
    error: null,
  };
}

function syncMockBoilerElement(boilerState) {
  const hot = boilerState.top >= 75 || boilerState.bottom >= 75;
  const canHeat = boilerState.full === true && !hot;
  if (boilerState.mode === "once") {
    if (boilerState.bottom >= boilerState.once) {
      boilerState.mode = "off";
      boilerState.once = null;
      boilerState.enabled = false;
      boilerState.relay = false;
      return;
    }
    boilerState.relay = canHeat;
    return;
  }
  if (boilerState.mode !== "maintain") {
    boilerState.relay = false;
    return;
  }
  boilerState.relay = canHeat && boilerState.bottom <= boilerState.setpoint - 3;
}

function emitBoilerStatus(socket, boilerState, applianceState) {
  if (applianceState?.relays?.[4]) {
    applianceState.relays[4].state = boilerState.mode !== "off" ? "ON" : "OFF";
  }
  socket.emit("boilerStatusUpdate", {
    ...boilerState,
    timestamp: ts(),
  });
  if (applianceState) {
    emitApplianceStatus(socket, applianceState);
  }
}

function handleMockApplianceCommand(socket, applianceState, fridgeState, payload, boilerState) {
  if (!payload || typeof payload !== "object") {
    return;
  }

  if (payload.type === "boiler" && payload.action === "setpoint" && boilerState) {
    const value = Number(payload.value);
    if (!Number.isInteger(value) || value < 5 || value > 70) {
      return;
    }
    boilerState.setpoint = value;
    syncMockBoilerElement(boilerState);
    emitBoilerStatus(socket, boilerState, applianceState);
    return;
  }

  if (payload.type === "boiler" && payload.action === "once" && boilerState) {
    const value = Number(payload.value);
    if (value !== 30 && value !== 60) {
      return;
    }
    boilerState.mode = "once";
    boilerState.once = value;
    boilerState.enabled = true;
    boilerState.error = null;
    boilerState.full = true;
    syncMockBoilerElement(boilerState);
    emitBoilerStatus(socket, boilerState, applianceState);
    return;
  }

  if (payload.type !== "relay") {
    return;
  }

  if (payload.index === 4 && boilerState) {
    const turnOff =
      payload.action === "off" ||
      (payload.action === "toggle" && boilerState.mode !== "off");
    if (turnOff) {
      boilerState.enabled = false;
      boilerState.mode = "off";
      boilerState.once = null;
      boilerState.relay = false;
      boilerState.error = null;
    } else if (payload.action === "on" || payload.action === "toggle") {
      boilerState.full = true;
      boilerState.error = null;
      boilerState.enabled = true;
      boilerState.mode = "maintain";
      boilerState.once = null;
      boilerState.top = 48;
      boilerState.bottom = 36;
      syncMockBoilerElement(boilerState);
    }
    emitBoilerStatus(socket, boilerState, applianceState);
    return;
  }

  const relayActions = ["toggle", "on", "off"];
  if (!relayActions.includes(payload.action)) {
    return;
  }

  // Fridge power is module-6 — keep fridge.powerRelay + appliance index 2 aligned.
  if (payload.index === 2 && fridgeState) {
    let next = fridgeState.powerRelay === "ON" ? "ON" : "OFF";
    if (payload.action === "toggle") {
      next = next === "ON" ? "OFF" : "ON";
    } else if (payload.action === "on") {
      next = "ON";
    } else {
      next = "OFF";
    }
    fridgeState.powerRelay = next;
    emitFridgeStatus(socket, fridgeState);
    return;
  }

  const index = String(payload.index);
  const relay = applianceState.relays?.[index];
  if (!relay) {
    return;
  }

  if (payload.action === "toggle") {
    relay.state = relay.state === "ON" ? "OFF" : "ON";
  } else if (payload.action === "on") {
    relay.state = "ON";
  } else if (payload.action === "off") {
    relay.state = "OFF";
  }
  emitApplianceStatus(socket, applianceState);
}

function sendAll(socket, securityState, fridgeState, autotermState, boilerState, applianceState) {
  const stamp = ts();
  socket.emit("moduleStatusUpdate", {
    modules: buildModuleStatuses(),
    timestamp: stamp,
  });

  socket.emit("sensorUpdate", randomSensorPayload());
  socket.emit("ledStatusUpdate", {
    ...STATIC.ledStatusUpdate,
    data: STATIC.ledStatusUpdate.data,
    timestamp: stamp,
  });
  socket.emit("floorHeatingStatusUpdate", {
    ...STATIC.floorHeatingStatusUpdate,
    timestamp: stamp,
  });
  socket.emit("levelingData", { ...STATIC.levelingData, timestamp: stamp });
  for (const d of damperUpdates()) {
    socket.emit("damperStatusUpdate", { ...d, timestamp: stamp });
  }
  socket.emit("tableStatusUpdate", { ...STATIC.tableStatusUpdate, timestamp: stamp });
  emitAutotermStatus(socket, autotermState);
  socket.emit("applianceStatusUpdate", {
    ...STATIC.applianceStatusUpdate,
    timestamp: stamp,
  });
  emitBoilerStatus(socket, boilerState, applianceState);
  emitVictronStatus(socket, randomVictronPayload());
  emitFridgeStatus(socket, fridgeState);
  emitSecurityStatus(socket, securityState);

  // Client hooks may attach after the first burst; resend sensors shortly after connect.
  [150, 600].forEach((ms) => {
    setTimeout(() => {
      socket.emit("sensorUpdate", randomSensorPayload());
      emitVictronStatus(socket, randomVictronPayload());
      emitFridgeStatus(socket, fridgeState);
      emitBoilerStatus(socket, boilerState, applianceState);
    }, ms);
  });
}

const server = http.createServer((req, res) => {
  if (handleHistoryHttp(req, res)) {
    return;
  }
  // Socket.io handles /socket.io/* ; anything else is unused by the mock.
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});
const io = new Server(server, {
  cors: { origin: true, credentials: true },
});

io.on("connection", (socket) => {
  console.log(`[mock] client connected ${socket.id}`);
  const ledState = createInitialLedState();
  const applianceState = createInitialApplianceState();
  const boilerState = createInitialBoilerState();
  const fridgeState = createInitialFridgeState();
  const securityState = createInitialSecurityState();
  const autotermState = applyAutotermScenario(createInitialAutotermState());
  const climateState = createInitialClimateState();
  const zone1Ctrl = createZone1DelayController(socket, securityState);
  const motionSim = createRoundMinuteMotionSimulator(
    socket,
    securityState,
    zone1Ctrl
  );
  const doorSim = createDoorSimulator(socket, securityState);

  // Let the browser attach Socket.io listeners before the first burst (React useEffect).
  const connectDelayMs = Number(process.env.MOCK_CONNECT_DELAY_MS || 450);
  let sensorTimer = null;
  let boilerTimer = null;
  const connectTimer = setTimeout(() => {
    sendAll(socket, securityState, fridgeState, autotermState, boilerState, applianceState);
    emitClimateSettings(socket, climateState);
    motionSim.start();
    doorSim.start();
    const sensorIntervalMs = Number(process.env.MOCK_SENSOR_INTERVAL_MS || 4000);
    sensorTimer = setInterval(() => {
      socket.emit("sensorUpdate", randomSensorPayload());
      emitVictronStatus(socket, randomVictronPayload());
      emitFridgeStatus(socket, fridgeState);
    }, sensorIntervalMs);
    boilerTimer = setInterval(() => {
      boilerState.top = randomBoilerCelsius();
      boilerState.bottom = randomBoilerCelsius();
      syncMockBoilerElement(boilerState);
      emitBoilerStatus(socket, boilerState, applianceState);
    }, 3000);
  }, connectDelayMs);

  socket.on("ledCommand", (payload) => {
    handleMockLedCommand(socket, ledState, payload);
    if (process.env.DEBUG_MOCK_SOCKET) {
      console.log("[mock] ledCommand", payload);
    }
  });

  socket.on("applianceCommand", (payload) => {
    handleMockApplianceCommand(socket, applianceState, fridgeState, payload, boilerState);
    if (process.env.DEBUG_MOCK_SOCKET) {
      console.log("[mock] applianceCommand", payload);
    }
  });

  socket.on("fridgeCommand", (payload) => {
    handleMockFridgeCommand(socket, fridgeState, payload);
    if (process.env.DEBUG_MOCK_SOCKET) {
      console.log("[mock] fridgeCommand", payload);
    }
  });

  socket.on("securityCommand", (payload) => {
    handleMockSecurityCommand(socket, securityState, zone1Ctrl, payload);
    if (process.env.DEBUG_MOCK_SOCKET) {
      console.log("[mock] securityCommand", payload);
    }
  });

  socket.on("getClimateSettings", () => {
    emitClimateSettings(socket, climateState);
  });

  socket.on("climateSettings", (payload) => {
    if (applyClimateSettings(climateState, payload, autotermState.state)) {
      emitClimateSettings(socket, climateState);
    }
  });

  socket.on("autotermCommand", (payload) => {
    handleMockAutotermCommand(socket, autotermState, climateState, payload);
    if (process.env.DEBUG_MOCK_SOCKET) {
      console.log("[mock] autotermCommand", payload);
    }
  });

  const noop = [
    "floorHeatingCommand",
    "levelingCommand",
    "damperCommand",
    "tableCommand",
    "forceModuleUpdate",
  ];
  for (const ev of noop) {
    socket.on(ev, (payload) => {
      if (ev === "forceModuleUpdate") {
        const moduleId = payload?.moduleId;
        if (moduleId === "module-6") {
          emitVictronStatus(socket, randomVictronPayload());
          emitFridgeStatus(socket, fridgeState);
        } else if (
          moduleId === "module-1" ||
          moduleId === "module-5" ||
          moduleId === "module-7"
        ) {
          socket.emit("sensorUpdate", randomSensorPayload());
        }
      }
      if (process.env.DEBUG_MOCK_SOCKET) {
        console.log(`[mock] ${ev}`, payload);
      }
    });
  }

  socket.on("disconnect", (reason) => {
    clearTimeout(connectTimer);
    if (sensorTimer) clearInterval(sensorTimer);
    if (boilerTimer) clearInterval(boilerTimer);
    motionSim.stop();
    doorSim.stop();
    zone1Ctrl.stop();
    console.log(`[mock] client disconnected ${socket.id} (${reason})`);
  });
});

server.listen(PORT, () => {
  console.log(`[mock] Socket.io listening on http://localhost:${PORT}`);
  console.log(
    `[mock] History: http://localhost:${PORT}/api/history/readings?metric=soc&hours=24`
  );
  console.log(`[mock] Alarm PIN: ${MOCK_ALARM_PIN}`);
  console.log(`[mock] Exit/entry delay: ${MOCK_EXIT_DELAY_MS / 1000}s / ${MOCK_ENTRY_DELAY_MS / 1000}s`);
  console.log(`[mock] Motion pulse on every round minute (:00)`);
  console.log(
    `[mock] Front door scenes every ${Number(process.env.MOCK_DOOR_STEP_MS || 60000) / 1000}s (closed → left → right → both)`
  );
  console.log(`[mock] Optional: MOCK_SENSOR_INTERVAL_MS (default 4000)`);
  console.log(
    `[mock] Tanks/battery ${LEVEL_CYCLE_MS / 1000}s cycle 0→100→0 (~${Math.round(LEVEL_STEP_MS / 1000)}s per step); phases clean=${cleanPhase} gray=${grayPhase} battery=${batteryPhase}`
  );
  console.log(
    `[mock] Urine ${URINE_LEVELS.join("/")} over ${URINE_CYCLE_MS / 1000}s (~${Math.round(URINE_SLOT_MS / 1000)}s each, phase ${urinePhaseMs}ms)`
  );
  console.log(
    `[mock] Autoterm: MOCK_AUTOTERM_SCENARIO=locked-vent|locked-thermo|error`
  );
  console.log(
    `[mock] AC charger: ${AC_CHARGER_CYCLE_MS / 1000}s on / ${AC_CHARGER_CYCLE_MS / 1000}s off (no payload)`
  );
});
