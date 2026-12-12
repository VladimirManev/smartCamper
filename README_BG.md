# SmartCamper - Управление на електрическата система

Интелигентна система за управление на електрическата система на кемпера с три основни компонента:

## Архитектура

### 1. **Backend (Мозък)**

- **Raspberry Pi 4** с Express.js сървър
- **MQTT Broker (Aedes)** за комуникация с модулите
- **Socket.io** за real-time WebSocket
- **MQTT ↔ WebSocket Bridge** между ESP32 и frontend
- **SQLite история** за графики (`GET /api/history/readings`)

### 2. **Frontend (Дашборд)**

- **React** (Vite) + Socket.io
- Responsive UI (телефон + tablet landscape)
- Системни предупреждения на tablet (десен панел + звук + wake на дисплея); първо правило: пълна тоалетна. Settings → Sounds има обща сила на звука (важи и за Welcome) и избира тон за предупреждения, отваряне на врата и включване/изключване. Settings → Welcome показва картина на таблета, когато плъзгащата врата се отвори след избраното време без докосване на екрана (по подразбиране 6 часа, Always е без изчакване). Картини: Ducato (по подразбиране) и Fiat. Ducato: ~2 s fade-in на dark, после L/D/L/D/L/D/L (0.2/0.2/0.2/0.8/0.2/0.2/0.2 s), dark 2 s, после ~1 s fade към менюто. Fiat: центрирано лого (~2/3 височина), ~2 s fade-in, 3 s hold, ~2 s fade към менюто. Sounds може да ползва WAV от `assets/sounds`; Welcome ползва WAV от `assets/welcome` (Epic, Intro transition). Preview в Welcome настройките пуска същото без quiet timer. Докосване маха по-рано
- Енергийна диаграма, уреди, осветление, климат, охрана, fridge BLE контрол
- Logs в главното меню отваря SOC, Charging, Current, Temperature, Humidity, Tanks и Events. Иконите остават активни и когато всички модули са offline. Charging е една графика с четири линии в ампери — Solar, DC-DC, Landstrom и общият им сбор — и легенда. Легендата е под графиката. Докосване на ред скрива или показва линията; последната видима остава. Temperature е вътрешна, външна, батерия и долният сензор на бойлера. Оста следва най-ниската и най-високата видима стойност, с малък запас. Humidity е вътрешната влажност, 0–100%. Tanks е чиста вода, сива вода и тоалетна на една графика 0–100%. Линията спира там, където няма отчети. Events записва потвърдена смяна: светлини, кръгове на подовото, печка (включително режим и грешка), сцени и уредите, които те превключват, хладилник, бойлер (включително термостата), аларма, врати и периметър само докато охраната е активна. From е Dashboard, Button, Auto или името на сцената. Details пази допълнителното, например причината за сирената. Таблицата показва последните 100, а Older зарежда следващите 100. Filter се отваря за последните 3 дни, от 00:00 на първия до 23:59 днес, и стеснява по период, какво се е сменило и източника. Сцените са един източник. Стартът на сцена не е отделен ред. Интервали: 30 мин, 1 ч, 6 ч, 12 ч, 24 ч, 7 дни. Токът на батерията и Charging се мащабират по отчетите и винаги включват 0 A. Процентите остават на 0–100. От енергийната диаграма батерията отваря SOC. MPPT, солар, AC charger и DC-DC отварят същата графика Charging само с тяхната линия. Двата MPPT и двете соларни групи ползват линията Solar. Останалите линии остават в легендата и могат да се включат.

### 3. **ESP32 Модули**

- **PlatformIO** + Arduino C++
- **MQTT** с heartbeat и `force_update`
- **Модули**:
  - **module-1** — вътрешна/външна температура, влажност, сива вода
  - **module-2** — LED ленти, motion, ambient реле
  - **module-3** — подово отопление + нивелиране
  - **module-4** — клапи + маса
  - **module-5** — релета за уреди (помпа, инвертор, …) + урина + tablet backlight
  - **module-6** — Victron Instant Readout + AAOBOSI fridge (захранващо реле + BLE)
  - **module-7** — чиста вода
  - **module-8** — аларма (зони, сирена, CAN врати)

## Структура

```
smartCamper/
├── backend/
├── frontend/
├── esp32-modules/        # module-1 … module-8 (+ test)
├── CAN_SIGNALS.md
├── FUTURE_IDEAS.md
└── update-from-git.sh
```

## Стартиране

### Backend

```bash
cd backend && npm install && npm start
```

Порт **3000** (HTTP + WebSocket). MQTT обикновено **1883**.

### Frontend

```bash
cd frontend && npm install && npm run dev
```

Dev: **5174**. На Pi production build се сервира от backend.

### ESP32

```bash
cd esp32-modules/module-6   # пример
pio run --target upload
```

Подробности: `README.md` / `README_BG.md` във всеки модул.

## Комуникация

- **MQTT**: ESP32 ↔ Backend
- **WebSocket**: Frontend ↔ Backend
- Мост: MQTT → Socket.io (`sensorUpdate`, `victronStatusUpdate`, `fridgeStatusUpdate`, …)

Теми: `smartcamper/sensors/<moduleId>/…` и `smartcamper/commands/<moduleId>/…`.

## Документация

| Документ | Съдържание |
| -------- | ---------- |
| `backend/README.md` / `README_BG.md` | WebSocket, MQTT мост, history API |
| Settings → Help | Същите README файлове на цял екран (влизат във frontend build, по подразбиране на английски) |
| `esp32-modules/module-*/README*.md` | Хардуер и MQTT по модул |
| `esp32-modules/module-6/FRIDGE_BLE.md` | Fridge BLE протокол |
| `RASPBERRY_PI_COMMANDS.md` | Управление на Pi |
| `FUTURE_IDEAS.md` | Идеи за по-късно |
| `QUICK_START_PROMPT.md` | Правила за работа с AI |

Английски overview: `README.md`.

## Особености

- Real-time сензори, осветление, климат, уреди
- Еко / Комфорт за печката в бекенда (module-4 остава start / степен / stop). Въоръжена и в момента изгасена се вижда като Standby: син пръстен, празен пламък, не като Off
- Victron енергия (солар, shunt, Orion, **AC зарядно**)
- Бойлер активен при инвертор **или** живо shore AC зарядно; auto-off само когато и двете липсват
- Хладилник: захранване + BLE режим/температури (module-6)
- Аларма (module-8)
- Офлайн: backend сервира frontend
- Автоматично WiFi / MQTT reconnect
