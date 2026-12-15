# Karta Světlo (`custom:vi-light-card`)

*[English](../light.md) · [Všechny karty](../../../README.cs.md#karty)*

Jas na kruhovém ovladači (oblouk od bílé k barvě světla), předvolby, pod tím **Bílá | Barva** a posuvník teploty bílé nebo barvy. Tečka a stav svítí barvou světla. Umí i dvě světla jednoho svítidla (Horní | Dolní | Obě) a skupinu světel.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Světlo, 280 px](../../snimky/svetlo-280.png) | ![Karta Světlo, 380 px](../../snimky/svetlo-380.png) | ![Karta Světlo, 640 px](../../snimky/svetlo-640.png) |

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
