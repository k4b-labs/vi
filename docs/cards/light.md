# Light card (`custom:vi-light-card`)

*[Česky](cs/light.md) · [All cards](../../README.md#cards)*

Brightness on a round dial (an arc from white to the light's color), presets, and below them **White | Color** and a slider for the white temperature or the color. The dot and the state glow in the light's color. It also handles two lights of one fixture (Upper | Lower | Both) and a group of lights.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Light card, 280 px](../snimky/svetlo-280.png) | ![Light card, 380 px](../snimky/svetlo-380.png) | ![Light card, 640 px](../snimky/svetlo-640.png) |

```yaml
type: custom:vi-light-card
entity: light.living_room
transition: 1.5          # smooth change (s)
min_brightness: 5        # the light does not turn off at zero
hide_when_off: true      # a light that is off shows only the header
presets:
  - type: light          # brightness, white temperature, color and effect at once
    name: Reading
    brightness: 90
    kelvin: 4000
  - type: light
    name: Cinema
    brightness: 15
    color: "#3a5bff"
  - type: dial           # brightness only
    name: Evening
    value: 40
elements:
  recommendation: true   # a "Recommended now" chip based on the time of day (YAML only)
  effects: true          # effect picker (when the light has one)
  members: true          # individual lights of the group
```

More options: `entity_2` and `entity_names` (the second light of a fixture, e.g. Hue Ensis; Hue Appear and the small Resonate are a single light) and everything from the Mode card (`layout`, `vertical`, `dial_type`, `order`, `style`, `slider_tokens`, `actions`, `confirm`, `aura`, `switch_rules`, animation rules for presets).

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
