/**
 * Tablet system warnings: latch rules, mute, sound, display wake/restore, unread badge.
 * One active warning at a time; a new warning replaces the current one (replaced = unread).
 * Events are written by the backend; this hook only drives UI.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BATTERY_LOW_WARNING,
  FRESH_WATER_LOW_WARNING,
  GRAY_FROST_WARNING,
  GRAY_WATER_HIGH_WARNING,
  TOILET_FULL_WARNING,
  WARNING_AUTO_DISMISS_MS,
  isBatteryWarningClear,
  isBatteryWarningFire,
  isFreshWarningClear,
  isFreshWarningFire,
  isGrayFrostWarningClear,
  isGrayFrostWarningFire,
  isGrayHighWarningClear,
  isGrayHighWarningFire,
  isToiletWarningClear,
  isToiletWarningFire,
} from "../constants/systemWarnings";

/**
 * @param {Object} params
 * @param {boolean} params.isTabletLandscape
 * @param {boolean} params.isMuted
 * @param {boolean} params.isDisplayAsleep
 * @param {boolean} params.isDisplayFeatureEnabled
 * @param {Function} params.turnDisplayOn
 * @param {Function} params.turnDisplayOff
 * @param {number|null|undefined} params.toiletUrineLevel
 * @param {number|null|undefined} params.cleanWaterLevel
 * @param {number|null|undefined} params.grayWaterLevel
 * @param {number|null|undefined} params.grayWaterTemperature
 * @param {number|null|undefined} params.batteryLevel
 * @param {() => void} [params.onWarningSound]
 */
export function useSystemWarnings({
  isTabletLandscape,
  isMuted,
  isDisplayAsleep,
  isDisplayFeatureEnabled,
  turnDisplayOn,
  turnDisplayOff,
  toiletUrineLevel,
  cleanWaterLevel,
  grayWaterLevel,
  grayWaterTemperature,
  batteryLevel,
  onWarningSound,
}) {
  const [activeWarning, setActiveWarning] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const armedRef = useRef({
    toilet_full: true,
    fresh_low: true,
    gray_high: true,
    battery_low: true,
    gray_frost: true,
  });
  const activeWarningRef = useRef(null);
  const pendingDisplayOffRef = useRef(false);
  const dismissTimerRef = useRef(/** @type {ReturnType<typeof setTimeout>|null} */ (null));
  const isAsleepRef = useRef(isDisplayAsleep);
  const mutedRef = useRef(isMuted);
  const tabletRef = useRef(isTabletLandscape);

  isAsleepRef.current = isDisplayAsleep;
  mutedRef.current = isMuted;
  tabletRef.current = isTabletLandscape;
  activeWarningRef.current = activeWarning;

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const incrementUnread = useCallback(() => {
    setUnreadCount((n) => n + 1);
  }, []);

  const clearUnread = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const finishWarning = useCallback(
    ({ restoreDisplayOff, markUnread }) => {
      clearDismissTimer();
      setActiveWarning(null);
      if (markUnread) {
        incrementUnread();
      }
      if (restoreDisplayOff && pendingDisplayOffRef.current) {
        pendingDisplayOffRef.current = false;
        turnDisplayOff();
        return;
      }
      pendingDisplayOffRef.current = false;
    },
    [clearDismissTimer, incrementUnread, turnDisplayOff],
  );

  const acknowledgeWarning = useCallback(() => {
    finishWarning({ restoreDisplayOff: false, markUnread: false });
  }, [finishWarning]);

  const showWarning = useCallback(
    (warning) => {
      if (!tabletRef.current) return;

      const muted = mutedRef.current;
      const asleep = isAsleepRef.current;
      const previous = activeWarningRef.current;
      if (previous && previous.id !== warning.id) {
        incrementUnread();
      }

      // Muted + display off: no panel / sound / wake — unread immediately.
      if (muted && asleep) {
        clearDismissTimer();
        setActiveWarning(null);
        pendingDisplayOffRef.current = false;
        incrementUnread();
        return;
      }

      if (!muted && asleep && isDisplayFeatureEnabled) {
        pendingDisplayOffRef.current = true;
        turnDisplayOn();
      }

      clearDismissTimer();
      setActiveWarning(warning);
      if (!muted) {
        onWarningSound?.();
      }

      dismissTimerRef.current = setTimeout(() => {
        if (!mutedRef.current) {
          onWarningSound?.();
        }
        finishWarning({ restoreDisplayOff: true, markUnread: true });
      }, WARNING_AUTO_DISMISS_MS);
    },
    [
      clearDismissTimer,
      finishWarning,
      incrementUnread,
      isDisplayFeatureEnabled,
      onWarningSound,
      turnDisplayOn,
    ],
  );

  const consider = useCallback(
    (id, value, shouldClear, shouldFire, warning) => {
      if (value === null || value === undefined) return;
      const n = Number(value);
      if (!Number.isFinite(n)) return;

      if (shouldClear(n)) {
        armedRef.current[id] = true;
        return;
      }

      if (!shouldFire(n) || !armedRef.current[id]) return;
      if (!tabletRef.current) return;

      armedRef.current[id] = false;
      showWarning(warning);
    },
    [showWarning],
  );

  useEffect(() => {
    if (!isTabletLandscape && activeWarning) {
      finishWarning({ restoreDisplayOff: false, markUnread: true });
    }
  }, [isTabletLandscape, activeWarning, finishWarning]);

  useEffect(() => {
    return () => {
      clearDismissTimer();
    };
  }, [clearDismissTimer]);

  useEffect(() => {
    consider(
      "toilet_full",
      toiletUrineLevel,
      isToiletWarningClear,
      isToiletWarningFire,
      TOILET_FULL_WARNING,
    );
  }, [toiletUrineLevel, consider]);

  useEffect(() => {
    consider(
      "fresh_low",
      cleanWaterLevel,
      isFreshWarningClear,
      isFreshWarningFire,
      FRESH_WATER_LOW_WARNING,
    );
  }, [cleanWaterLevel, consider]);

  useEffect(() => {
    consider(
      "gray_high",
      grayWaterLevel,
      isGrayHighWarningClear,
      isGrayHighWarningFire,
      GRAY_WATER_HIGH_WARNING,
    );
  }, [grayWaterLevel, consider]);

  useEffect(() => {
    consider(
      "battery_low",
      batteryLevel,
      isBatteryWarningClear,
      isBatteryWarningFire,
      BATTERY_LOW_WARNING,
    );
  }, [batteryLevel, consider]);

  useEffect(() => {
    consider(
      "gray_frost",
      grayWaterTemperature,
      isGrayFrostWarningClear,
      isGrayFrostWarningFire,
      GRAY_FROST_WARNING,
    );
  }, [grayWaterTemperature, consider]);

  return {
    activeWarning,
    acknowledgeWarning,
    unreadCount,
    clearUnread,
  };
}
