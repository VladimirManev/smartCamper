/**
 * Tablet notification mute toggle (bell / bell-slash).
 */

import { unlockWarningAudio } from "../utils/playWarningSound";

/**
 * @param {Object} props
 * @param {boolean} props.muted
 * @param {(next: boolean) => void} props.onMutedChange
 */
export function NotificationMuteButton({ muted, onMutedChange }) {
  return (
    <button
      type="button"
      className={`notification-mute-btn${muted ? " notification-mute-btn--muted" : ""}`}
      aria-label={muted ? "Unmute notifications" : "Mute notifications"}
      aria-pressed={muted}
      onClick={() => {
        unlockWarningAudio();
        onMutedChange(!muted);
      }}
    >
      <i className={`fas ${muted ? "fa-bell-slash" : "fa-bell"}`} aria-hidden="true" />
    </button>
  );
}
