/**
 * Eco and Comfort climate rules.
 * ESP32 modules stay unaware of the mode: they only receive heater and damper commands.
 */

const {
  ECO_STOP_ABOVE_TENTHS,
  ECO_START_BELOW_TENTHS,
  choosePower,
  chooseDamperStage,
  toTenths,
} = require("./climateMath");
const { getEventLog, HEATER_MODES } = require("../history/EventLog");
const {
  loadClimateSettings,
  saveClimateSettings,
  sanitize,
} = require("./climateSettings");

const TICK_MS = 60 * 1000;
const MODULE_SENSOR = "module-1";
const MODULE_HEATER = "module-4";

const HEATING_POSE = { 0: 90, 1: 90, 2: 45, 3: 90, 4: 0 };

function poseForStage(stage) {
  if (stage <= 0) {
    return { ...HEATING_POSE };
  }
  if (stage === 1) {
    return { 0: 90, 1: 90, 2: 45, 3: 90, 4: 45 };
  }
  if (stage === 2) {
    return { 0: 90, 1: 90, 2: 45, 3: 90, 4: 90 };
  }
  if (stage === 3) {
    return { 0: 45, 1: 45, 2: 45, 3: 45, 4: 90 };
  }
  return { 0: 0, 1: 0, 2: 0, 3: 0, 4: 90 };
}

