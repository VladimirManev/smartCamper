/**
 * Tablet right-panel body for a system warning: icon, title, wrapped message, OK.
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
        <div className="system-warning-panel__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="42" height="42" focusable="false">
            <path
              fill="currentColor"
              d="M12 2.5L1.8 20.2c-.4.7.1 1.6.9 1.6h18.6c.8 0 1.3-.9.9-1.6L12 2.5z"
            />
            <path
              fill="#fff"
              d="M12 8.2c.5 0 .9.4.9.9v4.8c0 .5-.4.9-.9.9s-.9-.4-.9-.9V9.1c0-.5.4-.9.9-.9zm0 8.1c.6 0 1 .4 1 1s-.4 1-1 1-1-.4-1-1 .4-1 1-1z"
            />
          </svg>
        </div>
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
