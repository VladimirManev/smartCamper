/**
 * Settings → Sounds. Master volume, then checkbox + tone per event.
 * Choosing a tone plays it immediately.
 */

import { CustomDropdown } from "./CustomDropdown";
import { SOUND_EVENTS, TONE_OPTIONS } from "../constants/soundSettings";
import { playTone } from "../utils/playWarningSound";

/**
 * @param {Object} props
 * @param {import("../constants/soundSettings").DEFAULT_SOUND_SETTINGS} props.settings
 * @param {(eventId: string, patch: { enabled?: boolean, tone?: string }) => void} props.onChange
 * @param {(volume: number) => void} props.onVolumeChange
 */
export function SoundsModalContent({ settings, onChange, onVolumeChange }) {
  return (
    <div className="sounds-settings">
      <div className="sounds-settings__volume">
        <span className="settings-label">Volume</span>
        <input
          type="range"
          className="sounds-settings__volume-slider"
          min={0}
          max={100}
          step={1}
          value={settings.volume}
          aria-label="Volume"
          onChange={(event) => onVolumeChange(Number(event.target.value))}
          onPointerUp={() => playTone("soft")}
        />
        <span className="sounds-settings__volume-value">{settings.volume}%</span>
      </div>
      {SOUND_EVENTS.map((event) => {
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
            />
          </div>
        );
      })}
    </div>
  );
}
