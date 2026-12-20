# Changelog

All notable changes to Vi are listed here. The project follows [Semantic Versioning](https://semver.org/).

## 1.2.0

### Added
- **Light, minimal form:** on/off button, one brightness slider per part for a two-part fixture, and a tap on the card opens a window with all controls (brightness, colour, presets, lights of a group). The three sizes are noticeably lower.
- **Light icon of a two-part fixture** (Ensis, Resonate) shows each part in its own colour and brightness, and only the part that is on.
- **Heating:** every pipe has "When the pipe flows" – one or more entities, any or all of them. A section shared by several pipes moves when any of them flows.
- **Heating, Energy, Pool, Ventilation:** tiles and nodes snap to the edges of other tiles and to other nodes while dragging, with guide lines. With a mouse, dragging starts after 3 px, so small corrections are possible.
- New icon for a group of GU10 spots (also as `hue:bulb-group-spot`).
- **Heating:** the colour by temperature can be a smooth transition from blue to red (icon drop and value), with your own colours and limits. With a target temperature (from − / +, or your own entity) the colour is orange-red at the target and red 3 °C above it.
- **Heating, Energy:** playback speed in the day replay (1×, 2×, 3×, 5×).
- New icon: flame in a circle (also as `mdi:fire-circle`).
- **Heating curve:** the title can be hidden (Content → Show name).
- **Choosing a Vi card:** a search field, accents do not matter.

### Changed
- **Editor of the minimal form (Light, Mode)** offers only settings that have an effect in that form.
- Redrawn icons: bulb group (bulbs overlap), LED strip, heat pump fan (darker blades, solid hub), wider water heater and buffer tank. Both tanks are larger in the heating diagram and share the same coil.
- **Drawn icons are opaque:** lower parts no longer show through the upper ones (also computers, cloud, garage door, siren, standing fan, curtain motor) and the legs of sensors are joined. Cold and water parts are always blue, not the first palette colour.
- **Heating:** all pipes have the same width. Buttons in the diagram have the same background as tiles. "When the state changed" shows the time as Home Assistant does ("5 minutes ago") and needs no pump entity.
- **Heating editor:** each pipe condition has its own frame. Position X/Y was removed (drag in the preview); speed by flow and the cooling entity are shown only where already set.
- **Windows and confirmations** no longer tint the whole page, and the window itself is opaque.
- **Entity field:** after clicking, the entity ID stays selected so it can be copied; typing replaces it.

- **Documentation:** a new README and all 41 card guides (what the card can do, layouts, where things are in the editor, YAML, questions and answers), plus a new guide [Common to all cards](docs/cards/common.md). One clear picture per guide.

### Fixed
- **Order of card parts** in the editor of Fan, Ventilation, Timer, Appliance, Printer and EV charger showed technical names instead of Progress, Part wear and Charging.
- **Editor:** adding an entity to a list no longer fills the empty field below it.
- **Heating:** pipe handles always lie on the drawn pipe, and a pipe joined to another continues only towards the source.
- **Fault badge:** the automatic pulse rule follows the badge when its entity changes or the badge is removed.
- **Confirmations** (Heating, Settings window) keep the capital letters of the name.
- **Circular dial:** when the phone interrupts a drag (back gesture, notification shade, palm), the half-way value is no longer sent and the dial returns to the value before the drag, the same as sliders.
- **Equalizer** on the Audio card: the same fix for an interrupted drag of a band. The card also refreshes when a band, the preset or loudness changes elsewhere.
- **Heating:** a manually connected pipe flows by the consumer it serves (a return pipe from the hot water tank no longer moves whenever the heat pump runs).
- **Heating:** pipes sharing one route are drawn and animated once, also when they are of a different kind or drawn from the opposite end.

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
