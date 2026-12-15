# Switch card (`custom:vi-switch-card`)

*[Česky](cs/switch.md) · [All cards](../../README.md#cards)*

A socket, switch, input_boolean, automation, fan without speeds, siren or script. The card shows an icon, a name, the state (or power draw) and a switch in one of the Switches styles; optionally a More values row. Layouts: normal, simplified (one row) and minimalist (a small tile).

![Switch card](../snimky/prepinac-380.png)

```yaml
type: custom:vi-switch-card
entity: switch.washing_machine
power_entity: sensor.washing_machine_power   # power draw instead of the state (state_show: power / state / both)
icon_off: mdi:power-socket-eu-off    # icon when off (every Vi card supports it)
texts: { changed: true }             # "2 h ago" after the state
values:                              # More values (shared block)
  - { entity: sensor.washing_machine_today, name: Today, decimals: 1 }
  - { attribute: voltage, name: Voltage, unit: V, decimals: 0 }
  - { attribute: last_changed, name: Turned on }
style:
  switch-scale: "1.35"               # switch size (0.8 / 1 / 1.35 / 1.7)
layout: compact                      # compact = one row, minimal = small tile
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
