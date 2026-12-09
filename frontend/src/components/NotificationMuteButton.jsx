/**
 * Tablet notification mute toggle (bell / bell-slash).
 * Tap = mute/unmute. Long-press = open unread warnings in Events.
 */

import { useLongPress } from "../hooks/useLongPress";
import { unlockWarningAudio } from "../utils/playWarningSound";

/**
 * @param {Object} props
 * @param {boolean} props.muted
 * @param {(next: boolean) => void} props.onMutedChange
 * @param {number} [props.unreadCount]
 * @param {() => void} [props.onLongPress]
 */
export function NotificationMuteButton({
  muted,
  onMutedChange,
  unreadCount = 0,
  onLongPress,
}) {
  const badgeLabel =
    unreadCount > 9 ? "9+" : unreadCount > 0 ? String(unreadCount) : null;

  const longPressHandlers = useLongPress(
    onLongPress,
    () => {
      unlockWarningAudio();
      onMutedChange(!muted);
    },
    500,
  );

  return (
    <button
      type="button"
      className={`notification-mute-btn${muted ? " notification-mute-btn--muted" : ""}`}
      aria-label={muted ? "Unmute notifications" : "Mute notifications"}
      aria-pressed={muted}
      {...longPressHandlers}
    >
      <i className={`fas ${muted ? "fa-bell-slash" : "fa-bell"}`} aria-hidden="true" />
      {badgeLabel ? (
        <span className="notification-mute-btn__badge" aria-label={`${unreadCount} unread`}>
          {badgeLabel}
        </span>
      ) : null}
    </button>
  );
}
