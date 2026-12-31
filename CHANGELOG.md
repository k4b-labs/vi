# Changelog

All notable changes to Vi are listed here. The project follows [Semantic Versioning](https://semver.org/).

## 1.6.0

**After the update: if you use Kodi or the UniFi Protect timeline, fill in their logins again** in *Settings → Devices & services → Vi* (the **+ Add** buttons). Vi no longer uses the logins of other integrations.

### Added
- **New card: Network map** (`custom:vi-network-card`). Router, switches, access points and all devices from the UniFi Network Map integration as a Tree or a Fan, with traffic (five animations, their speed follows the data flow), labels as in UniFi, renaming on the card, outages, VLAN and Wi-Fi buttons, device details, full screen and playback of the last 24 hours. Guide: `docs/cards/network.md`.
- Network map, details: Wi-Fi networks and clients of an access point, a map of switch ports, internet latency and traffic, a 24-hour graph. Search above the map (`search`), list of the busiest devices (`top`) and optional controls that always ask first (collapsed until tapped, `controls`: restart, port and its power, reconnect, Wi-Fi on and off, block). Zoom with the buttons or by pinching.
- Network map and Port Manager: **full screen after turning the phone** (*Layout → Auto fullscreen*, `auto_fullscreen`). On a low screen the map takes the whole height and the list of the busiest devices is left out.
- **System updates in presets**: a preset can hold an update entity (`update.*`). It shows the number of waiting packages or the new version; a tap installs it, always after a question. With nothing to install it opens the details. The text is bold; waiting packages and a needed restart use the warning color.
- **One UniFi login** in *Settings → Devices & services → Vi* for the camera timeline, the Network map and Port Manager. The Network map can read the console by itself, without another integration or sensors. If the account may also view Network, Vi adds the network and its sensor.
- **New card: Port Manager UniFi** (`custom:vi-ports-card`). Ports of a UniFi switch, router or access point as on the device: what is plugged in, speed, power, network and traffic, warnings about slow links and loops, filters, a sortable table, details with a 24-hour graph, playback and optional controls that always ask first. Guide: `docs/cards/ports.md`.
- **New card: Zigbee topology** (`custom:vi-zigbee-card`). The Zigbee2MQTT network as a Tree or a Fan: coordinator, routers and end devices, who connects through whom, link quality (LQI), low batteries, unavailable devices, other links in the mesh, filters, search, details and full screen. The map is loaded by an administrator's tap or automatically at a time chosen in the editor (off by default). Guide: `docs/cards/zigbee.md`.
- New Vi icons: phone, tablet, game console, Raspberry Pi, Zigbee gateway, ESP board, network device.
- Settings window: **expandable group** (*Rows → group → Expandable*, `collapsible`). The card first shows only the title, a tap shows the rows.
- Editors of Camera, Media player and TV: **a notice with a Sign in button** when the chosen camera (timeline) or Kodi still needs its login in Vi. Only administrators see it.
- Calendar, month: upcoming events below the selected day (*Content → Card elements → Upcoming events*, `upcoming`).
- Calendar: own colour for events by title (*Entity → Event colours*, `event_colors`).
- Energy: **several power entities for one device** (`power.add`), e.g. two heating elements and a pump or three phases. They are added up on the tile, in the flows, in *Today* and in the graph. *Energy today* can have several meters too (`energy.add`). Apparent power (VA, kVA) is accepted.
- Energy, battery tile: **State of charge** (`soc`) can come from its own entity. The big number can then be the power and the icon segments, colour and time still follow the charge. Without it Vi uses the value or line in percent. *Runs when* decides when the next segment blinks (by default while charging).
- The address of the UniFi console is filled in by itself.
- An empty Kodi device left on the Vi page after the Kodi entities are turned off is removed by itself.

### Changed
- Editor fields hold the default value as text you can edit straight away: grey while it is the default, white once you change it.
- Energy, Heating, Pool, schema: tiles keep room for power and energy values, so a change from 32 W to 1.2 kW **no longer stretches the tile**.
- Schema: pills and buttons move in **5 px steps** (was 10). Turn off *Snap* for free placement.
- **Vi no longer uses the logins of other integrations.** After the update fill in the logins you need in *Settings → Devices & services → Vi* (the **+ Add** buttons). Saved logins are listed on that page:
  - **Kodi login** for the picture, programme, progress of live TV, channel list and the optional Kodi entities. Without it the cards show only what Home Assistant knows about Kodi.
  - **UniFi login** (a local console account that may view Protect) for the whole day on the camera timeline and people's names. Without it the timeline reads Home Assistant Media.
- LED strip: Vi asks WLED directly at its own address. Nothing to set.
- Calendar: events are added the standard Home Assistant way, and calendars have the colour set in Home Assistant or on the card.

### Removed
- Calendar: colours read from the Google account (calendars and single events, `event_colors`) and the choice of a reminder and colour for a new Google event. Home Assistant offers no public way to do this. An old `event_colors: false` in the card is ignored; the option now holds colours by title (see Added).

### Fixed
- Camera: a recording **always starts on the first tap**, also on phones and in the Home Assistant app (timeline and Recordings). If the phone forbids sound, it plays muted. A finger that slips a little is still a tap.
- Graph and Sensor: a preset in a preset block that asks first did nothing, the question was never shown.
- TV: when Home Assistant loses its connection to Kodi (port 9090) and shows it as off while it is on the screen, Vi **asks Kodi directly** over its web port. The picture, programme, progress, channels and playback buttons keep working. Needs the Kodi login in Vi, nothing to set.
- Camera in a **Panel (single card)** view keeps the same distance from the edges as other cards.
- Schema tiles: the space between icon and value also applies when the value is hidden and only the lines are shown.
- **Phone status bar**: cards in full screen (Heating, Energy, Pool, Ventilation, Picture, Photo frame), pop-ups and drop-down lists now stay clear of the status bar, the camera cutout and the bottom bar in the Home Assistant app. *Live* and the history button were hidden under the status bar.
- *Whole Home Assistant in the Vi look*: the notification at the bottom (e.g. "Home Assistant is starting") had dark text on a dark background with dark palettes. Text, second line and buttons are now readable in every palette.
- Support links (README, card guides, monthly reminder, Sponsor button) now lead to the right GitHub Sponsors account instead of a page that does not exist.
- Heating, Energy, Pool and Ventilation, **automatic full screen inside a stack**: with the Glass surface the card had no background of its own in full screen, so the next card (e.g. a graph) showed through.
- Heating, Energy, Pool and Ventilation, schema: **flows no longer shift between day and night**. The height of a tile depended on whether its icon was lit when the page opened (solar panel, floor heating, radiator, air vents and valves). It is now always the same.
- Heating, Energy, Pool and Ventilation, schema: an automatic flow or pipe no longer has a **small step right at the tile**; two connection points at the same height are joined by a straight line.

## 1.5.0

### Added
- Universal: **Turn off in** (`off_timer`), the same window as on the TV card: ready lengths, a custom length, a countdown and cancel. The card writes the length and the end to helpers and turns the entity on; an automation in Home Assistant turns it off. Choose whether cancelling the countdown turns the entity off (default) or keeps it on (`cancel: keep`).
- Calendar, Month: **swipe left or right** on the grid to change the month. A short or slanted swipe and page scrolling do nothing.
- Vertical and Horizontal: **Side padding of the stack** can be turned off (`side_padding: false`), so joined cards are as large as outside the stack.
- Lock, gate and garage: choose whether the card **glows when open or when closed** (unlocked / locked) – *Appearance → Effects*, `glow_when: "off"`. State, icon and buttons stay the same.

### Fixed
- **Readable text on light and milky palettes**: secondary text, state colours, chips and preset numbers are now also checked against the coloured glow of a switched-on card. A light glass card on a dark Home Assistant is denser, and on milky palettes the glow is weaker where it made the text unreadable. Dark palettes on a dark Home Assistant look the same.
- Integration logo in the sizes Home Assistant expects (`logo.png`, `logo@2x.png` and the dark variants).
- **Confirmation of the power switch** works on every card also when its tap is set to *Toggle* (it was skipped), and on the Timer card. The field in *Behaviour* is now named after the switch.
- Light with several parts: the **icon of each part** shines in the colour of its own bulb, also the third and further ones and icons without a Vi drawing.
- Hue wall and ceiling icons from the hass-hue-icons pack (`hue:wall-appear`, `hue:wall-resonate`, `hue:ceiling-aurelle-circle`…) are now drawn by Vi and light up.
- Cards in a **Panel (single card)** view keep the same distance from the edges as in Sections; Photo frame and Camera still fill the whole screen.
- Graphs in all cards: the axis no longer goes **below zero** when there are no negative values (and not above zero when all are negative).
- Heating, Energy and Pool, buttons in the schema: a button with only an icon has a **larger icon**, no longer lost in empty space.
- Heating, Energy and Pool, labels in the schema: more room at the sides and the icon with the text is exactly centred.
- Heating, Energy and Pool: a label can stand **right next to a tile**; after dropping it no longer jumps away, and a label never moves a tile.

## 1.4.0

### Added
- **New card: TV** (`vi-tv-card`). One card for one TV: what is on (Kodi, YouTube, the running app, live TV or HDMI), remote, channels, lock and timer. The remote, Kodi and YouTube are found automatically; power and volume always go to the TV. Existing Media cards with a TV keep working.
- TV and Media: while **Kodi** is on the screen, the remote buttons go straight to Kodi: Back closes the on-screen menu, Info opens and closes it, channels and arrows work. Home, volume and power still go to the TV.
- TV: **switching inputs** (Watch TV, HDMI 1…). When the main entity reports none (Android TV), Vi uses the other integration of the same TV in the same area, such as Philips TV; or choose it in the editor. On a Philips TV, *Watch TV* starts the first tuned channel.
- Weather: choose whether the Hourly / Daily switch starts with **Daily**.
- TV: the editor shows **TV connections**: what the card works through, which integration is missing and what it is for, with a button to add it.
- TV: **apps as icons** (Kodi, YouTube, Stremio…), picked in the editor from the apps installed on the TV; on a Philips TV they open through its own integration, and so does Kodi when you pick a channel (restart needed).
- TV: the **logo of the app that is playing** by the state and in the background of the card.
- TV: **Stop** button, and the touchpad, remote buttons, apps and lock can be **ordered separately**; the order lists only what the card really shows.
- TV: the programme picture is shown **whole**, not cropped to a square.
- TV, live TV in Kodi: the **station logo and name come first**, the programme below them; a tap on the title opens its description, a tap on *Next* the description of the next programme. The logo needs a Home Assistant restart after the update.
- TV and Media (*Player* layout): **picture size** (`player.cover_size`, % of the card width).
- Calendar: **Month** layout (`layout: month`): events in the days, browsing, the selected day next to or below the grid, calendar switches and optional week numbers (`week_numbers`). A calendar can be shown as the **name day or holiday next to the date** (`show: name` / `holiday`), also in the agenda.
- Calendar: **repeat** when adding an event (every day, week on chosen days, 2 weeks, month, year, optional end date) and **delete an event** (tap the event → *Delete*; for a repeating one only this or all following; `delete: false` hides it). Only for calendars that support it.
- Calendar: colours now come **from the calendar itself** (such as Google), otherwise from the Calendar page in Home Assistant; `color` on the card still wins. Google shades match the Google Calendar app, an event with its own colour keeps it (`event_colors: false` turns that off), and a colour changed in Google shows up by itself, without a restart. The Add event window offers Event, Task and Birthday, and for Google calendars a reminder and an event colour. Restart Home Assistant after the update.
- Calendar editor: **choose calendars** with switches, grouped by account (*Entities → Choose calendars*).
- Calendar: an all-day event added for several days now includes the last day; moving the start also moves the end.
- TV: **volume next to the playback buttons** (`playback.volume`); on by itself when the separate volume buttons are off.
- Media with `players`: when nothing plays and a TV among the players runs an app, the card shows that app, so one place covers Kodi, YouTube and everything else (`elements.players: false` hides the switch).
- Media: **channel list from Kodi** (`channels`): what is on every TV channel now and how far it is, search, channel groups, recently watched; a tap switches. In a window, expanded or always on the card, as rows, narrow rows or tiles. With an Android TV remote (`channels.remote`) a tap also turns on the TV and starts Kodi. Off by default; needs a Home Assistant restart after the update.
- Media: a TV that is on always shows what is on the screen: **TV or HDMI**, the home screen or the running app with its icon.
- Media, *Player* layout: the default height follows the content; the card used to overlap the one below it in a section.
- Media with **Kodi**: picture, title, channel and progress also for live TV and add-ons, seeking where Kodi allows it. Optional next programme, description and source (`playback.next`, `plot`, `source`).
- **Entities for Kodi** (picture and 14 sensors), off by default: *Settings → Devices & services → Vi → Configure*. Restart Home Assistant after the update.
- Media: a TV that does not report a title shows the **name of the running app**; after an automatic switch to another player the card returns to the main one when that player stops.
- Graph, progress bars: **values right below each bar**, small and muted (*Entities → entity → Values below the bar*, `values` of the entity).
- Presets: a button **by the state of another entity** (`state_entity`, `name_off`, `entity_off`, `confirm_off`): lit *Turn off* while on, *Turn on* while off.
- Person: **people per row** (`people_rows: "2, 3"`), for tiles and large photos.
- Lock, garage door, covers, car: a button whose state already applies shows the **state** (*Locked*, *Closed*), the other one the action. Unlock now comes before Lock, like Open and Close.
- Media, TV lock row: the text stands right next to the switch.
- Lock card, garage door: **state from another entity** (`state_entity`) and **door with one relay** (`single_button`): only the button that does what it says can be pressed; arrows while the door moves, *Sensor offline* when the sensor fails.
- Person: **large photos** (`look: large`, Layout → People view) and the **address** of a person who is away (`place_entity`).
- Status chips: *Active when* also **is less than, greater than, is not** (`state: "< 20"`), e.g. a low battery.
- Extra values, width *Custom*: **Full card width** (`values_edges`), each row reaches both edges.
- Template card: templates also in the **names of preset buttons**.
- Card groups **glow** in the colour of the card inside that is on.
- All cards: in the row of extra values (width *Auto*) the **value at the right edge is aligned to the right**, also when the values wrap into more rows.
- Editors: a switch **no longer forgets the settings below it**. Turn it off and on again and everything is back (Graph: large values, stacked graphs; Light: parts and more lights; Storage: manual charging; Robot: floor plan; card name, allowed users, selected colour, confirmation texts).
- Graph: the **name below a large value** can be hidden (*Content → Large values → Show name*); tap and hold set in *Behaviour → Value* now work for the large values too.
- Graph, Sensor: with a hidden icon the name sits closer to the top edge and the large values keep a gap from it.
- All cards: the icon of an extra value stands **next to the number**, the name is above it from the edge.
- Graph: the line starts right at the Y axis with the value valid at that time; there used to be a gap, or only a dot at the end when the value last changed shortly before the period.
- Graph type *Steps*: **Fill below the line** (*Graph → Fill below the line*, `fill: true`), also for one entity or one of stacked graphs.
- Graph as rings: the name sits closer to the ring.
- New Vi icons: **Wi-Fi, Bluetooth, Zigbee, Z-Wave, Thread, Matter, LAN, Internet, RF 433 MHz**.
- Heating, Pool, Energy: more room between the text and the edge of a label in the schema.
- Graph: the large values and coloured numbers have the **colour of their line** (only as much lighter or darker as needed to stay readable); they used to be almost white on dark glass.
- Graph, Sensor and mini graphs: a value that did not change during the whole period is a **flat line**; it used to be only a dot at the end.
- Media (track position, volume), Heating (slider in the *Rows* layout) and the sliders in Vi Settings: scrolling the page with a finger over a slider no longer moves it, as with the large sliders.
- Media (shuffle, repeat, mute) and tiles of Heating, Pool and Energy (*Quick heating*, *Manual*, stages): a button that is on is white, as on all other cards.
- Car, wide battery bar: the name keeps its capital letters. Scenes: numbers use the decimal separator of your language.
- All cards: a preset button of an entity that is **on has a white background** and its icon keeps the text colour (no state tint), as the selected preset already did.
- Pool, Heating, Energy with a photo: a value or path **dragged past the edge of the photo enlarges the canvas** around it (`image_area`); drag it back and the canvas shrinks again. The glow of values at the edge is no longer cut off.
- New card **LED strip** (`vi-strip-card`) for WLED, ESPHome and other strips: strip preview, segments, effects with search, palette, speed and intensity, three WLED colours or a blend across segments, strip presets and playlists, night light, sound reaction and current draw. *Needs a restart of Home Assistant after the update.*
- Sensor and Graph: the icon no longer moves when the shown value is **0** (it stays lit).
- Vi icons **Solar panel** and **Roof solar panels** redrawn in a modern look: black glass, thin light frame, two halves, a jointed stand.
- Popup address: the list also offers popups from **other dashboards** (with the dashboard name), and they open from anywhere.
- New cards follow the chosen entity: sample entities (e.g. lights in the Entities card, the dial in the Mode card) disappear once you pick your own.
- New Vi icon **House with power use** (`vi:home-power`), in the icon picker under Energy.
- Vi icons for the house, battery, power pylon, inverter and energy meter are **yellow** (electricity) instead of the palette accent; change it with `--vi-color-power`. Colours from thresholds and the state of charge still apply.
- Editor: fields that take a number or an entity (battery reserve and capacity, price) now **search entities**.
- Energy, Heating, Pool, Ventilation: whole numbers are shown without decimals (0 W instead of 0.00 W); other numbers keep the set number of decimals.
- All cards: a zero is never shown as -0.
- Home battery: manual charging to 100% **keeps the battery full for an hour** before it stops (`manual_charge.hold`, minutes; 0 = stop at once). The slider shows until when. *Needs a restart of Home Assistant after the update.*
- Energy: a pill can show **when the battery will be full or how long until the reserve** (*Show: Time to full and empty*; `battery: time`, `capacity` in the battery part).
- Small graph with a Y axis: the lowest label is below the graph, no longer touching the line.
- All cards: swiping up from the bottom of the phone (home, all apps) no longer opens entity details; a hold is cancelled by any movement, also on pills in the Energy and Heating schema.
- Presets: a different name and icon when the entity is off (`name_off`, `icon_off`), e.g. *Winter mode* / *Summer mode*.
- Home battery: *Custom* width of presets and values: how many items in each row (`presets_rows: "1, 3, 2"`, `values_rows`, `rows` in a block).
- Home battery: graph look – X and Y axis, line colour, type, smoothing, range, height and 7 days (`mini_graph`).
- Home battery: the header icon fills by the charge level, has its colour and keeps filling while charging.
- Home battery editor: drag a preset or a value with ⠿ into another block of the same kind.
- Energy: flow speed by power (where flows join, by the sum of their power) or constant (`pipes.speed_mode: fixed`).
- Energy, Heating, Pool: font and colour of the lines under a tile's value, for all tiles or one line (`color`).
- Home battery: **manual charging up to a level** (Entities → Manual charging; `manual_charge`). One tap starts charging, a *Charge to* slider appears and Vi stops charging at the target, also with the card closed or after a restart. *Needs a restart of Home Assistant after the update.*
- **Blocks of presets and values** in all cards with the Presets and values section, including Graph (+ Preset block, + Value block; `blocks`), each with its own background; the width of presets and values (Same rows, Auto, Fixed, One after another, Custom) and the dividers are set right there.
- Home battery: value **Last charged to 100%** (`attribute: last_full`), taken from the actual state of charge in the long-term statistics.
- Values with the Fixed or Custom width are centred in their columns.
- Home battery: a switched-on preset has a white background in the first block too, with an untinted icon.
- Spread values no longer override a grid set in the card's own CSS.
- Values with their own rows: the number per row also applies when the card has its own CSS grid; on narrow cards the values no longer overlap (smaller margins, then no icons and a smaller number); values without icons are centred.
- Values: the icon (or none) is set right in the value, also in additional blocks.
- Editor: attribute lists show readable names and leave out technical attributes.
- Small graph with a Y axis: space above the top label.
- Buttons with the Auto width no longer wrap their text: a longer name gets more space or moves to the next row.
- Home battery: the icon keeps showing the charge while charging even when a preset uses the same icon.
- Home battery editor: the presets and values the card shows by itself can be edited, moved and removed; the *Balancing* chip and the texts above the slider can be turned off.
- Graph: period length in **months** (Period Custom → Length unit → Months; `months: 6`), one bar = one month.
- Small graphs on all cards show the **value and time under the mouse** or finger.
- Heating, Energy, Pool and Ventilation: a tile can **run by several entities and states**, and its value and text rows have their own **text size**.
- Graph, rings: **size** (60–400 px, at most the card width), **line width**, **mark at the end of the line** (dot, circle, dash; own colour) and **colour from–to by value** (Graph section): up to 12 colour ranges, borders you can drag on a strip, colours you can swap, optional blending. The **name below the ring** can be turned off (Content section).
- Heating, Energy, Pool and Ventilation schemas: **Gap between icon and value** (0–40 px), for all tiles (Appearance → Shape) or a single tile.
- Graph: with *Browse the past* on, **drag the graph** to move to the past and back to now; on touch, press and hold to read values.
- Energy, Heating, Pool, Ventilation and Picture schemas: a value pill can have **several rows** (Pills → pill → + Add entity), each with its own entity, name, icon, colours by value, font, tap and hold. Pill size now goes up to **600 %**.
- Heating and Energy: **Coloured border when on** for each button in the schema (Buttons → button) – turn it off and a button that is on keeps the same border as the others.

- Graph: **range of the right axis** (Graph → Axes → Right axis: minimum, maximum; `y2_min`, `y2_max`), for the card or for each graph below another.
- Graph: **Y axis labels above or below the numbers** (Graph → Axes; `axis_title: top` or `bottom`) – the unit or your own text horizontally, instead of vertically next to the axis.

- Graph, Shares: **values above the chart** (Graph → Values → Above the chart; `share_legend: top`).
- Graph: **values in the chart colour** in the legend and in Shares, the number only (`legend_value_color`).
- Graph: font, size, colour and position of the **legend values**, **legend names** and the **total in the centre** of Shares (Appearance → Font).
- Graph, Shares: the slice under the mouse grows and is highlighted together with its value; on touch, tap the slice.
- Graph: **history kept in an attribute** – when a sensor stores a list of values with dates in its attributes (meter readings from a distributor portal, prices), choose the list as the *Value* of the entity and the chart shows all of it, also grouped by day, week or month (`attribute`).
- Graph: **custom period length** in days or hours for every chart type, for example bars for the last 3 days (`hours: 72`).
- Graph: forecast **until the end of tomorrow** (`future: tomorrow`); a forecast stored in an attribute (Solcast `detailedForecast`) can be an entity of its own (`attribute: detailedForecast`).
- Graph: the **forecast entities** can be chosen right below *Into the future* (Graph section).

### Changed
- Editors: text fields **grow with the text** up to 260 px, then they scroll.
- All cards: larger gap between the icon and the number of an extra value.
- Weather editor: says when the chosen source has no minute rain data.
- Energy, Heating, Pool: lines under a tile's value look like the value by default (weight and colour).
- Graph (Ranking and Shares): energy from 10 000 kWh is shown in MWh, unless the unit or short numbers are set.
- Graph: *Other values* spread over the card – the first at the left edge, the last at the right edge, the middle ones in between.
- Heating, Energy, Pool and Ventilation: a tile with text rows is only as large as its text, status chips fit their text.
- Graph: *Browse the past* no longer adds a row above the graph – drag the graph, the ↻ icon over it returns to the current period and the shown range is in the subtitle, so the card never changes its height. The row with arrows ◀ ▶ is an option (`nav_arrows: true`).
- Graph: the Y axis ends at a round line, without a large gap above the last one.
- Camera: enlarging a camera in the grid and going back no longer flickers – the same picture keeps running.
- Graph: the unit is now shown **vertically next to the Y axis by default** and the numbers on the axis are without it. To get the unit back next to the numbers: Graph → Axes → *Y axis vertical labels* off (`axis_title: false`).
- Graph: entities you hide or show by tapping the legend stay that way after reloading the page (remembered on the device).
- Editor of all cards: *Card elements* and the order of card parts (including own labels) moved from Layout to **Content**, as one collapsible block. Card settings stay as they were.
- Graph: the numbers on the axis are **round** (0, 2 000, 4 000 instead of 31 / 2 580 / 5 130).
- Graph: the fill of an area ends **at zero** instead of the bottom edge when the axis goes below zero (battery discharging, frost).
- Heating and Energy, Auto fullscreen on a phone held sideways: the history controls moved to the sides – History under Live on the right; once open, buttons on the left and a vertical timeline on the right – so the schema uses the full height and is much larger. Very wide schemas keep the bar below.
- Vi Settings → Appearance: **Whole HA in Vi colours**. The sidebar, top bar, dialogs, settings pages and built-in cards take the colours of the chosen palette, light or dark, whatever the mode of Home Assistant. Off by default; it uses only theme variables, so an update of Home Assistant cannot break it: at worst something new keeps its original colour.
- Vi Settings → Behaviour: **Touch target size** Normal / Large, for a wall tablet. Set it in *My look* of the Home Assistant user signed in on the tablet and other devices stay as they are.

### Fixed
- All cards: a long name of the value at the right edge is shortened; it could overlap the value next to it.
- Calendar, *Month* on a very narrow card, and Home battery: long texts fit in all languages.
- Person: *People view* and *People per row* are in the *Basic* level of the editor.
- Guides: all pictures are shown again.
- All cards: “5 minutes ago” counts from the last real change of state; an outage of the device or a restart of HA no longer resets it.
- Weather: the daily graph could stay partly blank on a phone.
- Media: the TV lock and sleep timer can be used while the **TV is unavailable** (unplugged or off the network).
- Editors: the **card preview no longer flickers** after each change; a new preview starts with the last known data (forecast, history, calendar, notifications, TV lock).
- Person, Calendar, Irrigation, Notifications, Camera: a small icon in a badge is centred again.
- Vi Settings: after a restart of Home Assistant an open page lost track of saved changes, so a choice could not be switched back and saved. The same fix applies to TV lock and manual battery charging.
- Vi Settings on a phone: **Save** stays visible while there are unsaved changes.
- Vi Settings: the preview shows **Whole HA in Vi colours** and the right background before saving; when editing the Default look, a note says that My look overrides the choice for you.
- Popup editor: the name field above the cards can be typed in (it is the popup name).
- Light palettes: coloured texts (states, limits, legends, preset values) are readable in all cards; numbers in presets have enough contrast.
- Dial, aluminium look: the unit and caption on the knob are readable.
- Media: on a narrow card the *−* and *+* buttons with EQ and sleep timer no longer run over the edge; they wrap.
- Editors: advice such as *Look → Icons* uses the same names as the editor in all languages.
- Editors: hiding the presets keeps their list, so they come back as they were.
- Energy: the editor offered dashes as the default flow animation although the card uses arrows, and choosing dashes did nothing; the animation speed now applies to the dashed flow too.
- Editors: switching a preset from *Control entity* to *Show state* and back keeps its entity and action.
- Home battery: night, backup and similar limits of the inverter are no longer taken for *Charge to*, and phase balancing is no longer shown as cell balancing. When several limits fit, choose the entity in the editor.
- Editors of the Room, Appliance, Charger and Irrigation cards show the presets the card really uses.
- Card groups without a frame: the title is readable in the light mode of Home Assistant.
- Editors of all cards: the empty *Icon* field shows the icon the card really uses.
- Graph and Sensor: a Solcast forecast (kW) is converted to the unit of the power sensor (W); it used to lie on the zero line.
- Graph and Car, consumption by day, week or month: when a meter (often a template adding up several entities) briefly drops, Home Assistant adds its whole reading to the total again and the bar showed tens of thousands of kWh. Vi now recognises this and takes the increase from the meter reading.
- Graph: an energy total whose template wrongly uses W or kW is shown in Wh or kWh.
- Graph, Sensor and Thermostat: with a fixed axis range, a line or bar outside the range ends at the edge of the graph; it used to run over the time labels and the text around.
- Graph: values in the bars were missing in the card editor preview (and anywhere the card was drawn before it had its width); they are now recalculated when the width changes.
- Graph, bars by period: the last bar (today, this week, this month) no longer sticks out of the card. The chart now covers whole days, weeks or months, so totals no longer include a partial first period that was not drawn.
- Heating and Energy, Auto fullscreen: the screen no longer flickers and interrupts dragging when you grab the timeline; the browser bars hide on the first tap instead.
- Heating and Energy: the replay speed menu is no longer see-through when the replay bar is dimmed.
- Heating and Energy: icon and text of a label in the schema are centred again (they moved down in 1.3.0).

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
