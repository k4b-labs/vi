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

**Vi** turns Home Assistant into one consistent, dark glass interface: 44 cards for lights, climate, energy, security, media and more, a **Vi Settings** page that styles the whole of Home Assistant, and a visual editor for every card. It is a single integration from the Home Assistant Marketplace – no card-mod, no extra resources, nothing loaded from the internet.

*[Česky ↓](#cesky)*

<p align="center">
  Do you like my work? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#cards">Cards</a> · <a href="#installation">Installation</a> · <a href="#first-steps">First steps</a> · <a href="#vi-settings">Vi Settings</a> · <a href="#common-questions">Questions</a> · <a href="#support">Support</a></b></p>

<p align="center">
  <a href="docs/cards/energy.md"><img src="docs/snimky/navod-energy-en.png" width="48%" alt="Energy"></a>
  <a href="docs/cards/heating.md"><img src="docs/snimky/navod-heating-en.png" width="48%" alt="Heating"></a>
</p>

<p align="center">
  <a href="docs/cards/light.md"><img src="docs/snimky/navod-light-en.png" width="23%" alt="Light"></a>
  <a href="docs/cards/media.md"><img src="docs/snimky/navod-media-en.png" width="23%" alt="Media"></a>
  <a href="docs/cards/car.md"><img src="docs/snimky/navod-car-en.png" width="23%" alt="Car"></a>
  <a href="docs/cards/graph.md"><img src="docs/snimky/navod-graph-en.png" width="23%" alt="Graph"></a>
</p>

## Your house, your diagram

The highlight of Vi: **draw the energy flow, heating or pool right on a photo of your own house** – or put your own system together tile by tile. No image editor, no YAML, no card-mod: it all happens in the card editor, with your finger or the mouse.

<p align="center"><a href="docs/cards/energy.md"><img src="docs/snimky/navod-energy-en.png" width="92%" alt="Energy flows drawn on a photo of a house"></a></p>

<p align="center">
  <a href="docs/cards/heating.md"><img src="docs/snimky/navod-heating-2-en.jpg" width="31%" alt="Heating diagram being edited"></a>
  <a href="docs/cards/pool.md"><img src="docs/snimky/navod-pool-2-en.jpg" width="31%" alt="Pool on a photo"></a>
  <a href="docs/cards/picture.md"><img src="docs/snimky/navod-picture-en.png" width="31%" alt="Room picture"></a>
</p>

- **Your photo, live values.** Upload a photo or a drawing of your house straight from your phone or computer and draw where the power flows: from the panels on the roof to the inverter, the battery, the car in the driveway, the heat pump and the pool. The lines move in the direction the energy flows and only while it flows, and every value sits right where its device is. → [Energy](docs/cards/energy.md)
- **Your system, built from parts.** Heat pump, electric or gas boiler, hot water tank, buffer, circulation, the house… Add the parts you have and the pipes route and join by themselves. Drag tiles, nodes and pipes until it looks like your boiler room; each pipe lights up when its part is running. → [Heating](docs/cards/heating.md)
- **Pool and ventilation too.** A pipe diagram, or your own pool photo where the water glows in the colour of the pool light; ventilation ducts to the rooms, also on a picture of your own house. → [Pool](docs/cards/pool.md) · [Ventilation](docs/cards/ventilation.md)
- **Any room as a living picture.** Place lights, sensors and switches on a photo of your living room. Add a second photo with the lamp on and the room lights up as the light turns on; several floors with a switch. → [Picture](docs/cards/picture.md)

## What Vi is

Vi replaces a collection of separate cards, themes and card-mod code with one thing that fits together:

- **44 cards**, each with a visual editor. From a small button to a live diagram of your heating or solar system.
- **Vi Settings** – one page where you choose the look of everything: colours, glass, shape, font, controls and effects. A change shows on all cards at once.
- **One integration.** It registers the cards by itself, so there are no resources to add and nothing to copy into `www`.

### What makes it different

- **Your own diagram on your own photo.** Energy, heating, pool, ventilation and rooms drawn on a picture of your house or built from parts – see [Your house, your diagram](#your-house-your-diagram).
- **One look everywhere.** Colours, radius, font, shadows and effects are design tokens (`--vi-*`) set once and used by every card. 92 ready palettes are included.
- **Three levels of look.** An admin sets the *default look* for everyone, every user can adjust *my look* (it follows them to all their devices), and any card can have its own.
- **It finds things by itself.** Pick a robot, a car, a wallbox or an area and the card finds the battery, sensors and buttons of the same device.
- **Most cards in several sizes:** normal, compact and minimal. Cards adapt to their own width, so the same card works on a phone, a tablet and a wall panel.
- **Every state is handled:** on, off, unavailable and a missing entity. A card never breaks the dashboard.
- **Safe to touch.** 44 px touch targets, sliders that do not move while you scroll the page, confirmation for locks and gates, ↶ Undo for lights and blinds.
- **Offline and on old tablets.** Nothing is loaded from the internet; Chrome / Android WebView 119 is enough.
- **12 languages,** following the language set in Home Assistant.

## Cards

Click a name for the guide: what the card can do, its layouts, the editor, YAML and answers to common questions. What all cards share – tap and hold, look, status chips, animations – is in [Common to all cards](docs/cards/common.md).

<!-- cards:start -->
### Lights and controls

- **[Light](docs/cards/light.md)** – Brightness on a dial, white temperature or colour, presets; also two lights in one fixture.

  <a href="docs/cards/light.md"><img src="docs/snimky/navod-light-en.png" height="170" alt=""></a> <a href="docs/cards/light.md"><img src="docs/snimky/navod-light-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/light.md"><img src="docs/snimky/navod-light-3-en.jpg" height="170" alt=""></a>

- **[LED strip](docs/cards/strip.md)** – WLED and other strips: strip preview, segments, effects with search, palettes, colours and blend, presets and playlists.

  <a href="docs/cards/strip.md"><img src="docs/snimky/navod-strip-en.png" height="170" alt=""></a> <a href="docs/cards/strip.md"><img src="docs/snimky/navod-strip-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/strip.md"><img src="docs/snimky/navod-strip-3-en.jpg" height="170" alt=""></a>

- **[Mode](docs/cards/mode.md)** – Switch, dial, slider and presets (party mode, ventilation, pool).

  <a href="docs/cards/mode.md"><img src="docs/snimky/navod-mode-en.png" height="170" alt=""></a> <a href="docs/cards/mode.md"><img src="docs/snimky/navod-mode-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/mode.md"><img src="docs/snimky/navod-mode-3-en.jpg" height="170" alt=""></a>

- **[Switch](docs/cards/switch.md)** – Plug, switch, automation, fan: a big toggle, power and more values.

  <a href="docs/cards/switch.md"><img src="docs/snimky/navod-switch-en.png" height="170" alt=""></a> <a href="docs/cards/switch.md"><img src="docs/snimky/navod-switch-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/switch.md"><img src="docs/snimky/navod-switch-3-en.jpg" height="170" alt=""></a>

- **[Button](docs/cards/button.md)** – A small card with just an icon or a state; tap toggles.

  <a href="docs/cards/button.md"><img src="docs/snimky/navod-button-en.png" height="170" alt=""></a> <a href="docs/cards/button.md"><img src="docs/snimky/navod-button-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/button.md"><img src="docs/snimky/navod-button-3-en.jpg" height="170" alt=""></a>

- **[Scenes and scripts](docs/cards/scenes.md)** – Grid of tiles: scenes, scripts, buttons. Active scene highlighted, running script can be stopped.

  <a href="docs/cards/scenes.md"><img src="docs/snimky/navod-scenes-en.png" height="170" alt=""></a> <a href="docs/cards/scenes.md"><img src="docs/snimky/navod-scenes-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/scenes.md"><img src="docs/snimky/navod-scenes-3-en.jpg" height="170" alt=""></a>

- **[Covers and pergola](docs/cards/cover.md)** – Blinds, shutters, awnings, pergolas, gates: position, tilt, presets.

  <a href="docs/cards/cover.md"><img src="docs/snimky/navod-cover-en.png" height="170" alt=""></a> <a href="docs/cards/cover.md"><img src="docs/snimky/navod-cover-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/cover.md"><img src="docs/snimky/navod-cover-3-en.jpg" height="170" alt=""></a>

- **[Fan](docs/cards/fan.md)** – Fan, air purifier and humidifier: speed, presets, oscillation, target humidity, air quality, filter and water.

  <a href="docs/cards/fan.md"><img src="docs/snimky/navod-fan-en.png" height="170" alt=""></a> <a href="docs/cards/fan.md"><img src="docs/snimky/navod-fan-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/fan.md"><img src="docs/snimky/navod-fan-3-en.jpg" height="170" alt=""></a>

- **[Timer](docs/cards/timer.md)** – Timer: large countdown with a progress bar, start, pause, cancel, duration presets, add a minute and Done.

  <a href="docs/cards/timer.md"><img src="docs/snimky/navod-timer-en.png" height="170" alt=""></a> <a href="docs/cards/timer.md"><img src="docs/snimky/navod-timer-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/timer.md"><img src="docs/snimky/navod-timer-3-en.jpg" height="170" alt=""></a>


### Climate and water

- **[Thermostat](docs/cards/thermostat.md)** – Thermostat, air conditioner, TRV: target temperature on the dial, − / +, presets and modes.

  <a href="docs/cards/thermostat.md"><img src="docs/snimky/navod-thermostat-en.png" height="170" alt=""></a> <a href="docs/cards/thermostat.md"><img src="docs/snimky/navod-thermostat-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/thermostat.md"><img src="docs/snimky/navod-thermostat-3-en.jpg" height="170" alt=""></a>

- **[Heating](docs/cards/heating.md)** – **Build your own heating diagram** from parts: heat pump, boilers, hot water, buffer, house, circulation. Pipes route and join by themselves and light up by flow; drag everything where you want it.

  <a href="docs/cards/heating.md"><img src="docs/snimky/navod-heating-en.png" height="170" alt=""></a> <a href="docs/cards/heating.md"><img src="docs/snimky/navod-heating-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/heating.md"><img src="docs/snimky/navod-heating-3-en.jpg" height="170" alt=""></a>

- **[Heating curve](docs/cards/heating-curve.md)** – Weather compensation curve with two points, correction and arrows.

  <a href="docs/cards/heating-curve.md"><img src="docs/snimky/navod-heating-curve-en.png" height="170" alt=""></a> <a href="docs/cards/heating-curve.md"><img src="docs/snimky/navod-heating-curve-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/heating-curve.md"><img src="docs/snimky/navod-heating-curve-3-en.jpg" height="170" alt=""></a>

- **[Ventilation](docs/cards/ventilation.md)** – Heat recovery ventilation unit: fan level, presets (Auto, Boost), four temperatures with efficiency, filter, bypass, CO₂ and humidity. **Diagram with ducts to the rooms, also on a picture of your own house.**

  <a href="docs/cards/ventilation.md"><img src="docs/snimky/navod-ventilation-en.png" height="170" alt=""></a> <a href="docs/cards/ventilation.md"><img src="docs/snimky/navod-ventilation-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/ventilation.md"><img src="docs/snimky/navod-ventilation-3-en.jpg" height="170" alt=""></a>

- **[Pool](docs/cards/pool.md)** – Pool: water temperature with ideal zone, water measurements, devices with a second state entity. **A pipe diagram or your own pool photo** where the water glows in the colour of the light.

  <a href="docs/cards/pool.md"><img src="docs/snimky/navod-pool-en.png" height="170" alt=""></a> <a href="docs/cards/pool.md"><img src="docs/snimky/navod-pool-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/pool.md"><img src="docs/snimky/navod-pool-3-en.jpg" height="170" alt=""></a>

- **[Irrigation](docs/cards/irrigation.md)** – Irrigation zones: what is running and how long is left, run duration, rain delay, rain chip from the forecast, soil moisture, next run and Stop all.

  <a href="docs/cards/irrigation.md"><img src="docs/snimky/navod-irrigation-en.png" height="170" alt=""></a> <a href="docs/cards/irrigation.md"><img src="docs/snimky/navod-irrigation-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/irrigation.md"><img src="docs/snimky/navod-irrigation-3-en.jpg" height="170" alt=""></a>


### Energy and devices

- **[Energy](docs/cards/energy.md)** – **Draw the energy flow on a photo of your own house:** solar, battery, grid, car, heat pump and pool with values right where they are. Or an automatic diagram, rows and a daily replay.

  <a href="docs/cards/energy.md"><img src="docs/snimky/navod-energy-en.png" height="170" alt=""></a> <a href="docs/cards/energy.md"><img src="docs/snimky/navod-energy-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/energy.md"><img src="docs/snimky/navod-energy-3-en.jpg" height="170" alt=""></a>

- **[Home battery](docs/cards/storage.md)** – Home storage and BMS: state of charge with target and reserve, charging / discharging, time estimate, statistics, graph, cells with balancing, inverter modes, grid charge, discharge and target SoC.

  <a href="docs/cards/storage.md"><img src="docs/snimky/navod-storage-en.png" height="170" alt=""></a> <a href="docs/cards/storage.md"><img src="docs/snimky/navod-storage-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/storage.md"><img src="docs/snimky/navod-storage-3-en.jpg" height="170" alt=""></a>

- **[EV charger](docs/cards/charger.md)** – EV charger (wallbox): state, power and session energy, start and stop, current, modes and the car battery with its limit.

  <a href="docs/cards/charger.md"><img src="docs/snimky/navod-charger-en.png" height="170" alt=""></a> <a href="docs/cards/charger.md"><img src="docs/snimky/navod-charger-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/charger.md"><img src="docs/snimky/navod-charger-3-en.jpg" height="170" alt=""></a>

- **[Car](docs/cards/car.md)** – Car: range, battery or fuel, charging, locking, climate, doors and windows, tyres.

  <a href="docs/cards/car.md"><img src="docs/snimky/navod-car-en.png" height="170" alt=""></a> <a href="docs/cards/car.md"><img src="docs/snimky/navod-car-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/car.md"><img src="docs/snimky/navod-car-3-en.jpg" height="170" alt=""></a>

- **[Batteries](docs/cards/battery.md)** – Device batteries at a glance: found automatically, low ones on top, colour by level, low only, exclusions. For a solar home battery use the Home battery card.

  <a href="docs/cards/battery.md"><img src="docs/snimky/navod-battery-en.png" height="170" alt=""></a> <a href="docs/cards/battery.md"><img src="docs/snimky/navod-battery-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/battery.md"><img src="docs/snimky/navod-battery-3-en.jpg" height="170" alt=""></a>

- **[Appliance](docs/cards/appliance.md)** – Washer, dryer, dishwasher: program state, program, time left and finish time, progress, door; a plugged-in appliance by power.

  <a href="docs/cards/appliance.md"><img src="docs/snimky/navod-appliance-en.png" height="170" alt=""></a> <a href="docs/cards/appliance.md"><img src="docs/snimky/navod-appliance-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/appliance.md"><img src="docs/snimky/navod-appliance-3-en.jpg" height="170" alt=""></a>

- **[Robot](docs/cards/robot.md)** – Vacuum and mower: clean, pause, dock, rooms, battery, consumables, map.

  <a href="docs/cards/robot.md"><img src="docs/snimky/navod-robot-en.png" height="170" alt=""></a> <a href="docs/cards/robot.md"><img src="docs/snimky/navod-robot-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/robot.md"><img src="docs/snimky/navod-robot-3-en.jpg" height="170" alt=""></a>


### Security

- **[Lock, gate and garage](docs/cards/lock.md)** – Door locks, garage doors and gates: lock, unlock, open, code, door sensor.

  <a href="docs/cards/lock.md"><img src="docs/snimky/navod-lock-en.png" height="170" alt=""></a> <a href="docs/cards/lock.md"><img src="docs/snimky/navod-lock-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/lock.md"><img src="docs/snimky/navod-lock-3-en.jpg" height="170" alt=""></a>

- **[Security](docs/cards/alarm.md)** – Alarm: arm home, away, night, disarm, big keypad, open windows.

  <a href="docs/cards/alarm.md"><img src="docs/snimky/navod-alarm-en.png" height="170" alt=""></a> <a href="docs/cards/alarm.md"><img src="docs/snimky/navod-alarm-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/alarm.md"><img src="docs/snimky/navod-alarm-3-en.jpg" height="170" alt=""></a>

- **[Camera](docs/cards/camera.md)** – Camera image, live view window, switches below the image, PTZ, motion, recordings timeline with a filter by type and person (UniFi Protect, Frigate, Reolink, other cameras from their sensors).

  <a href="docs/cards/camera.md"><img src="docs/snimky/navod-camera-en.png" height="170" alt=""></a> <a href="docs/cards/camera.md"><img src="docs/snimky/navod-camera-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/camera.md"><img src="docs/snimky/navod-camera-3-en.jpg" height="170" alt=""></a>


### Media and pictures

- **[TV](docs/cards/tv.md)** – One card for a TV: what is on (Kodi, YouTube, apps), remote, channels, lock and timer.

  <a href="docs/cards/tv.md"><img src="docs/snimky/navod-tv-en.png" height="170" alt=""></a> <a href="docs/cards/tv.md"><img src="docs/snimky/navod-tv-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/tv.md"><img src="docs/snimky/navod-tv-3-en.jpg" height="170" alt=""></a>

- **[Media](docs/cards/media.md)** – Receiver, speaker, soundbar, TV: volume on the dial, mute, sources, sound modes, playback and zones.

  <a href="docs/cards/media.md"><img src="docs/snimky/navod-media-en.png" height="170" alt=""></a> <a href="docs/cards/media.md"><img src="docs/snimky/navod-media-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/media.md"><img src="docs/snimky/navod-media-3-en.jpg" height="170" alt=""></a>

- **[Photo frame](docs/cards/photo.md)** – Photos from media folders, transitions, clock, screensaver.

  <a href="docs/cards/photo.md"><img src="docs/snimky/navod-photo-en.png" height="170" alt=""></a> <a href="docs/cards/photo.md"><img src="docs/snimky/navod-photo-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/photo.md"><img src="docs/snimky/navod-photo-3-en.jpg" height="170" alt=""></a>

- **[Picture](docs/cards/picture.md)** – **Your room photo comes alive:** values, buttons and lights placed on the picture, the room lights up with a second photo or a glow; several floors.

  <a href="docs/cards/picture.md"><img src="docs/snimky/navod-picture-en.png" height="170" alt=""></a> <a href="docs/cards/picture.md"><img src="docs/snimky/navod-picture-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/picture.md"><img src="docs/snimky/navod-picture-3-en.jpg" height="170" alt=""></a>

- **[Weather](docs/cards/weather.md)** – Now, hourly and daily forecast, rain and radar.

  <a href="docs/cards/weather.md"><img src="docs/snimky/navod-weather-en.png" height="170" alt=""></a> <a href="docs/cards/weather.md"><img src="docs/snimky/navod-weather-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/weather.md"><img src="docs/snimky/navod-weather-3-en.jpg" height="170" alt=""></a>


### Information

- **[Sensor](docs/cards/sensor.md)** – Temperature, humidity, power, doors: value, trend, graph and colours by value.

  <a href="docs/cards/sensor.md"><img src="docs/snimky/navod-sensor-en.png" height="170" alt=""></a> <a href="docs/cards/sensor.md"><img src="docs/snimky/navod-sensor-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/sensor.md"><img src="docs/snimky/navod-sensor-3-en.jpg" height="170" alt=""></a>

- **[Graph](docs/cards/graph.md)** – History, daily bars, progress bars and rings: several entities, cursor, periods, comparison.

  <a href="docs/cards/graph.md"><img src="docs/snimky/navod-graph-en.png" height="170" alt=""></a> <a href="docs/cards/graph.md"><img src="docs/snimky/navod-graph-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/graph.md"><img src="docs/snimky/navod-graph-3-en.jpg" height="170" alt=""></a>

- **[Entities](docs/cards/entities.md)** – A list of rows: switches, lights, sensors, covers, scenes. Headings, chips, switch-all.

  <a href="docs/cards/entities.md"><img src="docs/snimky/navod-entities-en.png" height="170" alt=""></a> <a href="docs/cards/entities.md"><img src="docs/snimky/navod-entities-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/entities.md"><img src="docs/snimky/navod-entities-3-en.jpg" height="170" alt=""></a>

- **[Calendar](docs/cards/calendar.md)** – Agenda from several calendars by day, week strip, add event and waste collection as tiles “tomorrow”, “in 5 days”.

  <a href="docs/cards/calendar.md"><img src="docs/snimky/navod-calendar-en.png" height="170" alt=""></a> <a href="docs/cards/calendar.md"><img src="docs/snimky/navod-calendar-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/calendar.md"><img src="docs/snimky/navod-calendar-3-en.jpg" height="170" alt=""></a>

- **[Network map](docs/cards/network.md)** – A live map of your home network from UniFi: tree or fan, traffic, outages, networks and the last 24 hours.

  <a href="docs/cards/network.md"><img src="docs/snimky/navod-network-en.png" height="170" alt=""></a> <a href="docs/cards/network.md"><img src="docs/snimky/navod-network-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/network.md"><img src="docs/snimky/navod-network-3-en.jpg" height="170" alt=""></a>

- **[Port Manager UniFi](docs/cards/ports.md)** – Ports of a UniFi switch: what is plugged in where, speed, power, traffic, warnings and a table with filters.

  <a href="docs/cards/ports.md"><img src="docs/snimky/navod-ports-en.png" height="170" alt=""></a> <a href="docs/cards/ports.md"><img src="docs/snimky/navod-ports-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/ports.md"><img src="docs/snimky/navod-ports-3-en.jpg" height="170" alt=""></a>

- **[Zigbee topology](docs/cards/zigbee.md)** – Zigbee2MQTT network: coordinator, routers and end devices, who connects through whom, link quality, batteries and what is unavailable.

  <a href="docs/cards/zigbee.md"><img src="docs/snimky/navod-zigbee-en.png" height="170" alt=""></a> <a href="docs/cards/zigbee.md"><img src="docs/snimky/navod-zigbee-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/zigbee.md"><img src="docs/snimky/navod-zigbee-3-en.jpg" height="170" alt=""></a>

- **[Notifications](docs/cards/notify.md)** – Home Assistant notifications with dismiss, repairs, available updates and own alerts from entities in one place.

  <a href="docs/cards/notify.md"><img src="docs/snimky/navod-notify-en.png" height="170" alt=""></a> <a href="docs/cards/notify.md"><img src="docs/snimky/navod-notify-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/notify.md"><img src="docs/snimky/navod-notify-3-en.jpg" height="170" alt=""></a>

- **[Person](docs/cards/person.md)** – Where people are: photo, home, away or zone, since when and phone battery. One person or the whole household.

  <a href="docs/cards/person.md"><img src="docs/snimky/navod-person-en.png" height="170" alt=""></a> <a href="docs/cards/person.md"><img src="docs/snimky/navod-person-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/person.md"><img src="docs/snimky/navod-person-3-en.jpg" height="170" alt=""></a>

- **[Room](docs/cards/room.md)** – An area as a tile: temperature and humidity, values, presence, open windows and doors, what is playing and quick light switches. Area entities are found automatically.

  <a href="docs/cards/room.md"><img src="docs/snimky/navod-room-en.png" height="170" alt=""></a> <a href="docs/cards/room.md"><img src="docs/snimky/navod-room-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/room.md"><img src="docs/snimky/navod-room-3-en.jpg" height="170" alt=""></a>


### Building blocks

- **[Settings window](docs/cards/settings.md)** – Settings rows: switches, values, selects, modes, schedules and a graph.

  <a href="docs/cards/settings.md"><img src="docs/snimky/navod-settings-en.png" height="170" alt=""></a> <a href="docs/cards/settings.md"><img src="docs/snimky/navod-settings-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/settings.md"><img src="docs/snimky/navod-settings-3-en.jpg" height="170" alt=""></a>

- **[Universal](docs/cards/template.md)** – Your own card from HA templates: primary and secondary text, icon, icon colour and highlight from a template, plus values, presets and a slider.

  <a href="docs/cards/template.md"><img src="docs/snimky/navod-template-en.png" height="170" alt=""></a> <a href="docs/cards/template.md"><img src="docs/snimky/navod-template-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/template.md"><img src="docs/snimky/navod-template-3-en.jpg" height="170" alt=""></a>

- **[Clock](docs/cards/clock.md)** – Wall-tablet header: big time, date, greeting with your name and the weather; second clock in another time zone.

  <a href="docs/cards/clock.md"><img src="docs/snimky/navod-clock-en.png" height="170" alt=""></a> <a href="docs/cards/clock.md"><img src="docs/snimky/navod-clock-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/clock.md"><img src="docs/snimky/navod-clock-3-en.jpg" height="170" alt=""></a>

- **[3D printer](docs/cards/printer.md)** – Bambu Lab, OctoPrint, Klipper and PrusaLink: time left, progress, temperatures, layers, model picture or camera, pause and stop.

  <a href="docs/cards/printer.md"><img src="docs/snimky/navod-printer-en.png" height="170" alt=""></a> <a href="docs/cards/printer.md"><img src="docs/snimky/navod-printer-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/printer.md"><img src="docs/snimky/navod-printer-3-en.jpg" height="170" alt=""></a>

- **[Vertical / Horizontal](docs/cards/stacks.md)** – One glass card with cards side by side (Vi or any).

  <a href="docs/cards/stacks.md"><img src="docs/snimky/navod-stacks-en.png" height="170" alt=""></a> <a href="docs/cards/stacks.md"><img src="docs/snimky/navod-stacks-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/stacks.md"><img src="docs/snimky/navod-stacks-3-en.jpg" height="170" alt=""></a>

- **[Popup](docs/cards/popup.md)** – A pop-up window with cards (Vi and others). Opens with a “Navigate” action to its address, e.g. #kitchen.

  <a href="docs/cards/popup.md"><img src="docs/snimky/navod-popup-en.png" height="170" alt=""></a> <a href="docs/cards/popup.md"><img src="docs/snimky/navod-popup-2-en.jpg" height="170" alt=""></a> <a href="docs/cards/popup.md"><img src="docs/snimky/navod-popup-3-en.jpg" height="170" alt=""></a>

<!-- cards:end -->

More YAML examples are in [docs/priklady](docs/priklady).

## Installation

**Requirements:** Home Assistant 2026.11 or newer. The cards run in any current browser and in the Home Assistant app; the oldest supported is Chrome / Android WebView 119.

1. Click the **Open in Home Assistant Marketplace** button at the top (or open **Marketplace** in Home Assistant and search for **Vi**) and download it.
2. Restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration** and choose **Vi**.
4. Refresh the browser page (Ctrl + F5).

**Vi** now appears in the sidebar (Vi Settings, admins only) and in the card picker of every dashboard.

<details>
<summary><b>Installing by hand, updating, removing</b></summary>

- **By hand:** download `vi.zip` from the [latest release](https://github.com/k4b-labs/vi/releases/latest), unpack it into `config/custom_components/vi` and continue with step 2.
- **Update:** Marketplace offers the new version. Download it, restart Home Assistant and refresh the page. What changed is in the [changelog](CHANGELOG.md).
- **Remove:** delete the integration in Settings → Devices & services, then remove Vi in Marketplace and restart. Vi cards on your dashboards stay in the configuration, so delete them first.

</details>

## First steps

1. **Choose a look.** Sidebar → **Vi** → Appearance → pick a palette → **Save**.
2. **Add a card.** Edit a dashboard → **Add card** → **Vi**. Search works without accents. Vi fills in a suitable entity and opens the editor.
3. **Make a room.** Add a [Room](docs/cards/room.md) card and choose an area; temperature, lights and windows are found by themselves.
4. **Open details in a window.** Put cards into a [Popup](docs/cards/popup.md) with the address `#kitchen` and open it with a tap on the room.

A card in YAML looks like this; every guide has more:

```yaml
type: custom:vi-light-card
entity: light.living_room
presets:
  - { type: light, name: Reading, brightness: 90, kelvin: 4000 }
  - { type: light, name: Cinema, brightness: 15, color: "#3a5bff" }
```

## Vi Settings

Sidebar → **Vi** (address `/vi`). On the left are the settings groups, on the right a live preview of sample cards in three sizes (phone, tablet, PC). Changes show in the preview right away and everywhere else after **Save**.

| Tab | What you set |
| --- | --- |
| Appearance | palettes and colours, accent gradient, glass (blur, transparency), background, **Whole HA in Vi colours** (sidebar, top bar, dialogs, settings pages and built-in cards; off by default) |
| Shape & font | corner radius, spacing, font and sizes |
| Controls | dials, sliders, switches and buttons |
| Effects | glow, shadow, animations |
| Behavior | confirmation of sensitive actions (unlock, gate, garage), touch target size (Large for a wall tablet), haptic feedback |
| Device | performance on this device: automatic, full or light (for weak tablets) |
| Manage | backup to a file and back, restore the built-in look, level of card editors |

**Who changes what.** The *default look* is set by an admin and applies to everyone. *My look* belongs to one user and follows them to all their devices. A *device profile* can, for example, enlarge the font on the wall tablet. A card follows this order:

own look of the card → device profile → my look → default look → built-in value

*Use default look* removes your own changes and returns to the shared look.

## The card editor

The pencil on a card opens the editor with a live preview. Every card has the same sections in the same order – **Entities, Content, Behaviour, Presets and values, Appearance, Layout, Advanced** – and only those it uses. Three levels (Essential, Basic, Advanced) decide how many options you see.

- **Order** of rows, presets and parts changes by dragging the ⠿ handle.
- **Tap and hold** can be set for each part of the card: details, navigation, a popup or any action.
- **Status chips and animations by state** draw attention to a fault, an open window or a running pump.
- **Only selected people** can control a card if you wish; others see it dimmed with a lock.

Everything is described in [Common to all cards](docs/cards/common.md).

## Customization

- **In the editor:** Appearance → turn off *Use default look* and change Colours, Shape, Font or Effects of that card.
- **Tokens in YAML:** `style:` (or the per-part `*_tokens`) sets any `--vi-*` token for one card, without the prefix, e.g. `radius-card: 18px`.
- **Own CSS:** `css:` adds CSS inside the card (Shadow DOM), without card-mod.

## Common questions

**Do I have to give up my current cards?** No. Vi cards work next to any others, and other cards can be placed into Vi stacks and popups.

**Does it work in sections and in older dashboard views?** Yes. In sections a card takes the width its content needs, or the one you set.

**Will it be fast on an old tablet?** It is tested on a Galaxy Tab S2 from 2015. The *Solid* surface instead of *Glass* in Vi Settings and the minimal layouts are the lightest.

**Does Vi send any data?** No. There is no tracking and the cards request nothing from the internet.

**A card is missing or the page looks old after an update.** Refresh with Ctrl + F5; in the phone app clear the frontend cache. More in [When something does not work](docs/cards/common.md#when-something-does-not-work).

## Languages

Vi follows the language set in Home Assistant: English and Czech (complete), plus German, French, Spanish, Italian, Polish, Dutch, Portuguese, Ukrainian, Slovak and Japanese. Missing texts fall back to English. Translations live in [frontend/src/i18n](frontend/src/i18n); fixes from native speakers are welcome.

## Support

Vi is free and open source. If you like my work and it saves you time, I'll be glad for your support via GitHub Sponsors – one-time or monthly, GitHub takes no fee from donations by individuals. Vi shows a short reminder in Home Assistant once a month; you can turn it off in the integration options (**Configure**).

<p align="center"><a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a></p>

Found a bug or have an idea? Open an [issue](https://github.com/k4b-labs/vi/issues).

## License

[MIT](LICENSE) © K4B Labs

---

<a id="cesky"></a>

# Vi – skleněný designový systém pro Home Assistant

**Vi** dá Home Assistantu jednotný vzhled tmavého skla: 44 karet pro světla, klima, energii, zabezpečení, média a další, stránku **Nastavení Vi**, která mění styl celého Home Assistantu, a vizuální editor u každé karty. Je to jedna integrace z Home Assistant Marketplace – bez card-mod, bez dalších zdrojů a bez načítání čehokoli z internetu.

*[English ↑](#readme)*

<p align="center">
  Líbí se vám moje práce? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#karty">Karty</a> · <a href="#instalace">Instalace</a> · <a href="#první-kroky">První kroky</a> · <a href="#nastavení-vi">Nastavení Vi</a> · <a href="#časté-otázky">Otázky</a> · <a href="#podpora-projektu">Podpora</a></b></p>

<p align="center">
  <a href="docs/cards/energy.md#cesky"><img src="docs/snimky/navod-energy-cs.png" width="48%" alt="Energie"></a>
  <a href="docs/cards/heating.md#cesky"><img src="docs/snimky/navod-heating-cs.png" width="48%" alt="Topení"></a>
</p>

<p align="center">
  <a href="docs/cards/light.md#cesky"><img src="docs/snimky/navod-light-cs.png" width="23%" alt="Světlo"></a>
  <a href="docs/cards/media.md#cesky"><img src="docs/snimky/navod-media-cs.png" width="23%" alt="Média"></a>
  <a href="docs/cards/car.md#cesky"><img src="docs/snimky/navod-car-cs.png" width="23%" alt="Auto"></a>
  <a href="docs/cards/graph.md#cesky"><img src="docs/snimky/navod-graph-cs.png" width="23%" alt="Graf"></a>
</p>

## Váš dům, vaše schéma

Hlavní lákadlo Vi: **tok energie, topení nebo bazén nakreslíte přímo na fotku svého domu** – nebo si vlastní soustavu poskládáte z dílů. Bez grafického programu, bez YAML a bez card-mod: vše se dělá v editoru karty, prstem nebo myší.

<p align="center"><a href="docs/cards/energy.md#cesky"><img src="docs/snimky/navod-energy-cs.png" width="92%" alt="Toky energie nakreslené na fotce domu"></a></p>

<p align="center">
  <a href="docs/cards/heating.md#cesky"><img src="docs/snimky/navod-heating-2-cs.jpg" width="31%" alt="Úprava schématu topení"></a>
  <a href="docs/cards/pool.md#cesky"><img src="docs/snimky/navod-pool-2-cs.jpg" width="31%" alt="Bazén na fotce"></a>
  <a href="docs/cards/picture.md#cesky"><img src="docs/snimky/navod-picture-cs.png" width="31%" alt="Obrázek pokoje"></a>
</p>

- **Vaše fotka, živé hodnoty.** Nahrajte fotku nebo kresbu domu rovnou z telefonu či počítače a nakreslete, kudy teče energie: od panelů na střeše přes střídač a baterii až k autu na příjezdové cestě, tepelnému čerpadlu a bazénu. Čáry se pohybují ve směru toku a jen když teče, každá hodnota je přesně u svého zařízení. → [Energie](docs/cards/energy.md#cesky)
- **Vaše soustava z dílů.** Tepelné čerpadlo, elektrokotel nebo plynový kotel, zásobník TUV, akumulace, cirkulace, dům… Přidejte díly, které máte, a potrubí se samo povede a spojí. Dlaždice, uzly i trubky posunete, až to vypadá jako vaše kotelna; každá trubka se rozsvítí, když její díl běží. → [Topení](docs/cards/heating.md#cesky)
- **Bazén i rekuperace.** Schéma potrubí, nebo vlastní fotka bazénu, kde voda svítí barvou bazénového světla; vzduchotechnika do místností, i na obrázku vašeho domu. → [Bazén](docs/cards/pool.md#cesky) · [Rekuperace](docs/cards/ventilation.md#cesky)
- **Každý pokoj jako živý obrázek.** Rozmístěte světla, čidla a vypínače na fotku obýváku. Přidejte druhou fotku s rozsvícenou lampou a pokoj se rozsvítí spolu se světlem; víc pater s přepínačem. → [Obrázek](docs/cards/picture.md#cesky)

## Co je Vi

Vi nahradí sbírku různých karet, témat a úprav přes card-mod jednou věcí, která k sobě patří:

- **44 karet**, každá s vizuálním editorem. Od malého tlačítka po živé schéma topení nebo fotovoltaiky.
- **Nastavení Vi** – jedna stránka, kde zvolíte vzhled všeho: barvy, sklo, tvar, písmo, ovládací prvky a efekty. Změna se projeví na všech kartách najednou.
- **Jedna integrace.** Karty zaregistruje sama, takže se nepřidávají žádné zdroje a nic se nekopíruje do `www`.

### Čím se liší

- **Vlastní schéma na vlastní fotce.** Energie, topení, bazén, rekuperace i pokoje nakreslené na obrázek vašeho domu nebo poskládané z dílů – viz [Váš dům, vaše schéma](#váš-dům-vaše-schéma).
- **Jeden vzhled všude.** Barvy, zaoblení, písmo, stíny a efekty jsou tokeny (`--vi-*`), nastavené jednou a použité všemi kartami. Na výběr je 92 hotových palet.
- **Tři úrovně vzhledu.** Správce nastaví *výchozí vzhled* pro všechny, každý uživatel si upraví *můj vzhled* (platí na všech jeho zařízeních) a každá karta může mít vlastní.
- **Najde si věci sama.** Vyberete robota, auto, nabíječku nebo oblast a karta najde baterii, čidla a tlačítka stejného zařízení.
- **Většina karet v několika velikostech:** normální, zjednodušená a minimalistická. Karta se přizpůsobí své šířce, takže stejná funguje na telefonu, tabletu i nástěnném panelu.
- **Ošetřené všechny stavy:** zapnuto, vypnuto, nedostupné i chybějící entita. Karta nikdy nerozbije nástěnku.
- **Bezpečné na dotyk.** Dotykové plochy 44 px, posuvníky se nepohnou při rolování stránky, potvrzení u zámků a bran, ↶ Vrátit u světel a rolet.
- **Bez internetu i na starých tabletech.** Z internetu se nic nenačítá; stačí Chrome / Android WebView 119.
- **12 jazyků** podle jazyka nastaveného v Home Assistantu.

## Karty

Ťuknutím na název otevřete návod: co karta umí, její podoby, editor, YAML a odpovědi na časté otázky. Co mají karty společné – ťuknutí a podržení, vzhled, stavové štítky, animace – popisuje [Společné všem kartám](docs/cards/common.md#cesky).

<!-- cards:start -->
### Světla a ovládání

- **[Světlo](docs/cards/light.md#cesky)** – Jas na kruhovém ovladači, teplota bílé nebo barva, předvolby; i dvě světla v jednom svítidle.

  <a href="docs/cards/light.md#cesky"><img src="docs/snimky/navod-light-cs.png" height="170" alt=""></a> <a href="docs/cards/light.md#cesky"><img src="docs/snimky/navod-light-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/light.md#cesky"><img src="docs/snimky/navod-light-3-cs.jpg" height="170" alt=""></a>

- **[LED pásek](docs/cards/strip.md#cesky)** – WLED a jiné pásky: náhled pásku, segmenty, efekty s hledáním, palety, barvy a přechod, předvolby a playlisty.

  <a href="docs/cards/strip.md#cesky"><img src="docs/snimky/navod-strip-cs.png" height="170" alt=""></a> <a href="docs/cards/strip.md#cesky"><img src="docs/snimky/navod-strip-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/strip.md#cesky"><img src="docs/snimky/navod-strip-3-cs.jpg" height="170" alt=""></a>

- **[Režim](docs/cards/mode.md#cesky)** – Vypínač, kruhový ovladač, posuvník a předvolby (párty mód, větrání, bazén).

  <a href="docs/cards/mode.md#cesky"><img src="docs/snimky/navod-mode-cs.png" height="170" alt=""></a> <a href="docs/cards/mode.md#cesky"><img src="docs/snimky/navod-mode-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/mode.md#cesky"><img src="docs/snimky/navod-mode-3-cs.jpg" height="170" alt=""></a>

- **[Přepínač](docs/cards/switch.md#cesky)** – Zásuvka, vypínač, automatizace, ventilátor: velký přepínač, příkon a další hodnoty.

  <a href="docs/cards/switch.md#cesky"><img src="docs/snimky/navod-switch-cs.png" height="170" alt=""></a> <a href="docs/cards/switch.md#cesky"><img src="docs/snimky/navod-switch-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/switch.md#cesky"><img src="docs/snimky/navod-switch-3-cs.jpg" height="170" alt=""></a>

- **[Tlačítko](docs/cards/button.md#cesky)** – Malá karta jen s ikonou nebo stavem; ťuknutí zapne / vypne.

  <a href="docs/cards/button.md#cesky"><img src="docs/snimky/navod-button-cs.png" height="170" alt=""></a> <a href="docs/cards/button.md#cesky"><img src="docs/snimky/navod-button-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/button.md#cesky"><img src="docs/snimky/navod-button-3-cs.jpg" height="170" alt=""></a>

- **[Scény a skripty](docs/cards/scenes.md#cesky)** – Mřížka dlaždic: scény, skripty, tlačítka. Aktivní scéna zvýrazněná, běžící skript jde zastavit.

  <a href="docs/cards/scenes.md#cesky"><img src="docs/snimky/navod-scenes-cs.png" height="170" alt=""></a> <a href="docs/cards/scenes.md#cesky"><img src="docs/snimky/navod-scenes-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/scenes.md#cesky"><img src="docs/snimky/navod-scenes-3-cs.jpg" height="170" alt=""></a>

- **[Rolety a pergola](docs/cards/cover.md#cesky)** – Rolety, žaluzie, markýzy, pergoly, vrata: poloha, lamely, předvolby.

  <a href="docs/cards/cover.md#cesky"><img src="docs/snimky/navod-cover-cs.png" height="170" alt=""></a> <a href="docs/cards/cover.md#cesky"><img src="docs/snimky/navod-cover-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/cover.md#cesky"><img src="docs/snimky/navod-cover-3-cs.jpg" height="170" alt=""></a>

- **[Ventilátor](docs/cards/fan.md#cesky)** – Ventilátor, čistička vzduchu a zvlhčovač: rychlost, předvolby, kmitání, cílová vlhkost, kvalita vzduchu, filtr a voda.

  <a href="docs/cards/fan.md#cesky"><img src="docs/snimky/navod-fan-cs.png" height="170" alt=""></a> <a href="docs/cards/fan.md#cesky"><img src="docs/snimky/navod-fan-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/fan.md#cesky"><img src="docs/snimky/navod-fan-3-cs.jpg" height="170" alt=""></a>

- **[Časovač](docs/cards/timer.md#cesky)** – Časovač (minutka): velký odpočet s proužkem, spustit, pozastavit, zrušit, předvolby délek, přidat minutu a Hotovo.

  <a href="docs/cards/timer.md#cesky"><img src="docs/snimky/navod-timer-cs.png" height="170" alt=""></a> <a href="docs/cards/timer.md#cesky"><img src="docs/snimky/navod-timer-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/timer.md#cesky"><img src="docs/snimky/navod-timer-3-cs.jpg" height="170" alt=""></a>


### Klima a voda

- **[Termostat](docs/cards/thermostat.md#cesky)** – Termostat, klimatizace, termohlavice: cílová teplota na ovladači, − / +, předvolby a režimy.

  <a href="docs/cards/thermostat.md#cesky"><img src="docs/snimky/navod-thermostat-cs.png" height="170" alt=""></a> <a href="docs/cards/thermostat.md#cesky"><img src="docs/snimky/navod-thermostat-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/thermostat.md#cesky"><img src="docs/snimky/navod-thermostat-3-cs.jpg" height="170" alt=""></a>

- **[Topení](docs/cards/heating.md#cesky)** – **Vlastní schéma topení poskládané z dílů:** čerpadlo, kotle, TUV, akumulace, dům, cirkulace. Potrubí se samo povede a spojí, svítí podle běhu; vše posunete, kam chcete.

  <a href="docs/cards/heating.md#cesky"><img src="docs/snimky/navod-heating-cs.png" height="170" alt=""></a> <a href="docs/cards/heating.md#cesky"><img src="docs/snimky/navod-heating-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/heating.md#cesky"><img src="docs/snimky/navod-heating-3-cs.jpg" height="170" alt=""></a>

- **[Ekvitermní křivka](docs/cards/heating-curve.md#cesky)** – Ekvitermní křivka se dvěma body, korekcí a šipkami.

  <a href="docs/cards/heating-curve.md#cesky"><img src="docs/snimky/navod-heating-curve-cs.png" height="170" alt=""></a> <a href="docs/cards/heating-curve.md#cesky"><img src="docs/snimky/navod-heating-curve-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/heating-curve.md#cesky"><img src="docs/snimky/navod-heating-curve-3-cs.jpg" height="170" alt=""></a>

- **[Rekuperace](docs/cards/ventilation.md#cesky)** – Větrací jednotka s rekuperací: stupeň větrání, předvolby (Auto, Boost), čtyři teploty s účinností, filtr, bypass, CO₂ a vlhkost. **Schéma s rozvody do místností, i na obrázku vašeho domu.**

  <a href="docs/cards/ventilation.md#cesky"><img src="docs/snimky/navod-ventilation-cs.png" height="170" alt=""></a> <a href="docs/cards/ventilation.md#cesky"><img src="docs/snimky/navod-ventilation-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/ventilation.md#cesky"><img src="docs/snimky/navod-ventilation-3-cs.jpg" height="170" alt=""></a>

- **[Bazén](docs/cards/pool.md#cesky)** – Bazén: teplota vody s ideální zónou, měření vody, zařízení s druhou entitou stavu. **Schéma potrubí nebo vlastní fotka bazénu**, kde voda svítí barvou světla.

  <a href="docs/cards/pool.md#cesky"><img src="docs/snimky/navod-pool-cs.png" height="170" alt=""></a> <a href="docs/cards/pool.md#cesky"><img src="docs/snimky/navod-pool-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/pool.md#cesky"><img src="docs/snimky/navod-pool-3-cs.jpg" height="170" alt=""></a>

- **[Zavlažování](docs/cards/irrigation.md#cesky)** – Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše.

  <a href="docs/cards/irrigation.md#cesky"><img src="docs/snimky/navod-irrigation-cs.png" height="170" alt=""></a> <a href="docs/cards/irrigation.md#cesky"><img src="docs/snimky/navod-irrigation-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/irrigation.md#cesky"><img src="docs/snimky/navod-irrigation-3-cs.jpg" height="170" alt=""></a>


### Energie a zařízení

- **[Energie](docs/cards/energy.md#cesky)** – **Tok energie nakreslený na fotce vašeho domu:** fotovoltaika, baterie, síť, auto, tepelné čerpadlo a bazén s hodnotami přesně tam, kde jsou. Nebo automatické schéma, řádky a přehrání dne.

  <a href="docs/cards/energy.md#cesky"><img src="docs/snimky/navod-energy-cs.png" height="170" alt=""></a> <a href="docs/cards/energy.md#cesky"><img src="docs/snimky/navod-energy-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/energy.md#cesky"><img src="docs/snimky/navod-energy-3-cs.jpg" height="170" alt=""></a>

- **[Domácí baterie](docs/cards/storage.md#cesky)** – Domácí úložiště a BMS: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, statistiky, graf, články s vyvažováním, režimy střídače, nabít ze sítě, vybíjet a cílové SoC.

  <a href="docs/cards/storage.md#cesky"><img src="docs/snimky/navod-storage-cs.png" height="170" alt=""></a> <a href="docs/cards/storage.md#cesky"><img src="docs/snimky/navod-storage-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/storage.md#cesky"><img src="docs/snimky/navod-storage-3-cs.jpg" height="170" alt=""></a>

- **[Nabíječka](docs/cards/charger.md#cesky)** – Nabíječka auta (wallbox): stav, výkon a energie relace, start a stop, proud, režimy a baterie auta s limitem.

  <a href="docs/cards/charger.md#cesky"><img src="docs/snimky/navod-charger-cs.png" height="170" alt=""></a> <a href="docs/cards/charger.md#cesky"><img src="docs/snimky/navod-charger-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/charger.md#cesky"><img src="docs/snimky/navod-charger-3-cs.jpg" height="170" alt=""></a>

- **[Auto](docs/cards/car.md#cesky)** – Auto: dojezd, baterie nebo palivo, nabíjení, zamykání, klimatizace, dveře a okna, pneumatiky.

  <a href="docs/cards/car.md#cesky"><img src="docs/snimky/navod-car-cs.png" height="170" alt=""></a> <a href="docs/cards/car.md#cesky"><img src="docs/snimky/navod-car-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/car.md#cesky"><img src="docs/snimky/navod-car-3-cs.jpg" height="170" alt=""></a>

- **[Baterie](docs/cards/battery.md#cesky)** – Přehled baterií zařízení: najdou se samy, slabé nahoře, barva podle úrovně, jen slabé, výjimky. Domácí úložiště u fotovoltaiky má kartu Domácí baterie.

  <a href="docs/cards/battery.md#cesky"><img src="docs/snimky/navod-battery-cs.png" height="170" alt=""></a> <a href="docs/cards/battery.md#cesky"><img src="docs/snimky/navod-battery-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/battery.md#cesky"><img src="docs/snimky/navod-battery-3-cs.jpg" height="170" alt=""></a>

- **[Spotřebič](docs/cards/appliance.md#cesky)** – Pračka, sušička, myčka: stav programu, program, zbývá a hotovo v, průběh, dveře; spotřebič v zásuvce podle příkonu.

  <a href="docs/cards/appliance.md#cesky"><img src="docs/snimky/navod-appliance-cs.png" height="170" alt=""></a> <a href="docs/cards/appliance.md#cesky"><img src="docs/snimky/navod-appliance-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/appliance.md#cesky"><img src="docs/snimky/navod-appliance-3-cs.jpg" height="170" alt=""></a>

- **[Robot](docs/cards/robot.md#cesky)** – Vysavač a sekačka: uklidit, pauza, domů, místnosti, baterie, spotřební díly, mapa.

  <a href="docs/cards/robot.md#cesky"><img src="docs/snimky/navod-robot-cs.png" height="170" alt=""></a> <a href="docs/cards/robot.md#cesky"><img src="docs/snimky/navod-robot-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/robot.md#cesky"><img src="docs/snimky/navod-robot-3-cs.jpg" height="170" alt=""></a>


### Zabezpečení

- **[Zámek, brána a garáž](docs/cards/lock.md#cesky)** – Zámky dveří, garážová vrata a brány: zamknout, odemknout, otevřít, kód, čidlo dveří.

  <a href="docs/cards/lock.md#cesky"><img src="docs/snimky/navod-lock-cs.png" height="170" alt=""></a> <a href="docs/cards/lock.md#cesky"><img src="docs/snimky/navod-lock-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/lock.md#cesky"><img src="docs/snimky/navod-lock-3-cs.jpg" height="170" alt=""></a>

- **[Zabezpečení](docs/cards/alarm.md#cesky)** – Alarm: zajistit doma, pryč, v noci, odjistit, velká klávesnice, otevřená okna.

  <a href="docs/cards/alarm.md#cesky"><img src="docs/snimky/navod-alarm-cs.png" height="170" alt=""></a> <a href="docs/cards/alarm.md#cesky"><img src="docs/snimky/navod-alarm-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/alarm.md#cesky"><img src="docs/snimky/navod-alarm-3-cs.jpg" height="170" alt=""></a>

- **[Kamera](docs/cards/camera.md#cesky)** – Obraz kamery, okno s živým obrazem, přepínače pod obrazem, PTZ, pohyb, časová osa záznamů s filtrem podle druhu a osoby (UniFi Protect, Frigate, Reolink, ostatní kamery z jejich čidel).

  <a href="docs/cards/camera.md#cesky"><img src="docs/snimky/navod-camera-cs.png" height="170" alt=""></a> <a href="docs/cards/camera.md#cesky"><img src="docs/snimky/navod-camera-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/camera.md#cesky"><img src="docs/snimky/navod-camera-3-cs.jpg" height="170" alt=""></a>


### Média a obrázky

- **[Televize](docs/cards/tv.md#cesky)** – Jedna karta pro televizi: co na ní běží (Kodi, YouTube, aplikace), ovladač, kanály, zámek a časovač.

  <a href="docs/cards/tv.md#cesky"><img src="docs/snimky/navod-tv-cs.png" height="170" alt=""></a> <a href="docs/cards/tv.md#cesky"><img src="docs/snimky/navod-tv-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/tv.md#cesky"><img src="docs/snimky/navod-tv-3-cs.jpg" height="170" alt=""></a>

- **[Média](docs/cards/media.md#cesky)** – Receiver, reproduktor, soundbar, televize: hlasitost na ovladači, ztlumení, zdroje, zvukové režimy, přehrávání a zóny.

  <a href="docs/cards/media.md#cesky"><img src="docs/snimky/navod-media-cs.png" height="170" alt=""></a> <a href="docs/cards/media.md#cesky"><img src="docs/snimky/navod-media-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/media.md#cesky"><img src="docs/snimky/navod-media-3-cs.jpg" height="170" alt=""></a>

- **[Fotorámeček](docs/cards/photo.md#cesky)** – Fotky ze složek v Médiích, přechody, hodiny, spořič.

  <a href="docs/cards/photo.md#cesky"><img src="docs/snimky/navod-photo-cs.png" height="170" alt=""></a> <a href="docs/cards/photo.md#cesky"><img src="docs/snimky/navod-photo-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/photo.md#cesky"><img src="docs/snimky/navod-photo-3-cs.jpg" height="170" alt=""></a>

- **[Obrázek](docs/cards/picture.md#cesky)** – **Fotka vašeho pokoje ožije:** hodnoty, tlačítka a světla rozmístěné na obrázku, pokoj se rozsvítí druhou fotkou nebo září; víc pater.

  <a href="docs/cards/picture.md#cesky"><img src="docs/snimky/navod-picture-cs.png" height="170" alt=""></a> <a href="docs/cards/picture.md#cesky"><img src="docs/snimky/navod-picture-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/picture.md#cesky"><img src="docs/snimky/navod-picture-3-cs.jpg" height="170" alt=""></a>

- **[Počasí](docs/cards/weather.md#cesky)** – Teď, po hodinách a po dnech, srážky a radar.

  <a href="docs/cards/weather.md#cesky"><img src="docs/snimky/navod-weather-cs.png" height="170" alt=""></a> <a href="docs/cards/weather.md#cesky"><img src="docs/snimky/navod-weather-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/weather.md#cesky"><img src="docs/snimky/navod-weather-3-cs.jpg" height="170" alt=""></a>


### Přehledy

- **[Senzor](docs/cards/sensor.md#cesky)** – Teplota, vlhkost, příkon, dveře: hodnota, trend, graf a barvy podle hodnoty.

  <a href="docs/cards/sensor.md#cesky"><img src="docs/snimky/navod-sensor-cs.png" height="170" alt=""></a> <a href="docs/cards/sensor.md#cesky"><img src="docs/snimky/navod-sensor-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/sensor.md#cesky"><img src="docs/snimky/navod-sensor-3-cs.jpg" height="170" alt=""></a>

- **[Graf](docs/cards/graph.md#cesky)** – Historie, sloupce po dnech, pruhy a kruhy: více entit, kurzor, období, porovnání.

  <a href="docs/cards/graph.md#cesky"><img src="docs/snimky/navod-graph-cs.png" height="170" alt=""></a> <a href="docs/cards/graph.md#cesky"><img src="docs/snimky/navod-graph-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/graph.md#cesky"><img src="docs/snimky/navod-graph-3-cs.jpg" height="170" alt=""></a>

- **[Entity](docs/cards/entities.md#cesky)** – Seznam řádků: přepínače, světla, senzory, rolety, scény. Nadpisy, čipy, přepínač všeho.

  <a href="docs/cards/entities.md#cesky"><img src="docs/snimky/navod-entities-cs.png" height="170" alt=""></a> <a href="docs/cards/entities.md#cesky"><img src="docs/snimky/navod-entities-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/entities.md#cesky"><img src="docs/snimky/navod-entities-3-cs.jpg" height="170" alt=""></a>

- **[Kalendář](docs/cards/calendar.md#cesky)** – Agenda z více kalendářů po dnech, týdenní pás, přidání události a svoz odpadu jako dlaždice „zítra“, „za 5 dní“.

  <a href="docs/cards/calendar.md#cesky"><img src="docs/snimky/navod-calendar-cs.png" height="170" alt=""></a> <a href="docs/cards/calendar.md#cesky"><img src="docs/snimky/navod-calendar-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/calendar.md#cesky"><img src="docs/snimky/navod-calendar-3-cs.jpg" height="170" alt=""></a>

- **[Mapa sítě](docs/cards/network.md#cesky)** – Živá mapa domácí sítě z UniFi: strom nebo vějíř, rychlost provozu, výpadky, sítě a posledních 24 hodin.

  <a href="docs/cards/network.md#cesky"><img src="docs/snimky/navod-network-cs.png" height="170" alt=""></a> <a href="docs/cards/network.md#cesky"><img src="docs/snimky/navod-network-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/network.md#cesky"><img src="docs/snimky/navod-network-3-cs.jpg" height="170" alt=""></a>

- **[Port Manager UniFi](docs/cards/ports.md#cesky)** – Porty switche UniFi: co je v kterém zapojené, rychlost, napájení, provoz, upozornění a tabulka s filtry.

  <a href="docs/cards/ports.md#cesky"><img src="docs/snimky/navod-ports-cs.png" height="170" alt=""></a> <a href="docs/cards/ports.md#cesky"><img src="docs/snimky/navod-ports-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/ports.md#cesky"><img src="docs/snimky/navod-ports-3-cs.jpg" height="170" alt=""></a>

- **[Topologie Zigbee](docs/cards/zigbee.md#cesky)** – Síť Zigbee2MQTT: koordinátor, routery a koncová zařízení, kdo je připojený přes koho, síla spojů, baterie a co je nedostupné.

  <a href="docs/cards/zigbee.md#cesky"><img src="docs/snimky/navod-zigbee-cs.png" height="170" alt=""></a> <a href="docs/cards/zigbee.md#cesky"><img src="docs/snimky/navod-zigbee-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/zigbee.md#cesky"><img src="docs/snimky/navod-zigbee-3-cs.jpg" height="170" alt=""></a>

- **[Upozornění](docs/cards/notify.md#cesky)** – Oznámení Home Assistantu se zavřením, opravy, dostupné aktualizace a vlastní upozornění z entit na jednom místě.

  <a href="docs/cards/notify.md#cesky"><img src="docs/snimky/navod-notify-cs.png" height="170" alt=""></a> <a href="docs/cards/notify.md#cesky"><img src="docs/snimky/navod-notify-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/notify.md#cesky"><img src="docs/snimky/navod-notify-3-cs.jpg" height="170" alt=""></a>

- **[Osoba](docs/cards/person.md#cesky)** – Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost.

  <a href="docs/cards/person.md#cesky"><img src="docs/snimky/navod-person-cs.png" height="170" alt=""></a> <a href="docs/cards/person.md#cesky"><img src="docs/snimky/navod-person-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/person.md#cesky"><img src="docs/snimky/navod-person-3-cs.jpg" height="170" alt=""></a>

- **[Místnost](docs/cards/room.md#cesky)** – Oblast jako dlaždice: teplota a vlhkost, hodnoty, přítomnost, otevřená okna a dveře, co hraje a rychlé přepínače světel. Entity oblasti se najdou samy.

  <a href="docs/cards/room.md#cesky"><img src="docs/snimky/navod-room-cs.png" height="170" alt=""></a> <a href="docs/cards/room.md#cesky"><img src="docs/snimky/navod-room-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/room.md#cesky"><img src="docs/snimky/navod-room-3-cs.jpg" height="170" alt=""></a>


### Stavební díly

- **[Okno nastavení](docs/cards/settings.md#cesky)** – Řádky nastavení: vypínače, hodnoty, výběry, režimy, rozvrhy a graf.

  <a href="docs/cards/settings.md#cesky"><img src="docs/snimky/navod-settings-cs.png" height="170" alt=""></a> <a href="docs/cards/settings.md#cesky"><img src="docs/snimky/navod-settings-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/settings.md#cesky"><img src="docs/snimky/navod-settings-3-cs.jpg" height="170" alt=""></a>

- **[Univerzální](docs/cards/template.md#cesky)** – Vlastní karta ze šablon HA: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník.

  <a href="docs/cards/template.md#cesky"><img src="docs/snimky/navod-template-cs.png" height="170" alt=""></a> <a href="docs/cards/template.md#cesky"><img src="docs/snimky/navod-template-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/template.md#cesky"><img src="docs/snimky/navod-template-3-cs.jpg" height="170" alt=""></a>

- **[Hodiny](docs/cards/clock.md#cesky)** – Hlavička nástěnného tabletu: velký čas, datum, pozdrav se jménem a počasí; druhé hodiny v jiném pásmu.

  <a href="docs/cards/clock.md#cesky"><img src="docs/snimky/navod-clock-cs.png" height="170" alt=""></a> <a href="docs/cards/clock.md#cesky"><img src="docs/snimky/navod-clock-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/clock.md#cesky"><img src="docs/snimky/navod-clock-3-cs.jpg" height="170" alt=""></a>

- **[3D tiskárna](docs/cards/printer.md#cesky)** – Bambu Lab, OctoPrint, Klipper a PrusaLink: zbývající čas, průběh, teploty, vrstvy, obrázek modelu nebo kamera, pauza a stop.

  <a href="docs/cards/printer.md#cesky"><img src="docs/snimky/navod-printer-cs.png" height="170" alt=""></a> <a href="docs/cards/printer.md#cesky"><img src="docs/snimky/navod-printer-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/printer.md#cesky"><img src="docs/snimky/navod-printer-3-cs.jpg" height="170" alt=""></a>

- **[Vertical / Horizontal](docs/cards/stacks.md#cesky)** – Jedna skleněná karta, uvnitř karty vedle sebe (Vi i jiné).

  <a href="docs/cards/stacks.md#cesky"><img src="docs/snimky/navod-stacks-cs.png" height="170" alt=""></a> <a href="docs/cards/stacks.md#cesky"><img src="docs/snimky/navod-stacks-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/stacks.md#cesky"><img src="docs/snimky/navod-stacks-3-cs.jpg" height="170" alt=""></a>

- **[Popup](docs/cards/popup.md#cesky)** – Vyskakovací okno s kartami (Vi i jinými). Otevře se akcí „Přejít na“ s jeho adresou, např. #kuchyn.

  <a href="docs/cards/popup.md#cesky"><img src="docs/snimky/navod-popup-cs.png" height="170" alt=""></a> <a href="docs/cards/popup.md#cesky"><img src="docs/snimky/navod-popup-2-cs.jpg" height="170" alt=""></a> <a href="docs/cards/popup.md#cesky"><img src="docs/snimky/navod-popup-3-cs.jpg" height="170" alt=""></a>

<!-- cards:end -->

Další příklady YAML jsou v [docs/priklady](docs/priklady).

## Instalace

**Požadavky:** Home Assistant 2026.11 nebo novější. Karty běží v každém současném prohlížeči i v aplikaci Home Assistant; nejstarší podporovaný je Chrome / Android WebView 119.

1. Klikněte na tlačítko **Otevřít v Home Assistant Marketplace** nahoře (nebo v Home Assistantu otevřete **Marketplace** a vyhledejte **Vi**) a stáhněte ho.
2. Restartujte Home Assistant.
3. Otevřete **Nastavení → Zařízení a služby → Přidat integraci** a vyberte **Vi**.
4. Obnovte stránku prohlížeče (Ctrl + F5).

V postranním menu se objeví **Vi** (Nastavení Vi, jen pro správce) a ve výběru karet každé nástěnky položka **Vi**.

<details>
<summary><b>Ruční instalace, aktualizace, odebrání</b></summary>

- **Ručně:** stáhněte `vi.zip` z [posledního vydání](https://github.com/k4b-labs/vi/releases/latest), rozbalte ho do `config/custom_components/vi` a pokračujte krokem 2.
- **Aktualizace:** Marketplace nabídne novou verzi. Stáhněte ji, restartujte Home Assistant a obnovte stránku. Co se změnilo, najdete v [seznamu změn](CHANGELOG.md).
- **Odebrání:** smažte integraci v Nastavení → Zařízení a služby, pak odeberte Vi v Marketplace a restartujte. Karty Vi na nástěnkách v konfiguraci zůstanou, proto je smažte předem.

</details>

## První kroky

1. **Zvolte vzhled.** Postranní menu → **Vi** → Vzhled → vyberte paletu → **Uložit**.
2. **Přidejte kartu.** Upravit nástěnku → **Přidat kartu** → **Vi**. Hledání funguje i bez diakritiky. Vi doplní vhodnou entitu a otevře editor.
3. **Udělejte místnost.** Přidejte kartu [Místnost](docs/cards/room.md#cesky) a vyberte oblast; teplota, světla a okna se najdou samy.
4. **Podrobnosti v okně.** Dejte karty do [Popupu](docs/cards/popup.md#cesky) s adresou `#kuchyn` a otevřete ho ťuknutím na místnost.

Takhle vypadá karta v YAML; v každém návodu je víc příkladů:

```yaml
type: custom:vi-light-card
entity: light.obyvak
presets:
  - { type: light, name: Čtení, brightness: 90, kelvin: 4000 }
  - { type: light, name: Kino, brightness: 15, color: "#3a5bff" }
```

## Nastavení Vi

Postranní menu → **Vi** (adresa `/vi`). Vlevo jsou skupiny nastavení, vpravo živý náhled ukázkových karet ve třech velikostech (telefon, tablet, PC). Změna se v náhledu ukáže hned, jinde po **Uložit**.

| Záložka | Co se nastavuje |
| --- | --- |
| Vzhled | palety a barvy, akcentový přechod, sklo (rozmazání, průhlednost), pozadí, **Celé HA podle Vi** (postranní menu, horní lišta, dialogy, stránky nastavení a vestavěné karty; ve výchozím stavu vypnuté) |
| Tvar a písmo | zaoblení, mezery, písmo a velikosti |
| Ovládací prvky | kruhové ovladače, posuvníky, vypínače a tlačítka |
| Efekty | záře, stín, animace |
| Chování | potvrzení citlivých akcí (odemknout, brána, garáž), velikost dotykových ploch (Velké pro tablet na zdi), hmatová odezva |
| Zařízení | výkon na tomto zařízení: automaticky, plný nebo úsporný (pro slabé tablety) |
| Správa | záloha do souboru a zpět, obnovení vestavěného vzhledu, úroveň editorů karet |

**Kdo co mění.** *Výchozí vzhled* nastavuje správce a platí pro všechny. *Můj vzhled* patří jednomu uživateli a platí na všech jeho zařízeních. *Profil zařízení* může třeba zvětšit písmo na tabletu na zdi. Karta se řídí tímto pořadím:

vlastní vzhled karty → profil zařízení → můj vzhled → výchozí vzhled → vestavěná hodnota

*Převzít výchozí vzhled* smaže vlastní úpravy a vrátí se ke společnému vzhledu.

## Editor karty

Tužka na kartě otevře editor s živým náhledem. Každá karta má stejné sekce ve stejném pořadí – **Entity, Obsah, Chování, Předvolby a hodnoty, Vzhled, Rozložení, Pokročilé** – a jen ty, které využije. Tři úrovně (Nezbytné, Základní, Pokročilé) určují, kolik voleb vidíte.

- **Pořadí** řádků, předvoleb a částí se mění tažením úchytu ⠿.
- **Ťuknutí a podržení** jde nastavit u každé části karty: podrobnosti, přechod na stránku, popup nebo jakákoli akce.
- **Stavové štítky a animace podle stavu** upozorní na poruchu, otevřené okno nebo běžící čerpadlo.
- **Ovládat smí jen vybraní**, když to u karty nastavíš; ostatní ji uvidí ztlumenou se zámkem.

Vše popisuje návod [Společné všem kartám](docs/cards/common.md#cesky).

## Přizpůsobení

- **V editoru:** Vzhled → vypněte *Převzít výchozí vzhled* a změňte Barvy, Tvar, Písmo nebo Efekty té karty.
- **Tokeny v YAML:** `style:` (nebo `*_tokens` pro jednotlivé části) nastaví libovolný token `--vi-*` pro jednu kartu, bez předpony, třeba `radius-card: 18px`.
- **Vlastní CSS:** `css:` přidá CSS dovnitř karty (Shadow DOM), bez card-mod.

## Časté otázky

**Musím se vzdát svých současných karet?** Ne. Karty Vi fungují vedle jakýchkoli jiných a jiné karty jde dát do skupin a popupů Vi.

**Funguje to v sekcích i ve starších zobrazeních?** Ano. V sekcích karta zabere šířku, kterou potřebuje její obsah, nebo tu, kterou nastavíte.

**Bude to rychlé na starém tabletu?** Zkouší se na Galaxy Tab S2 z roku 2015. Nejlehčí je povrch *Plný* místo *Sklo* v Nastavení Vi a minimalistické podoby.

**Odesílá Vi nějaká data?** Ne. Nic nesleduje a karty nic nežádají z internetu.

**Po aktualizaci karta chybí nebo stránka vypadá postaru.** Obnovte stránku přes Ctrl + F5; v aplikaci v telefonu smažte mezipaměť frontendu. Víc v části [Když něco nefunguje](docs/cards/common.md#když-něco-nefunguje).

## Jazyky

Vi mluví jazykem nastaveným v Home Assistantu: čeština a angličtina (úplné), dále němčina, francouzština, španělština, italština, polština, nizozemština, portugalština, ukrajinština, slovenština a japonština. Co v jazyce chybí, ukáže se anglicky. Překlady jsou ve [frontend/src/i18n](frontend/src/i18n); opravy od rodilých mluvčích jsou vítané.

## Podpora projektu

Vi je zdarma a s otevřeným kódem. Pokud se vám moje práce líbí a šetří vám čas, budu rád za podporu přes GitHub Sponsors – jednorázově i měsíčně, GitHub si z darů od jednotlivců nebere žádný poplatek. Vi jednou za měsíc připomene podporu krátkým upozorněním v Home Assistantu; vypnete ho v nastavení integrace (**Nastavit**).

<p align="center"><a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a></p>

Našli jste chybu nebo máte nápad? Založte [issue](https://github.com/k4b-labs/vi/issues).

## Licence

[MIT](LICENSE) © K4B Labs
