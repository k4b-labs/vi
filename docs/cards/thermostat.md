<a id="english"></a>

# Thermostat card

**Card type:** `custom:vi-thermostat-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A thermostat, air conditioner, radiator valve or water heater. The round dial sets the target temperature, the middle shows “now 21.4 °C” and a mark on the arc shows where the room is.

<p align="center"><img src="../snimky/navod-thermostat-en.png" width="380" alt="Thermostat card"></p>

<p align="center">
  <img src="../snimky/navod-thermostat-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-thermostat-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-thermostat-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Colour follows the activity:** warm while heating, blue while cooling.
- **− / +**, the thermostat's own **presets** (Home, Eco, Away…) and a row of **modes**; you choose which and their order.
- **Second arc:** the current temperature or any entity, such as the valve opening.
- **Own temperature sensor**, humidity, window sensor and a history graph.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – − 23 °C + in one row.
- **Minimal** (`layout: minimal`) – a tile.
- **Large picture** (`layout: picture`) – a large icon or photo of the device.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Thermostat (climate, water_heater), Own temperature sensor (optional), Schedule, Window sensor, Find device entities.
- **Dial:** Current temperature mark on the arc, Second arc.
- **Modes:** Show modes, Modes display, Which modes to show.
- **Graph:** Show graph.
- **Layout:** Large picture, Round slider, Classic slider.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**The card shows a different temperature than my thermometer.**<br>
Pick your own sensor in `temperature_entity`. It changes only the display, the thermostat still regulates by its own sensor.

**How do I hide the modes I don't use?**<br>
Modes → Which modes to show, or `modes: { list: [heat, "off"] }`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Termostat

**Typ karty:** `custom:vi-thermostat-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Termostat, klimatizace, termostatická hlavice nebo ohřívač vody. Kruhový ovladač nastaví požadovanou teplotu, uprostřed je „nyní 21,4 °C“ a značka na oblouku ukazuje, kolik v místnosti opravdu je.

<p align="center"><img src="../snimky/navod-thermostat-cs.png" width="380" alt="Karta Termostat"></p>

<p align="center">
  <img src="../snimky/navod-thermostat-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-thermostat-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-thermostat-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Barva podle činnosti:** teplá při topení, modrá při chlazení.
- **− / +**, vlastní **předvolby** termostatu (Doma, Eco, Pryč…) a řada **režimů**; vybereš které a v jakém pořadí.
- **Druhý oblouk:** aktuální teplota nebo jakákoli entita, třeba otevření ventilu.
- **Vlastní čidlo teploty**, vlhkost, okenní čidlo a graf historie.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – − 23 °C + v jednom řádku.
- **Minimalistická** (`layout: minimal`) – dlaždice.
- **Velký obrázek** (`layout: picture`) – velká ikona nebo fotka zařízení.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Termostat (climate, water_heater), Vlastní čidlo teploty (nepovinné), Rozvrh, Čidlo okna, Najít entity zařízení.
- **Ovladač:** Značka aktuální teploty na oblouku, Druhý oblouk.
- **Režimy:** Zobrazit režimy, Zobrazení režimů, Které režimy ukázat.
- **Graf:** Zobrazit graf.
- **Rozložení:** Velký obrázek, Kruhový posuvník, Klasický posuvník.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-thermostat-card
entity: climate.obyvak
temperature_entity: sensor.obyvak_teplota   # vlastní čidlo (nepovinné)
second: entity                              # none / current / entity
second_entity: sensor.ventil_otevreni
second_min: 0
second_max: 100
modes: { list: [heat, auto, off] }
graph: { show: true, hours: 24 }
layout: compact                             # compact = − 23 °C + v jednom řádku, minimal = dlaždice
```

## Časté otázky

**Karta ukazuje jinou teplotu než můj teploměr.**<br>
Vyber vlastní čidlo v `temperature_entity`. Změní se jen zobrazení, termostat dál reguluje podle svého čidla.

**Jak skrýt režimy, které nepoužívám?**<br>
Režimy → Které režimy ukázat, nebo `modes: { list: [heat, "off"] }`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
