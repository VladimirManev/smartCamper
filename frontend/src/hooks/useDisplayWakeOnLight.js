/**
 * Wake tablet display backlight when the Main strip turns on while display is asleep.
 * Other light zones do not wake the display.
 */

import { useEffect, useRef } from "react";
import { isMainStripOnForDisplayWake } from "../utils/lightingGroupAggregate";

/**
 * @param {Object} params
 * @param {Record<string, object>} params.ledStrips
 * @param {boolean} params.isAsleep
 * @param {boolean} params.isFeatureEnabled
 * @param {boolean} params.isModuleOnline - module-2 online
 * @param {Function} params.turnOn
 */
export function useDisplayWakeOnLight({
  ledStrips,
  isAsleep,
  isFeatureEnabled,
  isModuleOnline,
  turnOn,
}) {
  const prevLightOnRef = useRef(false);
  const prevIsAsleepRef = useRef(false);
  const skipInitialRef = useRef(true);
  const turnOnRef = useRef(turnOn);
  turnOnRef.current = turnOn;

  useEffect(() => {
    if (!isFeatureEnabled || !isModuleOnline) {
      return;
    }

    const lightOn = isMainStripOnForDisplayWake(ledStrips);

    if (skipInitialRef.current) {
      skipInitialRef.current = false;
      prevLightOnRef.current = lightOn;
      prevIsAsleepRef.current = isAsleep;
      return;
    }

    const justEnteredSleep = isAsleep && !prevIsAsleepRef.current;
    if (justEnteredSleep) {
      prevLightOnRef.current = lightOn;
      prevIsAsleepRef.current = isAsleep;
      return;
    }

    if (isAsleep && prevIsAsleepRef.current && !prevLightOnRef.current && lightOn) {
      turnOnRef.current();
    }

    prevLightOnRef.current = lightOn;
    prevIsAsleepRef.current = isAsleep;
  }, [ledStrips, isAsleep, isFeatureEnabled, isModuleOnline]);
}
