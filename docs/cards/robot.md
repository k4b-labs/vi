# Robot card (`custom:vi-robot-card`)

*[Česky](cs/robot.md) · [All cards](../../README.md#cards)*

A robot vacuum (`vacuum`) or lawn mower (`lawn_mower`). A row of **Clean / Pause / Home** (only what the robot supports; Stop, Locate and Spot optionally), the selected button = what the robot is doing, and it pulses while returning to the dock. The state shows the battery and when it was last active ("Docked · charging · 80 %"). **Rooms** as toggles: the selected ones turn white and the button changes to "Clean (2)". With HA 2026 the robot cleans **HA areas** (`vacuum.clean_area`), otherwise segments (`vacuum.send_command` `app_segment_clean` - Roborock, Xiaomi) or a custom service (Dreame, Valetudo). The card finds the battery, the error and the **consumables** (brushes, filter, sensors, mop) on the robot's device by itself; worn parts are shown with a bar and a Reset button, and an error and a low battery are labels. Optionally fan speed and a map (a camera or an image). The **Large picture** layout (`layout: picture`): instead of an icon with the name, a large robot icon or your own photo (`image`), with the state and controls below it. In the editor, a **Load rooms from the robot** button (HA 2026 `vacuum/get_segments` and the assigned areas). Problems reported by the device (binary "problem" sensors: full bin, low water) are labels. Proposal 40: without rooms in the editor the card **loads them from the robot by itself**; while cleaning, the state shows **room, area and time** and a **Cleaned** bar (device sensors); **Cleaning mode / Water / Mop** toggles (device selects); **station** buttons in the dock; a **map** found on the device as a label (or on the card, in Large picture instead of the icon); **saved cleanings** with a single tap.

From the same shared part (`parts/device-info.ts`), **Lock, Sensor and Security** have a low battery and device problems label (`battery_entity`, `battery_low`, `device_chips: false`), **Thermostat, Pool and Heating** have consumables (`consumables`, `consumables_show`, `consumables_low`), and **Lock, Thermostat and Switch** have the Large picture layout (`layout: picture`, `texts: { name: true }`).

![Robot card](../snimky/robot-380.png)

```yaml
type: custom:vi-robot-card
entity: vacuum.roborock
commands: [start, pause, dock]           # also stop, locate, spot
rooms:
  - area: living_room                    # HA area (the robot supports vacuum.clean_area)
  - { name: Kitchen, segment: 17, icon: mdi:silverware-fork-knife }   # robot segment
  - { name: Bathroom, tap_action: { action: perform-action, perform_action: script.clean_bathroom } }
rooms_service:                           # another brand: a service and data, placeholders {segments}, {repeat}, {entity}
  action: dreame_vacuum.vacuum_clean_segment
  data: { segments: "{segments}" }
rooms_repeat: 1
battery_entity: sensor.roborock_battery  # without it = found on the device
error_entity: sensor.roborock_error
consumables: [sensor.roborock_filter, { entity: sensor.roborock_sensors, max: 30, reset: button.roborock_reset_sensors }]
consumables_show: low                    # low (only worn) / all / hidden
consumables_low: 10                      # worn below (%)
battery_low: 20
map_entity: image.roborock_map           # a camera or an image; without it = found on the device
map_show: chip                           # card (on the card) / chip (as a label, window) / hidden
picture: map                             # in Large picture, the map instead of the icon
info: { room: sensor.r_room, area: sensor.r_area, time: sensor.r_time, progress: sensor.r_progress }  # without it = on the device
selects: [select.roborock_mop_mode, select.roborock_mop_intensity]   # without it = the device's selects
station: [button.roborock_empty_bin]     # without it = the device's station buttons (only when docked)
programs:
  - { name: After lunch, icon: mdi:silverware-fork-knife, rooms: [Kitchen], fan_speed: turbo, options: { select.roborock_mop_mode: deep }, repeat: 2 }
elements: { fan_speed: true }            # fan speed below the buttons
confirm: { turn_on: true }               # turn_on = Clean, turn_off = Home and Stop
robot_rules: { dock: [{ value: error, animation: double }] }
layout: picture                          # picture = large picture, compact = a row with icons, minimal = a tile (tap = clean / pause)
```

Examples: `docs/priklady/vi-robot-card.yaml`.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
