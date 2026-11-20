/**
 * Persisted heater settings. Survives heater off and backend restart.
 */

const fs = require("fs");
const path = require("path");

const SETTINGS_PATH = path.join(__dirname, "../../data/climate-settings.json");

const DEFAULT_SETTINGS = {
  mode: "manual",
  targetTemp: 20,
  manualPower: 5,
  enabled: true,
};

const MODES = new Set(["manual", "eco", "comfort"]);

function clampInt(value, min, max) {
  const n = Number(value);
  if (!Number.isInteger(n)) {
    return null;
  }
  if (n < min || n > max) {
    return null;
  }
  return n;
}

function sanitize(raw) {
  const settings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== "object") {
    return settings;
  }
  if (MODES.has(raw.mode)) {
    settings.mode = raw.mode;
  }
  const target = clampInt(raw.targetTemp, 5, 30);
  if (target != null) {
    settings.targetTemp = target;
  }
  const power = clampInt(raw.manualPower, 1, 10);
  if (power != null) {
    settings.manualPower = power;
  }
  if (typeof raw.enabled === "boolean") {
    settings.enabled = raw.enabled;
  }
  return settings;
}

function loadClimateSettings() {
  try {
    const text = fs.readFileSync(SETTINGS_PATH, "utf8");
    return sanitize(JSON.parse(text));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveClimateSettings(settings) {
  const clean = sanitize(settings);
  fs.mkdirSync(path.dirname(SETTINGS_PATH), { recursive: true });
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(clean));
  return clean;
}

module.exports = {
  DEFAULT_SETTINGS,
  loadClimateSettings,
  saveClimateSettings,
  sanitize,
};
