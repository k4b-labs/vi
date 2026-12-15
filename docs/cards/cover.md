<a id="english"></a>

# Blinds and pergola card

**Card type:** `custom:vi-cover-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Roller blinds, venetian blinds, awnings, louvered pergolas, curtains, garage doors and gates (`cover` entities). Open / Stop / Close buttons (the direction of movement is highlighted), a position slider with preset dots, a slat slider (or a round dial), presets Open / Shade / Closed and a status such as "Closing · 40 %". The card shows only what the device can do: a garage door without a position has only the buttons, a pergola only the slats. The icon follows the type of blind and its state.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

<a id="cesky"></a>

# Karta Rolety a pergola

**Typ karty:** `custom:vi-cover-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Rolety, žaluzie, markýzy, pergoly s lamelami, závěsy, garážová vrata a brány (entity `cover`). Tlačítka Otevřít / Stop / Zavřít (směr pohybu je zvýrazněný), posuvník polohy s tečkami předvoleb, posuvník lamel (nebo kruhový ovladač), předvolby Otevřeno / Stín / Zavřeno a stav „Zavírá se · 40 %“. Karta ukáže jen to, co zařízení umí: vrata bez polohy mají jen tlačítka, pergola jen lamely. Ikona podle druhu rolety a stavu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Rolety a pergola](../snimky/rolety-380.png)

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
