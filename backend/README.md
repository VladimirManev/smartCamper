# SmartCamper Backend

Node.js server: **Express** (HTTP/static), **Socket.io** (WebSocket), **Aedes** (MQTT broker). Bridges MQTT messages from ESP32 modules to connected browsers, forwards UI commands to MQTT, and runs the Eco / Comfort heater rules.

## Layout

| Path                      | Role                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| `server.js`               | Express app, HTTP server, attaches Socket.io and Aedes                 |
| `socket/socketHandler.js` | WebSocket lifecycle, MQTT subscribe bridge, client command routing     |
| `socket/handlers/`        | Topic-specific logic (sensors, LEDs, commands, `moduleCommandHandler`) |
| `mqtt/`                   | Aedes broker setup                                                     |
| `src/ModuleRegistry.js`   | Tracks module online/offline from heartbeats                           |
| `src/automation/`         | Eco / Comfort rules (heater power and comfort dampers)                 |
| `src/history/`            | SQLite history logger (readings; `events` table reserved)              |
| `data/smartcamper.db`     | Runtime SQLite file (created on start; not committed). Deploy leaves this and `climate-settings.json` on the Pi alone. |

## WebSocket: client → server

The frontend emits these events; payloads are validated in each handler.

| Event                   | Purpose                                                    |
| ----------------------- | ---------------------------------------------------------- |
| `ledCommand`            | LED strips / relays (module-2)                             |
| `floorHeatingCommand`   | Floor heating (module-3)                                   |
| `levelingCommand`       | Leveling (module-3)                                        |
| `damperCommand`         | Dampers (module-4)                                         |
| `tableCommand`          | Table motor (module-4)                                     |
| `applianceCommand`      | Appliances (module-5)                                      |
| `fridgeCommand`         | Fridge BLE mode / zone setpoints (module-6)                |
| **`forceModuleUpdate`** | Request one ESP32 module to publish fresh data (see below) |
| `climateSettings`        | Set heater mode, target temperature, or manual power       |

### `forceModuleUpdate`

Asks the backend to publish an MQTT **`force_update`** command to a **single** module.

- **Payload:** `{ "moduleId": "module-1" }` (string must match `^module-[1-9]\d*$`, e.g. `module-1`, `module-5`, `module-10`).
- **Invalid or missing `moduleId`:** silently ignored (no error event to client).
- **MQTT topic:** `smartcamper/commands/<moduleId>/force_update` with body `{}`.
- **Implementation:** `socket/socketHandler.js` → `sendForceUpdate()` in `socket/handlers/moduleCommandHandler.js`.

Used by the UI (e.g. gray water detail modal) to refresh module-1 sensor data on an interval without forcing every module.

On **new Socket.io connection**, the server still calls **`sendForceUpdateToAllOnline`** once (after a short delay) so the client gets data from every online module.

## WebSocket: server → client (common)

Emitted to all clients or to one client as noted in handlers:

| Event                      | Typical payload (summary)                       |
| -------------------------- | ----------------------------------------------- |
| `moduleStatusUpdate`       | `{ modules, timestamp }` — registry snapshot    |
| `sensorUpdate`             | Indoor/outdoor temp, humidity, gray water, clean water, toilet urine level, etc. |
| `ledStatusUpdate`          | LED / relay state (module-2)                    |
| `floorHeatingStatusUpdate` | Circles / full status (module-3)                |
| `levelingData`             | Pitch / roll (module-3)                         |
| `damperStatusUpdate`       | Damper angles (module-4)                        |
| `tableStatusUpdate`        | Table state (module-4)                          |
| `applianceStatusUpdate`    | Appliance relays (module-5). Boiler index 4 is enabled, not element current |
| `boilerStatusUpdate`       | Boiler mode, temps, setpoint, full, element, error (module-5) |
| `victronStatusUpdate`      | Victron energy snapshot (module-6)              |
| `fridgeStatusUpdate`       | Fridge BLE status (module-6 Alpicool)           |
| `climateSettings`          | `{ mode, targetTemp, manualPower, enabled }`    |

## Climate automation

Eco and Comfort run only in `src/automation/`. ESP32 modules do not know the mode. They still receive `start`, `set_power`, `stop`, and damper `set_angle`.

Settings (`mode`, `targetTemp`, `manualPower`, `enabled`) are stored in `data/climate-settings.json` and restored after a restart. Choosing Eco or Comfort while the heater is already running turns `enabled` on and takes over. Choosing them while it is off does not start it; the power button does. `enabled` stays on through an Eco stop. The power button and a long-press stop set `enabled` off and keep the saved mode and target for the next start. While Eco or Comfort is armed and the heater reports `off`, the main-menu card keeps the blue ring with an empty flame, and the modal status is Standby. A long-press stop clears that ring. The rule uses cabin temperature from module-1, not the heater exchanger temperature.

