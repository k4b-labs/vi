# Karta Přepínač (`custom:vi-switch-card`)

*[English](../switch.md) · [Všechny karty](../../../README.cs.md#karty)*

Zásuvka, vypínač, input_boolean, automatizace, ventilátor bez rychlostí, siréna nebo skript. Na kartě je ikona, název, stav (nebo příkon) a přepínač ze stylů Přepínačů; volitelně řádek Další hodnoty. Podoby: normální, zjednodušená (jeden řádek) a minimalistická (malá dlaždice).

![Karta Přepínač](../../snimky/prepinac-380.png)

```yaml
type: custom:vi-switch-card
entity: switch.pracka
power_entity: sensor.pracka_prikon   # příkon místo stavu (state_show: power / state / both)
icon_off: mdi:power-socket-eu-off    # ikona při vypnutí (umí každá karta Vi)
texts: { changed: true }             # za stavem „před 2 h“
values:                              # Další hodnoty (sdílený blok)
  - { entity: sensor.pracka_dnes, name: Dnes, decimals: 1 }
  - { attribute: voltage, name: Napětí, unit: V, decimals: 0 }
  - { attribute: last_changed, name: Zapnuto }
style:
  switch-scale: "1.35"               # velikost přepínače (0,8 / 1 / 1,35 / 1,7)
layout: compact                      # compact = jeden řádek, minimal = malá dlaždice
```

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
