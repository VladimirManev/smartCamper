/** Tablet welcome when the sliding door opens after a quiet screen. */

import ducatoLogo from "../assets/ducato_logo.png";
import ducatoLogoLight from "../assets/ducato_logo_light.jpeg";
import fiatLogo from "../assets/fiat_logo.png";

export const WELCOME_SETTINGS_STORAGE_KEY = "smartcamper_welcome_settings";
export const WELCOME_LAST_TOUCH_KEY = "smartcamper_welcome_last_touch";

export const WELCOME_IDLE_OPTIONS = [
  { value: "always", label: "Always", ms: 0 },
  { value: "15m", label: "15 min", ms: 15 * 60 * 1000 },
  { value: "1h", label: "1 hour", ms: 60 * 60 * 1000 },
  { value: "2h", label: "2 hours", ms: 2 * 60 * 60 * 1000 },
  { value: "6h", label: "6 hours", ms: 6 * 60 * 60 * 1000 },
  { value: "24h", label: "24 hours", ms: 24 * 60 * 60 * 1000 },
];

export const WELCOME_TONE_OPTIONS = [
  { value: "epic", label: "Epic" },
  { value: "introTransition", label: "Intro transition" },
  { value: "arrival", label: "Arrival" },
  { value: "harbor", label: "Harbor" },
  { value: "lantern", label: "Lantern" },
  { value: "home", label: "Home" },
  { value: "dusk", label: "Dusk" },
];

/**
 * Welcome pictures.
 * - `lightSrc`: Ducato headlights sequence
 * - `layout: "logo"`: centered logo on black (fade in → hold → fade out)
 */
export const WELCOME_IMAGES = [
  {
    id: "ducato",
    label: "Ducato",
    src: ducatoLogo,
    lightSrc: ducatoLogoLight,
  },
  {
    id: "fiat",
    label: "Fiat",
    src: fiatLogo,
    layout: "logo",
  },
];

const TONE_IDS = new Set(WELCOME_TONE_OPTIONS.map((option) => option.value));
const IDLE_IDS = new Set(WELCOME_IDLE_OPTIONS.map((option) => option.value));
const IMAGE_IDS = new Set(WELCOME_IMAGES.map((image) => image.id));

export const DEFAULT_WELCOME_SETTINGS = {
  idle: "6h",
  soundEnabled: true,
  tone: "arrival",
  imageId: "ducato",
};

export function loadWelcomeSettings() {
  if (typeof window === "undefined") {
    return DEFAULT_WELCOME_SETTINGS;
  }
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(WELCOME_SETTINGS_STORAGE_KEY) || "null",
    );
    return {
      idle: IDLE_IDS.has(stored?.idle) ? stored.idle : DEFAULT_WELCOME_SETTINGS.idle,
      soundEnabled:
        typeof stored?.soundEnabled === "boolean"
          ? stored.soundEnabled
          : DEFAULT_WELCOME_SETTINGS.soundEnabled,
      tone: TONE_IDS.has(stored?.tone) ? stored.tone : DEFAULT_WELCOME_SETTINGS.tone,
      imageId: IMAGE_IDS.has(stored?.imageId)
        ? stored.imageId
        : DEFAULT_WELCOME_SETTINGS.imageId,
    };
  } catch {
    return DEFAULT_WELCOME_SETTINGS;
  }
}

export function saveWelcomeSettings(settings) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(WELCOME_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function welcomeIdleMs(idleId) {
  const row = WELCOME_IDLE_OPTIONS.find((option) => option.value === idleId);
  return row ? row.ms : WELCOME_IDLE_OPTIONS.find((option) => option.value === "6h").ms;
}

export function welcomeImage(imageId) {
  return WELCOME_IMAGES.find((image) => image.id === imageId) || WELCOME_IMAGES[0];
}

/** First visit starts the quiet clock at now, so a fresh page does not greet immediately. */
export function ensureWelcomeLastTouch() {
  if (typeof window === "undefined") return Date.now();
  const stored = Number(window.localStorage.getItem(WELCOME_LAST_TOUCH_KEY));
  if (Number.isFinite(stored) && stored > 0) {
    return stored;
  }
  const now = Date.now();
  window.localStorage.setItem(WELCOME_LAST_TOUCH_KEY, String(now));
  return now;
}

export function markWelcomeTouch(at = Date.now()) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(WELCOME_LAST_TOUCH_KEY, String(at));
}

/** True when the screen has been quiet long enough. Starts the clock over. */
export function takeWelcomeIfDue(settings) {
  const last = ensureWelcomeLastTouch();
  if (Date.now() - last < welcomeIdleMs(settings?.idle)) {
    return false;
  }
  markWelcomeTouch();
  return true;
}
