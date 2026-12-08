/**
 * Tablet right-panel body for a system warning: message + OK.
 */

/**
 * @param {Object} props
 * @param {string} props.message
 * @param {() => void} props.onOk
 */
export function SystemWarningPanel({ message, onOk }) {
  return (
    <div className="system-warning-panel">
      <p className="system-warning-panel__message">{message}</p>
      <div className="system-warning-panel__actions">
        <button
          type="button"
          className="scene-drive-btn scene-drive-btn--primary system-warning-panel__ok"
          onClick={onOk}
        >
          OK
        </button>
      </div>
    </div>
  );
}
