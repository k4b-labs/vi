# Karta Rolety a pergola (`custom:vi-cover-card`)

*[English](../cover.md) · [Všechny karty](../../../README.cs.md#karty)*

Rolety, žaluzie, markýzy, pergoly s lamelami, závěsy, garážová vrata a brány (entity `cover`). Tlačítka Otevřít / Stop / Zavřít (směr pohybu je zvýrazněný), posuvník polohy s tečkami předvoleb, posuvník lamel (nebo kruhový ovladač), předvolby Otevřeno / Stín / Zavřeno a stav „Zavírá se · 40 %“. Karta ukáže jen to, co zařízení umí: vrata bez polohy mají jen tlačítka, pergola jen lamely. Ikona podle druhu rolety a stavu.

![Karta Rolety a pergola](../../snimky/rolety-380.png)

```yaml
type: custom:vi-cover-card
entity: cover.obyvak
invert: true                       # posuvník a předvolby ukazují zavření (100 % = zavřeno)
buttons_show: icon                 # both / icon / text
presets:                           # vlastní polohy (hodnota posuvníku)
  - { name: Ráno, value: 70 }
  - { name: Soukromí, value: 15 }
  - { type: dial, name: Lamely napůl, value: 50 }   # type: dial = lamely
confirm: { turn_on: true, turn_off: true }          # potvrzení otevření a zavření (vrata)
values: [{ entity: sensor.vitr }]
layout: compact                    # compact = jeden řádek se šipkami, minimal = dlaždice
```

Další volby (návrh 29):

```yaml
covers: [cover.kuchyne, { entity: cover.loznice, name: Ložnice, control: vertical }]  # seznam rolet (skupina se ukáže sama); bez entity: karta je jen seznam
covers_layout: rows                # rows (šipky) / slider / sliders (šipky a posuvník) / vertical / hidden
covers_tilt: true                  # u rolet s lamelami i posuvník lamel
automation: automation.stineni     # řádek s přepínačem automatiky (automation, input_boolean, switch)
min_position: 20                   # meze polohy (poloha HA, 100 = otevřeno)
max_position: 80
limit_buttons: true                # Otevřít / Zavřít jedou jen na mez
vertical: { slider: true }         # svislý posuvník jako okno (roleta shora)
blind_fill: slats                  # solid / slats (kreslené lamely)
presets_layout: inline             # předvolby za sebou
undo: 30                           # ↶ Vrátit na 30 s (výchozí vypnuto)
lock:                       # zamknutí: seznam podmínek, block: open (výchozí) | close | both
  - { entity: sensor.vitr, op: gt, value: "12", text: Silný vítr }
  - { entity: binary_sensor.dest, block: close, text: Prší }
button_rules: { close: [{ entity: binary_sensor.dest, value: "on", animation: pulse }] }
minimal: { control: slider }       # minimalistická podoba s posuvníkem
# předvolba poloha + lamely: { type: slider, name: Soukromí, value: 0, tilt: 50 }
```

V kartě Entity má řádek rolety `cover_control: slider | arrows`.

Příklady: `docs/priklady/vi-cover-card.yaml`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
