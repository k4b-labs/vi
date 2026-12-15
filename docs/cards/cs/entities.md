# Karta Entity (`custom:vi-entities-card`)

*[English](../entities.md) · [Všechny karty](../../../README.cs.md#karty)*

Seznam řádků entit v jedné kartě: ovládání podle druhu entity (přepínač, posuvník, hodnota, Spustit), druhý řádek (stav, kdy se změnil, atribut, jiná entita), Další hodnoty v řádku, nadpisy a oddělovače, skrytí podle stavu a přepínač všeho v záhlaví. Podoby: normální, zjednodušená a čipy; na široké kartě dva sloupce.

![Karta Entity](../../snimky/entity-380.png)

```yaml
type: custom:vi-entities-card
name: Obývák
rows:
  - { type: section, title: Světla }
  - { entity: light.strop, control: slider }     # auto / toggle / slider / value / run / none
  - { entity: light.lampa, secondary: changed }  # state / changed / attribute / entity / none
  - { type: divider }
  - { entity: switch.tv, secondary: entity, secondary_entity: sensor.tv_prikon, hide_if: unavailable }
  - scene.kino
layout: chips      # compact = bez druhého řádku, chips = čipy
columns: 2         # dva sloupce na široké kartě
```

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
