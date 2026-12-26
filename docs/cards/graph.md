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
- **Drag a finger** to read the values, tap the legend to hide an entity (remembered on this device). In Shares, point at a slice to highlight it with its value.
- **Period switch** up to a year, shifting into the past, zoom and **comparison with the previous period.**
- **Several big values** at the top: pick which entities, their order, colour, name and placement (Content → Value).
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
- **Graph:** Period switch on the card, Period, Browse the past, Zoom, Several entities, Grouping, Compare with previous period, + Add band, Y axis vertical labels, Y axis labels above or below the numbers, Values next to or above the chart (Shares), Values in the chart colour, Right axis: minimum and maximum, Short numbers (9k, 1.2M); for rings Ring size, Line width, Line end, Colour from–to by value.
- **Presets and values:** + Preset block, + Value block (each with its own background, list and width; order in Layout → Card parts), + Add threshold.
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
y2_min: 0                        # range of the right axis (Graph → Axes)
y2_max: 100
plot_area: between               # graph only between the Y axis numbers (default is the full width)
axis_title: true                 # default: unit vertically by the axis; top / bottom = above / below the axis numbers; false = unit next to the numbers
short_numbers: true              # 9k, 1.2M
share_legend: top                # chart: share – values above the chart (default next to it)
legend_value_color: true         # numbers in the colour of the line, bar or slice
```

Progress bars can have their own values right below each bar (Entities → the entity → **Values below the bar**); width and rows follow the card's extra values:

```yaml
type: custom:vi-graph-card
chart: progress
entities:
  - entity: sensor.disk_used_percent
    values: [{ entity: sensor.disk_size, name: Size }, { entity: sensor.disk_free, name: Free }]
values_width: custom
values_rows: "3"
```

History kept in an attribute (some scripts and integrations store all values with dates in one sensor instead of recording them): choose the list as **Value** of the entity. The card finds the list of dates by itself – it has the same length; a list of `{time, value}` records works too.

```yaml
type: custom:vi-graph-card
chart: bars
period: 365d
group: month                     # values in a day, week or month are added up (func: avg / min / max / last)
stack: stack
entities:
  - { entity: sensor.pnd_data, attribute: consumption, name: Consumption, unit: kWh, invert: true }
  - { entity: sensor.pnd_data, attribute: production, name: Production, unit: kWh }
```

Rings (size, line, mark at the end, colours by value ranges):

```yaml
type: custom:vi-graph-card
chart: ring
entities: [{ entity: sensor.battery_use, min: 0, max: 100 }]
ring_size: 260                   # px, at most the card width (default 88)
ring_width: 9                    # line width in % of the ring size, 2–24
ring_end: ring                   # none / dot / ring / line
ring_end_color: "#ffffff"
texts: { ring: false }           # no name below the ring
gradient:
  on: true
  blend: false                   # true = neighbouring colours blend smoothly
  ranges:                        # up to 12 colours; each one lasts until the next begins
    - { color: "#ff4b3a" }
    - { from: 11, color: "#ff9b30" }
    - { from: 29, color: "#35c6ff" }
    - { from: 73, color: "#3fcf7a" }
```

Several graphs stacked (shared time, cursor and legend):

```yaml
type: custom:vi-graph-card
entities:
  - { entity: sensor.heat_pump_power, kind: step, fill: true }   # panel 0, steps with a filled area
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
future: 12                       # hours into the future, day = until the end of the day, tomorrow = until the end of tomorrow
hours: 6                         # custom period length (0.2 = 12 min), instead of period
points_per_hour: 4               # line smoothness (like mini-graph-card); without it, follows smooth
period_nav: true                 # drag the graph to the past and back; the ↻ icon in its corner returns to the current period
nav_arrows: true                 # also a row with arrows ◀ ▶ (default off)
# hours: 72                      # custom period length in hours instead of period (3 days), also for bars
# months: 6                      # custom period length in whole months, one bar = one month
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
- **Tažením prstu** čteš hodnoty, ťuknutím na legendu entitu skryješ (zařízení si to pamatuje). V Podílech se díl pod myší zvýrazní i s hodnotou.
- **Přepínač období** až do roku, posun do minulosti, zvětšení a **porovnání s předchozím obdobím.**
- **Víc velkých hodnot** nahoře: které entity, pořadí, barva, název a rozložení (Obsah → Hodnota).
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
- **Graf:** Přepínač období na kartě, Období, Posun do minulosti, Přiblížení, Více entit, Seskupení, Porovnat s předchozím obdobím, + Přidat pásmo, Osa Y svislé popisky, Osa Y popisky nad nebo pod čísly, Hodnoty vedle grafu nebo nad ním (Podíly), Hodnoty v barvě grafu, Pravá osa: minimum a maximum, Zkrácená čísla (9k, 1,2M); u kruhů Velikost kruhu, Šířka čáry, Konec čáry, Barva od–do podle hodnoty.
- **Předvolby a hodnoty:** + Blok předvoleb, + Blok hodnot (každý s vlastním pozadím, seznamem a šířkou; pořadí v Rozložení → Části karty), + Přidat práh.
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
y2_min: 0                        # rozsah pravé osy (Graf → Osy)
y2_max: 100
plot_area: between               # graf jen mezi čísly osy Y (výchozí přes celou šířku)
axis_title: true                 # výchozí: jednotka svisle u osy; top / bottom = nad / pod čísly osy; false = jednotka u čísel
short_numbers: true              # 9k, 1,2M
share_legend: top                # chart: share – hodnoty nad grafem (výchozí vedle něj)
legend_value_color: true         # čísla v barvě čáry, sloupce nebo dílu
```

Historie uložená v atributu (některé skripty a integrace drží všechny hodnoty s datumy v jednom senzoru a HA je nezaznamenává): u entity zvol jako **Hodnotu** seznam. Seznam datumů si karta najde sama – je stejně dlouhý; funguje i seznam záznamů `{čas, hodnota}`.

```yaml
type: custom:vi-graph-card
chart: bars
period: 365d
group: month                     # hodnoty za den, týden nebo měsíc se sečtou (func: avg / min / max / last)
stack: stack
entities:
  - { entity: sensor.pnd_data, attribute: consumption, name: Spotřeba, unit: kWh, invert: true }
  - { entity: sensor.pnd_data, attribute: production, name: Výroba, unit: kWh }
