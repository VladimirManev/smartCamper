/**
 * History HTTP API (read-only for now).
 */

const express = require("express");
const { queryReadings } = require("../src/history/queryReadings");
const { queryEvents } = require("../src/history/queryEvents");

const router = express.Router();

/**
 * GET /api/history/readings?metric=soc&hours=24
 */
router.get("/readings", (req, res) => {
  const metric =
    typeof req.query.metric === "string" ? req.query.metric.trim() : "";
  const hours = req.query.hours != null ? Number(req.query.hours) : 24;
  const maxPoints =
    req.query.maxPoints != null ? Number(req.query.maxPoints) : undefined;

  if (!metric) {
    return res.status(400).json({ error: "metric is required" });
  }

  try {
    const result = queryReadings({ metric, hours, maxPoints });
    return res.json(result);
  } catch (err) {
    if (err.code === "BAD_METRIC") {
      return res.status(400).json({ error: err.message });
    }
    console.log(`❌ History readings query failed: ${err.message}`);
    return res.status(500).json({ error: "Failed to query readings" });
  }
});

/**
 * GET /api/history/events?limit=100&beforeTs=&beforeId=&what=&from=&fromTs=&toTs=
 * Newest first. beforeTs and beforeId load the next older page inside the filter.
 */
router.get("/events", (req, res) => {
  const limit = req.query.limit != null ? Number(req.query.limit) : undefined;
  const beforeTs = req.query.beforeTs != null ? Number(req.query.beforeTs) : undefined;
  const beforeId = req.query.beforeId != null ? Number(req.query.beforeId) : undefined;
  const fromTs = req.query.fromTs != null ? Number(req.query.fromTs) : undefined;
  const toTs = req.query.toTs != null ? Number(req.query.toTs) : undefined;
  try {
    return res.json(
      queryEvents({
        limit,
        beforeTs,
        beforeId,
        what: req.query.what,
        from: req.query.from,
        fromTs,
        toTs,
      })
    );
  } catch (err) {
    console.log(`❌ History events query failed: ${err.message}`);
    return res.status(500).json({ error: "Failed to query events" });
  }
});

module.exports = router;
