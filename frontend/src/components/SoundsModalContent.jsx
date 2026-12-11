/**
 * Settings → Sounds. Checkbox enables the event; dropdown picks the tone.
 * Choosing a tone plays it immediately.
 */

import { CustomDropdown } from "./CustomDropdown";
import { SOUND_EVENTS, TONE_OPTIONS } from "../constants/soundSettings";
import { playTone } from "../utils/playWarningSound";

/**
 * @param {Object} props
 * @param {import("../constants/soundSettings").DEFAULT_SOUND_SETTINGS} props.settings
 * @param {(eventId: string, patch: { enabled?: boolean, tone?: string }) => void} props.onChange
 */
export function SoundsModalContent({ settings, onChange }) {
  return (
    <div className="sounds-settings">
      {SOUND_EVENTS.map((event, index) => {
        const row = settings[event.id];
        return (
          <div className="sounds-settings__row" key={event.id}>
            <label
              className={`scene-drive-option sounds-settings__check${
                row.enabled ? " scene-drive-option--checked" : ""
              }`}
            >
              <input
                type="checkbox"
                className="scene-drive-option__input"
                checked={row.enabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onChange(event.id, { enabled });
                  if (enabled) playTone(row.tone);
                }}
              />
              <span className="scene-drive-option__control" aria-hidden="true" />
              <span className="scene-drive-option__label">{event.label}</span>
            </label>
            <CustomDropdown
              value={row.tone}
              onChange={(tone) => {
                onChange(event.id, { tone });
                playTone(tone);
              }}
              options={TONE_OPTIONS}
              className="settings-dropdown"
              menuPlacement={index >= 2 ? "top" : "bottom"}
            />
          </div>
        );
      })}
    </div>
  );
}
