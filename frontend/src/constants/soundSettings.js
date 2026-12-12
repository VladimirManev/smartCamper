/** Per-event sounds. One tone for every system warning. */

export const SOUND_SETTINGS_STORAGE_KEY = "smartcamper_sound_settings";

export const SOUND_EVENTS = [
  { id: "warnings", label: "Warnings" },
  { id: "doorOpen", label: "Door open" },
  { id: "switchOn", label: "Switch on" },
  { id: "switchOff", label: "Switch off" },
];

export const TONE_OPTIONS = [
  { value: "alertBells", label: "Alert bells" },
  { value: "upliftingFlute", label: "Uplifting flute" },
  { value: "alert", label: "Alert" },
  { value: "chime", label: "Chime" },
  { value: "rise", label: "Rise" },
  { value: "fall", label: "Fall" },
  { value: "ping", label: "Ping" },
  { value: "knock", label: "Knock" },
  { value: "bell", label: "Bell" },
  { value: "blip", label: "Blip" },
  { value: "soft", label: "Soft" },
  { value: "triad", label: "Triad" },
  { value: "glass", label: "Glass" },
  { value: "pop", label: "Pop" },
  { value: "drop", label: "Drop" },
  { value: "bubble", label: "Bubble" },
  { value: "tap", label: "Tap" },
  { value: "click", label: "Click" },
  { value: "coin", label: "Coin" },
  { value: "notice", label: "Notice" },
  { value: "message", label: "Message" },
  { value: "confirm", label: "Confirm" },
  { value: "spark", label: "Spark" },
  { value: "ripple", label: "Ripple" },
  { value: "breeze", label: "Breeze" },
  { value: "glow", label: "Glow" },
  { value: "pulse", label: "Pulse" },
  { value: "wave", label: "Wave" },
  { value: "chord", label: "Chord" },
  { value: "melody", label: "Melody" },
  { value: "bells", label: "Bells" },
  { value: "night", label: "Night" },
];

const TONE_IDS = new Set(TONE_OPTIONS.map((option) => option.value));

const LEGACY_DEFAULT_TONES = {
  warnings: "alert",
  doorOpen: "chime",
  switchOn: "rise",
  switchOff: "fall",
};

export const DEFAULT_SOUND_SETTINGS = {
  warnings: { enabled: true, tone: "melody" },
  doorOpen: { enabled: true, tone: "spark" },
  switchOn: { enabled: true, tone: "chord" },
  switchOff: { enabled: true, tone: "glow" },
};

function normalizeRow(raw, fallback) {
  const tone = TONE_IDS.has(raw?.tone) ? raw.tone : fallback.tone;
  return {
    enabled: typeof raw?.enabled === "boolean" ? raw.enabled : fallback.enabled,
    tone,
  };
}

export function loadSoundSettings() {
  if (typeof window === "undefined") {
    return DEFAULT_SOUND_SETTINGS;
  }
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(SOUND_SETTINGS_STORAGE_KEY) || "null",
    );
    const next = {};
    for (const event of SOUND_EVENTS) {
      next[event.id] = normalizeRow(stored?.[event.id], DEFAULT_SOUND_SETTINGS[event.id]);
    }
    const stillLegacy = SOUND_EVENTS.every(
      (event) => next[event.id].tone === LEGACY_DEFAULT_TONES[event.id],
    );
    if (stillLegacy) {
      for (const event of SOUND_EVENTS) {
        next[event.id] = {
          ...next[event.id],
          tone: DEFAULT_SOUND_SETTINGS[event.id].tone,
        };
      }
      saveSoundSettings(next);
    }
    return next;
  } catch {
    return DEFAULT_SOUND_SETTINGS;
  }
}

export function saveSoundSettings(settings) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SOUND_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
