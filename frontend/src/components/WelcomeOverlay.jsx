import { useEffect, useRef, useState } from "react";

/** Fallback auto-dismiss when there is no headlights sequence. */
const WELCOME_PLAIN_MS = 10000;
/** Dark logo fades in from black. */
const FADE_IN_MS = 4000;
/** Stay on dark after fade-in. */
const DARK_HOLD_MS = 2000;
/** Each light/dark step in the blink. */
const BLINK_STEP_MS = 200;
/** Final dark hold after the blink. */
const FINAL_DARK_MS = 3000;

/** Blink after fade-in + dark hold: L, D, L, D, L, then final dark. */
const BLINK_STEPS = ["blink-light", "blink-dark", "blink-light", "blink-dark", "blink-light"];

const BLINK_START_MS = FADE_IN_MS + DARK_HOLD_MS;
const FINAL_DARK_AT_MS = BLINK_START_MS + BLINK_STEPS.length * BLINK_STEP_MS;
const WELCOME_ANIMATED_MS = FINAL_DARK_AT_MS + FINAL_DARK_MS;

/**
 * Full-screen arrival picture. A tap dismisses it, otherwise it hides on its own.
 * When `lightSrc` is set: fade in dark → hold → blink L/D/L/D/L → hold dark → dismiss.
 *
 * @param {Object} props
 * @param {{ src: string, lightSrc?: string }} props.image
 * @param {() => void} props.onDismiss
 */
export function WelcomeOverlay({ image, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const hasLights = Boolean(image.lightSrc);
  /** @type {"start" | "fade-in" | "dark-hold" | "blink-dark" | "blink-light" | "visible"} */
  const [phase, setPhase] = useState(hasLights ? "start" : "visible");

  useEffect(() => {
    if (!hasLights) {
      const timer = window.setTimeout(() => onDismissRef.current(), WELCOME_PLAIN_MS);
      return () => window.clearTimeout(timer);
    }

    const timers = [
      window.setTimeout(() => setPhase("fade-in"), 30),
      window.setTimeout(() => setPhase("dark-hold"), FADE_IN_MS),
    ];

    BLINK_STEPS.forEach((blinkPhase, index) => {
      timers.push(
        window.setTimeout(
          () => setPhase(blinkPhase),
          BLINK_START_MS + index * BLINK_STEP_MS,
        ),
      );
    });

    timers.push(window.setTimeout(() => setPhase("blink-dark"), FINAL_DARK_AT_MS));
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
