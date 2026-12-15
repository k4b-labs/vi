# Thermostat card (`custom:vi-thermostat-card`)

*[Česky](cs/thermostat.md) · [All cards](../../README.md#cards)*

A thermostat, air conditioner, radiator valve and water heater. The round dial (all styles) sets the target temperature, with "now 21.4 °C" in the middle and a marker of the current temperature on the arc, optionally a second inner arc (the current temperature or another entity, its own look in Look → Sliders → Second arc). Below the dial are - / +, the thermostat's presets and a row of modes; the state color follows the activity (heating / cooling).

![Thermostat card](../snimky/termostat-380.png)

```yaml
type: custom:vi-thermostat-card
entity: climate.living_room
temperature_entity: sensor.living_room_temperature   # your own sensor (optional)
second: entity                              # none / current / entity
second_entity: sensor.valve_opening
second_min: 0
second_max: 100
modes: { list: [heat, auto, off] }
graph: { show: true, hours: 24 }
layout: compact                             # compact = - 23 °C + in one row, minimal = tile
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
