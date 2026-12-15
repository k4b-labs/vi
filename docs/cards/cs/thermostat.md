# Karta Termostat (`custom:vi-thermostat-card`)

*[English](../thermostat.md) · [Všechny karty](../../../README.cs.md#karty)*

Termostat, klimatizace, termohlavice a ohřívač vody. Kruhový ovladač (všechny styly) nastavuje cílovou teplotu, uprostřed „nyní 21,4 °C“, na oblouku značka aktuální teploty, volitelně druhý vnitřní oblouk (aktuální teplota nebo jiná entita, vlastní vzhled ve Vzhled → Posuvníky → Druhý oblouk). Pod ovladačem − / +, předvolby termostatu, řada režimů; barva stavu podle činnosti (topí / chladí).

![Karta Termostat](../../snimky/termostat-380.png)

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
