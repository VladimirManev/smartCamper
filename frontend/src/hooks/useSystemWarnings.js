/**
 * Tablet system warnings: edge-triggered rules, mute, sound, display wake/restore.
 * One active warning at a time; a new warning replaces the current one.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  TOILET_FULL_WARNING,
  WARNING_AUTO_DISMISS_MS,
  WARNING_COOLDOWN_MS,
} from "../constants/systemWarnings";
import { isToiletUrineCritical } from "../utils/waterLevelCritical";
import { playWarningSound } from "../utils/playWarningSound";

/**
 * @param {Object} params
 * @param {boolean} params.isTabletLandscape
 * @param {boolean} params.isMuted - mute blocks sound, panel, and display wake
 * @param {boolean} params.isDisplayAsleep
 * @param {boolean} params.isDisplayFeatureEnabled
 * @param {Function} params.turnDisplayOn
 * @param {Function} params.turnDisplayOff
 * @param {number|null|undefined} params.toiletUrineLevel
 */
export function useSystemWarnings({
  isTabletLandscape,
  isMuted,
  isDisplayAsleep,
  isDisplayFeatureEnabled,
  turnDisplayOn,
  turnDisplayOff,
  toiletUrineLevel,
}) {
  const [activeWarning, setActiveWarning] = useState(null);

  const lastShownAtRef = useRef(/** @type {Record<string, number>} */ ({}));
  const wasActiveRef = useRef(/** @type {Record<string, boolean>} */ ({}));
  const pendingDisplayOffRef = useRef(false);
  const dismissTimerRef = useRef(/** @type {ReturnType<typeof setTimeout>|null} */ (null));
  const isAsleepRef = useRef(isDisplayAsleep);
  const mutedRef = useRef(isMuted);
  const tabletRef = useRef(isTabletLandscape);

  isAsleepRef.current = isDisplayAsleep;
  mutedRef.current = isMuted;
  tabletRef.current = isTabletLandscape;

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const finishWarning = useCallback(
    ({ restoreDisplayOff }) => {
      clearDismissTimer();
      setActiveWarning(null);
      if (restoreDisplayOff && pendingDisplayOffRef.current) {
        pendingDisplayOffRef.current = false;
        turnDisplayOff();
        return;
      }
      pendingDisplayOffRef.current = false;
    },
    [clearDismissTimer, turnDisplayOff],
  );

  const acknowledgeWarning = useCallback(() => {
    finishWarning({ restoreDisplayOff: false });
  }, [finishWarning]);

  const showWarning = useCallback(
    (warning) => {
      if (!tabletRef.current || mutedRef.current) return;

      const now = Date.now();
      const lastShown = lastShownAtRef.current[warning.id] || 0;
      if (now - lastShown < WARNING_COOLDOWN_MS) return;

      lastShownAtRef.current[warning.id] = now;

      if (isAsleepRef.current && isDisplayFeatureEnabled) {
        pendingDisplayOffRef.current = true;
        turnDisplayOn();
      }

      clearDismissTimer();
      setActiveWarning(warning);
      playWarningSound();

      dismissTimerRef.current = setTimeout(() => {
        playWarningSound();
        finishWarning({ restoreDisplayOff: true });
      }, WARNING_AUTO_DISMISS_MS);
    },
    [
      clearDismissTimer,
      finishWarning,
      isDisplayFeatureEnabled,
      turnDisplayOn,
    ],
  );

  // Mute while a warning is open: dismiss without putting the display back to sleep.
  useEffect(() => {
    if (isMuted && activeWarning) {
      finishWarning({ restoreDisplayOff: false });
    }
  }, [isMuted, activeWarning, finishWarning]);

  // Leave tablet landscape: clear warning UI.
  useEffect(() => {
    if (!isTabletLandscape && activeWarning) {
      finishWarning({ restoreDisplayOff: false });
    }
  }, [isTabletLandscape, activeWarning, finishWarning]);

  useEffect(() => {
    return () => {
      clearDismissTimer();
    };
  }, [clearDismissTimer]);

  // --- Rules (edge-triggered) ---

  useEffect(() => {
    if (!isTabletLandscape) {
      wasActiveRef.current.toilet_full = isToiletUrineCritical(toiletUrineLevel);
      return;
    }

    const active = isToiletUrineCritical(toiletUrineLevel);
    const prev = wasActiveRef.current.toilet_full === true;
    wasActiveRef.current.toilet_full = active;

    if (active && !prev) {
      showWarning(TOILET_FULL_WARNING);
    }
  }, [isTabletLandscape, toiletUrineLevel, showWarning]);

  return {
    activeWarning,
    acknowledgeWarning,
  };
}
