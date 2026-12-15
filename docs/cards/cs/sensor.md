# Karta Senzor (`custom:vi-sensor-card`)

*[English](../sensor.md) · [Všechny karty](../../../README.cs.md#karty)*

Teplota, vlhkost, příkon, CO₂ i binární senzory (dveře, pohyb). Hodnota velkým písmem, trend a mini graf historie až k okrajům karty; binární senzor stav slovy a pruhy historie. Barvy podle hodnoty obarví hodnotu, ikonu i graf. Až 4 senzory v jedné kartě.

![Karta Senzor](../../snimky/senzor-380.png)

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
