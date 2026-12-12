# SmartCamper Frontend

React приложение за управление и мониторинг на SmartCamper системата.

## Технологии

- **React** - UI библиотека
- **Vite** - Build tool и dev server
- **Socket.io Client** - Real-time комуникация с backend
- **Font Awesome** - Икони

## Компоненти

### Основни компоненти

- **App.jsx** - Главен компонент, координира всички функционалности
- **StatusIcons** - Показва статус на backend връзката и WiFi сигнал индикатори за модулите
- **SignalIndicator** - Индикатор за WiFi сигнал (номер на модула + 4 чертички за сила на сигнала)
- **SensorCard** - Карта за показване на сензорни данни (температура, влажност)
- **GrayWaterTank** - Визуализация на нивото на сивата вода
- **LEDCard** - Контрол на LED ленти
- **Scenes** — Cinema включва лентата на спалнята на 20% в случаен цвят от седемте на дъгата (червен, оранжев, жълт, зелен, син, индиго, виолетов). Чавката Bedroom color 20% е включена по подразбиране
- **FloorHeatingCard** - Контрол на подово отопление
- **AutotermCard** - Печка. Еко или Комфорт, докато горелката е изгасена, се показват като Standby: син пръстен и празен пламък в менюто, статус Standby в модала. Дългото натискане разоръжава

### Custom Hooks

- **useSocket** - Управление на Socket.io връзката
- **useModuleStatus** - Следене на статуса на модулите (online/offline, RSSI)
- **useSensorData** - Получаване и управление на сензорни данни
- **useLEDController** - Управление на LED ленти и релета
- **useFloorHeating** - Управление на подово отопление
- **useBatterySystem** - Victron snapshot → energy diagram (вкл. AC charger live/stale)
- **useApplianceController** - Релета (уреди); fridge power (index 2) идва от module-6 чрез backend
- **useFridge** - Fridge BLE status (`fridgeStatusUpdate`) + `fridgeCommand`
- **useSystemWarnings** - Tablet предупреждения (edge + cooldown + звук + wake/restore на дисплея). Първо правило: тоалетна ≥100%

### System warnings (tablet)

- Само **tablet landscape**. Камбанка горе вдясно: tap = mute, long-press = Events с филтър From = Warnings (нулира unread badge)
- Backend записва warning events (From = Warnings) с latch; frontend показва същия набор на tablet
- Правила: Toilet ≥100% (clear ≤0%); Fresh ≤15% (clear >35%); Gray ≥75% (clear ≤45%); Battery ≤20% (clear >25%, + badge на картата); Gray frost <4°C (clear ≥6°C)
- Mute: без звук и без wake; ако дисплеят вече е on — панелът се показва 30 s; ако е off — само unread badge веднага
- Warning замества десния панел; OK = видяно; без OK до 30 s → втори звук (ако не е mute и ако Warnings е включен) → unread badge (`9+`)
- Settings → Sounds: общ Volume (0–100%, важи и за Welcome) + чавка и тон за Warnings, Door open, Switch on и Switch off (синтетични + WAV от `assets/sounds`). Всички предупреждения делят един тон. Врата свири само при отваряне. Switch on/off е за осветление, уреди, подово и печката; клапите са без звук. Сцената пуска един път тона на Switch on. Камбанката заглушава всички. Изборът се помни в браузъра
- Settings → Welcome: на таблета, само при отваряне на плъзгащата врата, ако екранът не е пипан избраното време (по подразбиране 6 часа; Always е без изчакване). По-дълги тона, отделни от Sounds (WAV от `assets/welcome`: Epic, Intro transition). Картини: Ducato (по подразбиране) и Fiat. Ducato: ~2 s fade-in на dark, после L/D/L/D/L/D/L (0.2/0.2/0.2/0.8/0.2/0.2/0.2 s), dark 2 s, после ~1 s fade към менюто. Fiat: центрирано лого (~2/3 височина), ~2 s fade-in, 3 s hold, ~2 s fade към менюто. Preview пуска същото без quiet timer. Докосване или краят на анимацията маха картината. Часовникът се пази в браузъра
- Events What: Toilet, Fresh water, Gray water, Battery; From → Warnings
- Правила: `src/constants/systemWarnings.js`; тонове: `src/utils/playWarningSound.js`; настройки: `src/constants/soundSettings.js`

### Logs

