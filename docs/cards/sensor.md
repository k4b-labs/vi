<a id="english"></a>

# Sensor card

**Card type:** `custom:vi-sensor-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Temperature, humidity, power, CO₂, doors or motion: one large value, a trend and a history graph that reaches the edges of the card.

<p align="center"><img src="../snimky/navod-sensor-en.png" width="380" alt="Sensor card"></p>

<p align="center">
  <img src="../snimky/navod-sensor-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-sensor-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-sensor-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Colours by value** tint the number, the icon and the graph.
- **Binary sensors** show the state in words and bars of history.
- **Up to four sensors** in one card: lines in one graph, side by side, stacked or a 2 × 2 grid.
- **Scale with an ideal zone,** minimum, maximum and average of the period.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one row.
- **Minimal** (`layout: minimal`) – a small tile.
- **Graph only** (`layout: graph`) – only the graph.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Sensor (sensor, binary_sensor, number), + Add sensor.
- **Content:** Decimal places, Unit, Trend, When the state changed.
- **Presets and values:** Scale, + Add threshold, + Add value.
- **Graph:** Show graph, Period, Type, Smoothing, Y axis, X axis, Graph height (px).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**Sensor or Graph card?**<br>
Sensor for one value you want to read at a glance. Graph for comparing several entities, periods and bars of consumption.

**The graph is empty.**<br>
The entity must be recorded by the Home Assistant recorder; a new sensor needs some time.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Senzor

**Typ karty:** `custom:vi-sensor-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Teplota, vlhkost, příkon, CO₂, dveře nebo pohyb: jedna velká hodnota, trend a graf historie až k okrajům karty.

<p align="center"><img src="../snimky/navod-sensor-cs.png" width="380" alt="Karta Senzor"></p>

<p align="center">
  <img src="../snimky/navod-sensor-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-sensor-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-sensor-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Barvy podle hodnoty** obarví číslo, ikonu i graf.
- **Binární čidla** ukážou stav slovem a proužky historie.
- **Až čtyři čidla** v jedné kartě: čáry v jednom grafu, vedle sebe, pod sebou nebo mřížka 2 × 2.
- **Stupnice s ideálním pásmem,** minimum, maximum a průměr za období.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – jeden řádek.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.
- **Jen graf** (`layout: graph`) – jen graf.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Senzor (sensor, binary_sensor, číslo), + Přidat senzor.
- **Obsah:** Desetinná místa, Jednotka, Trend, Kdy se změnil stav.
- **Předvolby a hodnoty:** Stupnice, + Přidat práh, + Přidat hodnotu.
- **Graf:** Zobrazit graf, Období, Druh, Vyhlazení, Osa Y, Osa X, Výška grafu (px).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

## Časté otázky

**Senzor, nebo Graf?**<br>
Senzor na jednu hodnotu, kterou chceš přečíst na první pohled. Graf na porovnání víc entit, období a sloupce spotřeby.

**Graf je prázdný.**<br>
Entitu musí ukládat záznam (recorder) Home Assistantu; nové čidlo potřebuje chvíli.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
