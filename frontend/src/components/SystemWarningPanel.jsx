/**
 * Tablet right-panel body for a system warning: title, wrapped message, OK.
 */

/**
 * @param {Object} props
 * @param {string} props.title
 * @param {string} props.message
 * @param {() => void} props.onOk
 */
export function SystemWarningPanel({ title, message, onOk }) {
  return (
    <div className="system-warning-panel">
      <div className="system-warning-panel__anchor">
        <h2 className="system-warning-panel__title">{title}</h2>
        <p className="system-warning-panel__message">{message}</p>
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
