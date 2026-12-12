/**
 * App Component
 * Main application component
 * Uses custom hooks and components for separation of concerns
 */

import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { useSocket } from "./hooks/useSocket";
import { useTabletLandscape } from "./hooks/useTabletLandscape";
import { usePortrait } from "./hooks/usePortrait";
import { useModuleStatus } from "./hooks/useModuleStatus";
import { useSensorData } from "./hooks/useSensorData";
import { useBatterySystem } from "./hooks/useBatterySystem";
import { useLEDController } from "./hooks/useLEDController";
import { useFloorHeating } from "./hooks/useFloorHeating";
import { useDamperController } from "./hooks/useDamperController";
import { useAutotermController } from "./hooks/useAutotermController";
import { useTableController } from "./hooks/useTableController";
import { useLeveling } from "./hooks/useLeveling";
import { useApplianceController } from "./hooks/useApplianceController";
import { useBoiler } from "./hooks/useBoiler";
import { useFridge } from "./hooks/useFridge";
import { StatusIcons } from "./components/StatusIcons";
import { isModuleStatusIconsEnabled } from "./utils/moduleGating";
import { SensorCard } from "./components/SensorCard";
import { GrayWaterTank } from "./components/GrayWaterTank";
import { FreshWaterTank } from "./components/FreshWaterTank";
import { ToiletUrineTank } from "./components/ToiletUrineTank";
import { BatteryCard } from "./components/BatteryCard";
import { LogsCard } from "./components/LogsCard";
import { LogsModalContent } from "./components/LogsModalContent";
import { EventsModalContent } from "./components/EventsModalContent";
import { LEDCard } from "./components/LEDCard";
import { FloorHeatingCard } from "./components/FloorHeatingCard";
import { TableCard } from "./components/TableCard";
import { LEDGroupCard } from "./components/LEDGroupCard";
import { FloorHeatingGroupCard } from "./components/FloorHeatingGroupCard";
import { AutotermCard } from "./components/AutotermCard";
import { AutotermModalContent } from "./components/AutotermModalContent";
import { BoilerModalContent } from "./components/BoilerModalContent";
import { TableGroupCard } from "./components/TableGroupCard";
import { LevelingGroupCard } from "./components/LevelingGroupCard";
import { LevelingGauge } from "./components/LevelingGauge";
import { ECGIndicator } from "./components/ECGIndicator";
import { ClockDateCard, ClockCalendarLines } from "./components/ClockDateCard";
import { SettingsCard } from "./components/SettingsCard";
import { StatusCard } from "./components/StatusCard";
import { AlarmCard } from "./components/AlarmCard";
import { AlarmModalContent } from "./components/AlarmModalContent";
import { PerimeterCard } from "./components/PerimeterCard";
import { PerimeterModalContent } from "./components/PerimeterModalContent";
import { FridgeModalContent } from "./components/FridgeModalContent";
import { StatusModalContent } from "./components/StatusModalContent";
import { CamperDoorsStage } from "./components/CamperDoorsStage";
import { ScenesGroupCard } from "./components/ScenesGroupCard";
import { ScenesModalContent } from "./components/ScenesModalContent";
import { AllOffConfirmModal } from "./components/AllOffConfirmModal";
import {
  DEFAULT_ALL_OFF_OPTIONS,
  buildAllOffScenePayload,
} from "./components/AllOffScenePanel";
import {
  applyScene,
  applyNormalScene,
  applyDriveScene,
  applyFilmScene,
  applyCookingScene,
  applySleepScene,
  applyAllOffScene,
  applyLightingMasterOn,
  isSceneDisabled as isSceneDisabledForModules,
} from "./utils/applyScene";
import {
  APPLIANCE_INDEX,
  getApplianceToggleCommands,
  hasBoilerAcSupply,
  isBoilerControlEnabled,
  isBoilerOn,
  shouldAutoOffBoiler,
} from "./constants/appliances";
import { CardModal } from "./components/CardModal";
import { EmbeddedModalPanel } from "./components/EmbeddedModalPanel";
import { GrayWaterModalContent } from "./components/GrayWaterModalContent";
import { FreshWaterModalContent } from "./components/FreshWaterModalContent";
import { ToiletUrineModalContent } from "./components/ToiletUrineModalContent";
import { getTotalSolarPower } from "./utils/batteryWireAmps";
import { BatteryModalContent } from "./components/BatteryModalContent";
import { BatterySocHistoryModalContent } from "./components/BatterySocHistoryModalContent";
import {
  LEDStripModalContent,
  getApplianceModalIcon,
} from "./components/LEDStripModalContent";
import { CustomDropdown } from "./components/CustomDropdown";
import { applyTheme, THEME_DAY_KEY, THEME_NIGHT_KEY } from "./themes";
import vanHeroNight from "./assets/van-hero-night.png";
import vanHeroDay from "./assets/van-hero-day.png";
import {
  getLightingGroupAggregate,
  getLightingMasterOffPlan,
} from "./utils/lightingGroupAggregate";
import {
  getRadiantGroupAggregate,
  getRadiantMasterOffPlan,
} from "./utils/radiantGroupAggregate";
import { APPEARANCE_MODE_OPTIONS } from "./constants/appearanceModeLabels";
import {
  DISPLAY_AUTO_OFF_OPTIONS,
  loadDisplayAutoOffSetting,
  saveDisplayAutoOffSetting,
} from "./constants/displaySettings";
import { defaultEventFilter } from "./constants/eventFilters";
import { useDisplayBacklight } from "./hooks/useDisplayBacklight";
import { useDisplayWakeOnLight } from "./hooks/useDisplayWakeOnLight";
import { useDisplayWakeOnPerimeterMotion } from "./hooks/useDisplayWakeOnPerimeterMotion";
import { useDisplayWakeOnAlarm } from "./hooks/useDisplayWakeOnAlarm";
import { useDisplaySleepWhenAlarmArmed } from "./hooks/useDisplaySleepWhenAlarmArmed";
import { useSystemWarnings } from "./hooks/useSystemWarnings";
import { useSecurityController } from "./hooks/useSecurityController";
import { DisplayWakeOverlay } from "./components/DisplayWakeOverlay";
import { NotificationMuteButton } from "./components/NotificationMuteButton";
import { SoundsModalContent } from "./components/SoundsModalContent";
import { WelcomeModalContent } from "./components/WelcomeModalContent";
import { WelcomeOverlay } from "./components/WelcomeOverlay";
import {
  loadSoundSettings,
  normalizeVolume,
  saveSoundSettings,
} from "./constants/soundSettings";
import {
  ensureWelcomeLastTouch,
  loadWelcomeSettings,
  markWelcomeTouch,
  saveWelcomeSettings,
  takeWelcomeIfDue,
  welcomeImage,
} from "./constants/welcomeSettings";
import {
  playConfiguredSound,
  playTone,
  setMasterVolume,
  unlockWarningAudio,
} from "./utils/playWarningSound";
import { SystemWarningPanel } from "./components/SystemWarningPanel";
import { HelpDocScreen } from "./components/HelpDocs";
import { FusePanelScreen } from "./components/FusePanelScreen";
import { HELP_DOCS } from "./content/helpDocs";
import "./App.css";

const DEFAULT_TABLET_PANEL_MODAL = {
  cardType: "status",
  cardName: "Status",
  cardData: null,
};
const DEFAULT_LIGHTING_DETAIL = { type: "strip", index: 1, name: "Main" };
const DOOR_IDS = ["driver", "passenger", "sliding", "rear"];
const DOOR_OPEN_FLASH_MS = 5000;

/** Main strip only — drives Automatic appearance and clears manual override on state change */
const APPEARANCE_MAIN_STRIP_INDEX = 1;

