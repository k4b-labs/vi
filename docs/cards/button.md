<a id="english"></a>

# Button card

**Card type:** `custom:vi-button-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A small card with just an icon or a state (a quarter of the width in sections). A tap turns it on / off, a hold opens the details; both can be configured, as can the confirmation and the state-based animations.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Button card](../snimky/tlacitko-380.png)

```yaml
type: custom:vi-button-card
entity: light.living_room
texts: { icon: true, name: true, state: false }   # what to show (the older show / show_name are still read)
style:
  radius-button-from: icon   # card outline follows the icon (icon), the default (card), or custom (custom)
  space-button-gap: 8px      # gap between the outline and the icon
```

---

<a id="cesky"></a>

# Karta Tlačítko

**Typ karty:** `custom:vi-button-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Malá karta jen s ikonou nebo stavem (v sekcích čtvrtina šířky). Ťuknutí zapne / vypne, podržení otevře podrobnosti; obojí jde nastavit, stejně jako potvrzení a animace podle stavu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Tlačítko](../snimky/tlacitko-380.png)

```yaml
type: custom:vi-button-card
entity: light.obyvak
texts: { icon: true, name: true, state: false }   # co ukázat (starší show / show_name se čtou dál)
style:
  radius-button-from: icon   # obrys karty podle ikony (icon), výchozí (card), vlastní (custom)
  space-button-gap: 8px      # odstup obrysu od ikony
```
