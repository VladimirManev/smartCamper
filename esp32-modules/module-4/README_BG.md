# Module-4: Отопление — клапи, маса и Autoterm UART

ESP32 модул за клапите за разпределение на въздуха, повдигането на масата и (планиран) сериен мост към Autoterm Air 2D на същата платка — един Wi‑Fi клиент към SoftAP на Pi.

## Преглед

- **Клапи** — 5× серво SG90 + бутони. Ъгли 0° / 45° / 90° през MQTT или локални бутони (работи офлайн).
- **Маса** — 2 релета (нагоре/надолу) + 2 бутона. Движение при задържане, двоен клик за автоматично движение, MQTT команди.
- **Autoterm Air 2D** — UART мост на GPIO **34 / 27 / 32 / 33** плюс MQTT управление by-power (start / set_power / stop). Режимите thermostat и vent са само за наблюдение (STOP е позволен).

## Хардуерна конфигурация

### Пинове

Класически ESP32 DevKit (USB отдолу). Пиновете за клапите и масата са същите като при предишната инсталация.

| Компонент                    | Пин | Тип    | Бележки |
| ---------------------------- | --- | ------ | ------- |
| Клапа 0 серво (Front)        | 26  | Изход  | Сигнал SG90 |
| Клапа 0 бутон                | 4   | Вход   | INPUT_PULLUP |
| Клапа 1 серво (Rear)         | 5   | Изход  | |
| Клапа 1 бутон                | 16  | Вход   | |
| Клапа 2 серво (Bath)         | 12  | Изход  | |
| Клапа 2 бутон                | 17  | Вход   | |
| Клапа 3 серво (Shoes)        | 13  | Изход  | |
| Клапа 3 бутон                | 18  | Вход   | |
| Клапа 4 серво (Cockpit)      | 14  | Изход  | |
| Клапа 4 бутон                | 19  | Вход   | |
| Реле маса нагоре             | 21  | Изход  | NO → + |
| Реле маса надолу             | 22  | Изход  | NO → + |
| Бутон маса нагоре            | 23  | Вход   | INPUT_PULLUP |
| Бутон маса надолу            | 25  | Вход   | INPUT_PULLUP |
| Autoterm панел RX            | 34  | Вход   | Ляв хедър, само вход |
| Autoterm панел TX            | 27  | Изход  | Ляв хедър |
| Autoterm печка RX            | 32  | Вход   | Ляв хедър |
| Autoterm печка TX            | 33  | Изход  | Ляв хедър |

Дефиниции в `src/Config.h`: `DAMPER_*`, `TABLE_*`, `AUTOTERM_*`.

### Имена на клапите

| Индекс | Име     | Място            |
| ------ | ------- | ---------------- |
| 0      | Front   | Предна зона      |
| 1      | Rear    | Задна зона       |
| 2      | Bath    | Баня             |
| 3      | Shoes   | Шкаф за обувки   |
| 4      | Cockpit | Шофьорска кабина |

### Свързване на серво (SG90)

- Червен → 5V
- Кафяв/черен → GND
- Жълт/оранжев → GPIO на сервото

### Свързване на бутон

- Едната страна → GPIO, другата → GND, `INPUT_PULLUP` на ESP.

### Autoterm UART (ADuM1201)

Директните TX/RX жици панел↔печка са прекъснати. ESP ги свързва отново през два изолатора ADuM1201. Същата схема като лабораторния sniffer (проверена: мост + инжектиране във vent).

```
Comfort Control TX ---- ADuM#1 VIA (7) ---- VOA (2) ---- ESP32 GPIO 34 RX
Comfort Control RX ---- ADuM#1 VOB (6) ---- VIB (3) ---- ESP32 GPIO 27 TX

Air 2D TX ------------- ADuM#2 VIA (7) ---- VOA (2) ---- ESP32 GPIO 32 RX
Air 2D RX ------------- ADuM#2 VOB (6) ---- VIB (3) ---- ESP32 GPIO 33 TX
```

