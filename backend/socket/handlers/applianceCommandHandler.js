/**
 * Appliance Command Handler
 * Handles appliance commands from frontend and publishes to MQTT
 *
 * Fridge power (index 2) is on module-6; other relays stay on module-5.
 */

const { getEventLog } = require("../../src/history/EventLog");

const FRIDGE_RELAY_INDEX = 2;
const DISPLAY_RELAY_INDEX = 6;

const applianceCommandHandler = (socket, aedes, data) => {
  console.log("🔌 Appliance Command received:", data);

  if (!data || !data.type) {
    console.log("❌ Invalid appliance command format");
    return;
  }

  let mqttTopic;
  let mqttPayload = "{}";

  const relayActions = ["toggle", "on", "off"];
  if (data.type === "boiler" && data.action === "setpoint") {
    const value = Number(data.value);
    if (!Number.isInteger(value) || value < 5 || value > 70) {
      console.log("❌ Invalid boiler setpoint:", data.value);
      return;
    }
    mqttTopic = "smartcamper/commands/module-5/boiler/setpoint";
    mqttPayload = JSON.stringify({ value });
  } else if (data.type === "boiler" && data.action === "once") {
    const value = Number(data.value);
    if (value !== 30 && value !== 60) {
      console.log("❌ Invalid boiler one-shot:", data.value);
      return;
    }
    mqttTopic = "smartcamper/commands/module-5/boiler/once";
    const events = getEventLog();
    events?.note("boiler-mode", events.commandOrigin(data.origin));
    mqttPayload = JSON.stringify({ value });
  } else if (
    data.type === "relay" &&
    typeof data.index === "number" &&
    relayActions.includes(data.action)
  ) {
    if (data.index === FRIDGE_RELAY_INDEX) {
      mqttTopic = `smartcamper/commands/module-6/fridge/power/${data.action}`;
    } else {
      mqttTopic = `smartcamper/commands/module-5/relay/${data.index}/${data.action}`;
    }
    if (data.index !== DISPLAY_RELAY_INDEX) {
      const events = getEventLog();
      const key = data.index === 4 ? "boiler-mode" : `appliance:${data.index}`;
      events?.note(key, events.commandOrigin(data.origin));
    }
  } else {
    console.log("❌ Invalid appliance command:", data);
    return;
  }

  aedes.publish(
    {
      topic: mqttTopic,
      payload: Buffer.from(mqttPayload),
      qos: 0,
    },
    (err) => {
      if (err) {
        console.log(`❌ Failed to publish appliance command: ${err.message}`);
      } else {
        console.log(
          `📤 Published appliance command: ${mqttTopic} = ${mqttPayload}`
        );
      }
    }
  );
};

module.exports = applianceCommandHandler;
