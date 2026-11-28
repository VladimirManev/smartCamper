/**
 * Read-only heater slide for the tablet Status carousel.
 */

import { DamperCard } from "./DamperCard";
import { formatHeaterStatus, PowerLevelBars } from "./AutotermModalContent";

const DAMPER_NAMES = ["Front", "Rear", "Bath", "Shoes", "Cockpit"];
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
 */
export function HeaterStatusSlide({ status, climate, dampers = {} }) {
  const state = status?.state || "unknown";
  const hasError = typeof status?.errorCode === "number" && status.errorCode > 0;
  const standby =
    state === "off" &&
    !!climate?.enabled &&
    (climate.mode === "eco" || climate.mode === "comfort");
  const power = standby ? 0 : Number(status?.power) || 0;
  const heaterTemp =
    typeof status?.heaterTemp === "number" ? `${status.heaterTemp}°C` : "—";
  const statusLabel = hasError
    ? `Error ${status.errorCode}`
    : standby
      ? "Standby"
      : formatHeaterStatus(state);

  return (
    <div className="status-modal__heater autoterm-modal" aria-label="Heater">
      <p className="status-modal__heater-temp">{heaterTemp}</p>
      <p className="status-modal__heater-status">{statusLabel}</p>
      <PowerLevelBars level={power} allowEmpty />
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
