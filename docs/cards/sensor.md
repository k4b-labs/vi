# Sensor card (`custom:vi-sensor-card`)

*[Česky](cs/sensor.md) · [All cards](../../README.md#cards)*

Temperature, humidity, power draw, CO₂ and binary sensors (doors, motion). The value in large type, a trend and a mini history graph reaching the card's edges; a binary sensor shows its state in words and history bars. Colors by value tint the value, the icon and the graph. Up to 4 sensors in one card.

![Sensor card](../snimky/senzor-380.png)

```yaml
type: custom:vi-sensor-card
entity: sensor.living_room_temperature
decimals: 1
thresholds:                      # Colors by value (rgba works too, optionally animation: pulse)
  - { value: 19, color: "#35c6ff" }
  - { value: 24, color: "#ff4f4f" }
graph: { hours: 24, kind: area, y_axis: grid, x_axis: time }  # axes: none / minmax / grid; none / time
entities: [sensor.living_room_humidity] # more sensors (up to 3)
layout: graph                    # Graph only: no icon, name or values (with several sensors, only their graphs)
multi: grid                      # graph = lines in one graph, row = side by side, column = stacked, grid = 2 × 2 grid
values:
  - { attribute: stat_min, name: Minimum }   # stat_min / stat_max / stat_mean over the graph period
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
