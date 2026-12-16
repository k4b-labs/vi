# Changelog

All notable changes to Vi are listed here. The project follows [Semantic Versioning](https://semver.org/).

## 1.1.1

Security and bug fix release. Most of the bugs were reported, with fixes and tests, by [@jarek-nas-zaloha](https://github.com/jarek-nas-zaloha) ([#1](https://github.com/k4b-labs/vi/issues/1)).

### Security
- Timed Boost and the TV timer check the user's rights to the entity, and services run on behalf of that user. Lists show only entities the user may see.
- Only people allowed to lock the TV can change locking after the timer and the remote. The timer itself keeps working for everyone else.
- The folder with own weather icons can no longer point to another server.

### Fixed
- **Tapping** did nothing on the Notifications, People and Calendar cards.
- **Confirmation** could be skipped: lights with a second light, sliders, lock window with a door camera, irrigation, covers and garage doors, Entities rows, Car, Robot spot cleaning, Charger, window actions. A button in the Settings window now asks unless confirmation is turned off, as its editor shows.
- **Lock and TV:** the TV lock is no longer lost when the timer ends.
- **Robot:** a program whose rooms are not found no longer cleans the whole home.
- **Heating curve:** slope changes by 0.1 and respects the limits of the entity.
- **Icons:** cards without an own icon show the icon of the device instead of a party popper.
- **Camera:** one stream request at a time, correct picture after switching cameras, more reliable detection window.
- **Graph and Sensor:** late answers no longer overwrite newer data, zooming a long graph is not empty, failed loading is retried.
- **Batteries:** the summary counts all batteries, not only the visible rows.
- **Editors** no longer lose settings when an item is removed, moved or its type changes.
- **Undo** for covers and lights, timers after returning to a page, keyboard and screen reader use, crashes with incomplete YAML.

### Added
- **Status dot** before the state text can be turned off: for one card in its editor (Content → Status dot) or for all cards in Vi Settings.
- Rules for contributors, security policy and issue forms.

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
