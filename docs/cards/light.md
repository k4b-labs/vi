<a id="english"></a>

# Light card

**Card type:** `custom:vi-light-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Brightness on a round dial (an arc from white to the light's color), presets, and below them **White | Color** and a slider for the white temperature or the color. The dot and the state glow in the light's color. It also handles two lights of one fixture (Upper | Lower | Both) and a group of lights.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

<a id="cesky"></a>

# Karta Světlo

**Typ karty:** `custom:vi-light-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Jas na kruhovém ovladači (oblouk od bílé k barvě světla), předvolby, pod tím **Bílá | Barva** a posuvník teploty bílé nebo barvy. Tečka a stav svítí barvou světla. Umí i dvě světla jednoho svítidla (Horní | Dolní | Obě) a skupinu světel.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Světlo, 280 px](../snimky/svetlo-280.png) | ![Karta Světlo, 380 px](../snimky/svetlo-380.png) | ![Karta Světlo, 640 px](../snimky/svetlo-640.png) |

```yaml
type: custom:vi-light-card
entity: light.obyvak
transition: 1.5          # plynulá změna (s)
min_brightness: 5        # na nule světlo nevypne
hide_when_off: true      # vypnuté světlo jen se záhlavím
presets:
  - type: light          # jas, teplota bílé, barva, efekt najednou
    name: Čtení
    brightness: 90
    kelvin: 4000
  - type: light
    name: Kino
    brightness: 15
    color: "#3a5bff"
  - type: dial           # jen jas
    name: Večer
    value: 40
elements:
  recommendation: true   # čip „Doporučeno teď“ podle denní doby (jen YAML)
  effects: true          # výběr efektu (když ho světlo má)
  members: true          # jednotlivá světla skupiny
```

Další volby: `entity_2` a `entity_names` (druhé světlo svítidla, např. Hue Ensis; Hue Appear a malé Resonate jsou jedno světlo) a vše z karty Režim (`layout`, `vertical`, `dial_type`, `order`, `style`, `slider_tokens`, `actions`, `confirm`, `aura`, `switch_rules`, pravidla animace u předvoleb).
