<a id="english"></a>

# Sensor card

**Card type:** `custom:vi-sensor-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Temperature, humidity, power draw, CO₂ and binary sensors (doors, motion). The value in large type, a trend and a mini history graph reaching the card's edges; a binary sensor shows its state in words and history bars. Colors by value tint the value, the icon and the graph. Up to 4 sensors in one card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

<a id="cesky"></a>

# Karta Senzor

**Typ karty:** `custom:vi-sensor-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Teplota, vlhkost, příkon, CO₂ i binární senzory (dveře, pohyb). Hodnota velkým písmem, trend a mini graf historie až k okrajům karty; binární senzor stav slovy a pruhy historie. Barvy podle hodnoty obarví hodnotu, ikonu i graf. Až 4 senzory v jedné kartě.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Senzor](../snimky/senzor-380.png)

```yaml
type: custom:vi-sensor-card
entity: sensor.obyvak_teplota
decimals: 1
thresholds:                      # Barvy podle hodnoty (i rgba, volitelně animation: pulse)
  - { value: 19, color: "#35c6ff" }
  - { value: 24, color: "#ff4f4f" }
graph: { hours: 24, kind: area, y_axis: grid, x_axis: time }  # osy: none / minmax / grid; none / time
entities: [sensor.obyvak_vlhkost] # další senzory (až 3)
layout: graph                    # Jen graf: bez ikony, názvu a hodnot (u více senzorů jen jejich grafy)
multi: grid                      # graph = čáry v jednom grafu, row = vedle sebe, column = pod sebou, grid = mřížka 2 × 2
values:
  - { attribute: stat_min, name: Minimum }   # stat_min / stat_max / stat_mean za období grafu
```