The indoor temperature is `smartcamper/sensors/indoor-temperature` from module-1. With no reading, or if module-1 or module-4 is offline, or the heater is locked or in error, the rules send nothing. Power is reconsidered once a minute, and again when the mode, target, or start button changes.

Shared power scale, target 20°C: level 10 at 16.4°C and below, then one level down every 0.4°C, level 1 from 19.7°C upward. A level is raised only after the room cools 0.1°C past that line.

**Eco.** Dampers are not moved, except when leaving Comfort while the heater is running or starting: Front, Rear, and Shoes go to 90°, bath to 45°, cockpit to 0°. Above the target the heater stays on power 1. At target + 2°C it stops. It starts again only after the temperature is below target − 1°C and module-4 reports `off`.

**Comfort.** The heater is not stopped for high temperature. While it is `off`, dampers are left alone. While it is `starting` or `running`, power follows the scale and the dampers follow the cabin temperature. Below target + 0.4°C the heating pose is Front / Rear / Shoes 90°, bath 45°, cockpit 0°. Each further 0.4°C opens the cockpit, then closes the living dampers, and at target + 1.6°C all living air is shut and the cockpit stays at 90°. On the way down, a step returns 0.2°C below the line that entered it. The cockpit is closed only after Front, Rear, and Shoes have reported 90°.

Manual mode does not run these rules. Comfort rejects damper commands from the UI. Physical damper buttons still work on the module.

## MQTT ↔ WebSocket

`aedes.on("publish", …)` forwards relevant topics through `heartbeatHandler` and `sensorDataHandler` (and related paths). Heartbeats update `ModuleRegistry` and may emit `moduleStatusUpdate`.

## History logging (SQLite)

Phase 1 history logger for charts. Prefer the HTTP API below; `sqlite3` / DB Browser still work for raw inspection.

| What | Rule |
| ---- | ---- |
| Victron `soc`, `voltage`, `current`, `solar_w` | On meaningful change (1 pp / 0.1 V / 0.5 A / 10 W) or at least every 60 s |
| Orion `orion_output_a`, solar battery `solar_a`, shore `shore_a`, combined `charge_a` | Same as current (≥ 0.5 A change or 60 s). `charge_a` is solar + DC-DC + shore |
| `indoor_temp`, `indoor_humidity`, `outdoor_temp`, `battery_temp`, `boiler_bottom`, `fresh_level`, `gray_level`, `toilet_level` | Every 5 minutes (last known values). Battery is the SmartShunt temperature. Boiler is the lower tank sensor. Tank levels are 0–100% |
| Retention | 30 days; purge on server start and every 24 h |
| `events` | A row when a logged state actually changes. A scene start is not a row. `GET /api/history/events` returns the newest 100. `what`, `from`, `fromTs`, and `toTs` filter the page. `beforeTs` and `beforeId` load the next older page inside that filter. `From` is the dashboard, a button, an automatic rule, a scene name, or `warnings`. Warning rows (Toilet / Fresh water / Gray water / Battery) use latch bands before logging again |

DB path defaults to `backend/data/smartcamper.db`. Override with `HISTORY_DB_PATH`. The `events` table is created but unused for now.

### HTTP API (read)

```http
GET /api/history/readings?metric=soc&hours=24
```

Returns `{ metric, unit, hours, points: [{ ts, value }] }` (points may be downsampled). `hours` is the window length, from 0.5 to 720. Supported metrics include `soc`, `voltage`, `current`, `solar_w`, `solar_a`, `orion_output_a`, `shore_a`, `charge_a`, `indoor_temp`, `outdoor_temp`, `battery_temp`, `boiler_bottom`, and `indoor_humidity`.

Example inspect:

```bash
sqlite3 backend/data/smartcamper.db "SELECT datetime(ts/1000,'unixepoch'), metric, value, unit FROM readings ORDER BY ts DESC LIMIT 20;"
```

## Environment

- `DEBUG_MQTT` — verbose MQTT logging when set.
- `HISTORY_DB_PATH` — optional path to the SQLite history file.

Frontend (production build served by this server) loads history via same origin. In Vite dev against the Pi, set `VITE_USE_PI_BACKEND=true` (same as Socket).

## Run

```bash
cd backend
npm install
npm start
# or: npm run dev
```

Default HTTP/WebSocket port is defined in `server.js` (typically **3000**). MQTT is usually on **1883**.

See also: Bulgarian summary in `README_BG.md`.
