# SmartCamper - Electrical System Management

Intelligent system for managing the electrical system of a camper with three main components:

## Architecture

### 1. **Backend (Brain)**

- **Raspberry Pi 4** with Express.js server
- **MQTT Broker (Aedes)** for module communication
- **Socket.io** for real-time WebSocket communication
- **MQTT ↔ WebSocket Bridge** for synchronization between ESP32 modules and frontend
- **SQLite history** for energy/climate charts (`GET /api/history/readings`)

### 2. **Frontend (Dashboard)**

- **React** web application with Vite
- **Socket.io Client** for real-time updates
- Responsive UI (phone + tablet landscape)
- Tablet system warnings (right panel + sound + display wake); first rule: toilet full. Settings → Sounds has a shared volume (also used by Welcome) and picks tones for warnings, door open, and switch on/off. Settings → Welcome shows a picture on the tablet when the sliding door opens after the screen has not been touched for the chosen time (default 6 hours, or Always for no wait). Pictures: Ducato (default) and Fiat. Ducato fades in dark (~2 s), then L/D/L/D/L/D/L (0.2/0.2/0.2/0.8/0.2/0.2/0.2 s), dark 2 s, then ~1 s fade to the menu. Fiat is a centered logo (~2/3 screen height): ~2 s fade-in, 3 s hold, ~2 s fade to the menu. Sounds can use WAV samples from `assets/sounds`; Welcome uses WAV from `assets/welcome` (Epic, Intro transition). Preview in Welcome settings plays the same sequence without the quiet timer. Tap dismisses early
- Energy diagram, appliances, lighting, climate, security, fridge BLE controls
- Logs on the main menu opens SOC, Charging, Current, Temperature, Humidity, Tanks, and Events. Those icons stay active when every module is offline. Charging is one chart with four amp lines — Solar, DC-DC, Landstrom, and their total — and a legend. The legend sits under the chart. Tap an entry to show or hide that line; the last visible line stays on. Temperature is indoor, outdoor, battery, and the boiler’s lower sensor. The axis follows the lowest and highest visible reading, with a little margin. Humidity is indoor, 0–100%. Tanks is fresh, gray, and toilet on one 0–100% chart. A line stops where samples are missing. Events records confirmed on/off changes (lights, floor circles, heater including mode and faults, scenes and the loads they switch, fridge, boiler including its thermostat, alarm, doors, and perimeter while armed). From is Dashboard, Button, Auto, or the scene name. Details holds the extra fact, such as the siren cause. The table shows the newest 100, and Older loads the next 100. Filter opens on the last 3 days, from 00:00 on the first day through 23:59 today, and narrows by period, what changed, and the source. Scenes are one source. A scene start is not its own row. Ranges: 30m, 1h, 6h, 12h, 24h, 7d. Battery current and Charging scale to the readings and always keep 0 A on the axis. Percent charts stay on 0–100. The battery in the energy diagram opens SOC. MPPT, solar, AC charger, and DC-DC open the same Charging chart with only that line on. Both MPPTs and both solar groups use the Solar line. The other lines stay in the legend and can be turned on.

### 3. **ESP32 Modules**

- **PlatformIO** + Arduino C++
- **MQTT** clients with heartbeat + `force_update`
- **Modules**:
  - **module-1** — indoor/outdoor temp, humidity, gray water level + temp
  - **module-2** — LED strips, motion, ambient relay
  - **module-3** — floor heating + leveling
  - **module-4** — dampers + table motor
  - **module-5** — appliance relays (pump, inverter, …) + urine level + tablet backlight
  - **module-6** — Victron Instant Readout + AAOBOSI fridge (mains relay + BLE)
  - **module-7** — clean water level
  - **module-8** — security alarm (zones, siren, CAN doors)

## Project Structure

```
smartCamper/
├── backend/              # Express + Socket.io + Aedes MQTT + history
├── frontend/             # React (Vite) dashboard
├── esp32-modules/        # module-1 … module-8 (+ test scratch)
├── CAN_SIGNALS.md        # Ducato B-CAN notes
├── FUTURE_IDEAS.md       # Unscheduled ideas
└── update-from-git.sh    # Pi update helper
```

## Getting Started

### Backend

```bash
cd backend
npm install
npm start
# or: npm run dev
```

Backend on port **3000** (HTTP + WebSocket). MQTT usually **1883**.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Dev server: **5174**. Production build is served by the backend on the Pi.

### ESP32 Modules

```bash
cd esp32-modules/module-6   # example
pio run --target upload
```

See each module’s `README.md` / `README_BG.md` for wiring, MQTT topics, and config.

## Communication

- **MQTT**: ESP32 ↔ Backend (Aedes)
- **WebSocket**: Frontend ↔ Backend (Socket.io)
- Bridge: MQTT publishes → Socket.io events (`sensorUpdate`, `victronStatusUpdate`, `fridgeStatusUpdate`, …)

Typical topics use `smartcamper/sensors/<moduleId>/…` and `smartcamper/commands/<moduleId>/…`.

## Documentation

| Doc | Contents |
| --- | -------- |
| `backend/README.md` | WebSocket events, MQTT bridge, history API |
| Settings → Help | Same READMEs, full screen on the display (copied into the frontend build, English by default) |
| `esp32-modules/module-*/README.md` | Per-module hardware + MQTT |
| `esp32-modules/module-6/FRIDGE_BLE.md` | Fridge BLE protocol + topics |
| `RASPBERRY_PI_COMMANDS.md` | Pi management |
| `FUTURE_IDEAS.md` | Ideas not yet scheduled |
| `DEVELOPMENT_PROMPT.md` / `QUICK_START_PROMPT.md` | Dev collaboration rules |

Bulgarian overview: `README_BG.md`.

## Features

- Real-time sensors, lighting, climate, appliances
- Heater Eco / Comfort rules on the backend (module-4 stays start / power / stop). Armed and currently off shows Standby: blue ring, empty flame, not Off
- Victron energy snapshot (solar, shunt, Orion, **AC charger**)
- Boiler enabled from inverter **or** live shore AC charger; auto-off only when both are gone
- Fridge power + BLE mode/temps (module-6)
- Security alarm (module-8)
- Offline: backend serves the built frontend
- Auto WiFi / MQTT reconnect on ESP32 modules
