/**
 * History logger (Phase 1 test scope):
 * - Victron + Orion output current → readings (smart sample)
 * - Indoor, outdoor, battery, and boiler-bottom temps → readings every 5 minutes
 * - events table exists but is unused for now
 */

const { getHistoryDb } = require("./db");
const { selectVictronReadings } = require("./victronSampler");
const { getEventLog } = require("./EventLog");

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CLIMATE_INTERVAL_MS = 5 * 60 * 1000;

const CLIMATE_METRICS = {
  indoor_temp: { unit: "°C", source: "indoor" },
  indoor_humidity: { unit: "%", source: "indoor" },
  outdoor_temp: { unit: "°C", source: "outdoor" },
  battery_temp: { unit: "°C", source: "module-6" },
  boiler_bottom: { unit: "°C", source: "module-5" },
  fresh_level: { unit: "%", source: "fresh" },
  gray_level: { unit: "%", source: "gray" },
  toilet_level: { unit: "%", source: "toilet" },
};

class HistoryLogger {
  constructor(options = {}) {
    this.db = getHistoryDb(options.dbPath);
    this.lastVictronByMetric = new Map();
    this.latestClimate = {
      indoor_temp: null,
      indoor_humidity: null,
      outdoor_temp: null,
      battery_temp: null,
      boiler_bottom: null,
      fresh_level: null,
      gray_level: null,
      toilet_level: null,
    };
    this.climateTimer = null;
    this.purgeTimer = null;

    this.insertReadingStmt = this.db.prepare(
      `INSERT INTO readings (ts, metric, value, unit, source) VALUES (?, ?, ?, ?, ?)`
    );
    this.purgeStmt = this.db.prepare(`DELETE FROM readings WHERE ts < ?`);
    this.purgeEventsStmt = this.db.prepare(`DELETE FROM events WHERE ts < ?`);

    this.insertMany = this.db.transaction((rows) => {
      for (const row of rows) {
        this.insertReadingStmt.run(
          row.ts,
          row.metric,
          row.value,
          row.unit,
          row.source
        );
      }
    });
  }

  start() {
    this.purgeOld();
    this.purgeTimer = setInterval(() => this.purgeOld(), PURGE_INTERVAL_MS);
    if (this.purgeTimer.unref) {
      this.purgeTimer.unref();
    }

    this.climateTimer = setInterval(
      () => this.flushClimateSample(),
      CLIMATE_INTERVAL_MS
    );
    if (this.climateTimer.unref) {
      this.climateTimer.unref();
    }

    console.log("📜 History logger started (Victron + climate readings)");
  }

  stop() {
    if (this.climateTimer) {
      clearInterval(this.climateTimer);
      this.climateTimer = null;
    }
    if (this.purgeTimer) {
      clearInterval(this.purgeTimer);
      this.purgeTimer = null;
    }
    // Keep shared DB open for HTTP API until process exit
  }

  /**
   * Handle MQTT publish after the live WebSocket bridge path.
   * @param {string} topic
   * @param {string} message
   */
  handleMqtt(topic, message) {
    if (!topic || typeof message !== "string") {
      return;
    }

    const events = getEventLog();
    if (events) {
      events.observe(topic, message);
    }

    if (topic === "smartcamper/sensors/module-6/status") {
      this.handleVictronStatus(message);
      return;
    }

    if (topic === "smartcamper/sensors/indoor-temperature") {
      this.cacheClimate("indoor_temp", parseFloat(message));
      return;
    }

    if (topic === "smartcamper/sensors/indoor-humidity") {
      this.cacheClimate("indoor_humidity", parseFloat(message));
      return;
    }

    if (topic === "smartcamper/sensors/outdoor-temperature") {
      this.cacheClimate("outdoor_temp", parseFloat(message));
      return;
    }

    if (topic === "smartcamper/sensors/module-5/boiler") {
      this.cacheBoilerBottom(message);
      return;
    }

    if (topic === "smartcamper/sensors/clean-water/level") {
      this.cacheLevel("fresh_level", message);
      return;
    }

    if (topic === "smartcamper/sensors/gray-water/level") {
      this.cacheLevel("gray_level", message);
      return;
    }

    if (topic === "smartcamper/sensors/toilet/urine/level") {
      this.cacheLevel("toilet_level", message);
    }
  }

  /**
   * Tank level 0–100. A missing reading is not logged.
   * @param {string} metric
   * @param {string} message
   */
  cacheLevel(metric, message) {
    const value = parseFloat(message);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return;
    }
    this.latestClimate[metric] = value;
  }

  /**
   * @param {string} message - raw JSON string
   */
  handleVictronStatus(message) {
    let data;
    try {
      data = JSON.parse(message);
    } catch (_) {
      return;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return;
    }

    this.cacheProbeTemp("battery_temp", data.smartshunt?.temperature);

    const now = Date.now();
    const rows = selectVictronReadings(data, this.lastVictronByMetric, now);
    if (rows.length === 0) {
      return;
    }

    const withTs = rows.map((r) => ({ ...r, ts: now }));
    try {
      this.insertMany(withTs);
      for (const r of withTs) {
        this.lastVictronByMetric.set(r.metric, { value: r.value, ts: r.ts });
      }
    } catch (err) {
      console.log(`❌ History Victron write failed: ${err.message}`);
    }
  }

  /**
   * @param {string} metric
   * @param {number} value
   */
  cacheClimate(metric, value) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      return;
    }
    if (metric !== "indoor_humidity" && (value < -40 || value > 125)) {
      return;
    }
    this.latestClimate[metric] = value;
  }

  /**
   * Last known probe temperature. Null clears it so a dead sensor is not logged.
   * @param {string} metric
   * @param {unknown} raw
   */
  cacheProbeTemp(metric, raw) {
    if (raw === undefined) {
      return;
    }
    if (raw === null) {
      this.latestClimate[metric] = null;
      return;
    }
    const value = typeof raw === "number" ? raw : parseFloat(raw);
    this.cacheClimate(metric, value);
  }

  /**
   * @param {string} message
   */
  cacheBoilerBottom(message) {
    let status;
    try {
      status = JSON.parse(message);
    } catch (_) {
      return;
    }
    if (!status || typeof status !== "object" || Array.isArray(status)) {
      return;
    }
    this.cacheProbeTemp("boiler_bottom", status.bottom);
  }

  flushClimateSample() {
    const now = Date.now();
    const rows = [];

    for (const [metric, meta] of Object.entries(CLIMATE_METRICS)) {
      const value = this.latestClimate[metric];
      if (value == null) {
        continue;
      }
      rows.push({
        ts: now,
        metric,
        value,
        unit: meta.unit,
        source: meta.source,
      });
    }

    if (rows.length === 0) {
      return;
    }

    try {
      this.insertMany(rows);
    } catch (err) {
      console.log(`❌ History climate write failed: ${err.message}`);
    }
  }

  purgeOld() {
    const cutoff = Date.now() - RETENTION_MS;
    try {
      const readingsResult = this.purgeStmt.run(cutoff);
      const eventsResult = this.purgeEventsStmt.run(cutoff);
      const removed =
        (readingsResult.changes || 0) + (eventsResult.changes || 0);
      if (removed > 0) {
        console.log(`🧹 History purge: removed ${removed} row(s) older than 30 days`);
      }
    } catch (err) {
      console.log(`❌ History purge failed: ${err.message}`);
    }
  }
}

module.exports = HistoryLogger;
