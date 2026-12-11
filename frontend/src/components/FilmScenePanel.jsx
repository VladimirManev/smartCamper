/**
 * Film scene — full-modal action picker.
 */

import {
  SceneActionPanel,
  SceneDelayOptionRow,
  SceneOptionRow,
  SCENE_DELAY_DEFAULT_SECONDS,
} from "./SceneActionPanel";

export const DEFAULT_FILM_OPTIONS = {
  audioOn: true,
  kitchenOff: true,
  mainOn: true,
  bedroomOn: true,
  delaySeconds: SCENE_DELAY_DEFAULT_SECONDS,
};

/**
 * @typedef {Object} FilmScenePayload
 * @property {boolean} audioOn
 * @property {boolean} kitchenOff
 * @property {boolean} mainOn
 * @property {boolean} bedroomOn
 */

/**
 * @param {typeof DEFAULT_FILM_OPTIONS} options
 * @returns {FilmScenePayload}
 */
export function buildFilmScenePayload(options) {
  return {
    audioOn: options.audioOn,
    kitchenOff: options.kitchenOff,
    mainOn: options.mainOn,
    bedroomOn: options.bedroomOn,
  };
}

/**
 * @param {Object} props
 * @param {(payload: FilmScenePayload) => void} props.onApply
 * @param {() => void} props.onBack
 */
export function FilmScenePanel({ onApply, onBack }) {
  return (
    <SceneActionPanel
      title="Cinema"
      defaultOptions={DEFAULT_FILM_OPTIONS}
      buildPayload={buildFilmScenePayload}
      onApply={onApply}
      onBack={onBack}
      renderOptions={({ options, setOption, onChange }) => (
        <>
          <SceneOptionRow checked={options.audioOn} onChange={(v) => setOption("audioOn", v)}>
            Audio on
          </SceneOptionRow>
          <SceneOptionRow checked={options.kitchenOff} onChange={(v) => setOption("kitchenOff", v)}>
            Kitchen off
          </SceneOptionRow>
          <SceneOptionRow checked={options.mainOn} onChange={(v) => setOption("mainOn", v)} spanAll>
            Main warm 10%
          </SceneOptionRow>
          <SceneOptionRow checked={options.bedroomOn} onChange={(v) => setOption("bedroomOn", v)} spanAll>
            Bedroom color 20%
          </SceneOptionRow>
          <SceneDelayOptionRow
            delaySeconds={options.delaySeconds}
            onSecondsChange={(delaySeconds) => onChange({ ...options, delaySeconds })}
          />
        </>
      )}
    />
  );
}
