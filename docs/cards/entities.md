# Entities card (`custom:vi-entities-card`)

*[Česky](cs/entities.md) · [All cards](../../README.md#cards)*

A list of entity rows in one card: controls by entity type (switch, slider, value, Run), a second line (state, when it changed, an attribute, another entity), More values in the row, headings and dividers, hiding by state, and a toggle-all switch in the header. Layouts: normal, simplified and chips; two columns on a wide card.

![Entities card](../snimky/entity-380.png)

```yaml
type: custom:vi-entities-card
name: Living room
rows:
  - { type: section, title: Lights }
  - { entity: light.ceiling, control: slider }     # auto / toggle / slider / value / run / none
  - { entity: light.lamp, secondary: changed }  # state / changed / attribute / entity / none
  - { type: divider }
  - { entity: switch.tv, secondary: entity, secondary_entity: sensor.tv_power, hide_if: unavailable }
  - scene.cinema
layout: chips      # compact = no second line, chips = chips
columns: 2         # two columns on a wide card
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
