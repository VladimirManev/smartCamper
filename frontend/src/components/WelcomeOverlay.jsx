import { useEffect, useRef, useState } from "react";

/** Fallback auto-dismiss when there is no headlights sequence. */
const WELCOME_PLAIN_MS = 10000;
/** Dark logo fades in from black. */
const FADE_IN_MS = 4000;
/** Hold with headlights on before the blink (includes +2 s vs the earlier cut). */
const HOLD_AFTER_LIGHTS_MS = 6500;
/** One dark↔light swap during the headlight blitz. */
const BLINK_MS = 280;
/** How many image swaps in the blitz. */
const BLINK_COUNT = 3;
/** Final fade to black before dismiss. */
const FADE_OUT_MS = 1000;

const BLINK_START_MS = FADE_IN_MS + HOLD_AFTER_LIGHTS_MS;
const FADE_OUT_AT_MS = BLINK_START_MS + BLINK_COUNT * BLINK_MS;
const WELCOME_ANIMATED_MS = FADE_OUT_AT_MS + FADE_OUT_MS;

/**
 * Full-screen arrival picture. A tap dismisses it, otherwise it hides on its own.
 * When `lightSrc` is set: fade in → headlights → 3 blinks → quick fade to black.
 *
 * @param {Object} props
 * @param {{ src: string, lightSrc?: string }} props.image
 * @param {() => void} props.onDismiss
 */
export function WelcomeOverlay({ image, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const hasLights = Boolean(image.lightSrc);
  /** @type {"start" | "fade-in" | "lights" | "blink-dark" | "blink-light" | "fade-out" | "visible"} */
  const [phase, setPhase] = useState(hasLights ? "start" : "visible");

  useEffect(() => {
    if (!hasLights) {
      const timer = window.setTimeout(() => onDismissRef.current(), WELCOME_PLAIN_MS);
      return () => window.clearTimeout(timer);
    }

    const timers = [
      window.setTimeout(() => setPhase("fade-in"), 30),
      window.setTimeout(() => setPhase("lights"), FADE_IN_MS),
    ];

    for (let i = 0; i < BLINK_COUNT; i += 1) {
      const blinkPhase = i % 2 === 0 ? "blink-dark" : "blink-light";
      timers.push(
        window.setTimeout(() => setPhase(blinkPhase), BLINK_START_MS + i * BLINK_MS),
      );
    }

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
