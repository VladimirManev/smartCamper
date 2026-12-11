/**
 * System warning rules for the tablet display.
 * Badge thresholds stay in waterLevelCritical / battery helpers; clear
 * (re-arm) bands live here to avoid alert flapping.
 */

import {
  FRESH_WATER_CRITICAL_MAX,
  GRAY_WATER_CRITICAL_MIN,
  TOILET_URINE_CRITICAL_MIN,
} from "../utils/waterLevelCritical";
import { BATTERY_CRITICAL_MAX } from "../utils/batteryFillColor";

export const WARNING_AUTO_DISMISS_MS = 30 * 1000;

/** Re-arm bands (must leave critical zone far enough). */
export const FRESH_WATER_CLEAR_MIN = 35;
export const GRAY_WATER_CLEAR_MAX = 45;
export const BATTERY_CLEAR_MIN = 25;
export const GRAY_FROST_FIRE_MAX = 4;
export const GRAY_FROST_CLEAR_MIN = 6;

/** @typedef {{ id: string, title: string, message: string }} SystemWarningDef */

/** @type {SystemWarningDef} */
export const TOILET_FULL_WARNING = {
  id: "toilet_full",
  title: "Warning",
  message: "Toilet tank is full (100%). Please empty it.",
};

/** @type {SystemWarningDef} */
export const FRESH_WATER_LOW_WARNING = {
  id: "fresh_low",
  title: "Warning",
  message: "Fresh water is low (15% or less). Please fill it.",
};

/** @type {SystemWarningDef} */
export const GRAY_WATER_HIGH_WARNING = {
  id: "gray_high",
  title: "Warning",
  message: "Gray water tank is nearly full (75% or more). Please empty it.",
};

/** @type {SystemWarningDef} */
export const BATTERY_LOW_WARNING = {
  id: "battery_low",
  title: "Warning",
  message: "Battery is low (20% or less). Please recharge.",
};

/** @type {SystemWarningDef} */
export const GRAY_FROST_WARNING = {
  id: "gray_frost",
  title: "Warning",
  message: "Gray water is near freezing (below 4°C). Please protect the tank.",
};

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isToiletWarningFire(value) {
  return value >= TOILET_URINE_CRITICAL_MIN;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isToiletWarningClear(value) {
  return value <= 0;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isFreshWarningFire(value) {
  return value <= FRESH_WATER_CRITICAL_MAX;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isFreshWarningClear(value) {
  return value > FRESH_WATER_CLEAR_MIN;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isGrayHighWarningFire(value) {
  return value >= GRAY_WATER_CRITICAL_MIN;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isGrayHighWarningClear(value) {
  return value <= GRAY_WATER_CLEAR_MAX;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isBatteryWarningFire(value) {
  return value <= BATTERY_CRITICAL_MAX;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isBatteryWarningClear(value) {
  return value > BATTERY_CLEAR_MIN;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isGrayFrostWarningFire(value) {
  return value < GRAY_FROST_FIRE_MAX;
}

/**
 * @param {number} value
 * @returns {boolean}
 */
export function isGrayFrostWarningClear(value) {
  return value >= GRAY_FROST_CLEAR_MIN;
}
