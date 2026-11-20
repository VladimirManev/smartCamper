/**
 * Pure climate decisions. Temperatures are integer tenths of a degree
 * so 0.4° steps do not depend on binary float division.
 */

const POWER_STEP_TENTHS = 4;
const POWER_HYSTERESIS_TENTHS = 1;
const DAMPER_STEP_TENTHS = 4;
const DAMPER_HYSTERESIS_TENTHS = 2;
const ECO_STOP_ABOVE_TENTHS = 20;
const ECO_START_BELOW_TENTHS = 10;
const MIN_POWER = 1;
const MAX_POWER = 10;

function powerFromDeficit(deficitTenths) {
  if (deficitTenths < POWER_STEP_TENTHS) {
    return MIN_POWER;
  }
  return Math.min(
    MAX_POWER,
    MIN_POWER + Math.floor(deficitTenths / POWER_STEP_TENTHS)
  );
}

/** Power while the room is warming: drop a level as soon as the band is entered. */
function powerRising(deficitTenths) {
  return powerFromDeficit(deficitTenths);
}

/** Power while the room is cooling: raise a level only 0.1° past the band line. */
function powerFalling(deficitTenths) {
  return powerFromDeficit(deficitTenths - POWER_HYSTERESIS_TENTHS);
}

/**
 * @param {number} deficitTenths target - indoor, in tenths
 * @param {number|null} currentPower last power the heater is actually on, or null
 */
function choosePower(deficitTenths, currentPower) {
  const rising = powerRising(deficitTenths);
  if (
    typeof currentPower !== "number" ||
    currentPower < MIN_POWER ||
    currentPower > MAX_POWER ||
    rising <= currentPower
  ) {
    return rising;
  }
  return powerFalling(deficitTenths);
}

function stageRising(overTenths) {
  if (overTenths < DAMPER_STEP_TENTHS) {
    return 0;
  }
  return Math.min(4, Math.floor(overTenths / DAMPER_STEP_TENTHS));
}

/**
 * Comfort damper stage 0..4.
 * Rising through a threshold steps immediately.
 * Falling returns a stage only 0.2° below the threshold that entered it.
 * @param {number|null} currentStage
 * @param {number} overTenths indoor - target, in tenths
 */
function chooseDamperStage(currentStage, overTenths) {
  const rising = stageRising(overTenths);
  if (currentStage == null || rising > currentStage) {
    return rising;
  }
  if (rising === currentStage) {
    return currentStage;
  }

  let stage = currentStage;
  while (stage > 0 && overTenths <= stage * DAMPER_STEP_TENTHS - DAMPER_HYSTERESIS_TENTHS) {
    stage -= 1;
  }
  return stage;
}

function toTenths(celsius) {
  return Math.round(celsius * 10);
}

module.exports = {
  ECO_STOP_ABOVE_TENTHS,
  ECO_START_BELOW_TENTHS,
  MIN_POWER,
  MAX_POWER,
  choosePower,
  chooseDamperStage,
  toTenths,
};