| Порт   | UART  | RX | TX |
| ------ | ----- | -- | -- |
| Панел  | UART1 | 34 | 27 |
| Печка  | UART2 | 32 | 33 |

- Скорост: **9600 8N1** (`AUTOTERM_BAUD`)
- Захранването на панела и печката остава на собствените им +12 V / GND
- ADuM: VDD1 = 3.3 V (ESP), VDD2 = ~5 V, общ GND с ESP (или изолиран VDD2, ако се ползва тази схема)
- Горивна помпа / вентилатор / подгревна свещ / защитите остават в оригиналния ECU
- MQTT статус: `smartcamper/sensors/module-4/autoterm/status`
- MQTT команди: `.../autoterm/start|set_power|stop` (само by-power; STOP винаги)
- По желание USB лог на декодирането: `AUTOTERM_LOG_DECODE` в `Config.h`

## Архитектура

- **ModuleManager** — мрежа, MQTT, heartbeat, команди
- **DamperManager** / **DamperController** / **ServoController**
- **TableManager** / **TableController**
- **SensorManager** — координира клапите и масата
- **CommandHandler**, **NetworkManager**, **MQTTManager**, **HeartbeatManager**
- **AutotermBridge** — мост панел ↔ печка, парсване на статус, инжектиране by-power

## Конфигурация

Редактира се `src/Config.h`:

- WiFi / MQTT брокер
- `NUM_DAMPERS` (5)
- Пинове за серво и бутон на клапите
- Пинове и времена за масата:
  - `TABLE_DOUBLE_CLICK_TIMEOUT` — 500 ms
  - `TABLE_AUTO_MOVE_DURATION` — **20000 ms** (двоен клик / автоматично движение)
  - `TABLE_START_DELAY` — 600 ms
- Autoterm: `AUTOTERM_PANEL_RX_PIN` 34, `AUTOTERM_PANEL_TX_PIN` 27, `AUTOTERM_HEATER_RX_PIN` 32, `AUTOTERM_HEATER_TX_PIN` 33, `AUTOTERM_BAUD` 9600

## Компилиране и качване

```bash
cd esp32-modules/module-4
pio run -t upload
pio device monitor
```

## MQTT теми

### Публикувани (статус)

| Тема | Съобщение | Кога |
| ---- | --------- | ---- |
| `smartcamper/sensors/module-4/damper/{index}/angle` | `{"angle": 45}` | Когато сервото стигне целта |
| `smartcamper/sensors/module-4/table/direction` | `{"direction":"up","autoMoving":true}` | При промяна (`up` / `down` / `stopped`) |
| `smartcamper/sensors/module-4/autoterm/status` | `{"state":"running","mode":"by-power","power":5,"errorCode":0,"heaterTemp":45,"battery":13.4,"controlLocked":false}` | При промяна; `power` е UI 1..10 (по жицата 0..9); низ `error`, когато `errorCode` ≠ 0 |

### Абонирани (команди)

| Тема | Payload | Действие |
| ---- | ------- | -------- |
| `smartcamper/commands/module-4/damper/{index}/set_angle` | `{"type":"damper","index":0,"action":"set_angle","angle":45}` | Ъгъл 0–180°, индекс 0–4 |
| `smartcamper/commands/module-4/table/move_up` | `{"type":"table","action":"move_up"}` | Нагоре, докато се държи |
| `smartcamper/commands/module-4/table/move_down` | `{"type":"table","action":"move_down"}` | Надолу, докато се държи |
| `smartcamper/commands/module-4/table/stop` | `{"type":"table","action":"stop"}` | Спиране |
| `smartcamper/commands/module-4/table/move_up_auto` | `{"type":"table","action":"move_up_auto"}` | Автоматично нагоре за `TABLE_AUTO_MOVE_DURATION` (20 s) |
| `smartcamper/commands/module-4/table/move_down_auto` | `{"type":"table","action":"move_down_auto"}` | Автоматично надолу за 20 s |
| `smartcamper/commands/module-4/autoterm/start` | `{"type":"autoterm","action":"start","power":5}` | START by-power; `power` 1..10 (отказва се, ако vent/thermostat е активен) |
| `smartcamper/commands/module-4/autoterm/set_power` | `{"type":"autoterm","action":"set_power","power":7}` | Смяна на мощност 1..10, докато by-power работи |
| `smartcamper/commands/module-4/autoterm/stop` | `{"type":"autoterm","action":"stop"}` | STOP (във всеки режим) |
| `smartcamper/commands/module-4/force_update` | `{}` | Повторно публикуване на статус за клапи, маса и Autoterm |

