import { useEffect, useRef, useState } from "react";

/** Fallback auto-dismiss when there is no headlights sequence. */
const WELCOME_PLAIN_MS = 10000;
/** Dark logo fades in from black. */
const FADE_IN_MS = 2000;
/** Final dark hold after the blink. */
const FINAL_DARK_MS = 2000;
/** Whole overlay fades out to reveal the main menu. */
const FADE_OUT_MS = 1000;

/**
 * Blink steps after fade-in: phase + duration in ms.
 * Cheap CSS opacity toggles — fine for the Pi browser.
 */
const BLINK_STEPS = [
  { phase: "blink-light", ms: 200 },
  { phase: "blink-dark", ms: 200 },
  { phase: "blink-light", ms: 200 },
  { phase: "blink-dark", ms: 800 },
  { phase: "blink-light", ms: 200 },
  { phase: "blink-dark", ms: 200 },
  { phase: "blink-light", ms: 200 },
];

const BLINK_TOTAL_MS = BLINK_STEPS.reduce((sum, step) => sum + step.ms, 0);
const FINAL_DARK_AT_MS = FADE_IN_MS + BLINK_TOTAL_MS;
const FADE_OUT_AT_MS = FINAL_DARK_AT_MS + FINAL_DARK_MS;
const WELCOME_ANIMATED_MS = FADE_OUT_AT_MS + FADE_OUT_MS;

/**
 * Full-screen arrival picture. A tap dismisses it, otherwise it hides on its own.
 * When `lightSrc` is set: fade in dark → blink → dark hold → fade out to the menu.
 *
 * @param {Object} props
 * @param {{ src: string, lightSrc?: string }} props.image
 * @param {() => void} props.onDismiss
 */
export function WelcomeOverlay({ image, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const hasLights = Boolean(image.lightSrc);
  /** @type {"start" | "fade-in" | "blink-dark" | "blink-light" | "fade-out" | "visible"} */
  const [phase, setPhase] = useState(hasLights ? "start" : "visible");

  useEffect(() => {
    if (!hasLights) {
      const timer = window.setTimeout(() => onDismissRef.current(), WELCOME_PLAIN_MS);
      return () => window.clearTimeout(timer);
    }

    const timers = [
      window.setTimeout(() => setPhase("fade-in"), 30),
    ];

    let at = FADE_IN_MS;
    for (const step of BLINK_STEPS) {
      timers.push(window.setTimeout(() => setPhase(step.phase), at));
      at += step.ms;
    }

    timers.push(window.setTimeout(() => setPhase("blink-dark"), FINAL_DARK_AT_MS));
    timers.push(window.setTimeout(() => setPhase("fade-out"), FADE_OUT_AT_MS));
    timers.push(window.setTimeout(() => onDismissRef.current(), WELCOME_ANIMATED_MS));

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [hasLights]);

  if (!hasLights) {
    return (
      <button
        type="button"
        className="welcome-overlay"
        aria-label="Dismiss welcome"
        onClick={onDismiss}
      >
        <img src={image.src} alt="" />
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`welcome-overlay welcome-overlay--animated welcome-overlay--${phase}`}
      aria-label="Dismiss welcome"
      onClick={onDismiss}
    >
      <img
        className="welcome-overlay__layer welcome-overlay__layer--dark"
        src={image.src}
        alt=""
      />
      <img
        className="welcome-overlay__layer welcome-overlay__layer--light"
        src={image.lightSrc}
        alt=""
      />
    </button>
  );
}
