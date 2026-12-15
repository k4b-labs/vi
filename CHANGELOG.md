# Changelog

All notable changes to Vi are listed here. The project follows [Semantic Versioning](https://semver.org/).

## 1.1.0

### Added
- **Clock card** (`vi-clock-card`): header for a wall tablet with a big time, date, greeting by time of day with the user's name and weather; 12/24 h from the HA profile, seconds, own time zone, values and buttons.
- **3D printer card** (`vi-printer-card`) for Bambu Lab, OctoPrint, Moonraker / Klipper and PrusaLink: time left and finish time, progress, temperatures, layers, model picture or camera, pause and stop with confirmation.
- Drawn Vi icon `clock`.

## 1.0.0 – first public release

### Added
- **Integration `vi`** from the Home Assistant Marketplace: loads the cards and the Vi Settings page, stores the default look and each user's look, no internet access needed.
- **Vi Settings** (sidebar → Vi): colour sets, glass, shape, font, controls, effects, behavior (confirmation of sensitive actions, haptic feedback), device profiles, backup to a file, live preview in three sizes. Default look for everyone, my look per user, custom look per card.
- **40 cards:** Light, Mode, Switch, Button, Scenes and scripts, Covers and pergola, Fan and humidifier, Timer, Thermostat, Heating, Heating curve, Ventilation, Pool, Irrigation, Energy, Home battery, EV charger, Car, Batteries, Appliance, Robot, Lock, Alarm, Camera, Media, Photo frame, Picture, Weather, Sensor, Graph, Entities, Calendar and waste collection, Notifications, People, Room, Settings window, Universal (templates), Vertical and Horizontal stack, Popup.
- **Visual editor for every card** with live preview and three levels (Essential, Basic, Advanced).
- Compact and minimal layouts, responsive by card width (300 and 560 px), 44 px touch targets, keyboard access, reduced motion.
- Languages: English and Czech complete, German, French, Spanish, Italian, Polish, Dutch, Portuguese, Ukrainian, Slovak and Japanese with fallback to English.
- Monthly support reminder (GitHub Sponsors), can be turned off.
