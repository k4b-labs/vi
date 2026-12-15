# Security card (`custom:vi-alarm-card`)

*[Česky](cs/alarm.md) · [All cards](../../README.md#cards)*

An alarm control panel (`alarm_control_panel` entity). A row of **Disarm** plus the modes the panel supports (Home, Away, Night by default; Vacation and Custom once enabled); the selected one is the current state, and during the countdown the target mode pulses. When the panel wants a code, a **large keypad** appears (a password field for codes with letters); the code is not stored anywhere. Window and door sensors: a list of open ones, an "Open: ..." label and, before arming, the question "Arm anyway?". An alarm = a red label and a siren, optionally a full-screen window with a large Disarm and a keypad (it closes after disarming). The state shows when and by whom it was last changed. The keypad can be permanently on the card (a wall panel). On a narrow card there is a small caption under the icon. The panel can also be controlled in a row of the Entities card and in the Button card.

![Security card](../snimky/zabezpeceni-380.png)

```yaml
type: custom:vi-alarm-card
entity: alarm_control_panel.house
modes: [disarm, home, away, night]       # order and selection; also vacation, custom
sensors: [binary_sensor.kitchen_window, { entity: binary_sensor.terrace, name: Terrace }]   # on = open
sensors_show: open                       # open (only open ones) / all / hidden
warn_open: true                          # ask before arming when something is open
confirm: { turn_off: true }              # turn_on = arm, turn_off = disarm
alarm_rules: { disarm: [{ value: triggered, animation: double }] }   # button animations by state
layout: minimal                          # compact = a row with icons, minimal = a tile with one button
minimal_mode: away                       # what the minimalist layout's button arms
keypad: card                             # keypad permanently on the card (the default dialog = in a window)
alarm_popup: true                        # an alarm opens a full-screen window
texts: { changed: true, changed_by: true }   # when and by whom last (on by default)
```

Examples: `docs/priklady/vi-alarm-card.yaml`.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
