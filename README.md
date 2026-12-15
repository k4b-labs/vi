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

**Vi** turns Home Assistant into one consistent, dark glass interface: 40 cards for lights, climate, energy, security, media and more, a **Vi Settings** page that styles the whole of Home Assistant, and a visual editor for every card. It is a single integration from the Home Assistant Marketplace – no card-mod, no extra resources, nothing loaded from the internet.

*[Česká verze](README.cs.md)*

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
