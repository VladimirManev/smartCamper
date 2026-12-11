import { useEffect, useRef } from "react";

/** How long the arrival picture stays up before it hides itself. */
const WELCOME_VISIBLE_MS = 10000;

/**
 * Full-screen arrival picture. A tap dismisses it, otherwise it hides after 10 seconds.
 *
 * @param {Object} props
 * @param {string} props.src
 * @param {() => void} props.onDismiss
 */
export function WelcomeOverlay({ src, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    const timer = window.setTimeout(() => onDismissRef.current(), WELCOME_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <button
      type="button"
      className="welcome-overlay"
      aria-label="Dismiss welcome"
      onClick={onDismiss}
    >
      <img src={src} alt="" />
    </button>
  );
}
