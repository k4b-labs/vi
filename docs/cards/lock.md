# Lock, gate and garage card (`custom:vi-lock-card`)

*[Česky](cs/lock.md) · [All cards](../../README.md#cards)*

Door locks (`lock` entities), garage doors and gates (`cover`). For a lock, a row of Lock / Unlock / Open (Open only for locks with a latch, and it works even from the locked state), the state Locked / Unlocked / Locking / **Jammed** (a red label), code entry for locks that need one (the code is not stored anywhere), a door sensor and a list of other locks (the main buttons then lock or unlock all of them). A new card has an animation preset: a jammed lock flashes red twice. Garage doors and gates behave like the Blinds card (a gate with a position has a Pedestrian preset, a garage has Venting). A new card has an unlock confirmation pre-filled (for garage doors, both opening and closing).

![Lock, gate and garage card](../snimky/zamek-380.png)

```yaml
type: custom:vi-lock-card
entity: lock.front_door
door_entity: binary_sensor.front_door_contact   # on = open: state "door open", a label when locked + open
confirm: { turn_on: true }               # turn_on = unlock and open, turn_off = lock
locks: [lock.back_door, { entity: lock.gate, name: Gate }]   # list of locks; without entity: a "Locks" card
values: [{ entity: sensor.front_door_battery }]
buttons_show: icon                       # both / icon / text
elements: { open_button: false }
lock_rules: { unlock: [{ value: unlocked, animation: pulse }] }  # button animations by state
layout: compact                          # compact = a row with buttons, minimal = a tile with one button
```

Examples: `docs/priklady/vi-lock-card.yaml`.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
