# Ventilation card (`custom:vi-ventilation-card`)

*[Česky](cs/ventilation.md) · [All cards](../../README.md#cards)*

A heat-recovery ventilation unit as a fan entity (`fan`): the ventilation level on a slider in %, the unit's presets (Auto, Boost, Night...), four temperatures (outdoor, supply, extract, exhaust) with the efficiency in the state ("Ventilating 60 % · efficiency 92 %"), CO₂ and humidity. Labels: filter due for replacement (based on a sensor in % or in remaining days, `filter_days`), bypass open, fault. The card finds the entities of the same device by itself (`auto_find`), and they can be overridden in the editor; a custom Boost (`boost_entity`: a switch, button, script) is added among the presets. The efficiency is calculated from the temperatures, or provided by a sensor (`efficiency_entity`). Layouts: normal, simplified (`layout: compact`) and minimalist (`layout: minimal`).

**Timed Boost** (`boost_minutes`, default 30, `boost_durations`): a tap starts Boost, another stops it, a hold offers durations; the button counts down. When time is up, the Vi integration restores the previous level (it runs in HA and survives a restart). If the unit reports the remaining time, `boost_remaining_entity` is enough. **CO₂ and humidity scales** with zones (`scales: none | co2 | humidity | both`, limits `co2_range`, `humidity_range`). **Temperature graph** (`graph: schema | details`, `graph_period: 24h | 7d`). **Filter by date** (`filter_months` from pressing Reset or from a "filter" entry in the service book), `services` deadlines and a **service book** (`service_book: true`).

```yaml
type: custom:vi-ventilation-card
entity: fan.heat_recovery
```

More samples: [docs/priklady/vi-ventilation-card.yaml](../priklady/vi-ventilation-card.yaml). Screenshots: `docs/snimky/rekuperace-*.png`.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
