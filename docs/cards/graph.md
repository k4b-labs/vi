<a id="english"></a>

# Graph card

**Card type:** `custom:vi-graph-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Six kinds of graphs with a visual editor: history, bars by period, comparison, shares, progress bars and rings. It replaces mini-graph-card and the common uses of ApexCharts, in the look of the other cards.

<p align="center"><img src="../snimky/navod-graph-en.png" width="380" alt="Graph card"></p>

<p align="center">
  <img src="../snimky/navod-graph-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-graph-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-graph-4-en.jpg" height="300" alt="">
  <img src="../snimky/navod-graph-5-en.jpg" height="300" alt="">
</p>

## What it can do

- **Up to eight entities,** two Y axes, several graphs stacked with a common cursor.
- **Drag a finger** to read the values, tap the legend to hide an entity.
- **Period switch** up to a year, shifting into the past, zoom and **comparison with the previous period.**
- **Several big values** at the top: pick which entities, their order, colour and placement (Content → Value).
- **Bars** of consumption by hour, day, week or month, stacked or as a share.
- **Forecast** of weather and solar as dashed lines, background bands and event strips.
- Fast even on a weak tablet: long periods use the long-term statistics of HA.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – the graph with a small header.
- **Minimal** (`layout: minimal`) – a tile with a small graph.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Chart type, + Add entity, + Add event bar, Several charts stacked.
- **Graph:** Period switch on the card, Period, Browse the past ◀ ▶, Zoom, Several entities, Grouping, Compare with previous period, + Add band, Axis title (unit), Short numbers (9k, 1.2M).
- **Presets and values:** + Add threshold.
- **Layout:** Legend, Summary (Min · Average · Max).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**How do I show the daily consumption?**<br>
Choose the type *Bars by period* and an energy sensor in kWh.

**Two sensors have different units.**<br>
Give one of them the right axis (`axis: right`), or put it into its own panel (`panel: 1`).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Graf

**Typ karty:** `custom:vi-graph-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Šest druhů grafů s vizuálním editorem: historie, sloupce po obdobích, porovnání, podíly, pruhy a kruhy. Nahradí mini-graph-card a běžné použití ApexCharts, ve vzhledu ostatních karet.

<p align="center"><img src="../snimky/navod-graph-cs.png" width="380" alt="Karta Graf"></p>

<p align="center">
  <img src="../snimky/navod-graph-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-graph-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-graph-4-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-graph-5-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Až osm entit,** dvě osy Y, víc grafů pod sebou se společným kurzorem.
- **Tažením prstu** čteš hodnoty, ťuknutím na legendu entitu skryješ.
- **Přepínač období** až do roku, posun do minulosti, zvětšení a **porovnání s předchozím obdobím.**
- **Víc velkých hodnot** nahoře: které entity, pořadí, barva a rozložení (Obsah → Hodnota).
- **Sloupce** spotřeby po hodinách, dnech, týdnech nebo měsících, skládané nebo jako podíl.
- **Předpověď** počasí a fotovoltaiky čárkovaně, pásy na pozadí a proužky událostí.
- Rychlý i na slabém tabletu: dlouhá období berou dlouhodobou statistiku HA.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – graf s malým záhlavím.
- **Minimalistická** (`layout: minimal`) – dlaždice s malým grafem.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Druh grafu, + Přidat entitu, + Přidat pruh událostí, Víc grafů nad sebou.
- **Graf:** Přepínač období na kartě, Období, Posun do minulosti ◀ ▶, Přiblížení, Více entit, Seskupení, Porovnat s předchozím obdobím, + Přidat pásmo, Název osy (jednotka), Zkrácená čísla (9k, 1,2M).
- **Předvolby a hodnoty:** + Přidat práh.
- **Rozložení:** Legenda, Souhrn (Min · Průměr · Max).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

## Časté otázky

**Jak ukázat denní spotřebu?**<br>
Zvol druh *Sloupce po obdobích* a čidlo energie v kWh.

**Dvě čidla mají různé jednotky.**<br>
Dej jedno na pravou osu (`axis: right`), nebo do vlastního panelu (`panel: 1`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