- Карта Logs в главното меню. Вътре са SOC, Charging, Current, Temp, Humidity, Tanks и Events. Иконите остават активни и когато всички модули са offline
- Charging е една графика с четири линии: Solar, DC-DC, Landstrom и Total (сборът). Легендата е под графиката и показва цвета и амперите в избрания момент. Докосване на ред скрива или показва линията; последната видима остава. Оста се мащабира по видимите линии и винаги включва 0 A
- Temp е една графика с Indoor, Outdoor, Battery и Boiler (долният сензор). Оста следва най-ниската и най-високата видима стойност, с малък запас. Легендата се държи по същия начин
- Humidity е вътрешната влажност, една линия от 0 до 100%
- Tanks е една графика с Fresh, Gray и Toilet, ос 0–100%. Легендата скрива и показва линиите по същия начин
- Линията на графиката не се чертае през интервал без отчети
- Events е таблица: Time, What, State, From, Details. Показва последните 100. Older зарежда следващите 100. Filter се отваря за последните 3 дни, от 00:00 на първия до 23:59 днес, с What и From. From е Dashboard, Button, Auto, Warnings или името на сцената. Чавката Scenes вади всички сцени; Warnings — системните предупреждения (напр. Toilet 100%). What включва и Toilet. След сцена се пишат уредите, които тя е включила или изключила, без отделен ред за старта
- В енергийната диаграма MPPT, Solar, AC Charger и DC-DC отварят графиката Charging. Надписите им са същите като на останалите възли. Видима е само линията на натиснатото устройство: MPPT и Solar отварят Solar, DC-DC отваря DC-DC, AC Charger отваря Landstrom. Останалите линии са в легендата и могат да се включат
- Current е нетният ток на батерията. Оста се мащабира по отчетите и винаги включва 0 A
- Всяка отваря модал около 90% от екрана (и на таблет, върху целия екран)
- Интервал: 30 мин, 1 ч, 6 ч, 12 ч, 24 ч или 7 дни
- Докосване или плъзгане по графиката мести маркера и показва часа и стойността
- SOC се отваря и от батерията в енергийната диаграма или от статус слайда

### Fridge UI

- Картата е **inactive** когато **module-6** е offline; long-press power → module-6 реле
- `FridgeModalContent` — tap зона → +/− с **1.5 s** debounce; spinner докато ESP приложи командата (~20 s timeout)
- ECO/MAX със същия pending/confirm поток
- Age ред: колко секунди от последен MQTT + интервал; след **45 s** → Stale и тирета (—)
- Status carousel: read-only fridge slide; power OFF → „OFF“
- Подробности: `esp32-modules/module-6/FRIDGE_BLE.md`

### Boiler / 230 V

Бойлерът (relay 4) се управлява с правила в `src/constants/appliances.js`:

- Включване само при **инвертор ON** или **живо AC зарядно** (shore power от module-6)
- Гаси се автоматично само когато **и двата** 230 V източника липсват
- Подробности: `esp32-modules/module-5/README.md` → Boiler ↔ 230 V
- Status carousel: слайд без +/−. Вкл, 30° и 60° само показват режима. Заданието се вижда само при поддържане

## Help

Settings → **Help** е dropdown като останалите настройки. Избраният README се отваря на цял екран. Текстът се вгражда при `npm run build` (`?raw`). Езикът по подразбиране е английски, с превключване към български където има `README_BG.md`. **Schematics** показва таблото с предпазители и двете релейни платки една до друга. Единичният кабел е отгоре. Канал 1 на релетата е отдолу.

## WiFi Сигнал Индикатор

Всеки модул показва индикатор за сила на WiFi сигнала:

- **Номер на модула** - Показва кой модул е (1, 2, 3)
- **4 чертички** - Първата е най-къса, последната най-висока
- **Цветове**:
  - **Син** - Модулът е online
  - **Червен** - Модулът е offline
- **Запълване на чертичките** според RSSI:
  - **4 чертички** (всички пълни): -30 до -50 dBm (отличен сигнал)
  - **3 чертички**: -50 до -60 dBm (много добър сигнал)
  - **2 чертички**: -60 до -70 dBm (добър сигнал)
  - **1 чертичка** (само първата): -70 до -80 dBm (слаб сигнал)
  - **0 чертички**: под -80 dBm или няма WiFi
- **Незапълнените чертички** са сиви

## Стартиране

```bash
cd frontend
npm install
npm run dev
```

Приложението стартира на `http://localhost:5174`

## Build за production

```bash
npm run build
```

Build файловете се генерират в `dist/` директорията.
