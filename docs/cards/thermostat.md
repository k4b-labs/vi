<a id="english"></a>

# Thermostat card

**Card type:** `custom:vi-thermostat-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A thermostat, air conditioner, radiator valve and water heater. The round dial (all styles) sets the target temperature, with "now 21.4 °C" in the middle and a marker of the current temperature on the arc, optionally a second inner arc (the current temperature or another entity, its own look in Look → Sliders → Second arc). Below the dial are - / +, the thermostat's presets and a row of modes; the state color follows the activity (heating / cooling).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

<a id="cesky"></a>

# Karta Termostat

**Typ karty:** `custom:vi-thermostat-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Termostat, klimatizace, termohlavice a ohřívač vody. Kruhový ovladač (všechny styly) nastavuje cílovou teplotu, uprostřed „nyní 21,4 °C“, na oblouku značka aktuální teploty, volitelně druhý vnitřní oblouk (aktuální teplota nebo jiná entita, vlastní vzhled ve Vzhled → Posuvníky → Druhý oblouk). Pod ovladačem − / +, předvolby termostatu, řada režimů; barva stavu podle činnosti (topí / chladí).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Termostat](../snimky/termostat-380.png)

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