### Heartbeat

| Тема | Съобщение | Интервал |
| ---- | --------- | -------- |
| `smartcamper/heartbeat/module-4` | `{"timestamp":…,"moduleId":"module-4","uptime":…,"wifiRSSI":…}` | 10 s |

## Работа на клапите

- **Клик на бутон** — цикъл 0° → 45° → 90° → 0° (debounce 50 ms, работи офлайн)
- **Серво** — плавно движение (~2–3 s за 0–90°), стъпки по 5° / 150 ms, обхват 0–180°
- **Позиции** — 0° затворена, 45° наполовина, 90° отворена
- **Безопасност** — поне една клапа на 90°, или поне две на ≥45°, преди да се затваря още

## Управление на масата

### Физически бутони

- **Задържане** — движи, докато бутонът е натиснат
- **Двоен клик** (до 500 ms) — автоматично движение за **20 s** (`TABLE_AUTO_MOVE_DURATION`)
- Всеки бутон по време на автоматично движение спира веднага
- 600 ms забавяне преди старт (прозорец за двоен клик), debounce 50 ms
- Работи офлайн

### Frontend / MQTT

- Единичен клик в UI → автоматично движение (20 s); нов клик → спиране
- `move_up` / `move_down` = движение при задържане; `*_auto` = по време; `stop` = спиране
- Релетата нагоре и надолу никога не са активни едновременно
- **Status панел** (tablet): последен въртящ се слайд, докато печката пали, грее, вентилира, гасне или е в Standby на Eco/Comfort. Показва режим, статус, вътрешната температура, целта при Eco/Comfort, стълбчета за степента и петте клапи. Скрит е, когато печката е спряна и няма включена програма.

## Инсталация

1. Качване на фърмуера (`pio run -t upload`)
2. Сериен монитор — WiFi, MQTT, логове за клапи и маса
3. Табло — UI за клапите, heartbeat (синьо онлайн / червено офлайн), локални бутони без мрежа

## Отстраняване на проблеми

### Няма WiFi

- SSID/парола в `src/Config.h`, SoftAP `SmartCamper` е пуснат, грешки в серийния монитор

### Няма MQTT

- IP на брокера `192.168.4.1`, Pi/MQTT работи, ping от мрежата на модула

### Сервото не мърда

- VCC / GND / сигнал на пина от таблицата по-горе (не GPIO 2)
- 5 V към сервото, валиден ъгъл 0–180°, логове в серийния монитор

### Бутонът не работи

- GPIO → бутон → GND, да не е заседнал; работи и без мрежа

### Autoterm

- Comfort Control „no link“ → провери TX пътя на ADuM (VIB→VOB), общ GND, 3.3 V / 5 V на ADuM
- Потвърди скорост 9600; кадри на панела `AA 03`, на печката `AA 04`
- При старт логът трябва да покаже `Autoterm bridge ready`
- За подробен лог на кадрите сложи `AUTOTERM_LOG_DECODE true` и качи фърмуера отново

## Офлайн работа

Бутоните на клапите и масата работят без WiFi/MQTT. Статусът се публикува след повторно свързване. Автоматично пресвързване на всеки няколко секунди.

## Статус

- ✅ WiFi, MQTT, heartbeat, команди
- ✅ 5 клапи + бутони + правило за безопасност
- ✅ Повдигане на масата (релета, бутони, MQTT)
- ✅ Autoterm мост + MQTT by-power (34/27/32/33)
- ✅ Само by-power. Еко / Комфорт за кабината се смятат в бекенда, не в този модул
