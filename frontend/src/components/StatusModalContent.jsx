/**
 * Tablet Status panel — rotates battery, tanks, boiler, fridge, and doors every 4s.
 * The heater slide is appended only while the heater is live or in Eco/Comfort standby.
 * Swipe left/right to change slides manually (resets auto-rotate timer).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BatteryModalContent } from "./BatteryModalContent";
import { GrayWaterModalContent } from "./GrayWaterModalContent";
import { FreshWaterModalContent } from "./FreshWaterModalContent";
import { ToiletUrineModalContent } from "./ToiletUrineModalContent";
import { FridgeModalContent } from "./FridgeModalContent";
import { BoilerModalContent } from "./BoilerModalContent";
import { CamperDoorsStage, DEFAULT_DOORS } from "./CamperDoorsStage";
import { HeaterStatusSlide, isHeaterStatusVisible } from "./HeaterStatusSlide";

const BASE_SLIDES = [
  { id: "battery", title: "Battery" },
  { id: "gray-water", title: "Gray Water" },
  { id: "fresh-water", title: "Fresh Water" },
  { id: "toilet-urine", title: "Toilet" },
  { id: "boiler", title: "Boiler" },
  { id: "fridge", title: "Fridge" },
  { id: "doors", title: "Alarm" },
];
const HEATER_SLIDE = { id: "heater", title: "Heater" };
const ROTATE_MS = 4000;
const SWIPE_MIN_PX = 45;

function wrapIndex(index, length) {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

/**
 * @param {Object} props
 * @param {number|null} props.batteryLevel
 * @param {Object} props.nodes
 * @param {Object} props.wireAmps
 * @param {Object} [props.batteryFlow]
 * @param {number|null} [props.batteryVoltage]
 * @param {number|null} [props.batteryTemperature]
 * @param {Record<string, boolean>} [props.offlineByNode]
 * @param {Record<string, boolean>} [props.offlineByWire]
 * @param {Record<string, string|null>} [props.phaseByNode]
 * @param {boolean} [props.smartShuntOffline]
 * @param {boolean} props.batteryDisabled
 * @param {Function} [props.onOpenBatteryHistory]
 * @param {number|null} props.grayWaterLevel
 * @param {number|null} props.grayWaterTemperature
 * @param {boolean} props.grayWaterDisabled
 * @param {number|null} props.cleanWaterLevel
 * @param {boolean} props.cleanWaterDisabled
 * @param {number|null} props.toiletUrineLevel
 * @param {boolean} props.toiletUrineDisabled
 * @param {Object} [props.fridgeStatus]
 * @param {boolean} [props.fridgePowerOn]
 * @param {boolean} [props.fridgeDisabled]
 * @param {Object} [props.boiler]
 * @param {boolean} [props.boilerDisabled]
 * @param {Object} [props.doors] - { driver, passenger, sliding, rear }
 * @param {Object} [props.autotermStatus]
 * @param {Object} [props.climate]
 * @param {Object} [props.dampers]
 * @param {(title: string) => void} [props.onActiveSlideChange]
 * @param {boolean} [props.rotationPaused] - hold the current slide (door-open flash)
 */
