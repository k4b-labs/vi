# Graph card (`custom:vi-graph-card`)

*[Česky](cs/graph.md) · [All cards](../../README.md#cards)*

A graph like mini-graph-card, ApexCharts or run-time bars, but in the Vi style and with an editor. Six kinds: **History** (line, area, steps, bars; up to 8 entities, two Y axes, several graphs stacked), **Bars by period** (consumption by hour, day, week, month; stacked, share in %, a line over the bars), **Comparison** (horizontal bars, sorted, also two-sided), **Shares** (ring or pie), **Strips** (battery, tanks, timer) and **Ring**. Drag a finger for a cursor with the values of all entities, a legend (tap hides an entity), a period switch on the card (up to a year), comparison with the previous period, background bands (low tariff, night), event strips under the graph (boiler, window), weather and PV forecast as dashed lines, shifting ◀ ▶ into the past and zooming, a trend next to the value, value labels, negative values in another color, an axis title, shortened numbers (9k) and minimum / average / maximum. Longer periods and bars use the long-term statistics of HA, so the graph runs smoothly even on a weak tablet.

![Graph card](../snimky/graf-380.png)

```yaml
type: custom:vi-graph-card
chart: history                   # history / bars / rank / share / progress / ring
entities:
  - sensor.living_room_temperature
  - { entity: sensor.living_room_humidity, axis: right, kind: line }   # second Y axis
period: 24h                      # 1h 6h 24h 48h 7d 30d 90d 365d today week month year
period_switch: true              # period switch on the card (periods: [24h, 7d, 30d])
compare: true                    # previous period dashed
bands: [{ entity: binary_sensor.low_tariff }]   # shading while the state is on
smooth: strong                   # false / light / (medium) / strong
plot_area: between               # graph only between the Y axis numbers (default is the full width)
axis_title: true                 # unit vertically by the axis; short_numbers: true = 9k
```

Several graphs stacked (shared time, cursor and legend):

```yaml
type: custom:vi-graph-card
entities:
  - { entity: sensor.heat_pump_power, kind: step }            # panel 0
  - { entity: sensor.dhw_temperature, panel: 1 }
  - { entity: sensor.buffer_temperature, panel: 1 }
panels:
  - { name: Power, height: 0.5, min: 0, max: 100 }
  - { name: Temperatures, bands: [{ entity: binary_sensor.dhw_heating, color: "#35c6ff" }] }
```

Smooth lines, shifting into the past, forecast and event strips:

```yaml
type: custom:vi-graph-card
entities:
  - { entity: sensor.outdoor_temperature, forecast: weather.home }            # forecast dashed beyond the "now" line
  - { entity: sensor.pv_power, forecast: sensor.solcast_forecast_today, axis: right }
future: 12                       # hours into the future, or day = until the end of the day
hours: 6                         # custom period length (0.2 = 12 min), instead of period
points_per_hour: 4               # line smoothness (like mini-graph-card); without it, follows smooth
period_nav: true                 # ◀ ▶ back by a whole period and a Now button
zoom: true                       # two fingers or the mouse wheel
trend: delta                     # arrow / delta, trend_span: 3 (hours) or period
events:                          # strips under the graph: when the boiler ran, the window was open
  - { entity: binary_sensor.boiler, name: Boiler, color: "#ff7a3a" }
  - { entity: binary_sensor.window, size: s }                     # s / m / l
  - { entity: select.heating_mode, show: all }                  # every state in its own color
```

More examples (stacked bars, labels, export below zero, Comparison, Shares, battery strips, timer) are in [docs/priklady/vi-graph-card.yaml](../priklady/vi-graph-card.yaml).

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
