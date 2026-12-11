/**
 * On/off event log. The first status seen for a device is a baseline and is
 * not written. Later changes are written once, with the origin of the latest
 * matching command when one is still fresh.
 */

const { getHistoryDb } = require("./db");

const PENDING_MS = 20_000;

const LIGHTS = {
  0: "Kitchen light",
  1: "Main light",
  3: "Bathroom light",
  4: "Bedroom light",
};

const FLOORS = {
  0: "Central 1 floor",
  1: "Central 2 floor",
  2: "Bathroom floor",
  3: "Podium floor",
};

const APPLIANCES = {
  0: "Audio",
  1: "Pump",
  2: "Fridge",
  3: "WC Fan",
  5: "Inverter",
};

const DOORS = {
  driver: "Driver",
  passenger: "Passenger",
  sliding: "Sliding",
  rear: "Rear",
};

const PERIMETER = {
  front: "Front",
  rear: "Rear",
  left_front: "Left front",
  left_rear: "Left rear",
  right_front: "Right front",
  right_rear: "Right rear",
};

const HEATER_MODES = {
  eco: "Eco",
  comfort: "Comfort",
  manual: "Manual",
};

/** System-warning latch thresholds (match frontend systemWarnings.js). */
const WARNING = {
  toiletFireMin: 100,
  toiletClearMax: 0,
  freshFireMax: 15,
  freshClearMin: 35,
  grayFireMin: 75,
  grayClearMax: 45,
  batteryFireMax: 20,
  batteryClearMin: 25,
  frostFireMax: 4,
  frostClearMin: 6,
};

/** @type {EventLog|null} */
let active = null;

