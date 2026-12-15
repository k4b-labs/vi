# Settings window card (`custom:vi-settings-card`)

*[Česky](cs/settings.md) · [All cards](../../README.md#cards)*

A window built from rows in groups (each group can be turned off): a switch (ON / OFF confirmation), a value with - / +, a picker with ◀ ▶ (time, choice), modes, text colored by state, a button, a schedule (from-to rows with arrows and day buttons with their own entity) and a graph. The arrows and buttons support a custom action (e.g. `mqtt.publish`). It can go on the dashboard, into a Popup, or serve as a window of the Heating card (`windows`).

<img src="../snimky/okno-380.png" width="380" alt="">

```yaml
type: custom:vi-settings-card
title: Comfort and eco
sections:
  - rows:
      - { type: value, entity: number.hp_heating_comfort_temperature, name: Comfort, icon: mdi:sofa,
          up_action: { action: perform-action, perform_action: mqtt.publish, data: { topic: heating/step/heating_comfort_temperature/up, payload: "1" } } }
  - title: Comfort schedule
    rows:
      - type: schedule
        lines:
          - start: { entity: select.hp_comfort_1_start }
            end: { entity: select.hp_comfort_1_end }
            days: [{ entity: switch.hp_comfort_1_mon_fri, name: Mon–Fri }, { entity: switch.hp_comfort_1_sat_sun, name: Sat–Sun }]
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
