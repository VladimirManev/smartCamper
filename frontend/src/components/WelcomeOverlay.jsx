import { useEffect, useRef, useState } from "react";

/** Total time on screen before auto-dismiss (includes fade-out). */
const WELCOME_VISIBLE_MS = 10000;
/** Dark logo fades in from black. */
const FADE_IN_MS = 4000;
/** Final fade to black before dismiss. */
const FADE_OUT_MS = 1500;

/**
 * Full-screen arrival picture. A tap dismisses it, otherwise it hides after 10 seconds.
 * When `lightSrc` is set, fades in from black, switches to headlights, then fades out.
 *
 * @param {Object} props
 * @param {{ src: string, lightSrc?: string }} props.image
 * @param {() => void} props.onDismiss
 */
export function WelcomeOverlay({ image, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const hasLights = Boolean(image.lightSrc);
  /** @type {"start" | "fade-in" | "lights" | "fade-out" | "visible"} */
  const [phase, setPhase] = useState(hasLights ? "start" : "visible");

  useEffect(() => {
    if (!hasLights) {
      const timer = window.setTimeout(() => onDismissRef.current(), WELCOME_VISIBLE_MS);
      return () => window.clearTimeout(timer);
    }

    const fadeOutAt = WELCOME_VISIBLE_MS - FADE_OUT_MS;
    const timers = [
      window.setTimeout(() => setPhase("fade-in"), 30),
      window.setTimeout(() => setPhase("lights"), FADE_IN_MS),
      window.setTimeout(() => setPhase("fade-out"), fadeOutAt),
      window.setTimeout(() => onDismissRef.current(), WELCOME_VISIBLE_MS),
    ];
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
