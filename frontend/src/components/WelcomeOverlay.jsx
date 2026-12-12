import { useEffect, useRef, useState } from "react";

/** Dark logo fades in from black (Ducato sequence). */
const DUCATO_FADE_IN_MS = 2000;
/** Final dark hold after the blink. */
const DUCATO_FINAL_DARK_MS = 2000;
/** Whole overlay fades out to reveal the main menu (Ducato). */
const DUCATO_FADE_OUT_MS = 1000;

/** Centered logo fade-in. */
const LOGO_FADE_IN_MS = 2000;
/** Centered logo hold at full opacity. */
const LOGO_HOLD_MS = 3000;
/** Centered logo fade out to the main menu. */
const LOGO_FADE_OUT_MS = 2000;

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
const DUCATO_FINAL_DARK_AT_MS = DUCATO_FADE_IN_MS + BLINK_TOTAL_MS;
const DUCATO_FADE_OUT_AT_MS = DUCATO_FINAL_DARK_AT_MS + DUCATO_FINAL_DARK_MS;
const DUCATO_TOTAL_MS = DUCATO_FADE_OUT_AT_MS + DUCATO_FADE_OUT_MS;

const LOGO_HOLD_AT_MS = LOGO_FADE_IN_MS;
const LOGO_FADE_OUT_AT_MS = LOGO_HOLD_AT_MS + LOGO_HOLD_MS;
const LOGO_TOTAL_MS = LOGO_FADE_OUT_AT_MS + LOGO_FADE_OUT_MS;

/**
 * Full-screen arrival picture. A tap dismisses it, otherwise it hides on its own.
 *
 * - `lightSrc`: Ducato fade → blink → fade out to menu
 * - `layout: "logo"`: centered logo fade in → hold → fade out to menu
 *
 * @param {Object} props
 * @param {{ src: string, lightSrc?: string, layout?: "cover" | "logo" }} props.image
 * @param {() => void} props.onDismiss
 */
export function WelcomeOverlay({ image, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const hasLights = Boolean(image.lightSrc);
  /** @type {"start" | "fade-in" | "hold" | "blink-dark" | "blink-light" | "fade-out"} */
  const [phase, setPhase] = useState("start");

  useEffect(() => {
    const timers = [window.setTimeout(() => setPhase("fade-in"), 30)];

    if (hasLights) {
      let at = DUCATO_FADE_IN_MS;
      for (const step of BLINK_STEPS) {
        timers.push(window.setTimeout(() => setPhase(step.phase), at));
        at += step.ms;
      }
      timers.push(window.setTimeout(() => setPhase("blink-dark"), DUCATO_FINAL_DARK_AT_MS));
      timers.push(window.setTimeout(() => setPhase("fade-out"), DUCATO_FADE_OUT_AT_MS));
      timers.push(window.setTimeout(() => onDismissRef.current(), DUCATO_TOTAL_MS));
    } else {
      timers.push(window.setTimeout(() => setPhase("hold"), LOGO_HOLD_AT_MS));
      timers.push(window.setTimeout(() => setPhase("fade-out"), LOGO_FADE_OUT_AT_MS));
      timers.push(window.setTimeout(() => onDismissRef.current(), LOGO_TOTAL_MS));
    }

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [hasLights]);

  if (hasLights) {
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

  return (
    <button
      type="button"
      className={`welcome-overlay welcome-overlay--animated welcome-overlay--logo welcome-overlay--${phase}`}
      aria-label="Dismiss welcome"
      onClick={onDismiss}
    >
      <img
        className="welcome-overlay__logo"
        src={image.src}
        alt=""
      />
    </button>
  );
}