class EventLog {
  constructor(db) {
    this.db = db;
    this.last = new Map();
    this.pending = new Map();
    this.scene = null;
    this.warningArmed = {
      toilet_full: true,
      fresh_low: true,
      gray_high: true,
      battery_low: true,
      gray_frost: true,
    };
    this.insertStmt = db.prepare(
      `INSERT INTO events (ts, type, module, origin, summary, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
  }

  /**
   * Commands that follow belong to this scene until the hold expires.
   * @param {string} label
   * @param {number} [holdMs]
   */
  beginScene(label, holdMs = PENDING_MS) {
    const name = String(label || "").trim();
    if (!name) return;
    this.scene = { label: name, until: Date.now() + holdMs };
  }

  /**
   * @param {string} key
   * @param {string} origin
   */
  note(key, origin) {
    if (!key || !origin) return;
    this.pending.set(key, { origin, until: Date.now() + PENDING_MS });
  }

  /**
   * @param {string} key
   */
  hasPending(key) {
    const pending = this.pending.get(key);
    return !!pending && pending.until >= Date.now();
  }

  /**
   * Dashboard, unless a scene is in progress or the caller forced auto.
   * @param {string} [explicit]
   */
  commandOrigin(explicit) {
    if (explicit === "auto") return "auto";
    if (this.scene && this.scene.until >= Date.now()) return this.scene.label;
    return "dashboard";
  }

  /**
   * @param {string} key
   * @param {string} signature
   * @param {(previous: string) => void} onChange
   */
  onChange(key, signature, onChange) {
    const previous = this.last.get(key);
    if (previous === signature) return;
    this.last.set(key, signature);
    if (previous === undefined) return;
    onChange(previous);
  }

  /**
   * @param {{ name: string, state: string, origin?: string|null, details?: string|null, module?: string|null }} row
   */
  write(row) {
    const details = row.details ? String(row.details) : "";
    try {
      this.insertStmt.run(
        Date.now(),
        row.state,
        row.module || null,
        row.origin || null,
        row.name,
        details ? JSON.stringify({ details }) : null
      );
    } catch (err) {
      console.log(`❌ History event write failed: ${err.message}`);
    }
  }

  /**
   * @param {string} key
   * @param {string} signature
   * @param {{ name: string, state: string, details?: string|null, module?: string|null, defaultOrigin?: string|null }} row
   */
  change(key, signature, row) {
    this.onChange(key, signature, () => {
      const pending = this.pending.get(key);
      this.pending.delete(key);
      const origin =
        pending && pending.until >= Date.now()
          ? pending.origin
          : row.defaultOrigin || null;
      this.write({ ...row, origin });
    });
  }

  /**
   * @param {string} topic
   * @param {string} message
   */
  observe(topic, message) {
    if (!topic || typeof message !== "string") return;
    if (topic === "smartcamper/sensors/module-2/status" || topic === "smartcamper/sensors/led-controller/status") {
      this.observeLights(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/module-3/status") {
      this.observeFloor(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/module-4/autoterm/status") {
      this.observeHeater(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/module-5/status") {
      this.observeAppliances(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/module-5/boiler") {
      this.observeBoiler(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/module-6/fridge" || topic === "smartcamper/sensors/module-6/fridge/status") {
      this.observeFridgePower(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/module-8/status") {
      this.observeSecurity(parseJson(message));
      return;
    }
    if (topic === "smartcamper/sensors/toilet/urine/level") {
      this.observeToiletUrineLevel(message);
      return;
    }
    if (topic === "smartcamper/sensors/clean-water/level") {
      this.observeFreshWaterLevel(message);
      return;
    }
    if (topic === "smartcamper/sensors/gray-water/level") {
      this.observeGrayWaterLevel(message);
      return;
    }
    if (topic === "smartcamper/sensors/gray-water-temperature") {
      this.observeGrayWaterTemperature(message);
      return;
    }
    if (topic === "smartcamper/sensors/module-6/status") {
      this.observeBatterySoc(message);
    }
  }

  /**
   * @param {string} key
   * @param {number} value
   * @param {(n: number) => boolean} shouldClear
   * @param {(n: number) => boolean} shouldFire
   * @param {{ name: string, state: string, module: string }} row
   */
  considerWarning(key, value, shouldClear, shouldFire, row) {
    if (shouldClear(value)) {
      this.warningArmed[key] = true;
      return;
    }
    if (!shouldFire(value) || !this.warningArmed[key]) return;
    this.warningArmed[key] = false;
    this.write({ ...row, origin: "warnings" });
  }

  /**
   * Toilet tank is discrete 0 / 50 / 100. Log once at 100%, re-arm at 0%.
   * @param {string} message
   */
  observeToiletUrineLevel(message) {
    const value = parseFloat(message);
    if (!Number.isFinite(value) || value < 0 || value > 100) return;
    this.considerWarning(
      "toilet_full",
      value,
      (n) => n <= WARNING.toiletClearMax,
      (n) => n >= WARNING.toiletFireMin,
      { name: "Toilet", state: "100%", module: "module-5" }
    );
  }

  /**
   * @param {string} message
   */
  observeFreshWaterLevel(message) {
    const value = parseFloat(message);
    if (!Number.isFinite(value) || value < 0 || value > 100) return;
    this.considerWarning(
      "fresh_low",
      value,
      (n) => n > WARNING.freshClearMin,
      (n) => n <= WARNING.freshFireMax,
      {
        name: "Fresh water",
        state: `${Math.round(value)}%`,
        module: "module-7",
      }
    );
  }

  /**
   * @param {string} message
   */
  observeGrayWaterLevel(message) {
    const value = parseFloat(message);
    if (!Number.isFinite(value) || value < 0 || value > 100) return;
    this.considerWarning(
      "gray_high",
      value,
      (n) => n <= WARNING.grayClearMax,
      (n) => n >= WARNING.grayFireMin,
      {
        name: "Gray water",
        state: `${Math.round(value)}%`,
        module: "module-1",
      }
    );
  }

  /**
   * @param {string} message
   */
  observeGrayWaterTemperature(message) {
    const value = parseFloat(message);
    if (!Number.isFinite(value) || value < -40 || value > 125) return;
    this.considerWarning(
      "gray_frost",
      value,
      (n) => n >= WARNING.frostClearMin,
      (n) => n < WARNING.frostFireMax,
      {
        name: "Gray water",
        state: `${value.toFixed(1)}°C`,
        module: "module-1",
      }
    );
  }

  /**
   * @param {string} message - module-6 Victron JSON
   */
  observeBatterySoc(message) {
    let data;
    try {
      data = JSON.parse(message);
    } catch (_) {
      return;
    }
    const soc = data?.smartshunt?.soc;
    const value = typeof soc === "number" ? soc : parseFloat(soc);
    if (!Number.isFinite(value) || value < 0 || value > 100) return;
    this.considerWarning(
      "battery_low",
      value,
      (n) => n > WARNING.batteryClearMin,
      (n) => n <= WARNING.batteryFireMax,
      {
        name: "Battery",
        state: `${Math.round(value)}%`,
        module: "module-6",
      }
    );
  }

  observeLights(data) {
    const strips = data?.strips || data?.data?.strips;
    if (strips && typeof strips === "object") {
      for (const [index, strip] of Object.entries(strips)) {
        const name = LIGHTS[index];
        if (!name || (strip?.state !== "ON" && strip?.state !== "OFF")) continue;
        const on = strip.state === "ON";
        this.change(`light:${index}`, on ? "on" : "off", {
          name,
          state: on ? "on" : "off",
          module: "module-2",
          defaultOrigin: "button",
        });
      }
    }
    const relay = data?.relays?.[0] || data?.data?.relays?.[0];
    if (relay?.state === "ON" || relay?.state === "OFF") {
      const on = relay.state === "ON";
      this.change("light:ambient", on ? "on" : "off", {
        name: "Ambient light",
        state: on ? "on" : "off",
        module: "module-2",
        defaultOrigin: "button",
      });
    }
  }

  observeFloor(data) {
    const circles = data?.data?.circles || data?.circles;
    if (!circles || typeof circles !== "object") {
      if (data?.type === "circle" && typeof data.index === "number") {
        this.observeFloorCircle(data.index, data.mode);
      }
      return;
    }
    for (const [index, circle] of Object.entries(circles)) {
      this.observeFloorCircle(Number(index), circle?.mode);
    }
  }

  observeFloorCircle(index, mode) {
    const name = FLOORS[index];
    if (!name || typeof mode !== "string") return;
    const on = mode.toUpperCase() !== "OFF";
    this.change(`floor:${index}`, on ? "on" : "off", {
      name,
      state: on ? "on" : "off",
      module: "module-3",
      defaultOrigin: "button",
    });
  }

  observeHeater(data) {
    if (!data || typeof data !== "object") return;
    const active = data.state === "starting" || data.state === "running" || data.state === "running?";
    this.change("heater", active ? "on" : "off", {
      name: "Heater",
      state: active ? "on" : "off",
      module: "module-4",
      defaultOrigin: "button",
    });
    const code = Number(data.errorCode) || 0;
    this.onChange("heater-error", code > 0 ? String(code) : "ok", (previous) => {
      if (previous !== "ok" || code <= 0) return;
      const text = typeof data.error === "string" && data.error ? data.error : `Code ${code}`;
      this.write({
        name: "Heater",
        state: "error",
        module: "module-4",
        origin: null,
        details: text,
      });
    });
  }

  observeAppliances(data) {
    const relays = data?.relays || data?.data?.relays;
    if (!relays || typeof relays !== "object") return;
    for (const [index, relay] of Object.entries(relays)) {
      const name = APPLIANCES[index];
      if (!name || (relay?.state !== "ON" && relay?.state !== "OFF")) continue;
      const on = relay.state === "ON";
      this.change(`appliance:${index}`, on ? "on" : "off", {
        name,
        state: on ? "on" : "off",
        module: index === "2" ? "module-6" : "module-5",
        defaultOrigin: "button",
      });
    }
  }

  observeFridgePower(data) {
    if (data?.powerRelay !== "ON" && data?.powerRelay !== "OFF") return;
    const on = data.powerRelay === "ON";
    this.change("appliance:2", on ? "on" : "off", {
      name: "Fridge",
      state: on ? "on" : "off",
      module: "module-6",
      defaultOrigin: "button",
    });
  }

  observeBoiler(status) {
    if (!status || typeof status !== "object") return;
    const modeOn = status.mode ? status.mode !== "off" : !!status.enabled;
    const modeSig = modeOn ? "on" : "off";
    const modeChanged =
      this.last.has("boiler-mode") && this.last.get("boiler-mode") !== modeSig;
    this.change("boiler-mode", modeSig, {
      name: "Boiler",
      state: modeOn ? "on" : "off",
      module: "module-5",
      defaultOrigin: "button",
    });
    if (typeof status.relay === "boolean" && !modeChanged) {
      const relayOn = status.relay;
      this.change("boiler-relay", relayOn ? "on" : "off", {
        name: "Boiler",
        state: relayOn ? "on" : "off",
        details: "Thermostat",
        module: "module-5",
        defaultOrigin: "auto",
      });
    }
  }

  observeSecurity(data) {
    if (!data || typeof data !== "object") return;
    const zone1 = data.zone1 || {};
    const zone2 = data.zone2 || {};
    const inputs = data.inputs || {};
    if (typeof zone1.armed === "boolean") {
      this.change("alarm", zone1.armed ? "armed" : "disarmed", {
        name: "Alarm",
        state: zone1.armed ? "armed" : "disarmed",
        module: "module-8",
        defaultOrigin: "button",
      });
    }
    if (typeof zone2.armed === "boolean") {
      this.change("perimeter", zone2.armed ? "armed" : "disarmed", {
        name: "Perimeter",
        state: zone2.armed ? "armed" : "disarmed",
        module: "module-8",
        defaultOrigin: "button",
      });
    }
    const doors = inputs.doors || {};
    for (const [id, label] of Object.entries(DOORS)) {
      if (typeof doors[id] !== "boolean") continue;
      const open = doors[id];
      this.change(`door:${id}`, open ? "open" : "closed", {
        name: "Door",
        state: open ? "open" : "closed",
        details: label,
        module: "module-8",
        defaultOrigin: null,
      });
    }
    if (typeof zone1.siren === "boolean") {
      this.onChange("siren", zone1.siren ? "on" : "off", () => {
        if (!zone1.siren) return;
        this.write({
          name: "Alarm",
          state: "siren",
          module: "module-8",
          origin: null,
          details: sirenCause(this.previousInputs, inputs),
        });
      });
    }
    const armed = zone2.armed === true;
    const perimeter = inputs.perimeter || {};
    for (const [id, label] of Object.entries(PERIMETER)) {
      if (typeof perimeter[id] !== "boolean") continue;
      const active = perimeter[id] === true;
      this.onChange(`perimeter:${id}`, active ? "on" : "off", () => {
        if (!active || !armed) return;
        this.write({
          name: "Perimeter",
          state: "motion",
          module: "module-8",
          origin: null,
          details: label,
        });
      });
    }
    this.previousInputs = {
      doors: { ...doors },
      spareOpen: !!inputs.spareOpen,
      interiorPir: !!inputs.interiorPir,
    };
  }
}

function parseJson(message) {
  try {
    const data = JSON.parse(message);
    return data && typeof data === "object" ? data : null;
  } catch (_) {
    return null;
  }
}

function sirenCause(previous, inputs) {
  const doors = inputs?.doors || {};
  for (const [id, label] of Object.entries(DOORS)) {
    if (doors[id] && !previous?.doors?.[id]) return label;
  }
  if (inputs?.spareOpen && !previous?.spareOpen) return "Spare contact";
  if (inputs?.interiorPir) return "Interior motion";
  for (const [id, label] of Object.entries(DOORS)) {
    if (doors[id]) return label;
  }
  if (inputs?.spareOpen) return "Spare contact";
  return null;
}

function bindEventLog(db) {
  active = new EventLog(db || getHistoryDb());
  return active;
}

function getEventLog() {
  return active;
}

module.exports = {
  EventLog,
  bindEventLog,
  getEventLog,
  HEATER_MODES,
};
