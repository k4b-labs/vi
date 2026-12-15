# Blinds and pergola card (`custom:vi-cover-card`)

*[Česky](cs/cover.md) · [All cards](../../README.md#cards)*

Roller blinds, venetian blinds, awnings, louvered pergolas, curtains, garage doors and gates (`cover` entities). Open / Stop / Close buttons (the direction of movement is highlighted), a position slider with preset dots, a slat slider (or a round dial), presets Open / Shade / Closed and a status such as "Closing · 40 %". The card shows only what the device can do: a garage door without a position has only the buttons, a pergola only the slats. The icon follows the type of blind and its state.

![Blinds and pergola card](../snimky/rolety-380.png)

```yaml
type: custom:vi-cover-card
entity: cover.living_room
invert: true                       # the slider and presets show closing (100 % = closed)
buttons_show: icon                 # both / icon / text
presets:                           # custom positions (slider value)
  - { name: Morning, value: 70 }
  - { name: Privacy, value: 15 }
  - { type: dial, name: Slats half, value: 50 }   # type: dial = slats
confirm: { turn_on: true, turn_off: true }          # confirm opening and closing (garage doors)
values: [{ entity: sensor.wind }]
layout: compact                    # compact = one row with arrows, minimal = tile
```

More options (proposal 29):

```yaml
covers: [cover.kitchen, { entity: cover.bedroom, name: Bedroom, control: vertical }]  # list of blinds (a group shows up by itself); without entity: the card is just a list
covers_layout: rows                # rows (arrows) / slider / sliders (arrows and slider) / vertical / hidden
covers_tilt: true                  # for blinds with slats, a slat slider too
automation: automation.shading     # a row with an automation switch (automation, input_boolean, switch)
min_position: 20                   # position limits (HA position, 100 = open)
max_position: 80
limit_buttons: true                # Open / Close go only up to the limit
vertical: { slider: true }         # vertical slider like a window (blind from the top)
blind_fill: slats                  # solid / slats (drawn slats)
presets_layout: inline             # presets in a row
undo: 30                           # ↶ Restore for 30 s (off by default)
lock:                       # lock: a list of conditions, block: open (default) | close | both
  - { entity: sensor.wind, op: gt, value: "12", text: Strong wind }
  - { entity: binary_sensor.rain, block: close, text: Raining }
button_rules: { close: [{ entity: binary_sensor.rain, value: "on", animation: pulse }] }
minimal: { control: slider }       # minimalist layout with a slider
# preset position + slats: { type: slider, name: Privacy, value: 0, tilt: 50 }
```

In the Entities card, a blind row has `cover_control: slider | arrows`.

Examples: `docs/priklady/vi-cover-card.yaml`.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
