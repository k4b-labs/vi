# Skupiny karet (`custom:vi-vertical-stack-card`, `custom:vi-horizontal-stack-card`)

*[English](../stacks.md) · [Všechny karty](../../../README.cs.md#karty)*

Vi – Vertical (pod sebou) a Vi – Horizontal (vedle sebe): jedna skleněná karta, uvnitř libovolné karty (Vi i jiné). V Horizontal se široké karty kreslí v normální šířce a zmenší se, aby se vešly.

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
