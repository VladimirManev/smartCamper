/**
 * Tablet system warnings: latch rules, mute, sound, display wake/restore, unread badge.
 * One active warning at a time; a new warning replaces the current one.
 *
 * Toilet: fire once at 100%, then wait for 0% before arming again.
 * Events are written by the backend; this hook only drives UI.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  TOILET_FULL_WARNING,
  WARNING_AUTO_DISMISS_MS,
} from "../constants/systemWarnings";
import { playWarningSound } from "../utils/playWarningSound";

/**
 * @param {Object} params
 * @param {boolean} params.isTabletLandscape
 * @param {boolean} params.isMuted - mute blocks sound and display wake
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
  const [unreadCount, setUnreadCount] = useState(0);

  const toiletArmedRef = useRef(true);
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

      // Muted + display off: no panel / sound / wake — unread immediately.
      if (muted && asleep) {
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
        playWarningSound();
      }

      dismissTimerRef.current = setTimeout(() => {
        if (!mutedRef.current) {
          playWarningSound();
        }
        finishWarning({ restoreDisplayOff: true, markUnread: true });
      }, WARNING_AUTO_DISMISS_MS);
    },
    [
      clearDismissTimer,
      finishWarning,
      incrementUnread,
      isDisplayFeatureEnabled,
      turnDisplayOn,
    ],
  );

  // Leave tablet landscape: treat open warning as unseen.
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

  // --- Toilet: 100% once, re-arm at 0% ---
  useEffect(() => {
    if (toiletUrineLevel === null || toiletUrineLevel === undefined) return;

    const level = Number(toiletUrineLevel);
    if (!Number.isFinite(level)) return;

    if (level <= 0) {
      toiletArmedRef.current = true;
      return;
    }

    if (level < 100 || !toiletArmedRef.current) return;
    // Stay armed until tablet UI can present the warning.
    if (!isTabletLandscape) return;

    toiletArmedRef.current = false;
    showWarning(TOILET_FULL_WARNING);
  }, [isTabletLandscape, toiletUrineLevel, showWarning]);

  return {
    activeWarning,
    acknowledgeWarning,
    unreadCount,
    clearUnread,
  };
}
