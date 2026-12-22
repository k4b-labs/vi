# Changelog

All notable changes to Vi are listed here. The project follows [Semantic Versioning](https://semver.org/).

## 1.3.0

### Added
- Camera: **recordings timeline** (Content → Recordings → Show as: Timeline) for UniFi Protect, Frigate and Reolink; other cameras show events from their sensors – a horizontal timeline under the image with event thumbnails and bars, day picker, Now, zoom with the mouse wheel or two fingers, drag to move; tapping a thumbnail plays the event over the card image, tapping elsewhere plays the continuous recording from that time. Several cameras: camera switcher or stacked timelines. Vi reads the whole day from UniFi Protect, newest first and without its event limit (one small shared request every 30 s while the timeline is visible). Filter buttons by detection (person, vehicle, animal, package, doorbell, sound, motion) and a colour legend, both can be hidden; the calendar offers only days since the first recording.
- Camera timeline: heading with a small Now / day switch (calendar icon), event filter with names across the full card width or as a carousel, with a choice of which filters to show and in what order (only the types the cameras can recognise); holding Person picks a person named in UniFi Protect or Frigate from a carousel that always starts at Anyone. The timeline opens on the last 2 hours. Dragging moves on to other days and the day button follows; Now is marked on the timeline and the Now button goes off once you move back. All recordings settings are together in Content → Recordings, with the switch right in the heading (the same for Open window on detection).
- Camera: **your own camera layout** (Layout → Grid → Custom) – draw where each camera goes and how big it is: drag to move or swap, drag an edge or a corner to resize, or start from a ready-made layout. On narrow cards small cameras line up two in a row.
- Camera: **buttons on hover** over the image – Recordings, Snapshot (saves a JPG), Full screen and, for live video, Sound; for a single camera, each camera in the grid and the enlarged camera (Layout → Elements → Buttons on hover).
- Graph: **several big values at the top** (Content → Value): pick which series, order them with ⠿, colour each (default, line colour, custom); layout Auto (spread across the card) or Inline, a single value can be aligned left, centre or right.
- Heating and Energy: **name size** for each tile (Tile → Name size).
- Covers: **Position by time** for blinds and louvres that do not report a position (e.g. Somfy RTS via Overkiz) – pick the blind, turn on *Calculate position by time* below it and enter the travel times and, for louvres, the angle. Vi calculates the position from the travel time (remembered across restarts), sets positions by stopping the motor at the right moment, follows commands sent to the cover from Home Assistant and shows the louvre angle in degrees. Turning it off removes the entity Vi created.
- All cards with *Order of card parts*: **own labels** between the parts of the card (Layout → Order of card parts → Add label) – text, font, size and colour, drag them where you need.
- Covers: **size and font** of the names and states in the cover list, for all or for each cover on its own.
- **Only selected people can control it** (Behaviour) for Light, Switch, Button, Scenes, Mode, Thermostat, Heating, Pool, Ventilation, Fan, Covers, Lock, Alarm, Media, Robot, Charger and Irrigation – others see a dimmed card with a lock and “No permission” instead of the state.
- Mode, Fan, Covers with a slider and gates on the Lock card, minimal layout: new choice **Height → Low** – name and value in one line, slider below next to a smaller icon; Mode and Fan also with a power switch that can be hidden.

### Changed
- Card editors: blocks with an on/off switch in the heading also for Thermostat (Modes, Fan, Swing, Graph), Light (Effects), Lock (Who unlocked), Alarm (Open window on alarm, Last changed by) and Media (TV lock, Turn off after).
- Camera: **Live / snapshot time label** also in the camera grid (hidden while the hover buttons are shown).
- Button: with **Card width** ½ or more the button fills the whole width – icon on the left, name and state next to it.
- Graph: units of the big values keep the neutral unit colour; the cursor line also runs through the event bars and follows the mouse over them.
- Camera: full screen always shows the whole picture without cropping, also from the camera grid; tapping the picture leaves full screen.
- Camera: switches on the image stay on the image when detections or recordings are shown below it.
- Graph: names of the event bars sit right above their own bar with a clear gap to the other bars.
- Energy schema: values in W switch to kW from 1000 W (1 867 W → 1.9 kW).
- Graph: event bars below the chart line up exactly with the plot; legend has more space between dot, name and value; a band or event bar without its own colour uses the colour the entity already has in the graph.
- Heating: buttons in the schema snap to tiles and other buttons; a label may sit right next to a tile; the tile name and switch of a tile with hidden parts sit like on other tiles; Circulation header no taller than other tiles.
- Camera recordings: thumbnails that need sign-in (UniFi Protect, Frigate…) are shown.
- Camera: live view uses **WebRTC** through Home Assistant when the camera offers it (smooth like the built-in cards), otherwise HLS or MJPEG as before; **Live view** now also applies to the camera grid.
- Scenes (Chips layout): new **Button width** – Auto (buttons share the row evenly), Fixed (equal columns), Inline (by text).
- Heating, Energy, Pool, Ventilation: **Snap** toggle in the full-screen schema editor (off = place tiles, buttons and pills freely); circulation tile only as tall as its content; tile with hidden icon or lines keeps its title and switch at the top; season shown in two lines; replay speed menu on long-press (1× to 10×), flow animation follows the replay speed.
- Light: **Fixture has several parts** is always available, with any number of lights (drag ⠿ to reorder, + Add light), a name for each and optionally **Icon for each light**; a two-part fixture with an upper/lower icon works as before (`entity_2` still supported, new `parts:`).
- Scenes: new choice **Tap on active scene → Ask**: restore the lights to how they were before the scene, or turn them off.
- Icons typed as `mdi:…` in a card's settings are always the standard HA icons (Vi drawings are chosen as `vi:…`); the icon search shows both.
- Stack cards: icon before the title and font settings for the title.
- Popups on phones: no flicker while open, and swiping down slides the sheet away smoothly.
- Custom fonts (Appearance → Fonts) always override the card's built-in text styles; in the minimal layout the name size had no effect.
- Minimal layout with two lights: the sliders end under the power switch like on other cards when the value is hidden.
- Lights follow the slider, dial and colour wheel smoothly while dragging (longer fade between steps, also on the final value).
- Card editors open with all sections collapsed when editing an existing card; the first section opens only for a new card.
- Minimal layout: a little more space on the left and right.
- Stack editor: the group title field has a label.
- Vi Settings: the glass performance probe is now called "Performance test".
- Main icon can be hidden on every card: new switch **Content → Main icon** (like the status dot), also in the minimal layouts, the Button card and the compact and minimal layouts of Heating and Energy. In the minimal layout the name then takes over tap and hold of the icon; with the name hidden the icon stays.
- Light, minimal layout: name and power switch on top, a smaller icon in line with the slider below; with two sliders the icon sits in their middle.
- Icon size for the current layout is always in Appearance → Icons, also with the default look kept.
- Vi Settings → Density: a slider for fine-tuning, from 15 % denser than Compact to 15 % more spacious than Airy.
- Popup window follows the finger directly when dragged by its header.
- Light control popup looks the same for every light (round brightness dial, White / Colour or white temperature), whatever the card's own control settings.
- Card editors show only what takes effect in the chosen layout (compact, minimal, picture, chips, graph, player…): options with no effect there are hidden, their saved values stay and they come back in the other layouts. In the shared minimal layout, Content offers the name and value the card really shows. Options a card passes on to its popup window (Camera live view, Light control, Heating and Energy diagram) stay visible.
- Editor fixes found along the way: Robot and Alarm no longer offer the cover's "Position slider label"; Battery no longer offers "Switch all" and its confirmation, which it never shows; Room hides "Lights on" outside the compact layout; Media hides "Shuffle and repeat" where the player controls don't show it.

### Fixed
- All cards: a confirmation window or another change on the card could stay hidden when Home Assistant sent new states at the same moment.
- Heating and Energy: the icon of an active button with its own light colour is readable on the white button.
- Camera: Recordings find the camera folder by its device name too (UniFi Protect names folders after the device, not the entity).
- Graph: more space between event bars and their names.
- Longer words fit on narrow cards: buttons in French and Ukrainian, and the time range in a status chip no longer breaks at the dash.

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
