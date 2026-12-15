<a id="english"></a>

# Graph card

**Card type:** `custom:vi-graph-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A graph like mini-graph-card, ApexCharts or run-time bars, but in the Vi style and with an editor. Six kinds: **History** (line, area, steps, bars; up to 8 entities, two Y axes, several graphs stacked), **Bars by period** (consumption by hour, day, week, month; stacked, share in %, a line over the bars), **Comparison** (horizontal bars, sorted, also two-sided), **Shares** (ring or pie), **Strips** (battery, tanks, timer) and **Ring**. Drag a finger for a cursor with the values of all entities, a legend (tap hides an entity), a period switch on the card (up to a year), comparison with the previous period, background bands (low tariff, night), event strips under the graph (boiler, window), weather and PV forecast as dashed lines, shifting ◀ ▶ into the past and zooming, a trend next to the value, value labels, negative values in another color, an axis title, shortened numbers (9k) and minimum / average / maximum. Longer periods and bars use the long-term statistics of HA, so the graph runs smoothly even on a weak tablet.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

<a id="cesky"></a>

# Karta Graf

**Typ karty:** `custom:vi-graph-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Graf jako mini-graph-card, ApexCharts nebo pruhy průběhu, ale ve stylu Vi a s editorem. Šest druhů: **Historie** (čára, plocha, schody, sloupce; až 8 entit, dvě osy Y, víc grafů nad sebou), **Sloupce po obdobích** (spotřeba po hodinách, dnech, týdnech, měsících; skládané, podíl v %, čára přes sloupce), **Porovnání** (vodorovné sloupce, seřazené, i na dvě strany), **Podíly** (prstenec nebo koláč), **Pruhy** (baterie, nádrže, časovač) a **Kruh**. Tažením prstem kurzor s hodnotami všech entit, legenda (klepnutí entitu skryje), přepínač období na kartě (až rok), porovnání s předchozím obdobím, pásma na pozadí (nízký tarif, noc), pruhy událostí pod grafem (kotel, okno), předpověď počasí a FVE přerušovaně, posun ◀ ▶ do minulosti a přiblížení, trend u hodnoty, popisky hodnot, záporné hodnoty jinou barvou, název osy, zkrácená čísla (9k) a minimum / průměr / maximum. Delší období a sloupce berou dlouhodobé statistiky HA, takže graf běží plynule i na slabém tabletu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Graf](../snimky/graf-380.png)

```yaml
type: custom:vi-graph-card
chart: history                   # history / bars / rank / share / progress / ring
entities:
  - sensor.obyvak_teplota
  - { entity: sensor.obyvak_vlhkost, axis: right, kind: line }   # druhá osa Y
period: 24h                      # 1h 6h 24h 48h 7d 30d 90d 365d today week month year
period_switch: true              # přepínač období na kartě (periods: [24h, 7d, 30d])
compare: true                    # předchozí období přerušovaně
bands: [{ entity: binary_sensor.nizky_tarif }]   # podbarvení, když je stav on
smooth: strong                   # false / light / (střední) / strong
plot_area: between               # graf jen mezi čísly osy Y (výchozí přes celou šířku)
axis_title: true                 # jednotka svisle u osy; short_numbers: true = 9k
```

Víc grafů nad sebou (společný čas, kurzor a legenda):

```yaml
type: custom:vi-graph-card
entities:
  - { entity: sensor.vykon_tc, kind: step }            # panel 0
  - { entity: sensor.tuv_teplota, panel: 1 }
  - { entity: sensor.an_teplota, panel: 1 }
panels:
  - { name: Výkon, height: 0.5, min: 0, max: 100 }
  - { name: Teploty, bands: [{ entity: binary_sensor.ohrev_tuv, color: "#35c6ff" }] }
```

Hladké čáry, posun do minulosti, předpověď a pruhy událostí:

```yaml
type: custom:vi-graph-card
entities:
  - { entity: sensor.venku, forecast: weather.domov }            # předpověď přerušovaně za čarou „teď“
  - { entity: sensor.vykon_fve, forecast: sensor.solcast_forecast_today, axis: right }
future: 12                       # hodin do budoucna, nebo day = do konce dne
hours: 6                         # vlastní délka období (0.2 = 12 min), místo period
points_per_hour: 4               # hladkost čáry (jako mini-graph-card); bez něj podle smooth
period_nav: true                 # ◀ ▶ o celé období zpět a tlačítko Teď
zoom: true                       # dva prsty nebo kolečko myši
trend: delta                     # arrow / delta, trend_span: 3 (hodin) nebo period
events:                          # pruhy pod grafem: kdy běžel kotel, bylo otevřené okno
  - { entity: binary_sensor.kotel, name: Kotel, color: "#ff7a3a" }
  - { entity: binary_sensor.okno, size: s }                     # s / m / l
  - { entity: select.rezim_topeni, show: all }                  # každý stav svou barvou
```

Další příklady (skládané sloupce, popisky, přetok pod nulou, Porovnání, Podíly, pruhy baterií, časovač) jsou v [docs/priklady/vi-graph-card.yaml](../priklady/vi-graph-card.yaml).