```

Kruhy (velikost, čára, značka na konci, barvy podle rozsahů hodnoty):

```yaml
type: custom:vi-graph-card
chart: ring
entities: [{ entity: sensor.vyuziti_baterie, min: 0, max: 100 }]
ring_size: 260                   # px, nejvýš šířka karty (výchozí 88)
ring_width: 9                    # šířka čáry v % velikosti kruhu, 2–24
ring_end: ring                   # none / dot / ring / line
ring_end_color: "#ffffff"
texts: { ring: false }           # bez názvu pod kruhem
gradient:
  on: true
  blend: false                   # true = sousední barvy se plynule prolínají
  ranges:                        # až 12 barev; každá platí, dokud nezačne další
    - { color: "#ff4b3a" }
    - { from: 11, color: "#ff9b30" }
    - { from: 29, color: "#35c6ff" }
    - { from: 73, color: "#3fcf7a" }
```

Víc grafů nad sebou (společný čas, kurzor a legenda):

```yaml
type: custom:vi-graph-card
entities:
  - { entity: sensor.vykon_tc, kind: step, fill: true }   # panel 0, schody s plochou pod čárou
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
future: 12                       # hodin do budoucna, day = do konce dne, tomorrow = do konce zítřka
hours: 6                         # vlastní délka období (0.2 = 12 min), místo period
points_per_hour: 4               # hladkost čáry (jako mini-graph-card); bez něj podle smooth
period_nav: true                 # tažením grafu do minulosti a zpět; ikona ↻ v rohu grafu vrátí aktuální období
nav_arrows: true                 # k tomu řádek se šipkami ◀ ▶ (výchozí ne)
# hours: 72                      # vlastní délka období v hodinách místo period (3 dny), i u sloupců
# months: 6                      # vlastní délka období v celých měsících, sloupec = měsíc
zoom: true                       # dva prsty nebo kolečko myši
trend: delta                     # arrow / delta, trend_span: 3 (hodin) nebo period
events:                          # pruhy pod grafem: kdy běžel kotel, bylo otevřené okno
  - { entity: binary_sensor.kotel, name: Kotel, color: "#ff7a3a" }
  - { entity: binary_sensor.okno, size: s }                     # s / m / l
  - { entity: select.rezim_topeni, show: all }                  # každý stav svou barvou
```

Další příklady (skládané sloupce, popisky, přetok pod nulou, Porovnání, Podíly, pruhy baterií, časovač) jsou v [docs/priklady/vi-graph-card.yaml](../priklady/vi-graph-card.yaml).

Pruhy můžou mít vlastní hodnoty hned pod čárou (Entity → entita → **Hodnoty pod čárou**); šířka a řady se řídí volbami Dalších hodnot karty:

```yaml
type: custom:vi-graph-card
chart: progress
entities:
  - entity: sensor.disk_used_percent
    values: [{ entity: sensor.disk_size, name: Velikost }, { entity: sensor.disk_free, name: Zbývá }]
values_width: custom
values_rows: "3"
```

## Časté otázky

**Jak ukázat denní spotřebu?**<br>
Zvol druh *Sloupce po obdobích* a čidlo energie v kWh.

**Dvě čidla mají různé jednotky.**<br>
Dej jedno na pravou osu (`axis: right`), nebo do vlastního panelu (`panel: 1`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
