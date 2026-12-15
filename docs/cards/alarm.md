<a id="english"></a>

# Security card

**Card type:** `custom:vi-alarm-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

An alarm control panel (`alarm_control_panel` entity). A row of **Disarm** plus the modes the panel supports (Home, Away, Night by default; Vacation and Custom once enabled); the selected one is the current state, and during the countdown the target mode pulses. When the panel wants a code, a **large keypad** appears (a password field for codes with letters); the code is not stored anywhere. Window and door sensors: a list of open ones, an "Open: ..." label and, before arming, the question "Arm anyway?". An alarm = a red label and a siren, optionally a full-screen window with a large Disarm and a keypad (it closes after disarming). The state shows when and by whom it was last changed. The keypad can be permanently on the card (a wall panel). On a narrow card there is a small caption under the icon. The panel can also be controlled in a row of the Entities card and in the Button card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Security card](../snimky/zabezpeceni-380.png)

```yaml
type: custom:vi-alarm-card
entity: alarm_control_panel.house
modes: [disarm, home, away, night]       # order and selection; also vacation, custom
sensors: [binary_sensor.kitchen_window, { entity: binary_sensor.terrace, name: Terrace }]   # on = open
sensors_show: open                       # open (only open ones) / all / hidden
warn_open: true                          # ask before arming when something is open
confirm: { turn_off: true }              # turn_on = arm, turn_off = disarm
alarm_rules: { disarm: [{ value: triggered, animation: double }] }   # button animations by state
layout: minimal                          # compact = a row with icons, minimal = a tile with one button
minimal_mode: away                       # what the minimalist layout's button arms
keypad: card                             # keypad permanently on the card (the default dialog = in a window)
alarm_popup: true                        # an alarm opens a full-screen window
texts: { changed: true, changed_by: true }   # when and by whom last (on by default)
```

Examples: `docs/priklady/vi-alarm-card.yaml`.

---

<a id="cesky"></a>

# Karta Zabezpečení

**Typ karty:** `custom:vi-alarm-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Ústředna alarmu (entita `alarm_control_panel`). Řada **Odjistit** + režimy, které ústředna umí (výchozí Doma, Pryč, Noc; Dovolená a Vlastní po zapnutí), vybraný je aktuální stav a během odpočtu pulzuje cílový režim. Když ústředna chce kód, ukáže se **velká klávesnice** (u kódu s písmeny pole pro heslo); kód se nikam neukládá. Čidla oken a dveří: seznam otevřených, štítek „Otevřeno: …“ a před zajištěním otázka „Přesto zajistit?“. Poplach = červený štítek a houkačka, volitelně okno přes celou obrazovku s velkým Odjistit a klávesnicí (zavře se po odjištění). Ve stavu je kdy a kdo naposledy. Klávesnice může být natrvalo na kartě (panel na zdi). Na úzké kartě je malý nápis pod ikonou. Ústředna jde ovládat i v řádku karty Entity a v Tlačítku.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Zabezpečení](../snimky/zabezpeceni-380.png)

```yaml
type: custom:vi-alarm-card
entity: alarm_control_panel.dum
modes: [disarm, home, away, night]       # pořadí a výběr; i vacation, custom
sensors: [binary_sensor.okno_kuchyn, { entity: binary_sensor.terasa, name: Terasa }]   # zapnuto = otevřeno
sensors_show: open                       # open (jen otevřená) / all / hidden
warn_open: true                          # zeptat se před zajištěním, když je něco otevřené
confirm: { turn_off: true }              # turn_on = zajistit, turn_off = odjistit
alarm_rules: { disarm: [{ value: triggered, animation: double }] }   # animace tlačítek podle stavu
layout: minimal                          # compact = řádek s ikonami, minimal = dlaždice s jedním tlačítkem
minimal_mode: away                       # co zajistí tlačítko minimalistické podoby
keypad: card                             # klávesnice natrvalo na kartě (výchozí dialog = v okně)
alarm_popup: true                        # poplach otevře okno přes celou obrazovku
texts: { changed: true, changed_by: true }   # kdy a kdo naposledy (výchozí zapnuto)
```

Příklady: `docs/priklady/vi-alarm-card.yaml`.
