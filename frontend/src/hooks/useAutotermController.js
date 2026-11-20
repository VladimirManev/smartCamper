/**
 * useAutotermController
 * Autoterm Air 2D status + by-power commands via WebSocket
 */

import { useState, useEffect, useCallback } from "react";

const DEFAULT_STATUS = {
  state: "unknown",
  mode: "unknown",
  power: 5,
  errorCode: 0,
  error: null,
  heaterTemp: null,
  battery: null,
  controlLocked: false,
  lockReason: null,
};

/**
 * @param {Object} socket - Socket.io instance
 */
const DEFAULT_CLIMATE = {
  mode: "manual",
  targetTemp: 20,
  manualPower: 5,
  enabled: true,
};

export const useAutotermController = (socket) => {
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [climate, setClimate] = useState(DEFAULT_CLIMATE);

  useEffect(() => {
    if (!socket) {
      return;
    }

    const handleUpdate = (data) => {
      if (!data || data.type !== "autoterm") {
        return;
      }
      setStatus({
        state: data.state || "unknown",
        mode: data.mode || "unknown",
        power:
          typeof data.power === "number" && data.power >= 1 && data.power <= 10
            ? data.power
            : 5,
        errorCode:
          typeof data.errorCode === "number" ? data.errorCode : 0,
        error: typeof data.error === "string" ? data.error : null,
        heaterTemp:
          typeof data.heaterTemp === "number" ? data.heaterTemp : null,
        battery: typeof data.battery === "number" ? data.battery : null,
        controlLocked: !!data.controlLocked,
        lockReason: data.lockReason || null,
      });
    };

    const handleClimate = (data) => {
      if (!data || typeof data !== "object") {
        return;
      }
      setClimate({
        mode:
          data.mode === "eco" || data.mode === "comfort" ? data.mode : "manual",
        targetTemp:
          Number.isInteger(data.targetTemp) &&
          data.targetTemp >= 5 &&
          data.targetTemp <= 30
            ? data.targetTemp
            : DEFAULT_CLIMATE.targetTemp,
        manualPower:
          Number.isInteger(data.manualPower) &&
          data.manualPower >= 1 &&
          data.manualPower <= 10
            ? data.manualPower
            : DEFAULT_CLIMATE.manualPower,
        enabled: data.enabled !== false,
      });
    };

    socket.on("autotermStatusUpdate", handleUpdate);
    socket.on("climateSettings", handleClimate);
    socket.emit("getClimateSettings");
    return () => {
      socket.off("autotermStatusUpdate", handleUpdate);
      socket.off("climateSettings", handleClimate);
    };
  }, [socket]);

  const sendAutotermCommand = useCallback(
    (command) => {
      if (!socket || !socket.connected) {
        console.warn("⚠️ Cannot send autoterm command - socket not connected");
        return;
      }
      socket.emit("autotermCommand", { type: "autoterm", ...command });
    },
    [socket]
  );

  const updateClimateSettings = useCallback(
    (partial) => {
      if (!socket || !socket.connected || !partial) {
        return;
      }
      const heaterActive =
        status.state === "starting" ||
        status.state === "running" ||
        status.state === "running?";
      setClimate((current) => {
        const next = { ...current, ...partial };
        if (
          (partial.mode === "eco" || partial.mode === "comfort") &&
          partial.mode !== current.mode
        ) {
          next.enabled = heaterActive;
        }
        return next;
      });
      socket.emit("climateSettings", partial);
    },
    [socket, status.state]
  );

  return { status, climate, sendAutotermCommand, updateClimateSettings };
};