export function StatusModalContent({
  batteryLevel,
  nodes,
  wireAmps,
  batteryFlow,
  batteryVoltage,
  batteryTemperature,
  offlineByNode,
  offlineByWire,
  phaseByNode,
  smartShuntOffline,
  batteryDisabled = false,
  onOpenBatteryHistory,
  grayWaterLevel,
  grayWaterTemperature,
  grayWaterDisabled = false,
  cleanWaterLevel,
  cleanWaterDisabled = false,
  toiletUrineLevel,
  toiletUrineDisabled = false,
  fridgeStatus,
  fridgePowerOn = false,
  fridgeDisabled = false,
  boiler,
  boilerDisabled = false,
  doors = DEFAULT_DOORS,
  autotermStatus,
  climate,
  dampers,
  indoorTemperature = null,
  onActiveSlideChange,
  rotationPaused = false,
}) {
  const showHeater = isHeaterStatusVisible(autotermStatus, climate);
  const slides = useMemo(
    () => (showHeater ? [...BASE_SLIDES, HEATER_SLIDE] : BASE_SLIDES),
    [showHeater],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = Math.min(activeIndex, slides.length - 1);
  const pointerStartRef = useRef(null);
  const suppressClickUntilRef = useRef(0);

  useEffect(() => {
    if (activeIndex !== safeIndex) {
      setActiveIndex(safeIndex);
    }
  }, [activeIndex, safeIndex]);

  // Auto-advance; restarts whenever the active slide or slide count changes.
  // Paused while a door-open flash covers the panel, so the same slide is still there after.
  useEffect(() => {
    if (rotationPaused) return undefined;
    const length = slides.length;
    const timerId = window.setTimeout(() => {
      setActiveIndex((index) => wrapIndex(index + 1, length));
    }, ROTATE_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [activeIndex, slides.length, rotationPaused]);

  useEffect(() => {
    onActiveSlideChange?.(slides[safeIndex]?.title);
  }, [safeIndex, slides, onActiveSlideChange]);

  const goRelative = useCallback((delta) => {
    setActiveIndex((index) => wrapIndex(index + delta, slides.length));
  }, [slides.length]);

  const handlePointerDown = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
    };
  };

  const handlePointerUp = (event) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || start.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy)) {
      return;
    }
    suppressClickUntilRef.current = Date.now() + 450;
    // Swipe left → next; swipe right → previous
    goRelative(dx < 0 ? 1 : -1);
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const handleClickCapture = (event) => {
    if (Date.now() < suppressClickUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const renderSlide = (id) => {
    switch (id) {
      case "battery":
        return (
          <BatteryModalContent
            variant="status"
            batteryLevel={batteryLevel}
            nodes={nodes}
            wireAmps={wireAmps}
            batteryFlow={batteryFlow}
            batteryVoltage={batteryVoltage}
            batteryTemperature={batteryTemperature}
            offlineByNode={offlineByNode}
            offlineByWire={offlineByWire}
            phaseByNode={phaseByNode}
            smartShuntOffline={smartShuntOffline}
            disabled={batteryDisabled}
            onOpenHistory={onOpenBatteryHistory}
          />
        );
      case "gray-water":
        return (
          <GrayWaterModalContent
            level={grayWaterLevel}
            temperature={grayWaterTemperature}
            disabled={grayWaterDisabled}
          />
        );
      case "fresh-water":
        return (
          <FreshWaterModalContent
            level={cleanWaterLevel}
            disabled={cleanWaterDisabled}
          />
        );
      case "toilet-urine":
        return (
          <ToiletUrineModalContent
            level={toiletUrineLevel}
            disabled={toiletUrineDisabled}
          />
        );
      case "boiler":
        return (
          <BoilerModalContent
            boiler={boiler}
            enabled={boiler?.mode === "maintain"}
            disabled={boilerDisabled}
            readOnly
          />
        );
      case "fridge":
        return (
          <FridgeModalContent
            status={fridgeStatus}
            powerOn={fridgePowerOn}
            disabled={fridgeDisabled}
            readOnly
          />
        );
      case "doors":
        return (
          <div className="status-modal__doors">
            <CamperDoorsStage
              doors={doors}
              stageClassName="status-modal__doors-stage"
              vanLayerClassName="status-modal__doors-van-layer"
            />
          </div>
        );
      case "heater":
        return (
          <HeaterStatusSlide
            status={autotermStatus}
            climate={climate}
            dampers={dampers}
            indoorTemperature={indoorTemperature}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="status-modal">
      <div
        className="status-modal__viewport"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClickCapture={handleClickCapture}
      >
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className={`status-modal__pane${
              index === safeIndex ? " status-modal__pane--active" : ""
            }`}
            aria-hidden={index !== safeIndex}
          >
            {renderSlide(slide.id)}
          </div>
        ))}
      </div>
      <div className="status-modal__dots" role="tablist" aria-label="Status slides">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            className={`status-modal__dot${
              index === safeIndex ? " status-modal__dot--active" : ""
            }`}
            role="tab"
            aria-selected={index === safeIndex}
            aria-label={`Slide ${index + 1} of ${slides.length}`}
            onClick={() => setActiveIndex(index)}
          />
        ))}
      </div>
    </div>
  );
}
