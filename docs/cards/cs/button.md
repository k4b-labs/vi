# Karta Tlačítko (`custom:vi-button-card`)

*[English](../button.md) · [Všechny karty](../../../README.cs.md#karty)*

Malá karta jen s ikonou nebo stavem (v sekcích čtvrtina šířky). Ťuknutí zapne / vypne, podržení otevře podrobnosti; obojí jde nastavit, stejně jako potvrzení a animace podle stavu.

![Karta Tlačítko](../../snimky/tlacitko-380.png)

```yaml
type: custom:vi-button-card
entity: light.obyvak
texts: { icon: true, name: true, state: false }   # co ukázat (starší show / show_name se čtou dál)
style:
  radius-button-from: icon   # obrys karty podle ikony (icon), výchozí (card), vlastní (custom)
  space-button-gap: 8px      # odstup obrysu od ikony
```

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
