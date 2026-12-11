/**
 * Read-only heater slide for the tablet Status carousel.
 */

import { DamperCard } from "./DamperCard";
import {
  AUTOTERM_APP_MODES,
  formatHeaterStatus,
  PowerLevelBars,
} from "./AutotermModalContent";

const DAMPER_NAMES = ["Front", "Rear", "Bath", "Shoes", "Cockpit"];

function formatDegrees(value, digits) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}°C`;
}

function heaterModeLabel(status, climate) {
  if (status?.controlLocked && status?.lockReason === "vent") return "Ventilation";
  if (status?.controlLocked && status?.lockReason === "thermostat") return "Thermostat";
  const mode = climate?.mode || "manual";
  return AUTOTERM_APP_MODES.find((item) => item.value === mode)?.label || "Manual";
}
const ACTIVE_STATES = new Set([
  "running",
  "running?",
  "starting",
  "vent",
  "shutdown",
]);

/**
 * Visible while the burner is in a live state, or Eco/Comfort is armed and waiting.
 * @param {Object} [status]
 * @param {Object} [climate]
 * @returns {boolean}
 */
export function isHeaterStatusVisible(status, climate) {
  const state = status?.state || "unknown";
  const hasError = typeof status?.errorCode === "number" && status.errorCode > 0;
  const locked = !!status?.controlLocked;
  if (ACTIVE_STATES.has(state)) return true;
  return (
    state === "off" &&
    !!climate?.enabled &&
    (climate.mode === "eco" || climate.mode === "comfort") &&
    !hasError &&
    !locked
  );
}

/**
 * @param {Object} props
 * @param {Object} [props.status]
 * @param {Object} [props.climate]
 * @param {Object} [props.dampers]
 * @param {number|null} [props.indoorTemperature]
 */
export function HeaterStatusSlide({ status, climate, dampers = {}, indoorTemperature = null }) {
  const state = status?.state || "unknown";
  const hasError = typeof status?.errorCode === "number" && status.errorCode > 0;
  const standby =
    state === "off" &&
    !!climate?.enabled &&
    (climate.mode === "eco" || climate.mode === "comfort");
  const power = standby ? 0 : Number(status?.power) || 0;
  const statusLabel = hasError
    ? `Error ${status.errorCode}`
    : standby
      ? "Standby"
      : formatHeaterStatus(state);
  const modeLabel = heaterModeLabel(status, climate);
  const showTarget =
    !status?.controlLocked &&
    (climate?.mode === "eco" || climate?.mode === "comfort");
  const targetLabel = formatDegrees(climate?.targetTemp, 0);
  const nowLabel = formatDegrees(indoorTemperature, 1);

  return (
    <div className="status-modal__heater autoterm-modal" aria-label="Heater">
      <div className="status-modal__heater-facts">
        <div className="status-modal__heater-lines">
          <span className="status-modal__heater-key status-modal__heater-key--mode">mode:</span>
          <span className="status-modal__heater-value status-modal__heater-value--mode">
            {modeLabel}
          </span>
          <span className="status-modal__heater-key status-modal__heater-key--status">status:</span>
          <span className="status-modal__heater-value status-modal__heater-value--status">
            {statusLabel}
          </span>
          {showTarget && (
            <>
              <span className="status-modal__heater-key status-modal__heater-key--status">
                target:
              </span>
              <span className="status-modal__heater-value status-modal__heater-value--status">
                {targetLabel}
              </span>
            </>
          )}
          <span className="status-modal__heater-key status-modal__heater-key--status">now:</span>
          <span className="status-modal__heater-value status-modal__heater-value--status">
            {nowLabel}
          </span>
        </div>
        <PowerLevelBars level={power} allowEmpty />
      </div>
      <div className="modal-grid status-modal__heater-dampers">
        {DAMPER_NAMES.map((name, index) => (
          <div className="card-wrapper" key={name}>
            <DamperCard name={name} damper={dampers[index]} />
            <p className="card-label">{name}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
