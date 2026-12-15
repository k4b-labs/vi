<a id="english"></a>

# Card stacks

**Card type:** `custom:vi-vertical-stack-card`, `custom:vi-horizontal-stack-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Vi - Vertical (one below another) and Vi - Horizontal (side by side): a single glass card containing any cards (Vi or others). In Horizontal, wide cards are drawn at their normal width and scaled down to fit.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

```yaml
type: custom:vi-horizontal-stack-card
borders: true      # each nested card with its own background and border
scale: true        # Horizontal only, on by default
card_width: 380    # width at which the card is drawn before scaling down
cards:
  - type: custom:vi-light-card
    entity: light.living_room
  - type: custom:vi-light-card
    entity: light.kitchen
```

---

<a id="cesky"></a>

# Skupiny karet

**Typ karty:** `custom:vi-vertical-stack-card`, `custom:vi-horizontal-stack-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vi – Vertical (pod sebou) a Vi – Horizontal (vedle sebe): jedna skleněná karta, uvnitř libovolné karty (Vi i jiné). V Horizontal se široké karty kreslí v normální šířce a zmenší se, aby se vešly.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

```yaml
type: custom:vi-horizontal-stack-card
borders: true      # každá vnořená karta s vlastním pozadím a rámečkem
scale: true        # jen Horizontal, výchozí zapnuto
card_width: 380    # šířka, ve které se karta kreslí před zmenšením
cards:
  - type: custom:vi-light-card
    entity: light.obyvak
  - type: custom:vi-light-card
    entity: light.kuchyn
```
