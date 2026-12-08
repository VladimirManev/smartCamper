/**
 * System warning rules for the tablet display.
 * Add new warning definitions here; evaluate them in useSystemWarnings.
 */

export const WARNING_COOLDOWN_MS = 5 * 60 * 1000;
export const WARNING_AUTO_DISMISS_MS = 30 * 1000;

/** @typedef {{ id: string, title: string, message: string }} SystemWarningDef */

/** @type {SystemWarningDef} */
export const TOILET_FULL_WARNING = {
  id: "toilet_full",
  title: "Warning",
  message: "Toilet tank is full (100%). Please empty it.",
};
