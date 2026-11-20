/**
 * History picker. Same cards as the main menu; each one opens a chart.
 */

import { BatteryCard } from "./BatteryCard";
import { Card } from "./Card";

/**
 * @param {Object} props
 * @param {number|null} props.soc
 * @param {boolean} props.disabled
 * @param {Function} props.onOpenSoc
 * @param {Function} props.onOpenCharging
 * @param {Function} props.onOpenCurrent
 * @param {Function} props.onOpenTemp
 * @param {Function} props.onOpenHumidity
 * @param {Function} props.onOpenTanks
 * @param {Function} props.onOpenEvents
 */
export function LogsModalContent({
  soc = null,
  disabled = false,
  onOpenSoc,
  onOpenCharging,
  onOpenCurrent,
  onOpenTemp,
  onOpenHumidity,
  onOpenTanks,
  onOpenEvents,
}) {
  return (
    <div className="modal-grid logs-modal">
      <div className="card-wrapper">
        <BatteryCard
          charge={soc}
          showPercent={false}
          disabled={disabled}
          onClick={onOpenSoc}
          onLongPress={onOpenSoc}
        />
        <p className="card-label">SOC</p>
      </div>

      <div className="card-wrapper">
        <Card
          name="Charging"
          icon={<i className="fas fa-charging-station" aria-hidden />}
          buttonState="off"
          iconState={disabled ? "gray" : "active"}
          disabled={disabled}
          onClick={onOpenCharging}
          onLongPress={onOpenCharging}
        />
        <p className="card-label">Charging</p>
      </div>

      <div className="card-wrapper">
        <Card
          name="Current"
          icon={<i className="fas fa-bolt" aria-hidden />}
          buttonState="off"
          iconState={disabled ? "gray" : "active"}
          disabled={disabled}
          onClick={onOpenCurrent}
          onLongPress={onOpenCurrent}
        />
        <p className="card-label">Current</p>
      </div>

      <div className="card-wrapper">
        <Card
          name="Temp"
          icon={<i className="fas fa-thermometer-half" aria-hidden />}
          buttonState="off"
          iconState={disabled ? "gray" : "active"}
          disabled={disabled}
          onClick={onOpenTemp}
          onLongPress={onOpenTemp}
        />
        <p className="card-label">Temp</p>
      </div>

      <div className="card-wrapper">
        <Card
          name="Humidity"
          icon={<i className="fas fa-tint" aria-hidden />}
          buttonState="off"
          iconState={disabled ? "gray" : "active"}
          disabled={disabled}
          onClick={onOpenHumidity}
          onLongPress={onOpenHumidity}
        />
        <p className="card-label">Humidity</p>
      </div>

      <div className="card-wrapper">
        <Card
          name="Tanks"
          icon={<i className="fas fa-water" aria-hidden />}
          buttonState="off"
          iconState={disabled ? "gray" : "active"}
          disabled={disabled}
          onClick={onOpenTanks}
          onLongPress={onOpenTanks}
        />
        <p className="card-label">Tanks</p>
      </div>

      <div className="card-wrapper">
        <Card
          name="Events"
          icon={<i className="fas fa-list" aria-hidden />}
          buttonState="off"
          iconState={disabled ? "gray" : "active"}
          disabled={disabled}
          onClick={onOpenEvents}
          onLongPress={onOpenEvents}
        />
        <p className="card-label">Events</p>
      </div>
    </div>
  );
}
