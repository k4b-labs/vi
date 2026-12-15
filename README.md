<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/vi-logo-dark.png">
    <img src="docs/brand/vi-logo-light.png" alt="Vi" width="320">
  </picture>
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/marketplace_repository/?owner=k4b-labs&repository=vi&category=integration"><img src="https://my.home-assistant.io/badges/marketplace_repository.svg" alt="Open in Home Assistant Marketplace"></a>
  <a href="https://github.com/k4b-labs/vi/releases"><img src="https://img.shields.io/github/v/release/k4b-labs/vi" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/k4b-labs/vi" alt="License"></a>
</p>

# Vi – glass design system for Home Assistant

**Vi** turns Home Assistant into one consistent, dark glass interface: 42 cards for lights, climate, energy, security, media and more, a **Vi Settings** page that styles the whole of Home Assistant, and a visual editor for every card. It is a single integration from the Home Assistant Marketplace – no card-mod, no extra resources, nothing loaded from the internet.

*[Česky ↓](#cesky)*

<p align="center">
  Do you like my work? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#cards">Cards</a> · <a href="#installation">Installation</a> · <a href="#vi-settings">Vi Settings</a> · <a href="#customization">Customization</a> · <a href="#support">Support</a></b></p>

## Highlights

- **One look everywhere.** Dark glass with an accent gradient. Colours, shape, font, shadows and effects are design tokens (`--vi-*`) set once in Vi Settings and used by every card.
- **Default look, my look, custom look.** An admin sets the *default look* for everyone, every user can change *my look* (it follows them to all their devices), and any card can have its own *custom look*. *Use default look* brings a card back to the shared style.
- **A visual editor for every card** with live preview, three levels (Essential, Basic, Advanced) and the same sections in the same place on every card: Entity, Content, Behavior, Presets and values, Appearance, Layout, Advanced.
- **Cards that adapt to their width** (phone, tablet, wall panel), with a compact and a minimal layout, 44 px touch targets, keyboard access and reduced motion support.
- **Every state handled:** on, off, unavailable and a missing entity – a card never breaks the dashboard.
- **Works offline and on old tablets** (Chrome / Android WebView 119 and newer).
- **12 languages**, following the language set in Home Assistant.

## Cards

<!-- cards:start -->
### Lights and controls

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/svetlo-380.png"><img src="docs/snimky/svetlo-380.png" width="200" alt="Light"></a> | **[Light](docs/cards/light.md)**<br>Brightness on a dial, white temperature or colour, presets; also two lights in one fixture. |
| <a href="docs/snimky/rezim-380.png"><img src="docs/snimky/rezim-380.png" width="200" alt="Mode"></a> | **[Mode](docs/cards/mode.md)**<br>Switch, dial, slider and presets (party mode, ventilation, pool). |
| <a href="docs/snimky/prepinac-380.png"><img src="docs/snimky/prepinac-380.png" width="200" alt="Switch"></a> | **[Switch](docs/cards/switch.md)**<br>Plug, switch, automation, fan: a big toggle, power and more values. |
| <a href="docs/snimky/tlacitko-380.png"><img src="docs/snimky/tlacitko-380.png" width="200" alt="Button"></a> | **[Button](docs/cards/button.md)**<br>A small card with just an icon or a state; tap toggles. |
| <a href="docs/snimky/sceny-380.png"><img src="docs/snimky/sceny-380.png" width="200" alt="Scenes and scripts"></a> | **[Scenes and scripts](docs/cards/scenes.md)**<br>Grid of tiles: scenes, scripts, buttons. Active scene highlighted, running script can be stopped. |
| <a href="docs/snimky/rolety-380.png"><img src="docs/snimky/rolety-380.png" width="200" alt="Covers and pergola"></a> | **[Covers and pergola](docs/cards/cover.md)**<br>Blinds, shutters, awnings, pergolas, gates: position, tilt, presets |
| <a href="docs/snimky/ventilator-380.png"><img src="docs/snimky/ventilator-380.png" width="200" alt="Fan"></a> | **[Fan](docs/cards/fan.md)**<br>Fan, air purifier and humidifier: speed, presets, oscillation, target humidity, air quality, filter and water. |
| <a href="docs/snimky/casovac-380.png"><img src="docs/snimky/casovac-380.png" width="200" alt="Timer"></a> | **[Timer](docs/cards/timer.md)**<br>Timer: large countdown with a progress bar, start, pause, cancel, duration presets, add a minute and Done. |

### Climate and water

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/termostat-380.png"><img src="docs/snimky/termostat-380.png" width="200" alt="Thermostat"></a> | **[Thermostat](docs/cards/thermostat.md)**<br>Thermostat, air conditioner, TRV: target temperature on the dial, − / +, presets and modes. |
| <a href="docs/snimky/topeni-380.png"><img src="docs/snimky/topeni-380.png" width="200" alt="Heating"></a> | **[Heating](docs/cards/heating.md)**<br>Heating system diagram: heat pump, boilers, hot water, buffer, house, circulation, pipes by flow |
| <a href="docs/snimky/krivka-380.png"><img src="docs/snimky/krivka-380.png" width="200" alt="Heating curve"></a> | **[Heating curve](docs/cards/heating-curve.md)**<br>Weather compensation curve with two points, correction and arrows |
| <a href="docs/snimky/rekuperace-380.png"><img src="docs/snimky/rekuperace-380.png" width="200" alt="Ventilation"></a> | **[Ventilation](docs/cards/ventilation.md)**<br>Heat recovery ventilation unit: fan level, presets (Auto, Boost), four temperatures with efficiency, filter, bypass, CO₂ and humidity. |
| <a href="docs/snimky/bazen-380.png"><img src="docs/snimky/bazen-380.png" width="200" alt="Pool"></a> | **[Pool](docs/cards/pool.md)**<br>Pool: water temperature with ideal zone, water measurements, devices with a second state entity |
| <a href="docs/snimky/zavlazovani-380.png"><img src="docs/snimky/zavlazovani-380.png" width="200" alt="Irrigation"></a> | **[Irrigation](docs/cards/irrigation.md)**<br>Irrigation zones: what is running and how long is left, run duration, rain delay, rain chip from the forecast, soil moisture, next run and Stop all. |

### Energy and devices

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/energie-380.png"><img src="docs/snimky/energie-380.png" width="200" alt="Energy"></a> | **[Energy](docs/cards/energy.md)**<br>Solar, battery, grid and appliances: energy flow in a diagram or on a photo of your house. |
| <a href="docs/snimky/domaci-baterie-380.png"><img src="docs/snimky/domaci-baterie-380.png" width="200" alt="Home battery"></a> | **[Home battery](docs/cards/storage.md)**<br>Home storage and BMS: state of charge with target and reserve, charging / discharging, time estimate, statistics, graph, cells with balancing, inverter modes, grid charge, discharge and target SoC. |
| <a href="docs/snimky/nabijecka-380.png"><img src="docs/snimky/nabijecka-380.png" width="200" alt="EV charger"></a> | **[EV charger](docs/cards/charger.md)**<br>EV charger (wallbox): state, power and session energy, start and stop, current, modes and the car battery with its limit. |
| <a href="docs/snimky/auto-380.png"><img src="docs/snimky/auto-380.png" width="200" alt="Car"></a> | **[Car](docs/cards/car.md)**<br>Car: range, battery or fuel, charging, locking, climate, doors and windows, tyres |
| <a href="docs/snimky/baterie-380.png"><img src="docs/snimky/baterie-380.png" width="200" alt="Batteries"></a> | **[Batteries](docs/cards/battery.md)**<br>Device batteries at a glance: found automatically, low ones on top, colour by level, low only, exclusions. For a solar home battery use the Home battery card. |
| <a href="docs/snimky/spotrebic-380.png"><img src="docs/snimky/spotrebic-380.png" width="200" alt="Appliance"></a> | **[Appliance](docs/cards/appliance.md)**<br>Washer, dryer, dishwasher: program state, program, time left and finish time, progress, door; a plugged-in appliance by power. |
| <a href="docs/snimky/robot-380.png"><img src="docs/snimky/robot-380.png" width="200" alt="Robot"></a> | **[Robot](docs/cards/robot.md)**<br>Vacuum and mower: clean, pause, dock, rooms, battery, consumables, map |

### Security

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/zamek-380.png"><img src="docs/snimky/zamek-380.png" width="200" alt="Lock, gate and garage"></a> | **[Lock, gate and garage](docs/cards/lock.md)**<br>Door locks, garage doors and gates: lock, unlock, open, code, door sensor |
| <a href="docs/snimky/zabezpeceni-380.png"><img src="docs/snimky/zabezpeceni-380.png" width="200" alt="Security"></a> | **[Security](docs/cards/alarm.md)**<br>Alarm: arm home, away, night, disarm, big keypad, open windows |
| <a href="docs/snimky/kamera-380.png"><img src="docs/snimky/kamera-380.png" width="200" alt="Camera"></a> | **[Camera](docs/cards/camera.md)**<br>Camera image, live view window, switches below the image, PTZ, motion |

### Media and pictures

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/audio-380.png"><img src="docs/snimky/audio-380.png" width="200" alt="Media"></a> | **[Media](docs/cards/media.md)**<br>Receiver, speaker, soundbar, TV: volume on the dial, mute, sources, sound modes, playback and zones. |
| <a href="docs/snimky/foto-380.png"><img src="docs/snimky/foto-380.png" width="200" alt="Photo frame"></a> | **[Photo frame](docs/cards/photo.md)**<br>Photos from media folders, transitions, clock, screensaver |
| <a href="docs/snimky/obrazek-380.png"><img src="docs/snimky/obrazek-380.png" width="200" alt="Picture"></a> | **[Picture](docs/cards/picture.md)**<br>Room picture with values, buttons and state layers |
| <a href="docs/snimky/pocasi-380.png"><img src="docs/snimky/pocasi-380.png" width="200" alt="Weather"></a> | **[Weather](docs/cards/weather.md)**<br>Now, hourly and daily forecast, rain and radar |

### Information

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/senzor-380.png"><img src="docs/snimky/senzor-380.png" width="200" alt="Sensor"></a> | **[Sensor](docs/cards/sensor.md)**<br>Temperature, humidity, power, doors: value, trend, graph and colours by value. |
| <a href="docs/snimky/graf-380.png"><img src="docs/snimky/graf-380.png" width="200" alt="Graph"></a> | **[Graph](docs/cards/graph.md)**<br>History, daily bars, progress bars and rings: several entities, cursor, periods, comparison. |
| <a href="docs/snimky/entity-380.png"><img src="docs/snimky/entity-380.png" width="200" alt="Entities"></a> | **[Entities](docs/cards/entities.md)**<br>A list of rows: switches, lights, sensors, covers, scenes. Headings, chips, switch-all. |
| <a href="docs/snimky/kalendar-380.png"><img src="docs/snimky/kalendar-380.png" width="200" alt="Calendar"></a> | **[Calendar](docs/cards/calendar.md)**<br>Agenda from several calendars by day, week strip, add event and waste collection as tiles “tomorrow”, “in 5 days”. |
| <a href="docs/snimky/upozorneni-380.png"><img src="docs/snimky/upozorneni-380.png" width="200" alt="Notifications"></a> | **[Notifications](docs/cards/notify.md)**<br>Home Assistant notifications with dismiss, repairs, available updates and own alerts from entities in one place. |
| <a href="docs/snimky/osoba-380.png"><img src="docs/snimky/osoba-380.png" width="200" alt="Person"></a> | **[Person](docs/cards/person.md)**<br>Where people are: photo, home, away or zone, since when and phone battery. One person or the whole household. |
| <a href="docs/snimky/mistnost-380.png"><img src="docs/snimky/mistnost-380.png" width="200" alt="Room"></a> | **[Room](docs/cards/room.md)**<br>An area as a tile: temperature and humidity, values, presence, open windows and doors, what is playing and quick light switches. Area entities are found automatically. |

### Building blocks

| Preview | Card |
| --- | --- |
| <a href="docs/snimky/okno-380.png"><img src="docs/snimky/okno-380.png" width="200" alt="Settings window"></a> | **[Settings window](docs/cards/settings.md)**<br>Settings rows: switches, values, selects, modes, schedules and a graph |
| <a href="docs/snimky/univerzalni-380.png"><img src="docs/snimky/univerzalni-380.png" width="200" alt="Universal"></a> | **[Universal](docs/cards/template.md)**<br>Your own card from HA templates: primary and secondary text, icon, icon colour and highlight from a template, plus values, presets and a slider. |
| <a href="docs/snimky/hodiny-380.png"><img src="docs/snimky/hodiny-380.png" width="200" alt="Clock"></a> | **[Clock](docs/cards/clock.md)**<br>Wall-tablet header: big time, date, greeting with your name and the weather; second clock in another time zone. |
| <a href="docs/snimky/tiskarna-380.png"><img src="docs/snimky/tiskarna-380.png" width="200" alt="3D printer"></a> | **[3D printer](docs/cards/printer.md)**<br>Bambu Lab, OctoPrint, Klipper and PrusaLink: time left, progress, temperatures, layers, model picture or camera, pause and stop. |
| <a href="docs/snimky/skupiny.png"><img src="docs/snimky/skupiny.png" width="200" alt="Vertical / Horizontal"></a> | **[Vertical / Horizontal](docs/cards/stacks.md)**<br>One glass card with cards side by side (Vi or any). |
| <a href="docs/snimky/popup-380.png"><img src="docs/snimky/popup-380.png" width="200" alt="Popup"></a> | **[Popup](docs/cards/popup.md)**<br>A pop-up window with cards (Vi and others). Opens with a “Navigate” action to its address, e.g. #kitchen. |
<!-- cards:end -->

Each guide has screenshots at 280, 380 and 640 px, an example and all options. More YAML examples are in [docs/priklady](docs/priklady).

## Installation

1. Click the **Open in Home Assistant Marketplace** button above (or open **Marketplace** in Home Assistant and search for **Vi**) and download it.
2. Restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration** and choose **Vi**.
4. Refresh the browser page. **Vi** appears in the sidebar (Vi Settings, admins only) and **Vi** appears in the card picker of every dashboard.

**Requirements:** Home Assistant 2026.11 or newer. The cards run in any current browser and in the Home Assistant app; the oldest supported is Chrome / Android WebView 119.

## Adding a card

Edit a dashboard → **Add card** → **Vi** → pick a card. Vi fills in a suitable entity and opens the visual editor. Every option is also available in YAML; each card guide below has an example.

## Vi Settings

Sidebar → **Vi** (address `/vi`). On the left are the settings groups, on the right a live preview of sample cards in three sizes (phone, tablet, PC). Changes show in the preview right away and everywhere else after **Save**.

| Tab | What you set |
| --- | --- |
| Appearance | colour sets, accent gradient, glass (blur, transparency), background |
| Shape & font | corner radius, spacing, font and sizes |
| Controls | dials, sliders, switches and buttons |
| Effects | glow, shadow, animations |
| Behavior | confirmation of sensitive actions (unlock, gate, garage), haptic feedback |
| Device | profiles for a phone, tablet or wall panel |
| Manage | backup to a file and back, restore the built-in look, level of card editors |

Order of priority: custom look of a card → device profile → my look → default look → built-in value.

## Customization

- **Visual editor:** every card has **Appearance** with the switch *Use default look* and the groups Colours, Shape, Font and Effects.
- **Tokens in YAML:** `style:` (or the per-part `*_tokens`) sets any `--vi-*` token for one card.
- **Own CSS:** `css:` adds CSS inside the card (Shadow DOM), without card-mod.

## Languages

Vi follows the language set in Home Assistant: English and Czech (complete), plus German, French, Spanish, Italian, Polish, Dutch, Portuguese, Ukrainian, Slovak and Japanese. Missing texts fall back to English. Translations live in [frontend/src/i18n](frontend/src/i18n); fixes from native speakers are welcome.

## Support

Vi is free and open source. If you like my work and it saves you time, I'll be glad for your support via GitHub Sponsors – one-time or monthly, GitHub takes no fee from donations by individuals. Vi shows a short reminder in Home Assistant once a month; you can turn it off in the integration options (**Configure**).

<p align="center"><a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a></p>

Found a bug or have an idea? Open an [issue](https://github.com/k4b-labs/vi/issues).

## License

[MIT](LICENSE) © K4B Labs

---

<a id="cesky"></a>

# Vi – skleněný designový systém pro Home Assistant

**Vi** dá Home Assistantu jednotný vzhled tmavého skla: 42 karet pro světla, klima, energii, zabezpečení, média a další, stránku **Nastavení Vi**, která mění styl celého Home Assistantu, a vizuální editor u každé karty. Je to jedna integrace z Home Assistant Marketplace – bez card-mod, bez dalších zdrojů a bez načítání čehokoli z internetu.

*[English ↑](#readme)*

<p align="center">
  Líbí se vám moje práce? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#karty">Karty</a> · <a href="#instalace">Instalace</a> · <a href="#nastavení-vi">Nastavení Vi</a> · <a href="#přizpůsobení">Přizpůsobení</a> · <a href="#podpora-projektu">Podpora</a></b></p>

## Co umí

- **Jeden vzhled všude.** Tmavé sklo s akcentovým přechodem. Barvy, tvar, písmo, stíny a efekty jsou tokeny (`--vi-*`), nastavené jednou v Nastavení Vi a použité všemi kartami.
- **Výchozí vzhled, můj vzhled, vlastní vzhled.** Správce nastaví *výchozí vzhled* pro všechny, každý uživatel si může upravit *můj vzhled* (platí na všech jeho zařízeních) a každá karta může mít *vlastní vzhled*. *Převzít výchozí vzhled* vrátí kartu ke společnému stylu.
- **Vizuální editor u každé karty** s živým náhledem, třemi úrovněmi (Nezbytné, Základní, Pokročilé) a stejnými sekcemi na stejném místě: Entita, Obsah, Chování, Předvolby a hodnoty, Vzhled, Rozložení, Pokročilé.
- **Karty se přizpůsobí své šířce** (telefon, tablet, nástěnný panel), mají zjednodušenou a minimalistickou podobu, dotykové plochy 44 px, ovládání klávesnicí a respektují omezený pohyb.
- **Ošetřené všechny stavy:** zapnuto, vypnuto, nedostupné i chybějící entita – karta nikdy nerozbije přehled.
- **Funguje bez internetu i na starších tabletech** (Chrome / Android WebView 119 a novější).
- **12 jazyků** podle jazyka nastaveného v Home Assistantu.

## Karty

<!-- cards:start -->
### Světla a ovládání

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/svetlo-380.png"><img src="docs/snimky/svetlo-380.png" width="200" alt="Světlo"></a> | **[Světlo](docs/cards/light.md#cesky)**<br>Jas na kruhovém ovladači, teplota bílé nebo barva, předvolby; i dvě světla v jednom svítidle. |
| <a href="docs/snimky/rezim-380.png"><img src="docs/snimky/rezim-380.png" width="200" alt="Režim"></a> | **[Režim](docs/cards/mode.md#cesky)**<br>Vypínač, kruhový ovladač, posuvník a předvolby (párty mód, větrání, bazén). |
| <a href="docs/snimky/prepinac-380.png"><img src="docs/snimky/prepinac-380.png" width="200" alt="Přepínač"></a> | **[Přepínač](docs/cards/switch.md#cesky)**<br>Zásuvka, vypínač, automatizace, ventilátor: velký přepínač, příkon a další hodnoty. |
| <a href="docs/snimky/tlacitko-380.png"><img src="docs/snimky/tlacitko-380.png" width="200" alt="Tlačítko"></a> | **[Tlačítko](docs/cards/button.md#cesky)**<br>Malá karta jen s ikonou nebo stavem; ťuknutí zapne / vypne. |
| <a href="docs/snimky/sceny-380.png"><img src="docs/snimky/sceny-380.png" width="200" alt="Scény a skripty"></a> | **[Scény a skripty](docs/cards/scenes.md#cesky)**<br>Mřížka dlaždic: scény, skripty, tlačítka. Aktivní scéna zvýrazněná, běžící skript jde zastavit. |
| <a href="docs/snimky/rolety-380.png"><img src="docs/snimky/rolety-380.png" width="200" alt="Rolety a pergola"></a> | **[Rolety a pergola](docs/cards/cover.md#cesky)**<br>Rolety, žaluzie, markýzy, pergoly, vrata: poloha, lamely, předvolby |
| <a href="docs/snimky/ventilator-380.png"><img src="docs/snimky/ventilator-380.png" width="200" alt="Ventilátor"></a> | **[Ventilátor](docs/cards/fan.md#cesky)**<br>Ventilátor, čistička vzduchu a zvlhčovač: rychlost, předvolby, kmitání, cílová vlhkost, kvalita vzduchu, filtr a voda. |
| <a href="docs/snimky/casovac-380.png"><img src="docs/snimky/casovac-380.png" width="200" alt="Časovač"></a> | **[Časovač](docs/cards/timer.md#cesky)**<br>Časovač (minutka): velký odpočet s proužkem, spustit, pozastavit, zrušit, předvolby délek, přidat minutu a Hotovo. |

### Klima a voda

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/termostat-380.png"><img src="docs/snimky/termostat-380.png" width="200" alt="Termostat"></a> | **[Termostat](docs/cards/thermostat.md#cesky)**<br>Termostat, klimatizace, termohlavice: cílová teplota na ovladači, − / +, předvolby a režimy. |
| <a href="docs/snimky/topeni-380.png"><img src="docs/snimky/topeni-380.png" width="200" alt="Topení"></a> | **[Topení](docs/cards/heating.md#cesky)**<br>Schéma topné soustavy: čerpadlo, kotle, TUV, akumulace, dům, cirkulace, potrubí podle běhu |
| <a href="docs/snimky/krivka-380.png"><img src="docs/snimky/krivka-380.png" width="200" alt="Ekvitermní křivka"></a> | **[Ekvitermní křivka](docs/cards/heating-curve.md#cesky)**<br>Ekvitermní křivka se dvěma body, korekcí a šipkami |
| <a href="docs/snimky/rekuperace-380.png"><img src="docs/snimky/rekuperace-380.png" width="200" alt="Rekuperace"></a> | **[Rekuperace](docs/cards/ventilation.md#cesky)**<br>Větrací jednotka s rekuperací: stupeň větrání, předvolby (Auto, Boost), čtyři teploty s účinností, filtr, bypass, CO₂ a vlhkost. |
| <a href="docs/snimky/bazen-380.png"><img src="docs/snimky/bazen-380.png" width="200" alt="Bazén"></a> | **[Bazén](docs/cards/pool.md#cesky)**<br>Bazén: teplota vody s ideální zónou, měření vody, zařízení s druhou entitou stavu |
| <a href="docs/snimky/zavlazovani-380.png"><img src="docs/snimky/zavlazovani-380.png" width="200" alt="Zavlažování"></a> | **[Zavlažování](docs/cards/irrigation.md#cesky)**<br>Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše. |

### Energie a zařízení

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/energie-380.png"><img src="docs/snimky/energie-380.png" width="200" alt="Energie"></a> | **[Energie](docs/cards/energy.md#cesky)**<br>Fotovoltaika, baterie, síť a spotřebiče: tok energie ve schématu nebo na fotce domu. |
| <a href="docs/snimky/domaci-baterie-380.png"><img src="docs/snimky/domaci-baterie-380.png" width="200" alt="Domácí baterie"></a> | **[Domácí baterie](docs/cards/storage.md#cesky)**<br>Domácí úložiště a BMS: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, statistiky, graf, články s vyvažováním, režimy střídače, nabít ze sítě, vybíjet a cílové SoC. |
| <a href="docs/snimky/nabijecka-380.png"><img src="docs/snimky/nabijecka-380.png" width="200" alt="Nabíječka"></a> | **[Nabíječka](docs/cards/charger.md#cesky)**<br>Nabíječka auta (wallbox): stav, výkon a energie relace, start a stop, proud, režimy a baterie auta s limitem. |
| <a href="docs/snimky/auto-380.png"><img src="docs/snimky/auto-380.png" width="200" alt="Auto"></a> | **[Auto](docs/cards/car.md#cesky)**<br>Auto: dojezd, baterie nebo palivo, nabíjení, zamykání, klimatizace, dveře a okna, pneumatiky |
| <a href="docs/snimky/baterie-380.png"><img src="docs/snimky/baterie-380.png" width="200" alt="Baterie"></a> | **[Baterie](docs/cards/battery.md#cesky)**<br>Přehled baterií zařízení: najdou se samy, slabé nahoře, barva podle úrovně, jen slabé, výjimky. Domácí úložiště u fotovoltaiky má kartu Domácí baterie. |
| <a href="docs/snimky/spotrebic-380.png"><img src="docs/snimky/spotrebic-380.png" width="200" alt="Spotřebič"></a> | **[Spotřebič](docs/cards/appliance.md#cesky)**<br>Pračka, sušička, myčka: stav programu, program, zbývá a hotovo v, průběh, dveře; spotřebič v zásuvce podle příkonu. |
| <a href="docs/snimky/robot-380.png"><img src="docs/snimky/robot-380.png" width="200" alt="Robot"></a> | **[Robot](docs/cards/robot.md#cesky)**<br>Vysavač a sekačka: uklidit, pauza, domů, místnosti, baterie, spotřební díly, mapa |

### Zabezpečení

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/zamek-380.png"><img src="docs/snimky/zamek-380.png" width="200" alt="Zámek, brána a garáž"></a> | **[Zámek, brána a garáž](docs/cards/lock.md#cesky)**<br>Zámky dveří, garážová vrata a brány: zamknout, odemknout, otevřít, kód, čidlo dveří |
| <a href="docs/snimky/zabezpeceni-380.png"><img src="docs/snimky/zabezpeceni-380.png" width="200" alt="Zabezpečení"></a> | **[Zabezpečení](docs/cards/alarm.md#cesky)**<br>Alarm: zajistit doma, pryč, v noci, odjistit, velká klávesnice, otevřená okna |
| <a href="docs/snimky/kamera-380.png"><img src="docs/snimky/kamera-380.png" width="200" alt="Kamera"></a> | **[Kamera](docs/cards/camera.md#cesky)**<br>Obraz kamery, okno s živým obrazem, přepínače pod obrazem, PTZ, pohyb |

### Média a obrázky

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/audio-380.png"><img src="docs/snimky/audio-380.png" width="200" alt="Média"></a> | **[Média](docs/cards/media.md#cesky)**<br>Receiver, reproduktor, soundbar, televize: hlasitost na ovladači, ztlumení, zdroje, zvukové režimy, přehrávání a zóny. |
| <a href="docs/snimky/foto-380.png"><img src="docs/snimky/foto-380.png" width="200" alt="Fotorámeček"></a> | **[Fotorámeček](docs/cards/photo.md#cesky)**<br>Fotky ze složek v Médiích, přechody, hodiny, spořič |
| <a href="docs/snimky/obrazek-380.png"><img src="docs/snimky/obrazek-380.png" width="200" alt="Obrázek"></a> | **[Obrázek](docs/cards/picture.md#cesky)**<br>Obrázek místnosti s hodnotami, tlačítky a vrstvami podle stavu |
| <a href="docs/snimky/pocasi-380.png"><img src="docs/snimky/pocasi-380.png" width="200" alt="Počasí"></a> | **[Počasí](docs/cards/weather.md#cesky)**<br>Teď, po hodinách a po dnech, srážky a radar |

### Přehledy

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/senzor-380.png"><img src="docs/snimky/senzor-380.png" width="200" alt="Senzor"></a> | **[Senzor](docs/cards/sensor.md#cesky)**<br>Teplota, vlhkost, příkon, dveře: hodnota, trend, graf a barvy podle hodnoty. |
| <a href="docs/snimky/graf-380.png"><img src="docs/snimky/graf-380.png" width="200" alt="Graf"></a> | **[Graf](docs/cards/graph.md#cesky)**<br>Historie, sloupce po dnech, pruhy a kruhy: více entit, kurzor, období, porovnání. |
| <a href="docs/snimky/entity-380.png"><img src="docs/snimky/entity-380.png" width="200" alt="Entity"></a> | **[Entity](docs/cards/entities.md#cesky)**<br>Seznam řádků: přepínače, světla, senzory, rolety, scény. Nadpisy, čipy, přepínač všeho. |
| <a href="docs/snimky/kalendar-380.png"><img src="docs/snimky/kalendar-380.png" width="200" alt="Kalendář"></a> | **[Kalendář](docs/cards/calendar.md#cesky)**<br>Agenda z více kalendářů po dnech, týdenní pás, přidání události a svoz odpadu jako dlaždice „zítra“, „za 5 dní“. |
| <a href="docs/snimky/upozorneni-380.png"><img src="docs/snimky/upozorneni-380.png" width="200" alt="Upozornění"></a> | **[Upozornění](docs/cards/notify.md#cesky)**<br>Oznámení Home Assistantu se zavřením, opravy, dostupné aktualizace a vlastní upozornění z entit na jednom místě. |
| <a href="docs/snimky/osoba-380.png"><img src="docs/snimky/osoba-380.png" width="200" alt="Osoba"></a> | **[Osoba](docs/cards/person.md#cesky)**<br>Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost. |
| <a href="docs/snimky/mistnost-380.png"><img src="docs/snimky/mistnost-380.png" width="200" alt="Místnost"></a> | **[Místnost](docs/cards/room.md#cesky)**<br>Oblast jako dlaždice: teplota a vlhkost, hodnoty, přítomnost, otevřená okna a dveře, co hraje a rychlé přepínače světel. Entity oblasti se najdou samy. |

### Stavební díly

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/okno-380.png"><img src="docs/snimky/okno-380.png" width="200" alt="Okno nastavení"></a> | **[Okno nastavení](docs/cards/settings.md#cesky)**<br>Řádky nastavení: vypínače, hodnoty, výběry, režimy, rozvrhy a graf |
| <a href="docs/snimky/univerzalni-380.png"><img src="docs/snimky/univerzalni-380.png" width="200" alt="Univerzální"></a> | **[Univerzální](docs/cards/template.md#cesky)**<br>Vlastní karta ze šablon HA: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník. |
| <a href="docs/snimky/hodiny-380.png"><img src="docs/snimky/hodiny-380.png" width="200" alt="Hodiny"></a> | **[Hodiny](docs/cards/clock.md#cesky)**<br>Hlavička nástěnného tabletu: velký čas, datum, pozdrav se jménem a počasí; druhé hodiny v jiném pásmu. |
| <a href="docs/snimky/tiskarna-380.png"><img src="docs/snimky/tiskarna-380.png" width="200" alt="3D tiskárna"></a> | **[3D tiskárna](docs/cards/printer.md#cesky)**<br>Bambu Lab, OctoPrint, Klipper a PrusaLink: zbývající čas, průběh, teploty, vrstvy, obrázek modelu nebo kamera, pauza a stop. |
| <a href="docs/snimky/skupiny.png"><img src="docs/snimky/skupiny.png" width="200" alt="Vertical / Horizontal"></a> | **[Vertical / Horizontal](docs/cards/stacks.md#cesky)**<br>Jedna skleněná karta, uvnitř karty vedle sebe (Vi i jiné). |
| <a href="docs/snimky/popup-380.png"><img src="docs/snimky/popup-380.png" width="200" alt="Popup"></a> | **[Popup](docs/cards/popup.md#cesky)**<br>Vyskakovací okno s kartami (Vi i jinými). Otevře se akcí „Přejít na“ s jeho adresou, např. #kuchyn. |
<!-- cards:end -->

Každý návod má snímky v šířkách 280, 380 a 640 px, příklad a všechny volby. Další příklady YAML jsou v [docs/priklady](docs/priklady).

## Instalace

1. Klikněte na tlačítko **Otevřít v Home Assistant Marketplace** nahoře (nebo v Home Assistantu otevřete **Marketplace** a vyhledejte **Vi**) a stáhněte ho.
2. Restartujte Home Assistant.
3. Otevřete **Nastavení → Zařízení a služby → Přidat integraci** a vyberte **Vi**.
4. Obnovte stránku prohlížeče. V postranním menu se objeví **Vi** (Nastavení Vi, jen pro správce) a ve výběru karet každého přehledu položka **Vi**.

**Požadavky:** Home Assistant 2026.11 nebo novější. Karty běží v každém současném prohlížeči i v aplikaci Home Assistant; nejstarší podporovaný je Chrome / Android WebView 119.

## Přidání karty

Upravit přehled → **Přidat kartu** → **Vi** → vyberte kartu. Vi doplní vhodnou entitu a otevře vizuální editor. Každá volba jde zapsat i v YAML; návod každé karty níže má příklad.

## Nastavení Vi

Postranní menu → **Vi** (adresa `/vi`). Vlevo jsou skupiny nastavení, vpravo živý náhled ukázkových karet ve třech velikostech (telefon, tablet, PC). Změna se v náhledu ukáže hned, jinde po **Uložit**.

| Záložka | Co se nastavuje |
| --- | --- |
| Vzhled | barevné sady, akcentový přechod, sklo (rozmazání, průhlednost), pozadí |
| Tvar a písmo | zaoblení, mezery, písmo a velikosti |
| Ovládací prvky | kruhové ovladače, posuvníky, vypínače a tlačítka |
| Efekty | záře, stín, animace |
| Chování | potvrzení citlivých akcí (odemknout, brána, garáž), hmatová odezva |
| Zařízení | profily pro telefon, tablet nebo nástěnný panel |
| Správa | záloha do souboru a zpět, obnovení vestavěného vzhledu, úroveň editorů karet |

Pořadí priority: vlastní vzhled karty → profil zařízení → můj vzhled → výchozí vzhled → vestavěná hodnota.

## Přizpůsobení

- **Vizuální editor:** každá karta má sekci **Vzhled** s přepínačem *Převzít výchozí vzhled* a skupinami Barvy, Tvar, Písmo a Efekty.
- **Tokeny v YAML:** `style:` (nebo `*_tokens` pro jednotlivé části) nastaví libovolný token `--vi-*` pro jednu kartu (bez předpony, např. `dial-arc: "270"`).
- **Vlastní CSS:** `css:` přidá CSS dovnitř karty (Shadow DOM), bez card-mod.

## Jazyky

Vi mluví jazykem nastaveným v Home Assistantu: čeština a angličtina (úplné), dále němčina, francouzština, španělština, italština, polština, nizozemština, portugalština, ukrajinština, slovenština a japonština. Co v jazyce chybí, ukáže se anglicky. Překlady jsou ve [frontend/src/i18n](frontend/src/i18n); opravy od rodilých mluvčích jsou vítané.

## Podpora projektu

Vi je zdarma a s otevřeným kódem. Pokud se vám moje práce líbí a šetří vám čas, budu rád za podporu přes GitHub Sponsors – jednorázově i měsíčně, GitHub si z darů od jednotlivců nebere žádný poplatek. Vi jednou za měsíc připomene podporu krátkým upozorněním v Home Assistantu; vypnete ho v nastavení integrace (**Nastavit**).

<p align="center"><a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a></p>

Našli jste chybu nebo máte nápad? Založte [issue](https://github.com/k4b-labs/vi/issues).

## Licence

[MIT](LICENSE) © K4B Labs