function App() {
  const isTabletLandscape = useTabletLandscape();
  const isPortrait = usePortrait();

  // Socket connection
  const { socket, connected } = useSocket();

  // Date state - update less frequently for better performance
  const [date, setDate] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setDate(new Date());
    }, 60000); // Update every minute instead of every second (date doesn't change that often)
    return () => clearInterval(timer);
  }, []);

  // Format date - memoized to prevent recalculation on every render
  const { day, month, dateString, dayName } = useMemo(() => {
    const day = date.getDate();
    const monthNames = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];
    const month = monthNames[date.getMonth()];
    const dateString = `${day} ${month}`;
    const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const dayName = dayNames[date.getDay()];
    return { day, month, dateString, dayName };
  }, [date]);

  // Module status tracking (from heartbeat system)
  const { isModuleOnline, moduleStatuses } = useModuleStatus(socket);

  // Sensor data (clears when module goes offline)
  const {
    indoorTemperature,
    indoorHumidity,
    outdoorTemperature,
    grayWaterLevel,
    grayWaterTemperature,
    toiletUrineLevel,
    cleanWaterLevel,
  } = useSensorData(socket, moduleStatuses);

  const {
    nodes: batterySystemNodes,
    wireAmps: batteryWireAmps,
    batteryLevel,
    batteryFlow: batterySystemFlow,
    batteryVoltage,
    batteryTemperature,
    offlineByNode: batteryOfflineByNode,
    offlineByWire: batteryOfflineByWire,
    phaseByNode: batteryPhaseByNode,
    smartShuntOffline,
    hasVictronSnapshot,
  } = useBatterySystem(socket, moduleStatuses);

  // Check if module-1 is online (provides temperature and humidity)
  const isModule1Online = isModuleOnline("module-1");

  // Check if module-2 is online (provides LED controls)
  const isModule2Online = isModuleOnline("module-2");

  // Check if module-3 is online (provides floor heating controls)
  const isModule3Online = isModuleOnline("module-3");

  // Check if module-4 is online (base module - ready for extension)
  const isModule4Online = isModuleOnline("module-4");

  // Check if module-5 is online (appliance controller)
  const isModule5Online = isModuleOnline("module-5");

  // Check if module-6 is online (Victron BLE energy monitor)
  const isModule6Online = isModuleOnline("module-6");
  const solarWatts = isModule6Online
    ? getTotalSolarPower(batteryWireAmps || {})
    : null;

  // Shore 230 V: live AC charger BLE (module-6). Wait for first snapshot before treating as absent.
  const isAcChargerLive =
    isModule6Online &&
    hasVictronSnapshot &&
    batteryOfflineByNode.charger230v === false;

  // Check if module-7 is online (fresh water level)
  const isModule7Online = isModuleOnline("module-7");

  // Check if module-8 is online (security alarm)
  const isModule8Online = isModuleOnline("module-8");

  // LED controller
  const { ledStrips, relays, sendLEDCommand } = useLEDController(socket);

  const { anyActive: lightingGroupActive } = useMemo(
    () => getLightingGroupAggregate(ledStrips, relays),
    [ledStrips, relays],
  );

  // Appliance controller
  const { appliances, sendApplianceCommand } = useApplianceController(socket);
  const boiler = useBoiler(socket);
  const { status: fridgeStatus, sendFridgeCommand } = useFridge(socket);

  const {
    zone1Armed,
    zone1Phase,
    zone1CatMode,
    zone1ExitStartedAt,
    zone1ForceKeypad,
    forceZone1Keypad,
    armZone1,
    disarmZone1,
    zone2Armed,
    perimeterLastMotion,
    doors,
    doorsLive,
    setZone2Armed,
    simulatePerimeterMotion,
  } = useSecurityController(socket);

  // Floor heating controller
  const { circles, sendFloorHeatingCommand } = useFloorHeating(socket);

  const { anyActive: radiantGroupActive } = useMemo(
    () => getRadiantGroupAggregate(circles),
    [circles],
  );

  // Damper controller
  const { dampers, sendDamperCommand } = useDamperController(socket);

  // Autoterm Air 2D (module-4 by-power)
  const {
    status: autotermStatus,
    climate,
    sendAutotermCommand,
    updateClimateSettings,
  } = useAutotermController(socket);

  // Damper presets — used inside Heater modal (former Airflow)
  // Index: 0=Front, 1=Rear, 2=Bath, 3=Shoes, 4=Cockpit
  const damperPresets = [
    { name: "Comfort", angles: [45, 90, 45, 45, 0] },
    { name: "All Open", angles: [90, 90, 90, 90, 90] },
    { name: "Bath Only", angles: [0, 0, 90, 0, 0] },
    { name: "Cockpit Only", angles: [0, 0, 0, 0, 90] },
    { name: "Rear Only", angles: [0, 90, 0, 0, 0] },
  ];

  // Table controller
  const { tableState, sendTableCommand } = useTableController(socket);

  // Modal state - stack of modals (must be defined before useLeveling)
  const [modalStack, setModalStack] = useState([]);
  const [allOffConfirmOpen, setAllOffConfirmOpen] = useState(false);
  const [statusSlideTitle, setStatusSlideTitle] = useState("Battery");
  const [selectedLightingDetail, setSelectedLightingDetail] = useState(
    DEFAULT_LIGHTING_DETAIL,
  );

  // Leveling controller - check if leveling modal is open
  const isLevelingModalOpen = modalStack.some(
    (modal) => modal.cardType === "leveling",
  );
  const { pitch, roll, lastDataTimestamp } = useLeveling(
    socket,
    isLevelingModalOpen,
  );

  const GRAY_WATER_MODULE_ID = "module-1";
  const TOILET_URINE_MODULE_ID = "module-5";
  const FRESH_WATER_MODULE_ID = "module-7";

  /**
   * While Gray Water is the visible modal (top of stack), poll module-1 for fresh MQTT data.
   * Stops when: stack top changes, stack empties, socket disconnects, or unmount (cleanup clears interval).
   */
  useEffect(() => {
    const grayWaterIsVisible =
      modalStack.length > 0 &&
      modalStack[modalStack.length - 1].cardType === "gray-water";
    if (!socket || !connected || !grayWaterIsVisible) return;

    const emit = () => {
      if (!socket.connected) return;
      socket.emit("forceModuleUpdate", { moduleId: GRAY_WATER_MODULE_ID });
    };
    emit();
    const id = setInterval(emit, 5000);
    return () => clearInterval(id);
  }, [socket, connected, modalStack]);

  /** Poll module-5 while toilet urine modal is open. */
  useEffect(() => {
    const toiletUrineIsVisible =
      modalStack.length > 0 &&
      modalStack[modalStack.length - 1].cardType === "toilet-urine";
    if (!socket || !connected || !toiletUrineIsVisible) return;

    const emit = () => {
      if (!socket.connected) return;
      socket.emit("forceModuleUpdate", { moduleId: TOILET_URINE_MODULE_ID });
    };
    emit();
    const id = setInterval(emit, 5000);
    return () => clearInterval(id);
  }, [socket, connected, modalStack]);

  /** Poll module-7 while fresh water modal is open. */
  useEffect(() => {
    const freshWaterIsVisible =
      modalStack.length > 0 &&
      modalStack[modalStack.length - 1].cardType === "fresh-water";
    if (!socket || !connected || !freshWaterIsVisible) return;

    const emit = () => {
      if (!socket.connected) return;
      socket.emit("forceModuleUpdate", { moduleId: FRESH_WATER_MODULE_ID });
    };
    emit();
    const id = setInterval(emit, 5000);
    return () => clearInterval(id);
  }, [socket, connected, modalStack]);

  // Damper preset selection (Heater modal)
  const [selectedPreset, setSelectedPreset] = useState("Manual");
  const expectedPresetAngles = useRef(null);
  const isApplyingPreset = useRef(false);

  // Appearance: day / night / automatic (Settings)
  const [uiAppearanceMode, setUiAppearanceMode] = useState("night");
  const [helpDocId, setHelpDocId] = useState(null);
  const helpDoc = HELP_DOCS.find((item) => item.id === helpDocId) || null;
  const closeHelpDoc = useCallback(() => setHelpDocId(null), []);

  // Tablet display backlight auto-off (Settings, tablet landscape only)
  const [displayAutoOffOption, setDisplayAutoOffOption] = useState(
    loadDisplayAutoOffSetting,
  );

  const handleDisplayAutoOffChange = useCallback((value) => {
    setDisplayAutoOffOption(value);
    saveDisplayAutoOffSetting(value);
  }, []);

  const handleDisplayTurnOff = useCallback(() => {
    if (isTabletLandscape) {
      setModalStack([DEFAULT_TABLET_PANEL_MODAL]);
    }
  }, [isTabletLandscape]);

  const [notificationsMuted, setNotificationsMuted] = useState(false);
  const [soundSettings, setSoundSettings] = useState(loadSoundSettings);
  const soundSettingsRef = useRef(soundSettings);
  const notificationsMutedRef = useRef(notificationsMuted);
  soundSettingsRef.current = soundSettings;
  notificationsMutedRef.current = notificationsMuted;
  useEffect(() => {
    setMasterVolume(soundSettings.volume);
  }, [soundSettings.volume]);
  const playEventSoundRef = useRef((eventId) => {
    playConfiguredSound(soundSettingsRef.current, eventId, {
      muted: notificationsMutedRef.current,
    });
  });
  playEventSoundRef.current = (eventId) => {
    playConfiguredSound(soundSettingsRef.current, eventId, {
      muted: notificationsMutedRef.current,
    });
  };

  const onWarningSound = useCallback(() => {
    playConfiguredSound(soundSettingsRef.current, "warnings", { muted: false });
  }, []);

  const updateSoundSetting = useCallback((eventId, patch) => {
    setSoundSettings((prev) => {
      const next = {
        ...prev,
        [eventId]: { ...prev[eventId], ...patch },
      };
      saveSoundSettings(next);
      return next;
    });
  }, []);

  const updateSoundVolume = useCallback((volume) => {
    setSoundSettings((prev) => {
      const next = { ...prev, volume: normalizeVolume(volume) };
      saveSoundSettings(next);
      setMasterVolume(next.volume);
      return next;
    });
  }, []);

  const [welcomeSettings, setWelcomeSettings] = useState(loadWelcomeSettings);
  const welcomeSettingsRef = useRef(welcomeSettings);
  welcomeSettingsRef.current = welcomeSettings;
  const updateWelcomeSettings = useCallback((patch) => {
    setWelcomeSettings((prev) => {
      const next = { ...prev, ...patch };
      saveWelcomeSettings(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const unlock = () => unlockWarningAudio();
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (!isTabletLandscape) return undefined;
    ensureWelcomeLastTouch();
    const mark = () => markWelcomeTouch();
    window.addEventListener("pointerdown", mark);
    return () => window.removeEventListener("pointerdown", mark);
  }, [isTabletLandscape]);

  const prevDoorsRef = useRef(null);
  const doorFlashTimerRef = useRef(null);
  const doorFlashRef = useRef(null);
  const registerDisplayActivityRef = useRef(() => {});
  const turnDisplayOnRef = useRef(() => {});
  const [doorFlash, setDoorFlash] = useState(false);
  const dismissDoorFlash = useCallback(() => {
    if (doorFlashTimerRef.current) {
      window.clearTimeout(doorFlashTimerRef.current);
      doorFlashTimerRef.current = null;
    }
    setDoorFlash(false);
  }, []);
  useEffect(() => {
    return () => {
      if (doorFlashTimerRef.current) {
        window.clearTimeout(doorFlashTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    if (!doorFlash) return undefined;
    const onPointerDown = (event) => {
      const root = doorFlashRef.current;
      if (!root || root.contains(event.target)) return;
      dismissDoorFlash();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [doorFlash, dismissDoorFlash]);
  useEffect(() => {
    if (!doorsLive) return;
    const prev = prevDoorsRef.current;
    prevDoorsRef.current = doors;
    if (!prev) return;
    const opened = DOOR_IDS.some((id) => doors[id] && !prev[id]);
    if (!opened) return;
    const slidingOpened = doors.sliding && !prev.sliding;
    const showWelcome =
      slidingOpened &&
      isTabletLandscape &&
      takeWelcomeIfDue(welcomeSettingsRef.current);
    if (showWelcome) {
      const settings = welcomeSettingsRef.current;
      turnDisplayOnRef.current();
      setWelcomeOpen(true);
      if (settings.soundEnabled && !notificationsMutedRef.current) {
        playTone(settings.tone);
      } else {
        playEventSoundRef.current("doorOpen");
      }
    } else {
      playEventSoundRef.current("doorOpen");
    }
    registerDisplayActivityRef.current();
    if (!isTabletLandscape) return;
    setDoorFlash(true);
    if (doorFlashTimerRef.current) {
      window.clearTimeout(doorFlashTimerRef.current);
    }
    doorFlashTimerRef.current = window.setTimeout(() => {
      doorFlashTimerRef.current = null;
      setDoorFlash(false);
    }, DOOR_OPEN_FLASH_MS);
  }, [doors, doorsLive, isTabletLandscape]);

  const [holdDisplayForWarning, setHoldDisplayForWarning] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  useEffect(() => {
    if (!isTabletLandscape) setWelcomeOpen(false);
  }, [isTabletLandscape]);

  const {
    isAsleep: isDisplayAsleep,
    isFeatureEnabled: isDisplayBacklightFeatureEnabled,
    turnOn: turnDisplayOn,
    turnOff: turnDisplayOff,
    registerActivity: registerDisplayActivity,
  } = useDisplayBacklight({
    appliances,
    sendApplianceCommand,
    isTabletLandscape,
    isModuleOnline: isModule5Online,
    displayAutoOffOption,
    onTurnOff: handleDisplayTurnOff,
    pauseAutoOff: holdDisplayForWarning || welcomeOpen,
  });
  registerDisplayActivityRef.current = registerDisplayActivity;
  turnDisplayOnRef.current = turnDisplayOn;

  const {
    activeWarning,
    acknowledgeWarning,
    unreadCount,
    clearUnread,
  } = useSystemWarnings({
    isTabletLandscape,
    isMuted: notificationsMuted,
    isDisplayAsleep,
    isDisplayFeatureEnabled: isDisplayBacklightFeatureEnabled,
    turnDisplayOn,
    turnDisplayOff,
    toiletUrineLevel,
    cleanWaterLevel,
    grayWaterLevel,
    grayWaterTemperature,
    batteryLevel,
    onWarningSound,
  });

  useEffect(() => {
    setHoldDisplayForWarning(Boolean(activeWarning));
  }, [activeWarning]);

  useDisplayWakeOnLight({
    ledStrips,
    isAsleep: isDisplayAsleep,
    isFeatureEnabled: isDisplayBacklightFeatureEnabled,
    isModuleOnline: isModule2Online,
    turnOn: turnDisplayOn,
  });

  const resolvedTheme = useMemo(() => {
    if (uiAppearanceMode === "day") return THEME_DAY_KEY;
    if (uiAppearanceMode === "night") return THEME_NIGHT_KEY;
    const mainOn = ledStrips[APPEARANCE_MAIN_STRIP_INDEX]?.state === "ON";
    return mainOn ? THEME_NIGHT_KEY : THEME_DAY_KEY;
  }, [uiAppearanceMode, ledStrips[APPEARANCE_MAIN_STRIP_INDEX]?.state]);

  useEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  const openModal = (cardType, cardName, cardData = null) => {
    setModalStack((prevStack) => [
      ...prevStack,
      { cardType, cardName, cardData },
    ]);
  };

  const closeModal = () => {
    setModalStack((prevStack) => prevStack.slice(0, -1));
  };

  const openWarningEvents = useCallback(() => {
    clearUnread();
    openModal("events", "Events", {
      initialFilter: { ...defaultEventFilter(), from: ["warnings"] },
    });
  }, [clearUnread]);

  const openChargingHistory = (nodeId) => {
    const only =
      nodeId === "dcDcBooster"
        ? "orion_output_a"
        : nodeId === "charger230v"
          ? "shore_a"
          : nodeId === "solarController1" ||
              nodeId === "solarController2" ||
              nodeId === "solarPanelGroup1" ||
              nodeId === "solarPanelGroup2"
            ? "solar_a"
            : null;
    const series = [
      { metric: "solar_a", label: "Solar", line: "solar" },
      { metric: "orion_output_a", label: "DC-DC", line: "dc" },
      { metric: "shore_a", label: "Landstrom", line: "shore" },
      { metric: "charge_a", label: "Total", line: "total" },
    ];
    openModal("soc-history", "Charging", {
      unit: "A",
      series,
      hiddenMetrics: only
        ? series.map((item) => item.metric).filter((metric) => metric !== only)
        : [],
    });
  };

  /** Main-menu cards: on tablet landscape replace the right panel; on phone push fullscreen modal. */
  const activateFromMainMenu = useCallback(
    (cardType, cardName, cardData = null) => {
      if (isTabletLandscape) {
        setModalStack([{ cardType, cardName, cardData }]);
      } else {
        setModalStack((prev) => [...prev, { cardType, cardName, cardData }]);
      }
    },
    [isTabletLandscape],
  );

  const openPerimeterModal = useCallback(() => {
    activateFromMainMenu("perimeter", "Perimeter");
  }, [activateFromMainMenu]);

  const openAlarmModal = useCallback(() => {
    activateFromMainMenu("alarm", "Alarm");
  }, [activateFromMainMenu]);

  const zone1BlocksPerimeter =
    zone1Phase === "exit_delay" ||
    zone1Phase === "entry_delay" ||
    zone1Phase === "alarm";

  useDisplayWakeOnAlarm({
    zone1Phase,
    isAsleep: isDisplayAsleep,
    isFeatureEnabled: isDisplayBacklightFeatureEnabled,
    isModuleOnline: isModule8Online,
    turnOn: turnDisplayOn,
    openAlarmModal,
  });

  useDisplaySleepWhenAlarmArmed({
    zone1Phase,
    isFeatureEnabled: isDisplayBacklightFeatureEnabled,
    isModuleOnline: isModule8Online,
    turnOff: turnDisplayOff,
  });

  useDisplayWakeOnPerimeterMotion({
    zone2Armed: zone2Armed && !zone1BlocksPerimeter,
    perimeterLastMotion,
    isAsleep: isDisplayAsleep,
    isFeatureEnabled: isDisplayBacklightFeatureEnabled,
    isModuleOnline: isModule8Online,
    turnOn: turnDisplayOn,
    openPerimeterModal,
  });

  useEffect(() => {
    if (!isTabletLandscape) return;
    setModalStack((prev) =>
      prev.length === 0 ? [DEFAULT_TABLET_PANEL_MODAL] : prev,
    );
  }, [isTabletLandscape]);

  // Get current (top) modal. SOC history is a near-fullscreen overlay,
  // including on tablet, so the side panel keeps the modal underneath.
  const currentModal =
    modalStack.length > 0 ? modalStack[modalStack.length - 1] : null;
  const historyOverlay =
    currentModal?.cardType === "soc-history" || currentModal?.cardType === "events"
      ? currentModal
      : null;
  const panelModal = historyOverlay
    ? (modalStack[modalStack.length - 2] ?? null)
    : currentModal;
  const rawPanelTitle =
    panelModal?.cardType === "status"
      ? statusSlideTitle
      : panelModal?.cardName;
  const tabletPanelTitle =
    rawPanelTitle === "Battery" &&
    batteryVoltage != null &&
    !Number.isNaN(Number(batteryVoltage)) ? (
      <>
        Battery{" "}
        <span className="modal-title__meta">
          {Number(batteryVoltage).toFixed(1)}V
        </span>
      </>
    ) : (
      rawPanelTitle
    );

  const formatModalTitle = (modal) => {
    if (
      modal?.cardType === "battery" &&
      batteryVoltage != null &&
      !Number.isNaN(Number(batteryVoltage))
    ) {
      return (
        <>
          Battery{" "}
          <span className="modal-title__meta">
            {Number(batteryVoltage).toFixed(1)}V
          </span>
        </>
      );
    }
    return modal?.cardName;
  };

  const handleStatusSlideChange = useCallback((title) => {
    setStatusSlideTitle(title);
  }, []);

  // Render modal content based on cardType
  const renderModalContent = (modal) => {
    if (!modal) return null;

    const { cardType } = modal;

    if (cardType === "lighting-group") {
      const lightingCards = [
        {
          name: "Main",
          type: "strip",
          index: 1,
          strip: ledStrips[1],
          onClick: () => handleStripToggle(1),
        },
        {
          name: "Kitchen",
          type: "strip",
          index: 0,
          strip: ledStrips[0],
          onClick: () => handleStripToggle(0),
        },
        {
          name: "Bedroom",
          type: "strip",
          index: 4,
          strip: ledStrips[4],
          onClick: () => handleStripToggle(4),
        },
        {
          name: "Bathroom",
          type: "strip",
          index: 3,
          strip: ledStrips[3],
          onClick: handleBathroomModeCycle,
        },
        {
          name: "Ambient",
          type: "relay",
          index: 0,
          strip: relays[0],
          onClick: handleRelayToggle,
        },
      ];

      const detailType = selectedLightingDetail?.type || "strip";
      const detailIndex = selectedLightingDetail?.index ?? 1;
      const detailStrip =
        detailType === "strip" ? ledStrips[detailIndex] : relays[detailIndex];

      // Render all LED cards in grid
      return (
        <>
          <div className="modal-grid">
            {lightingCards.map((card) => {
              const isLightingCardSelected =
                isTabletLandscape &&
                card.type === detailType &&
                card.index === detailIndex;

              return (
                <div
                  className={`card-wrapper${
                    isLightingCardSelected ? " card-wrapper--selected" : ""
                  }`}
                  key={`${card.type}-${card.index}`}
                >
                  <LEDCard
                    name={card.name}
                    strip={card.strip}
                    selected={isLightingCardSelected}
                    onClick={
                      isTabletLandscape
                        ? () =>
                            setSelectedLightingDetail({
                              type: card.type,
                              index: card.index,
                              name: card.name,
                            })
                        : card.onClick
                    }
                    onLongPress={
                      isTabletLandscape
                        ? undefined
                        : () =>
                            openModal("led", card.name, {
                              strip: card.strip,
                              type: card.type,
                              index: card.index,
                            })
                    }
                    type={card.type}
                    disabled={!isModule2Online}
                  />
                  <p className="card-label">{card.name}</p>
                </div>
              );
            })}
          </div>

          {isTabletLandscape && (
            <div className="tablet-light-main-detail">
              {detailType === "strip" ? (
                <LEDStripModalContent
                  variant="strip"
                  strip={detailStrip}
                  stripIndex={detailIndex}
                  onBrightness={(value) => {
                    if (!isModule2Online) return;
                    sendLEDCommand({
                      type: "strip",
                      index: detailIndex,
                      action: "brightness",
                      value,
                    });
                  }}
                  onToggle={() => {
                    if (detailIndex === 3) {
                      handleBathroomModeCycle();
                      return;
                    }
                    handleStripToggle(detailIndex);
                  }}
                  disabled={!isModule2Online}
                  sendStripApply={(payload) => {
                    if (!isModule2Online) return;
                    sendLEDCommand({
                      type: "strip",
                      index: detailIndex,
                      action: "apply",
                      payload,
                    });
                  }}
                />
              ) : (
                <LEDStripModalContent
                  variant="relay"
                  strip={detailStrip}
                  onToggle={handleRelayToggle}
                  disabled={!isModule2Online}
                  icon="bulb"
                  relayStyle="ambient"
                />
              )}
            </div>
          )}
        </>
      );
    }

    if (cardType === "floor-heating-group") {
      // Render all floor heating cards in grid
      return (
        <div className="modal-grid modal-grid--radiant">
          <div className="card-wrapper">
            <FloorHeatingCard
              name="Central 1"
              circle={circles[0]}
              onClick={() => handleCircleToggle(0)}
              onLongPress={() =>
                openModal("floor-heating", "Central 1", {
                  circle: circles[0],
                  index: 0,
                })
              }
              disabled={!isModule3Online}
            />
            <p className="card-label">Central 1</p>
          </div>
          <div className="card-wrapper">
            <FloorHeatingCard
              name="Central 2"
              circle={circles[1]}
              onClick={() => handleCircleToggle(1)}
              onLongPress={() =>
                openModal("floor-heating", "Central 2", {
                  circle: circles[1],
                  index: 1,
                })
              }
              disabled={!isModule3Online}
            />
            <p className="card-label">Central 2</p>
          </div>
          <div className="card-wrapper">
            <FloorHeatingCard
              name="Bathroom"
              circle={circles[2]}
              onClick={() => handleCircleToggle(2)}
              onLongPress={() =>
                openModal("floor-heating", "Bathroom", {
                  circle: circles[2],
                  index: 2,
                })
              }
              disabled={!isModule3Online}
            />
            <p className="card-label">Bathroom</p>
          </div>
          <div className="card-wrapper">
            <FloorHeatingCard
              name="Podium"
              circle={circles[3]}
              onClick={() => handleCircleToggle(3)}
              onLongPress={() =>
                openModal("floor-heating", "Podium", {
                  circle: circles[3],
                  index: 3,
                })
              }
              disabled={!isModule3Online}
            />
            <p className="card-label">Podium</p>
          </div>
        </div>
      );
    }

    if (cardType === "autoterm") {
      return (
        <AutotermModalContent
          status={autotermStatus}
          disabled={!isModule4Online}
          appMode={climate.mode}
          enabled={climate.enabled}
          targetTemp={climate.targetTemp}
          manualPower={climate.manualPower}
          onAppModeChange={(mode) => updateClimateSettings({ mode })}
          onTargetTempChange={(targetTemp) =>
            updateClimateSettings({ targetTemp })
          }
          onManualPowerChange={(manualPower) =>
            updateClimateSettings({ manualPower })
          }
          onStart={(power) => {
            playEventSoundRef.current("switchOn");
            sendAutotermCommand({ action: "start", power });
          }}
          onStop={() => {
            playEventSoundRef.current("switchOff");
            sendAutotermCommand({ action: "stop" });
          }}
          onSetPower={(power) =>
            sendAutotermCommand({ action: "set_power", power })
          }
          dampers={dampers}
          damperPresets={damperPresets}
          selectedPreset={selectedPreset}
          onPresetChange={(presetName) => {
            setSelectedPreset(presetName);
            const preset = damperPresets.find((p) => p.name === presetName);
            if (preset) {
              handleDamperPreset(preset);
            } else if (presetName === "Manual") {
              expectedPresetAngles.current = null;
            }
          }}
          onDamperToggle={handleDamperToggle}
          onDamperLongPress={(index, name, damper) =>
            openModal("damper", name, { damper, index })
          }
        />
      );
    }

    if (cardType === "table-group") {
      // Render all table cards in column: auto(up), hold(up), hold(down), auto(down)
      return (
        <div className="modal-grid table-modal-column">
          {/* Auto card: Auto Up */}
          <div className="card-wrapper">
            <TableCard
              name="Up"
              direction="up"
              tableState={tableState}
              onClick={() => handleTableClick("up")}
              isAuto={true}
              disabled={!isModule4Online}
            />
          </div>
          {/* Hold card: Hold Up */}
          <div className="card-wrapper">
            <TableCard
              name="Up"
              direction="up"
              tableState={tableState}
              onHoldStart={() => handleTableHoldStart("up")}
              onHoldEnd={handleTableHoldEnd}
              disabled={!isModule4Online}
            />
          </div>
          {/* Hold card: Hold Down */}
          <div className="card-wrapper">
            <TableCard
              name="Down"
              direction="down"
              tableState={tableState}
              onHoldStart={() => handleTableHoldStart("down")}
              onHoldEnd={handleTableHoldEnd}
              disabled={!isModule4Online}
            />
          </div>
          {/* Auto card: Auto Down */}
          <div className="card-wrapper">
            <TableCard
              name="Down"
              direction="down"
              tableState={tableState}
              onClick={() => handleTableClick("down")}
              isAuto={true}
              disabled={!isModule4Online}
            />
          </div>
        </div>
      );
    }

    if (cardType === "leveling") {
      // Check if angles are within acceptable ranges for each activity
      const isWithinRange = (
        pitchValue,
        rollValue,
        pitchMin,
        pitchMax,
        rollMin,
        rollMax,
      ) => {
        if (pitchValue === null || rollValue === null) return false;
        return (
          pitchValue >= pitchMin &&
          pitchValue <= pitchMax &&
          rollValue >= rollMin &&
          rollValue <= rollMax
        );
      };

      // Sleep: Pitch -2° to +2°, Roll -1° to +2°
      const isSleepOK = isWithinRange(pitch, roll, -2, 2, -1, 2);
      const sleepColor = isSleepOK
        ? "var(--color-accent-blue)"
        : "var(--color-accent-red)";

      // Cook: Both axes -1° to +1°
      const isCookOK = isWithinRange(pitch, roll, -1, 1, -1, 1);
      const cookingColor = isCookOK
        ? "var(--color-accent-blue)"
        : "var(--color-accent-red)";

      // Shower: Pitch -1° to 0°, Roll 0° to +1°
      const isShowerOK = isWithinRange(pitch, roll, -1, 0, 0, 1);
      const bathingColor = isShowerOK
        ? "var(--color-accent-blue)"
        : "var(--color-accent-red)";

      // Drain: Pitch >= 0°, Roll <= 0°
      const isDrainOK =
        pitch !== null && roll !== null && pitch >= 0 && roll <= 0;
      const drainColor = isDrainOK
        ? "var(--color-accent-blue)"
        : "var(--color-accent-red)";

      // Render leveling modal content with circular gauges
      return (
        <div className="leveling-modal-content">
          <div className="leveling-gauges-container">
            <LevelingGauge label="Pitch (X)" angle={pitch} axis="X" />
            <ECGIndicator lastDataTimestamp={lastDataTimestamp} />
            <LevelingGauge label="Roll (Y)" angle={roll} axis="Y" />
          </div>
          <div className="leveling-activities">
            <div className="leveling-activity" style={{ color: sleepColor }}>
              Sleep
            </div>
            <div className="leveling-activity" style={{ color: cookingColor }}>
              Cook
            </div>
            <div className="leveling-activity" style={{ color: bathingColor }}>
              Shower
            </div>
            <div className="leveling-activity" style={{ color: drainColor }}>
              Drain
            </div>
          </div>
        </div>
      );
    }

    if (cardType === "gray-water") {
      return (
        <GrayWaterModalContent
          level={grayWaterLevel}
          temperature={grayWaterTemperature}
          disabled={!isModule1Online}
        />
      );
    }

    if (cardType === "fresh-water") {
      return (
        <FreshWaterModalContent
          level={cleanWaterLevel}
          disabled={!isModule7Online}
        />
      );
    }

    if (cardType === "toilet-urine") {
      return (
        <ToiletUrineModalContent
          level={toiletUrineLevel}
          disabled={!isModule5Online}
        />
      );
    }

    if (cardType === "battery") {
      return (
        <BatteryModalContent
          batteryLevel={batteryLevel}
          nodes={batterySystemNodes}
          wireAmps={batteryWireAmps}
          batteryFlow={batterySystemFlow}
          batteryVoltage={batteryVoltage}
          batteryTemperature={batteryTemperature}
          offlineByNode={batteryOfflineByNode}
          offlineByWire={batteryOfflineByWire}
          phaseByNode={batteryPhaseByNode}
          smartShuntOffline={smartShuntOffline}
          disabled={!isModule6Online}
          onOpenHistory={() => openModal("soc-history", "SOC")}
          onOpenCharging={openChargingHistory}
        />
      );
    }

    if (cardType === "logs") {
      return (
        <LogsModalContent
          soc={batteryLevel}
          disabled={!isModule6Online}
          onOpenSoc={() => openModal("soc-history", "SOC")}
          onOpenCharging={openChargingHistory}
          onOpenCurrent={() =>
            openModal("soc-history", "Current", {
              metric: "current",
              unit: "A",
              signed: true,
            })
          }
          onOpenTemp={() =>
            openModal("soc-history", "Temperature", {
              unit: "°C",
              series: [
                { metric: "indoor_temp", label: "Indoor", line: "indoor" },
                { metric: "outdoor_temp", label: "Outdoor", line: "outdoor" },
                { metric: "battery_temp", label: "Battery", line: "battery" },
                { metric: "boiler_bottom", label: "Boiler", line: "boiler" },
              ],
            })
          }
          onOpenHumidity={() =>
            openModal("soc-history", "Humidity", {
              metric: "indoor_humidity",
              unit: "%",
            })
          }
          onOpenTanks={() =>
            openModal("soc-history", "Tanks", {
              unit: "%",
              series: [
                { metric: "fresh_level", label: "Fresh", line: "fresh" },
                { metric: "gray_level", label: "Gray", line: "gray" },
                { metric: "toilet_level", label: "Toilet", line: "toilet" },
              ],
            })
          }
          onOpenEvents={() => openModal("events", "Events")}
        />
      );
    }

    if (cardType === "events") {
      return (
        <EventsModalContent initialFilter={modal.cardData?.initialFilter || null} />
      );
    }

    if (cardType === "soc-history") {
      const historyMetric = modal.cardData?.metric || "soc";
      const historyUnit = modal.cardData?.unit || "%";
      const liveCurrent =
        isModule6Online && !smartShuntOffline
          ? batterySystemFlow?.netAmps ?? null
          : null;
      const liveValue =
        historyMetric === "solar_w"
          ? solarWatts
          : historyMetric === "current"
            ? liveCurrent
            : historyMetric === "indoor_humidity"
              ? indoorHumidity
              : batteryLevel;
      return (
        <BatterySocHistoryModalContent
          metric={historyMetric}
          unit={historyUnit}
          signed={modal.cardData?.signed === true}
          series={modal.cardData?.series || null}
          initialHidden={modal.cardData?.hiddenMetrics || null}
          liveValue={liveValue}
        />
      );
    }

    if (cardType === "alarm") {
      return (
        <AlarmModalContent
          disabled={!isModule8Online}
          armed={zone1Armed}
          phase={zone1Phase}
          catMode={zone1CatMode}
          exitStartedAt={zone1ExitStartedAt}
          forceKeypad={zone1ForceKeypad}
          doors={doors}
          onForceKeypad={forceZone1Keypad}
          onArmNormal={() => armZone1(false)}
          onArmCat={() => armZone1(true)}
          onDisarm={disarmZone1}
        />
      );
    }

    if (cardType === "perimeter") {
      return (
        <PerimeterModalContent
          disabled={!isModule8Online}
          armed={zone2Armed}
          perimeterLastMotion={perimeterLastMotion}
          onToggleArm={setZone2Armed}
          onSimulateMotion={simulatePerimeterMotion}
        />
      );
    }

    if (cardType === "sounds") {
      return (
        <SoundsModalContent
          settings={soundSettings}
          onChange={updateSoundSetting}
          onVolumeChange={updateSoundVolume}
        />
      );
    }

    if (cardType === "welcome") {
      return (
        <WelcomeModalContent
          settings={welcomeSettings}
          onChange={updateWelcomeSettings}
          onPreview={() => {
            setWelcomeOpen(true);
            if (welcomeSettings.soundEnabled && !notificationsMutedRef.current) {
              playTone(welcomeSettings.tone);
            }
          }}
        />
      );
    }

    if (cardType === "settings") {
      // Settings modal content
      return (
        <div className="settings-panel">
          <div className="settings-row">
            <label className="settings-label">Appearance mode</label>
            <CustomDropdown
              value={uiAppearanceMode}
              onChange={(mode) => setUiAppearanceMode(mode)}
              options={APPEARANCE_MODE_OPTIONS}
              disabled={false}
              className="settings-dropdown"
            />
          </div>
          {isTabletLandscape ? (
            <>
              <div className="settings-divider"></div>
              <div className="settings-row">
                <label className="settings-label">Display auto-off</label>
                <CustomDropdown
                  value={displayAutoOffOption}
                  onChange={handleDisplayAutoOffChange}
                  options={DISPLAY_AUTO_OFF_OPTIONS}
                  disabled={!isDisplayBacklightFeatureEnabled}
                  className="settings-dropdown"
                />
              </div>
            </>
          ) : null}
          <div className="settings-divider"></div>
          <button
            type="button"
            className="settings-row settings-sounds-entry"
            onClick={() => openModal("sounds", "Sounds")}
          >
            <span className="settings-label">Sounds</span>
            <span className="settings-sounds-entry__hint">Open</span>
          </button>
          <div className="settings-divider"></div>
          <button
            type="button"
            className="settings-row settings-sounds-entry"
            onClick={() => openModal("welcome", "Welcome")}
          >
            <span className="settings-label">Welcome</span>
            <span className="settings-sounds-entry__hint">Open</span>
          </button>
          <div className="settings-divider"></div>
          <div className="settings-row">
            <label className="settings-label">Help</label>
            <CustomDropdown
              value=""
              onChange={setHelpDocId}
              options={[
                { value: "schematics", label: "Schematics" },
                ...HELP_DOCS.map((item) => ({
                  value: item.id,
                  label: item.title,
                })),
              ]}
              placeholder="Select"
              className="settings-dropdown settings-dropdown--help"
            />
          </div>
        </div>
      );
    }

    if (cardType === "status") {
      return (
        <StatusModalContent
          batteryLevel={batteryLevel}
          nodes={batterySystemNodes}
          wireAmps={batteryWireAmps}
          batteryFlow={batterySystemFlow}
          batteryVoltage={batteryVoltage}
          batteryTemperature={batteryTemperature}
          offlineByNode={batteryOfflineByNode}
          offlineByWire={batteryOfflineByWire}
          phaseByNode={batteryPhaseByNode}
          smartShuntOffline={smartShuntOffline}
          batteryDisabled={!isModule6Online}
          onOpenBatteryHistory={() => openModal("soc-history", "SOC")}
          grayWaterLevel={grayWaterLevel}
          grayWaterTemperature={grayWaterTemperature}
          grayWaterDisabled={!isModule1Online}
          cleanWaterLevel={cleanWaterLevel}
          cleanWaterDisabled={!isModule7Online}
          toiletUrineLevel={toiletUrineLevel}
          toiletUrineDisabled={!isModule5Online}
          fridgeStatus={fridgeStatus}
          fridgePowerOn={
            appliances[APPLIANCE_INDEX.fridge]?.state === "ON"
          }
          fridgeDisabled={!isModule6Online}
          boiler={boiler}
          boilerDisabled={!isModule5Online}
          doors={doors}
          autotermStatus={autotermStatus}
          climate={climate}
          dampers={dampers}
          onActiveSlideChange={handleStatusSlideChange}
          rotationPaused={doorFlash}
        />
      );
    }

    if (cardType === "scenes-group") {
      return (
        <ScenesModalContent
          onSceneSelect={handleSceneSelect}
          onApplyNormal={handleApplyNormal}
          onApplyDrive={handleApplyDrive}
          onApplyFilm={handleApplyFilm}
          onApplySleep={handleApplySleep}
          onApplyCooking={handleApplyCooking}
          onApplyAllOff={handleApplyAllOff}
          isSceneDisabled={isSceneDisabled}
        />
      );
    }

    if (cardType === "fridge-ble") {
      const fridgeRelay = appliances[APPLIANCE_INDEX.fridge];
      return (
        <FridgeModalContent
          status={fridgeStatus}
          powerOn={fridgeRelay?.state === "ON"}
          powerDisabled={!isModule5Online}
          onPowerToggle={() => handleApplianceToggle(APPLIANCE_INDEX.fridge)}
          disabled={!isModule6Online}
          onMode={(action) => {
            if (!isModule6Online) return;
            sendFridgeCommand({ type: "mode", action });
          }}
          onZoneSet={(zone, temp) => {
            if (!isModule6Online) return;
            sendFridgeCommand({
              type: "zone",
              index: zone,
              action: "set",
              temp,
            });
          }}
        />
      );
    }

    if (cardType === "boiler") {
      const boilerMode = boiler.mode === "maintain" || boiler.mode === "once" ? boiler.mode : "off";
      const acSupply = hasBoilerAcSupply(appliances, isAcChargerLive);
      return (
        <BoilerModalContent
          boiler={boiler}
          enabled={boilerMode === "maintain"}
          disabled={!isModule5Online}
          stepsDisabled={boilerMode !== "maintain"}
          acSupply={acSupply}
          powerDisabled={
            !isBoilerControlEnabled(
              appliances,
              isModule5Online,
              isAcChargerLive
            )
          }
          onPower={() => {
            if (!isModule5Online) return;
            if (boilerMode === "maintain") {
              playEventSoundRef.current("switchOff");
              sendApplianceCommand({
                type: "relay",
                index: APPLIANCE_INDEX.boiler,
                action: "off",
              });
              return;
            }
            if (boilerMode !== "once" && !acSupply) return;
            playEventSoundRef.current("switchOn");
            sendApplianceCommand({
              type: "relay",
              index: APPLIANCE_INDEX.boiler,
              action: "on",
            });
          }}
          onOnce={(value) => {
            if (!isModule5Online) return;
            if (boilerMode === "once" && boiler.once === value) {
              playEventSoundRef.current("switchOff");
              sendApplianceCommand({
                type: "relay",
                index: APPLIANCE_INDEX.boiler,
                action: "off",
              });
              return;
            }
            if (!acSupply) return;
            if (boiler.bottom !== null && boiler.bottom >= value) return;
            playEventSoundRef.current("switchOn");
            sendApplianceCommand({
              type: "boiler",
              action: "once",
              value,
            });
          }}
          onSetpoint={(value) => {
            if (!isModule5Online) return;
            sendApplianceCommand({
              type: "boiler",
              action: "setpoint",
              value,
            });
          }}
        />
      );
    }

    if (cardType === "led" && modal.cardData) {
      const data = modal.cardData;
      if (data.type === "strip") {
        const idx = data.index;
        const onToggle =
          idx === 3 ? handleBathroomModeCycle : () => handleStripToggle(idx);
        return (
          <LEDStripModalContent
            variant="strip"
            strip={ledStrips[idx]}
            stripIndex={idx}
            onBrightness={(value) => {
              if (!isModule2Online) return;
              sendLEDCommand({
                type: "strip",
                index: idx,
                action: "brightness",
                value,
              });
            }}
            onToggle={onToggle}
            disabled={!isModule2Online}
            sendStripApply={(payload) => {
              if (!isModule2Online) return;
              sendLEDCommand({
                type: "strip",
                index: idx,
                action: "apply",
                payload,
              });
            }}
          />
        );
      }
      if (data.type === "relay") {
        if (modal.cardName === "Ambient") {
          return (
            <LEDStripModalContent
              variant="relay"
              strip={relays[0]}
              onToggle={handleRelayToggle}
              disabled={!isModule2Online}
              icon="bulb"
              relayStyle="ambient"
            />
          );
        }
        return (
          <LEDStripModalContent
            variant="relay"
            strip={appliances[data.index]}
            onToggle={() => handleApplianceToggle(data.index)}
            disabled={
              !isModule5Online ||
              (data.index === APPLIANCE_INDEX.boiler &&
                !isBoilerControlEnabled(
                  appliances,
                  isModule5Online,
                  isAcChargerLive
                ))
            }
            icon={getApplianceModalIcon(modal.cardName)}
          />
        );
      }
    }

    // floor-heating, damper — empty for now
    return null;
  };

  // LED command handlers
  const handleStripToggle = (index) => {
    // Don't send command if module is offline
    if (!isModule2Online) {
      return;
    }

    const turningOff = ledStrips[index]?.state === "ON";
    sendLEDCommand({
      type: "strip",
      index: index,
      action: turningOff ? "off" : "on",
    });
    playEventSoundRef.current(turningOff ? "switchOff" : "switchOn");
  };

  const handleBathroomModeCycle = () => {
    // Don't send command if module is offline
    if (!isModule2Online) {
      return;
    }

    const currentMode = ledStrips[3]?.mode || "OFF";
    let nextMode;
    // Cycle: OFF -> AUTO -> ON -> OFF (MQTT uses lowercase; UI state stays uppercase)
    if (currentMode === "OFF") {
      nextMode = "auto";
      playEventSoundRef.current("switchOn");
    } else if (currentMode === "AUTO") {
      nextMode = "on";
    } else {
      nextMode = "off";
      playEventSoundRef.current("switchOff");
    }

    sendLEDCommand({
      type: "strip",
      index: 3,
      action: "mode",
      value: nextMode,
    });
  };

  const handleRelayToggle = () => {
    // Don't send command if module is offline
    if (!isModule2Online) {
      return;
    }

    const turningOff = relays[0]?.state === "ON";
    sendLEDCommand({
      type: "relay",
      action: "toggle",
    });
    playEventSoundRef.current(turningOff ? "switchOff" : "switchOn");
  };

  /** Long-press Light group: all off when lit; all on @ 50% neutral when everything is off. */
  const handleLightingGroupLongPress = () => {
    if (!isModule2Online) return;

    if (lightingGroupActive) {
      const { stripIndices, toggleAmbient } = getLightingMasterOffPlan(
        ledStrips,
        relays,
      );
      if (stripIndices.length === 0 && !toggleAmbient) return;
      playEventSoundRef.current("switchOff");
      for (const index of stripIndices) {
        sendLEDCommand({ type: "strip", index, action: "off" });
      }
      if (toggleAmbient) {
        sendLEDCommand({ type: "relay", action: "toggle" });
      }
      return;
    }

    playEventSoundRef.current("switchOn");
    applyLightingMasterOn({ sendLEDCommand });
  };

  // Appliance command handlers
  const handleApplianceToggle = (index) => {
    if (!isModule5Online) {
      return;
    }

    const commands = getApplianceToggleCommands(
      appliances,
      index,
      isAcChargerLive
    );
    if (commands.length === 0) return;

    const turningOff = commands.some((command) => {
      if (command.action === "off") return true;
      if (command.action === "on") return false;
      return appliances[command.index]?.state === "ON";
    });
    playEventSoundRef.current(turningOff ? "switchOff" : "switchOn");
    for (const command of commands) {
      sendApplianceCommand(command);
    }
  };

  // Boiler OFF when both inverter and shore AC are gone (wait for Victron snapshot if module-6 online)
  const boilerAutoOffSentRef = useRef(false);
  useEffect(() => {
    if (!isModule5Online) return;
    if (isModule6Online && !hasVictronSnapshot) return;

    const shouldOff = shouldAutoOffBoiler(appliances, isAcChargerLive);
    if (!shouldOff) {
      boilerAutoOffSentRef.current = false;
      return;
    }
    if (boilerAutoOffSentRef.current) return;
    boilerAutoOffSentRef.current = true;

    sendApplianceCommand({
      type: "relay",
      index: APPLIANCE_INDEX.boiler,
      action: "off",
      origin: "auto",
    });
  }, [
    appliances,
    isAcChargerLive,
    isModule5Online,
    isModule6Online,
    hasVictronSnapshot,
    sendApplianceCommand,
  ]);

  const handleSceneSelect = useCallback(
    (sceneId) => {
      playEventSoundRef.current("switchOn");
      applyScene(sceneId, {
        sendLEDCommand,
        sendApplianceCommand,
        appliances,
        isAcChargerLive,
      });
    },
    [sendLEDCommand, sendApplianceCommand, appliances, isAcChargerLive],
  );

  const driveSceneContextRef = useRef({
    sendLEDCommand,
    sendApplianceCommand,
    sendFloorHeatingCommand,
    ledStrips,
    relays,
    appliances,
    circles,
    isAcChargerLive,
  });
  driveSceneContextRef.current = {
    sendLEDCommand,
    sendApplianceCommand,
    sendFloorHeatingCommand,
    ledStrips,
    relays,
    appliances,
    circles,
    isAcChargerLive,
  };

  const beginScene = (label, holdMs) => {
    socket?.emit("sceneApply", { label, holdMs });
  };

  const handleApplyDrive = useCallback((options) => {
    beginScene("Drive");
    playEventSoundRef.current("switchOn");
    applyDriveScene(driveSceneContextRef.current, options);
  }, [socket]);

  const handleApplyNormal = useCallback((options) => {
    beginScene("Normal");
    playEventSoundRef.current("switchOn");
    applyNormalScene(driveSceneContextRef.current, options);
  }, [socket]);

  const handleApplyFilm = useCallback((options) => {
    beginScene("Cinema");
    playEventSoundRef.current("switchOn");
    applyFilmScene(driveSceneContextRef.current, options);
  }, [socket]);

  const sleepSceneCleanupRef = useRef(null);
  const turnDisplayOffRef = useRef(turnDisplayOff);
  turnDisplayOffRef.current = turnDisplayOff;

  const handleApplySleep = useCallback((options) => {
    const delaySec = Number(options?.offDelaySeconds) || 120;
    beginScene("Sleep", delaySec * 1000 + 5000);
    playEventSoundRef.current("switchOn");
    if (sleepSceneCleanupRef.current) {
      sleepSceneCleanupRef.current();
      sleepSceneCleanupRef.current = null;
    }
    sleepSceneCleanupRef.current = applySleepScene(
      {
        ...driveSceneContextRef.current,
        onBedroomOff: () => {
          turnDisplayOffRef.current();
        },
      },
      options,
    );
  }, [socket]);

  const handleApplyCooking = useCallback((options) => {
    beginScene("Cooking");
    playEventSoundRef.current("switchOn");
    applyCookingScene(driveSceneContextRef.current, options);
  }, [socket]);

  const handleApplyAllOff = useCallback((options) => {
    beginScene("All Off");
    playEventSoundRef.current("switchOn");
    applyAllOffScene(driveSceneContextRef.current, options);
  }, [socket]);

  useEffect(
    () => () => {
      if (sleepSceneCleanupRef.current) {
        sleepSceneCleanupRef.current();
      }
    },
    [],
  );

  const isSceneDisabled = useCallback(
    (sceneId) => isSceneDisabledForModules(sceneId, isModuleOnline),
    [isModuleOnline],
  );

  const handleScenesLongPress = useCallback(() => {
    if (!isSceneDisabled("all-off")) {
      setAllOffConfirmOpen(true);
    }
  }, [isSceneDisabled]);

  const handleConfirmQuickAllOff = useCallback(() => {
    handleApplyAllOff(buildAllOffScenePayload(DEFAULT_ALL_OFF_OPTIONS));
  }, [handleApplyAllOff]);

  // Floor heating command handlers
  const handleCircleToggle = (index) => {
    // Don't send command if module is offline
    if (!isModule3Online) {
      console.warn("⚠️ Cannot toggle circle - module-3 is offline");
      return;
    }

    // Get current mode from state
    const currentMode = circles[index]?.mode || "OFF";
    console.log(`🔥 Toggling circle ${index}, current mode: ${currentMode}`);

    // Determine action based on current mode
    // OFF -> on (enable TEMP_CONTROL)
    // TEMP_CONTROL -> off (disable)
    const action = currentMode === "OFF" ? "on" : "off";
    console.log(`🔥 Sending action: ${action}`);
    playEventSoundRef.current(action === "off" ? "switchOff" : "switchOn");

    // Send command - state will update when module publishes status
    sendFloorHeatingCommand({
      type: "circle",
      index: index,
      action: action,
    });
  };

  /** Long-press Radiant: circle/{i}/off for each zone not already OFF (same as per-card off). */
  const handleRadiantGroupLongPress = () => {
    if (!isModule3Online) return;
    const { indicesToOff } = getRadiantMasterOffPlan(circles);
    if (indicesToOff.length === 0) return;
    playEventSoundRef.current("switchOff");
    for (const index of indicesToOff) {
      sendFloorHeatingCommand({ type: "circle", index, action: "off" });
    }
  };

  // Damper command handlers with debouncing
  const lastCommandTime = useRef({});
  const DEBOUNCE_DELAY = 300; // ms - prevent multiple rapid clicks

  const handleDamperToggle = (index) => {
    // Don't send command if module is offline
    if (!isModule4Online) {
      console.warn("⚠️ Cannot toggle damper - module-4 is offline");
      return;
    }

    // Debounce: prevent multiple rapid clicks
    const now = Date.now();
    const lastTime = lastCommandTime.current[index] || 0;
    if (now - lastTime < DEBOUNCE_DELAY) {
      console.log(
        `⏱️ Debouncing damper ${index} command (${now - lastTime}ms since last)`,
      );
      return;
    }
    lastCommandTime.current[index] = now;

    // Get current angle
    const currentAngle = dampers[index]?.angle ?? 90; // Default to 90° if undefined

    // Cycle through positions: 90° → 45° → 0° → 90°
    let nextAngle;
    if (currentAngle === 90) {
      nextAngle = 45;
    } else if (currentAngle === 45) {
      nextAngle = 0;
    } else {
      nextAngle = 90;
    }

    // Don't send command if already at target angle (shouldn't happen, but safety check)
    if (currentAngle === nextAngle) {
      console.log(
        `⏭️ Damper ${index} already at ${nextAngle}°, skipping command`,
      );
      return;
    }

    console.log(
      `🌬️ Toggling damper ${index}: ${currentAngle}° → ${nextAngle}°`,
    );

    // If a preset is selected, switch to Manual when manually changing a damper
    if (selectedPreset !== "Manual") {
      setSelectedPreset("Manual");
      expectedPresetAngles.current = null;
    }

    // Send command
    sendDamperCommand({
      type: "damper",
      index: index,
      action: "set_angle",
      angle: nextAngle,
    });
  };

  // Damper preset handler (Heater modal)
  const handleDamperPreset = (preset) => {
    if (!isModule4Online) {
      console.warn("⚠️ Cannot apply preset - module-4 is offline");
      return;
    }

    console.log(`🌬️ Applying preset: ${preset.name}`);

    expectedPresetAngles.current = preset.angles;
    isApplyingPreset.current = true;

    // Open first, then close (protection: at least one must be open)
    const commands = preset.angles.map((angle, index) => ({ index, angle }));
    commands.sort((a, b) => b.angle - a.angle);

    const COMMAND_DELAY = 200;
    commands.forEach(({ index, angle }, commandIndex) => {
      setTimeout(() => {
        sendDamperCommand({
          type: "damper",
          index: index,
          action: "set_angle",
          angle: angle,
        });
      }, commandIndex * COMMAND_DELAY);
    });

    setTimeout(() => {
      isApplyingPreset.current = false;
    }, 2000);
  };

  // Detect physical button changes — switch to Manual if preset doesn't match
  useEffect(() => {
    if (isApplyingPreset.current) {
      return;
    }
    if (selectedPreset === "Manual" || !expectedPresetAngles.current) {
      return;
    }

    const currentAngles = [0, 1, 2, 3, 4].map((i) => dampers[i]?.angle ?? 90);
    const expectedAngles = expectedPresetAngles.current;
    const anglesMatch = currentAngles.every(
      (angle, index) => angle === expectedAngles[index],
    );

    if (!anglesMatch) {
      console.log("🌬️ Physical button change detected - switching to Manual");
      setSelectedPreset("Manual");
      expectedPresetAngles.current = null;
    }
  }, [dampers, selectedPreset]);

  // Table command handlers - simplified: single click triggers auto movement
  const lastTableCommandTime = useRef(0);
  const lastTableCommandDirection = useRef(null);
  const TABLE_COMMAND_DEBOUNCE = 500; // ms - prevent duplicate commands before status update

  const handleTableClick = (direction) => {
    if (!isModule4Online) {
      console.warn(`⚠️ Cannot move table ${direction} - module-4 is offline`);
      return;
    }

    const now = Date.now();

    // CRITICAL: If auto-moving, stop immediately on any button press
    if (tableState?.autoMoving) {
      console.log("⏹️ Table: Auto movement stopped by button press");
      sendTableCommand({
        type: "table",
        action: "stop",
      });
      lastTableCommandTime.current = now;
      lastTableCommandDirection.current = null;
      return;
    }

    // Debounce: prevent duplicate commands in same direction before status update
    // This handles race condition where command is sent but status not yet received
    if (
      lastTableCommandDirection.current === direction &&
      now - lastTableCommandTime.current < TABLE_COMMAND_DEBOUNCE
    ) {
      console.log(
        `⏱️ Table: Ignoring duplicate ${direction} command (debounce)`,
      );
      return;
    }

    // Start auto movement in the specified direction
    const arrow = direction === "up" ? "⬆️" : "⬇️";
    console.log(
      `${arrow} Table: Auto moving ${direction} (duration controlled by ESP32)`,
    );
    sendTableCommand({
      type: "table",
      action: direction === "up" ? "move_up_auto" : "move_down_auto",
      // duration премахнато - ESP32 използва своята константа TABLE_AUTO_MOVE_DURATION
    });

    // Track last command
    lastTableCommandTime.current = now;
    lastTableCommandDirection.current = direction;
  };

  // Table hold/release handlers for manual control
  const handleTableHoldStart = (direction) => {
    if (!isModule4Online) {
      console.warn(`⚠️ Cannot hold table ${direction} - module-4 is offline`);
      return;
    }

    // Stop any auto movement first
    if (tableState?.autoMoving) {
      sendTableCommand({
        type: "table",
        action: "stop",
      });
    }

    // Start continuous movement
    const arrow = direction === "up" ? "⬆️" : "⬇️";
    console.log(`${arrow} Table: Holding ${direction} - continuous movement`);
    sendTableCommand({
      type: "table",
      action: direction === "up" ? "move_up" : "move_down",
    });
  };

  const handleTableHoldEnd = () => {
    if (!isModule4Online) {
      return;
    }

    // Stop movement when released
    console.log("⏹️ Table: Released - stopping movement");
    sendTableCommand({
      type: "table",
      action: "stop",
    });
  };

  const clockSlotWithCalendar = <ClockDateCard showCalendar />;
  const clockSlotTimeOnly = (
    <ClockDateCard
      showCalendar={false}
      onLongPress={
        isTabletLandscape && isDisplayBacklightFeatureEnabled
          ? turnDisplayOff
          : undefined
      }
    />
  );

  const sensorTextRow = (
    <div className="sensor-text-row">
      <div className="sensor-text-item date-text-item">
        <div className="sensor-text-content">
          <span className="sensor-label date-label">{dayName}</span>
          <span className="sensor-value date-value">{dateString}</span>
        </div>
      </div>
      <div className="sensor-text-item">
        <i className="fas fa-thermometer-half sensor-icon"></i>
        <div className="sensor-text-content">
          <span className="sensor-label">IN</span>
          <span className="sensor-value">
            {indoorTemperature !== null && indoorTemperature !== undefined
              ? `${indoorTemperature.toFixed(1)}°`
              : "--°"}
          </span>
        </div>
      </div>
      <div className="sensor-text-item">
        <i className="fas fa-tint sensor-icon"></i>
        <div className="sensor-text-content">
          <span className="sensor-label">IN</span>
          <span className="sensor-value">
            {indoorHumidity !== null && indoorHumidity !== undefined
              ? `${indoorHumidity.toFixed(0)}%`
              : "--%"}
          </span>
        </div>
      </div>
      <div className="sensor-text-item">
        <i className="fas fa-thermometer-half sensor-icon"></i>
        <div className="sensor-text-content">
          <span className="sensor-label">OUT</span>
          <span className="sensor-value">
            {outdoorTemperature !== null && outdoorTemperature !== undefined
              ? `${outdoorTemperature.toFixed(1)}°`
              : "--°"}
          </span>
        </div>
      </div>
    </div>
  );

  const heroBusImage =
    resolvedTheme === THEME_DAY_KEY ? vanHeroDay : vanHeroNight;

  const busImageBlock = (
    <div className="image-sensor-wrapper">
      <div className="image-container">
        <img
          src={heroBusImage}
          alt="Camper van"
          className="ducato-image hero-bus-inline"
        />
      </div>
    </div>
  );

  const mainColumn = (
    <>
      <div className="hero-bus-backdrop" aria-hidden="true">
        <img src={heroBusImage} alt="" className="hero-bus-backdrop__img" />
      </div>
      <div className="top-metrics-row">
        {isTabletLandscape ? (
          <>
            <div className="sensor-clock-cluster">
              {clockSlotTimeOnly}
              {sensorTextRow}
            </div>
            <div className="tablet-calendar-bus-row">
              <ClockCalendarLines />
              {busImageBlock}
            </div>
          </>
        ) : (
          <>
            {sensorTextRow}
            <div className="image-clock-container">
              {isPortrait ? clockSlotTimeOnly : clockSlotWithCalendar}
              {busImageBlock}
            </div>
          </>
        )}
      </div>

      <div className="main-content">
        <div className="main-menu-grid main-menu-grid--primary">
          <div className="card-wrapper">
            <SettingsCard
              name="Settings"
              onClick={() => activateFromMainMenu("settings", "Settings")}
              onLongPress={() => console.log("Settings card long pressed")}
            />
            <p className="card-label">Settings</p>
          </div>

          <div className="card-wrapper">
            <LEDGroupCard
              name="Light"
              onClick={() => {
                setSelectedLightingDetail(DEFAULT_LIGHTING_DETAIL);
                activateFromMainMenu("lighting-group", "Light");
              }}
              onLongPress={handleLightingGroupLongPress}
              disabled={!isModule2Online}
              anyActive={lightingGroupActive}
            />
            <p className="card-label">Light</p>
          </div>

          <div className="card-wrapper">
            <FloorHeatingGroupCard
              name="Radiant"
              onClick={() =>
                activateFromMainMenu("floor-heating-group", "Radiant")
              }
              onLongPress={handleRadiantGroupLongPress}
              disabled={!isModule3Online}
              anyActive={radiantGroupActive}
            />
            <p className="card-label">Radiant</p>
          </div>

          <div className="card-wrapper">
            <AutotermCard
              name="Heater"
              status={autotermStatus}
              standby={
                climate.enabled &&
                (climate.mode === "eco" || climate.mode === "comfort")
              }
              onClick={() => {
                if (!isModule4Online) {
                  return;
                }
                activateFromMainMenu("autoterm", "Heater");
              }}
              onLongPress={() => {
                if (!isModule4Online) {
                  return;
                }
                const state = autotermStatus?.state || "unknown";
                const isOn =
                  state === "running" ||
                  state === "running?" ||
                  state === "starting" ||
                  state === "vent" ||
                  state === "shutdown";
                const isStandby =
                  state === "off" &&
                  climate.enabled &&
                  (climate.mode === "eco" || climate.mode === "comfort");
                if (isOn || isStandby) {
                  playEventSoundRef.current("switchOff");
                  sendAutotermCommand({ action: "stop" });
                }
              }}
              disabled={!isModule4Online}
            />
            <p className="card-label">Heater</p>
          </div>

          <div className="card-wrapper">
            <TableGroupCard
              name="Table"
              onClick={() => activateFromMainMenu("table-group", "Table")}
              disabled={!isModule4Online}
            />
            <p className="card-label">Table</p>
          </div>

          <div className="card-wrapper">
            <ScenesGroupCard
              name="Scenes"
              onClick={() => activateFromMainMenu("scenes-group", "Scenes")}
              onLongPress={handleScenesLongPress}
            />
            <p className="card-label">Scenes</p>
          </div>

          {isTabletLandscape && (
            <div className="card-wrapper">
              <StatusCard
                name="Status"
                onClick={() => activateFromMainMenu("status", "Status")}
              />
              <p className="card-label">Status</p>
            </div>
          )}

          <div className="card-wrapper">
            <LevelingGroupCard
              name="Level"
              onClick={() => activateFromMainMenu("leveling", "Level")}
              disabled={!isModule3Online}
            />
            <p className="card-label">Level</p>
          </div>

          <div className="card-wrapper">
            <GrayWaterTank
              level={grayWaterLevel}
              temperature={grayWaterTemperature}
              disabled={!isModule1Online}
              onClick={() => activateFromMainMenu("gray-water", "Gray Water")}
              onLongPress={() =>
                activateFromMainMenu("gray-water", "Gray Water")
              }
            />
            <p className="card-label">Gray Water</p>
          </div>

          <div className="card-wrapper card-wrapper--alarm-row">
            <AlarmCard
              name="Alarm"
              onClick={() => activateFromMainMenu("alarm", "Alarm")}
              disabled={!isModule8Online}
            />
            <p className="card-label">Alarm</p>
          </div>

          <div className="card-wrapper card-wrapper--alarm-row">
            <PerimeterCard
              name="Perimeter"
              onClick={() => activateFromMainMenu("perimeter", "Perimeter")}
              onLongPress={() => {
                if (!isModule8Online) return;
                setZone2Armed(!zone2Armed);
              }}
              disabled={!isModule8Online}
              armed={zone2Armed}
            />
            <p className="card-label">Perimeter</p>
          </div>

          <div className="card-wrapper card-wrapper--alarm-row">
            <LEDCard
              name="Fridge"
              strip={appliances[APPLIANCE_INDEX.fridge]}
              onClick={() =>
                activateFromMainMenu("fridge-ble", "Fridge", {
                  strip: appliances[APPLIANCE_INDEX.fridge],
                  type: "relay",
                  index: APPLIANCE_INDEX.fridge,
                })
              }
              onLongPress={() => {
                if (!isModule6Online) return;
                handleApplianceToggle(APPLIANCE_INDEX.fridge);
              }}
              type="relay"
              icon="fridge"
              disabled={!isModule6Online}
            />
            <p className="card-label">Fridge</p>
          </div>

          <div className="card-wrapper card-wrapper--alarm-row">
            <LEDCard
              name="Boiler"
              strip={appliances[4]}
              onClick={() => {
                if (!isModule5Online) return;
                activateFromMainMenu("boiler", "Boiler");
              }}
              onLongPress={() => {
                if (!isModule5Online || !isBoilerOn(appliances)) return;
                playEventSoundRef.current("switchOff");
                sendApplianceCommand({
                  type: "relay",
                  index: APPLIANCE_INDEX.boiler,
                  action: "off",
                });
              }}
              type="relay"
              icon="boiler"
              disabled={!isModule5Online}
            />
            <p className="card-label">Boiler</p>
          </div>

          <div className="card-wrapper card-wrapper--tanks">
            <FreshWaterTank
              level={cleanWaterLevel}
              disabled={!isModule7Online}
              onClick={() => activateFromMainMenu("fresh-water", "Fresh Water")}
              onLongPress={() =>
                activateFromMainMenu("fresh-water", "Fresh Water")
              }
            />
            <p className="card-label">Fresh Water</p>
          </div>

          <div className="card-wrapper card-wrapper--tanks">
            <ToiletUrineTank
              level={toiletUrineLevel}
              disabled={!isModule5Online}
              onClick={() => activateFromMainMenu("toilet-urine", "Toilet")}
              onLongPress={() => activateFromMainMenu("toilet-urine", "Toilet")}
            />
            <p className="card-label">Toilet</p>
          </div>

          <div className="card-wrapper card-wrapper--tanks">
            <BatteryCard
              charge={batteryLevel}
              disabled={!isModule6Online}
              onClick={() => activateFromMainMenu("battery", "Battery")}
              onLongPress={() => activateFromMainMenu("battery", "Battery")}
            />
            <p className="card-label">Battery</p>
          </div>

          <div className="card-wrapper card-wrapper--alarm-row">
            <LogsCard
              name="Logs"
              onClick={() => activateFromMainMenu("logs", "Logs")}
              onLongPress={() => activateFromMainMenu("logs", "Logs")}
            />
            <p className="card-label">Logs</p>
          </div>
        </div>

        <div className="main-menu-grid main-menu-grid--appliances">
          <div className="card-wrapper">
            <LEDCard
              name="Inverter"
              strip={appliances[5]}
              onClick={() => handleApplianceToggle(5)}
              onLongPress={() =>
                activateFromMainMenu("led", "Inverter", {
                  strip: appliances[5],
                  type: "relay",
                  index: 5,
                })
              }
              type="relay"
              icon="inverter"
              disabled={!isModule5Online}
            />
            <p className="card-label">Inverter</p>
          </div>

          <div className="card-wrapper">
            <LEDCard
              name="Pump"
              strip={appliances[1]}
              onClick={() => handleApplianceToggle(1)}
              onLongPress={() =>
                activateFromMainMenu("led", "Pump", {
                  strip: appliances[1],
                  type: "relay",
                  index: 1,
                })
              }
              type="relay"
              icon="pump"
              disabled={!isModule5Online}
            />
            <p className="card-label">Pump</p>
          </div>

          <div className="card-wrapper">
            <LEDCard
              name="WC Fan"
              strip={appliances[3]}
              onClick={() => handleApplianceToggle(3)}
              onLongPress={() =>
                activateFromMainMenu("led", "WC Fan", {
                  strip: appliances[3],
                  type: "relay",
                  index: 3,
                })
              }
              type="relay"
              icon="fan"
              disabled={!isModule5Online}
            />
            <p className="card-label">WC Fan</p>
          </div>

          <div className="card-wrapper">
            <LEDCard
              name="Audio"
              strip={appliances[0]}
              onClick={() => handleApplianceToggle(0)}
              onLongPress={() =>
                activateFromMainMenu("led", "Audio", {
                  strip: appliances[0],
                  type: "relay",
                  index: 0,
                })
              }
              type="relay"
              icon="audio"
              disabled={!isModule5Online}
            />
            <p className="card-label">Audio</p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={`app${isTabletLandscape ? " app--tablet-landscape" : ""}${
        resolvedTheme === THEME_DAY_KEY
          ? " app--theme-day"
          : " app--theme-night"
      }`}
    >
      {isTabletLandscape ? (
        <div className="tablet-split">
          <div
            className="tablet-split__left"
            onPointerDownCapture={
              activeWarning
                ? (event) => {
                    acknowledgeWarning();
                    event.preventDefault();
                    event.stopPropagation();
                  }
                : undefined
            }
          >
            <div className="content-with-image tablet-split__left-inner">
              {mainColumn}
            </div>
          </div>
          <div className="tablet-split__right panel-surface">
            <div className="tablet-split__right-header">
              {!doorFlash &&
              !activeWarning &&
              panelModal &&
              tabletPanelTitle ? (
                <h2 className="tablet-panel-context-title">
                  {tabletPanelTitle}
                </h2>
              ) : (
                <span className="tablet-panel-context-title tablet-panel-context-title--spacer" aria-hidden />
              )}
              <div className="tablet-split__right-header-actions">
                {isModuleStatusIconsEnabled() && <StatusIcons socket={socket} />}
                <NotificationMuteButton
                  muted={notificationsMuted}
                  onMutedChange={setNotificationsMuted}
                  unreadCount={unreadCount}
                  onLongPress={openWarningEvents}
                />
              </div>
            </div>
            <div className="tablet-split__panel-wrap">
              <div
                className={`tablet-split__panel-layer${
                  doorFlash ? " tablet-split__panel-layer--hidden" : ""
                }`}
                aria-hidden={doorFlash || undefined}
              >
                {activeWarning ? (
                  <EmbeddedModalPanel title="" isNested={false}>
                    <SystemWarningPanel
                      title={activeWarning.title}
                      message={activeWarning.message}
                      onOk={acknowledgeWarning}
                    />
                  </EmbeddedModalPanel>
                ) : (
                  panelModal && (
                    <EmbeddedModalPanel
                      title={tabletPanelTitle}
                      isNested={modalStack.indexOf(panelModal) > 0}
                      onBack={closeModal}
                    >
                      {renderModalContent(panelModal)}
                    </EmbeddedModalPanel>
                  )
                )}
              </div>
              {doorFlash && (
                <div
                  ref={doorFlashRef}
                  className="tablet-split__panel-layer tablet-split__door-flash"
                >
                  <EmbeddedModalPanel title="" isNested={false}>
                    <div className="status-modal__doors">
                      <CamperDoorsStage
                        doors={doors}
                        stageClassName="status-modal__doors-stage"
                        vanLayerClassName="status-modal__doors-van-layer"
                      />
                    </div>
                  </EmbeddedModalPanel>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {isModuleStatusIconsEnabled() && <StatusIcons socket={socket} />}
          <div className="content-with-image">{mainColumn}</div>
        </>
      )}

      <AllOffConfirmModal
        isOpen={allOffConfirmOpen}
        onClose={() => setAllOffConfirmOpen(false)}
        onConfirm={handleConfirmQuickAllOff}
      />

      {helpDocId === "schematics" ? (
        <FusePanelScreen onClose={closeHelpDoc} />
      ) : helpDoc ? (
        <HelpDocScreen doc={helpDoc} onClose={closeHelpDoc} />
      ) : null}

      <DisplayWakeOverlay isVisible={isDisplayAsleep} onWake={turnDisplayOn} />

      {welcomeOpen ? (
        <WelcomeOverlay
          image={welcomeImage(welcomeSettings.imageId)}
          onDismiss={() => setWelcomeOpen(false)}
        />
      ) : null}

      {!isTabletLandscape &&
        modalStack.map((modal, index) => {
          const isTopModal = index === modalStack.length - 1;
          return (
            <CardModal
              key={index}
              isOpen={true}
              onClose={isTopModal ? closeModal : null}
              title={formatModalTitle(modal)}
              isNested={!isTopModal}
              zIndex={1000 + index}
              large={
                modal.cardType === "soc-history" || modal.cardType === "events"
              }
            >
              {renderModalContent(modal)}
            </CardModal>
          );
        })}

      {isTabletLandscape && historyOverlay && (
        <CardModal
          isOpen={true}
          onClose={closeModal}
          title={formatModalTitle(historyOverlay)}
          zIndex={1200}
          large
        >
          {renderModalContent(historyOverlay)}
        </CardModal>
      )}
    </div>
  );
}

export default App;