function parseIndoorTemp(message) {
  const direct = Number(message);
  if (Number.isFinite(direct)) {
    return direct;
  }
  try {
    const body = JSON.parse(message);
    const value = Number(body && body.value);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

class ClimateAutomation {
  constructor(aedes, io, moduleRegistry) {
    this.aedes = aedes;
    this.io = io;
    this.moduleRegistry = moduleRegistry;
    this.settings = loadClimateSettings();
    this.indoorTemp = null;
    this.heater = {
      state: "unknown",
      power: null,
      errorCode: 0,
      controlLocked: false,
    };
    this.angles = {};
    this.pendingAngles = {};
    this.comfortStage = null;
    this.damperGoal = null;
    this.pendingUserStart = false;
    this.pendingEvaluate = false;
    this.flushQueued = false;
    this.timer = null;
  }

  start() {
    this.timer = setInterval(() => this.evaluate(), TICK_MS);
    this.firstTick = setTimeout(() => this.evaluate(), 5000);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.firstTick) {
      clearTimeout(this.firstTick);
      this.firstTick = null;
    }
  }

  getSettings() {
    return { ...this.settings };
  }

  allowsManualDampers() {
    return this.settings.mode !== "comfort";
  }

  broadcast() {
    this.io.emit("climateSettings", this.getSettings());
  }

  persist() {
    this.settings = saveClimateSettings(this.settings);
  }

  updateSettings(partial) {
    if (!partial || typeof partial !== "object") {
      return;
    }
    const incoming = { ...partial };
    const previousMode = this.settings.mode;
    // A mode change must not ignite a stopped heater. The power button does that.
    // A heater that is already burning is taken over by the new rule.
    if (
      (incoming.mode === "eco" || incoming.mode === "comfort") &&
      incoming.mode !== previousMode
    ) {
      incoming.enabled = this.heaterIsActive();
    }
    const next = sanitize({ ...this.settings, ...incoming });
    const changed =
      next.mode !== this.settings.mode ||
      next.targetTemp !== this.settings.targetTemp ||
      next.manualPower !== this.settings.manualPower ||
      next.enabled !== this.settings.enabled;
    if (!changed) {
      return;
    }

    this.settings = next;
    this.persist();
    this.broadcast();

    if (next.mode !== previousMode && HEATER_MODES[next.mode]) {
      const events = getEventLog();
      events?.write({
        name: "Heater",
        state: HEATER_MODES[next.mode],
        origin: events.commandOrigin(),
        module: "module-4",
      });
    }

    if (previousMode === "comfort" && next.mode === "eco") {
      this.comfortStage = null;
      if (this.heaterIsActive()) {
        this.damperGoal = { angles: { ...HEATING_POSE }, releaseWhenMet: true };
        this.flushDampers(true);
      } else {
        this.damperGoal = null;
      }
    } else if (next.mode === "comfort") {
      this.comfortStage = null;
    } else if (next.mode === "manual") {
      this.comfortStage = null;
      this.damperGoal = null;
    }

    if (next.mode !== "manual") {
      this.pendingEvaluate = true;
      this.requestFreshReadings();
      this.evaluate();
      if (this.pendingEvaluate) {
        console.log(`Climate: waiting (${this.blockedReason()})`);
      }
    }
  }

  handleUserCommand(data) {
    if (!data || data.type !== "autoterm" || !data.action) {
      console.log("❌ Invalid autoterm command format");
      return;
    }

    if (data.action === "stop") {
      getEventLog()?.note("heater", getEventLog().commandOrigin(data.origin));
      this.settings.enabled = false;
      this.pendingUserStart = false;
      this.damperGoal = null;
      this.persist();
      this.broadcast();
      this.publishHeater("stop", null);
      return;
    }

    if (data.action === "start") {
      getEventLog()?.note("heater", getEventLog().commandOrigin(data.origin));
      this.settings.enabled = true;
      if (this.settings.mode === "manual") {
        const power = this.readPower(data.power, this.settings.manualPower);
        this.settings.manualPower = power;
        this.pendingUserStart = false;
        this.persist();
        this.broadcast();
        this.publishHeater("start", power);
        return;
      }
      this.pendingUserStart = true;
      this.persist();
      this.broadcast();
      this.evaluate();
      return;
    }

    if (data.action === "set_power") {
      if (this.settings.mode !== "manual") {
        return;
      }
      const power = this.readPower(data.power, null);
      if (power == null) {
        console.log("❌ Invalid autoterm set_power:", data.power);
        return;
      }
      this.settings.manualPower = power;
      this.persist();
      this.broadcast();
      this.publishHeater("set_power", power);
      return;
    }

    console.log("❌ Invalid autoterm action:", data.action);
  }

  handleMqtt(topic, message) {
    if (topic === "smartcamper/sensors/indoor-temperature") {
      const value = parseIndoorTemp(message);
      if (value == null || value < -10 || value > 50) {
        return;
      }
      const needsDecision = this.indoorTemp == null || this.pendingEvaluate;
      this.indoorTemp = value;
      if (needsDecision) {
        setImmediate(() => this.evaluate());
      }
      return;
    }

    if (topic === "smartcamper/sensors/module-4/autoterm/status") {
      this.ingestHeater(message);
      return;
    }

    const damper = topic.match(
      /^smartcamper\/sensors\/module-4\/damper\/(\d)\/angle$/
    );
    if (!damper) {
      return;
    }
    this.ingestDamper(Number(damper[1]), message);
  }

  ingestHeater(message) {
    let body;
    try {
      body = JSON.parse(message);
    } catch {
      return;
    }
    if (!body || typeof body !== "object") {
      return;
    }
    const previous = this.heater.state;
    const learnedState = previous === "unknown";
    const power = Number(body.power);
    this.heater = {
      state: typeof body.state === "string" ? body.state : "unknown",
      power: power >= 1 && power <= 10 ? power : null,
      errorCode: Number(body.errorCode) > 0 ? Number(body.errorCode) : 0,
      controlLocked: !!body.controlLocked,
    };

    const becameActive =
      !this.heaterWasActive(previous) && this.heaterIsActive();
    if (!this.heaterIsActive()) {
      this.damperGoal = null;
      if (
        (this.heater.state === "off" && this.pendingUserStart) ||
        learnedState
      ) {
        setImmediate(() => this.evaluate());
      }
      return;
    }
    if (becameActive || learnedState || this.pendingEvaluate) {
      setImmediate(() => this.evaluate());
    } else if (previous !== this.heater.state) {
      this.scheduleFlush();
    }
  }

  ingestDamper(index, message) {
    let body;
    try {
      body = JSON.parse(message);
    } catch {
      return;
    }
    const angle = Number(body && body.angle);
    if (!Number.isInteger(angle)) {
      return;
    }
    this.angles[index] = angle;
    if (this.pendingAngles[index] === angle) {
      delete this.pendingAngles[index];
    }
    if (this.damperGoal) {
      this.scheduleFlush();
    }
  }

  evaluate() {
    if (!this.settings.enabled || this.settings.mode === "manual") {
      this.pendingEvaluate = false;
      return;
    }
    if (!this.inputsReady()) {
      this.pendingEvaluate = true;
      return;
    }
    this.pendingEvaluate = false;

    const targetTenths = toTenths(this.settings.targetTemp);
    const tempTenths = toTenths(this.indoorTemp);
    const state = this.heater.state;
    const userStart = this.pendingUserStart;

    if (this.settings.mode === "eco") {
      this.runEco(targetTenths, tempTenths, state, userStart);
      return;
    }
    this.runComfort(targetTenths, tempTenths, state, userStart);
  }

  runEco(targetTenths, tempTenths, state, userStart) {
    const deficit = targetTenths - tempTenths;
    if (this.isBurning(state) || state === "starting") {
      if (deficit <= -ECO_STOP_ABOVE_TENTHS) {
        this.publishHeater("stop", null);
        return;
      }
      if (this.isBurning(state)) {
        this.matchPower(deficit);
      }
      return;
    }
    if (state !== "off") {
      return;
    }
    const autoStart = deficit > ECO_START_BELOW_TENTHS;
    const askedStart = userStart && deficit > -ECO_STOP_ABOVE_TENTHS;
    if (!autoStart && !askedStart) {
      if (userStart) {
        this.pendingUserStart = false;
      }
      return;
    }
    this.pendingUserStart = false;
    this.publishHeater("start", choosePower(deficit, null));
  }

  runComfort(targetTenths, tempTenths, state, userStart) {
    const deficit = targetTenths - tempTenths;
    if (state === "off") {
      if (userStart || deficit > 0) {
        this.pendingUserStart = false;
        this.publishHeater("start", choosePower(deficit, null));
      }
      return;
    }
    if (this.isBurning(state)) {
      this.matchPower(deficit);
    }
    if (this.isBurning(state) || state === "starting") {
      const over = tempTenths - targetTenths;
      this.comfortStage = chooseDamperStage(this.comfortStage, over);
      this.damperGoal = {
        angles: poseForStage(this.comfortStage),
        releaseWhenMet: false,
      };
      this.flushDampers(true);
    }
  }

  matchPower(deficit) {
    const power = choosePower(deficit, this.heater.power);
    if (power !== this.heater.power) {
      this.publishHeater("set_power", power);
    }
  }

  inputsReady() {
    if (typeof this.indoorTemp !== "number") {
      return false;
    }
    if (!this.moduleRegistry.isModuleOnline(MODULE_SENSOR)) {
      return false;
    }
    if (!this.moduleRegistry.isModuleOnline(MODULE_HEATER)) {
      return false;
    }
    if (this.heater.controlLocked || this.heater.errorCode > 0) {
      return false;
    }
    return (
      this.heater.state === "off" ||
      this.heater.state === "starting" ||
      this.isBurning(this.heater.state) ||
      this.heater.state === "shutdown"
    );
  }

  blockedReason() {
    const online = (id) => this.moduleRegistry.isModuleOnline(id);
    return [
      `indoor=${this.indoorTemp == null ? "none" : this.indoorTemp}`,
      `module1=${online(MODULE_SENSOR)}`,
      `module4=${online(MODULE_HEATER)}`,
      `heater=${this.heater.state}`,
      `locked=${this.heater.controlLocked}`,
      `error=${this.heater.errorCode}`,
    ].join(", ");
  }

  isBurning(state) {
    return state === "running" || state === "running?";
  }

  heaterIsActive() {
    return this.heaterWasActive(this.heater.state);
  }

  heaterWasActive(state) {
    return state === "starting" || this.isBurning(state);
  }

  requestFreshReadings() {
    this.publish("smartcamper/commands/module-1/force_update", {}, true);
    this.publish("smartcamper/commands/module-4/force_update", {}, true);
  }

  scheduleFlush() {
    if (this.flushQueued) {
      return;
    }
    this.flushQueued = true;
    setImmediate(() => {
      this.flushQueued = false;
      this.flushDampers(false);
    });
  }

  flushDampers(retry) {
    if (!this.damperGoal || !this.heaterIsActive()) {
      return;
    }
    if (!this.moduleRegistry.isModuleOnline(MODULE_HEATER)) {
      return;
    }
    if (retry) {
      this.pendingAngles = {};
    }

    const desired = this.damperGoal.angles;
    const cockpitOpen = this.angles[4] === 90;
    const livingOpen = [0, 1, 3].every((index) => this.angles[index] === 90);
    const commands = [];

    for (let index = 0; index <= 4; index += 1) {
      const angle = desired[index];
      if (this.angles[index] === angle) {
        continue;
      }
      if (this.pendingAngles[index] === angle) {
        continue;
      }
      if (index !== 4 && angle === 0 && !cockpitOpen) {
        continue;
      }
      if (index === 4 && angle === 0 && !livingOpen) {
        continue;
      }
      commands.push({ index, angle });
    }

    commands.sort((a, b) => {
      const aOpens = a.angle > (this.angles[a.index] ?? -1);
      const bOpens = b.angle > (this.angles[b.index] ?? -1);
      if (aOpens !== bOpens) {
        return aOpens ? -1 : 1;
      }
      return a.index - b.index;
    });

    commands.forEach((command) => {
      this.pendingAngles[command.index] = command.angle;
      this.publishDamper(command.index, command.angle);
    });

    if (this.damperGoal.releaseWhenMet && this.poseReached(desired)) {
      this.damperGoal = null;
    }
  }

  poseReached(angles) {
    return Object.entries(angles).every(
      ([index, angle]) => this.angles[index] === angle
    );
  }

  readPower(value, fallback) {
    const power = Number(value);
    if (Number.isInteger(power) && power >= 1 && power <= 10) {
      return power;
    }
    return fallback;
  }

  publishHeater(action, power) {
    const events = getEventLog();
    if (events && (action === "start" || action === "stop") && !events.hasPending("heater")) {
      events.note("heater", "auto");
    }
    let topic;
    let payload;
    if (action === "stop") {
      topic = "smartcamper/commands/module-4/autoterm/stop";
      payload = { type: "autoterm", action: "stop" };
    } else if (action === "start") {
      topic = "smartcamper/commands/module-4/autoterm/start";
      payload = { type: "autoterm", action: "start", power };
    } else {
      topic = "smartcamper/commands/module-4/autoterm/set_power";
      payload = { type: "autoterm", action: "set_power", power };
    }
    this.publish(topic, payload);
  }

  publishDamper(index, angle) {
    this.publish(`smartcamper/commands/module-4/damper/${index}/set_angle`, {
      type: "damper",
      index,
      action: "set_angle",
      angle,
    });
  }

  publish(topic, payload, quiet = false) {
    const body = JSON.stringify(payload);
    this.aedes.publish(
      {
        topic,
        payload: Buffer.from(body),
        qos: 0,
      },
      (err) => {
        if (err) {
          console.log(`❌ Failed to publish ${topic}: ${err.message}`);
        } else if (!quiet) {
          console.log(`📤 Climate: ${topic} = ${body}`);
        }
      }
    );
  }
}

module.exports = ClimateAutomation;
