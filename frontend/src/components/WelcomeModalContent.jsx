/**
 * Settings → Welcome. Quiet time, optional tone, and the arrival picture.
 */

import { CustomDropdown } from "./CustomDropdown";
import {
  WELCOME_IDLE_OPTIONS,
  WELCOME_IMAGES,
  WELCOME_TONE_OPTIONS,
} from "../constants/welcomeSettings";
import { playTone } from "../utils/playWarningSound";

/**
 * @param {Object} props
 * @param {import("../constants/welcomeSettings").DEFAULT_WELCOME_SETTINGS} props.settings
 * @param {(patch: Partial<import("../constants/welcomeSettings").DEFAULT_WELCOME_SETTINGS>) => void} props.onChange
 * @param {() => void} props.onPreview
 */
export function WelcomeModalContent({ settings, onChange, onPreview }) {
  return (
    <div className="sounds-settings welcome-settings">
      <div className="welcome-settings__quiet">
        <span className="settings-label">Quiet time</span>
        <CustomDropdown
          value={settings.idle}
          onChange={(idle) => onChange({ idle })}
          options={WELCOME_IDLE_OPTIONS}
          className="settings-dropdown"
        />
      </div>
      <div className="sounds-settings__row">
        <label
          className={`scene-drive-option sounds-settings__check${
            settings.soundEnabled ? " scene-drive-option--checked" : ""
          }`}
        >
          <input
            type="checkbox"
            className="scene-drive-option__input"
            checked={settings.soundEnabled}
            onChange={(event) => {
              const soundEnabled = event.target.checked;
              onChange({ soundEnabled });
              if (soundEnabled) playTone(settings.tone);
            }}
          />
          <span className="scene-drive-option__control" aria-hidden="true" />
          <span className="scene-drive-option__label">Sound</span>
        </label>
        <CustomDropdown
          value={settings.tone}
          onChange={(tone) => {
            onChange({ tone });
            playTone(tone);
          }}
          options={WELCOME_TONE_OPTIONS}
          className="settings-dropdown"
        />
      </div>
      <div className="welcome-settings__pictures">
        <span className="settings-label">Picture</span>
        <div className="welcome-settings__picture-row">
          {WELCOME_IMAGES.map((image) => {
            const selected = settings.imageId === image.id;
            return (
              <button
                key={image.id}
                type="button"
                className={`welcome-settings__picture${
                  selected ? " welcome-settings__picture--selected" : ""
                }${image.layout === "logo" ? " welcome-settings__picture--logo" : ""}`}
                aria-pressed={selected}
                onClick={() => onChange({ imageId: image.id })}
              >
                <img src={image.src} alt="" />
                <span className="welcome-settings__picture-label">{image.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        className="welcome-settings__preview"
        onClick={onPreview}
      >
        Preview
      </button>
    </div>
  );
}
