<a id="english"></a>

# Security card

**Card type:** `custom:vi-alarm-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

The control of an alarm panel (`alarm_control_panel`): disarm and the modes the panel supports, a big keypad, a list of open windows and a full-screen window when the alarm goes off.

<p align="center"><img src="../snimky/navod-alarm-en.png" width="380" alt="Security card"></p>

<p align="center">
  <img src="../snimky/navod-alarm-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-alarm-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-alarm-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **The selected button is the current state;** during the countdown the target mode pulses.
- **Big keypad** in a window or permanently on the card; the code is not stored anywhere.
- **Open windows and doors:** a chip and the question “Arm anyway?”.
- **Alarm window** with a large Disarm, a keypad and live cameras.
- **When and by whom** it was last changed.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a row with icons.
- **Minimal** (`layout: minimal`) – a tile with one button.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Alarm panel (alarm_control_panel), + Add sensor, + Add camera.
- **Content:** Last changed, Changed by.
- **Behaviour:** Open a window on alarm, Confirm arming and disarming.
- **Presets and values:** Modes on the card.
- **Content → Card elements:** Buttons show.
- **Layout:** Keypad, In a window, On the card.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

Examples: [vi-alarm-card.yaml](../priklady/vi-alarm-card.yaml).

## Questions and answers

**A mode is missing.**<br>
The panel does not support it, or it is not among the modes on the card (Vacation and Custom are off by default).

**Is the code safe?**<br>
The card only sends it to Home Assistant, which verifies it. Nothing is saved in the browser or in the card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Zabezpečení

**Typ karty:** `custom:vi-alarm-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Ovládání zabezpečení (`alarm_control_panel`): odjištění a režimy, které ústředna umí, velká klávesnice, seznam otevřených oken a okno přes celou obrazovku při poplachu.

<p align="center"><img src="../snimky/navod-alarm-cs.png" width="380" alt="Karta Zabezpečení"></p>

<p align="center">
  <img src="../snimky/navod-alarm-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-alarm-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-alarm-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Vybrané tlačítko je aktuální stav;** při odpočtu cílový režim pulzuje.
- **Velká klávesnice** v okně nebo stále na kartě; kód se nikam neukládá.
- **Otevřená okna a dveře:** štítek a dotaz „Přesto zajistit?“.
- **Okno při poplachu** s velkým Odjistit, klávesnicí a živými kamerami.
- **Kdy a kdo** stav naposledy změnil.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – řádek s ikonami.
- **Minimalistická** (`layout: minimal`) – dlaždice s jedním tlačítkem.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Ústředna (alarm_control_panel), + Přidat čidlo, + Přidat kameru.
- **Obsah:** Kdy naposledy, Kdo naposledy.
- **Chování:** Při poplachu otevřít okno, Potvrzení zajištění a odjištění.
- **Předvolby a hodnoty:** Režimy na kartě.
- **Obsah → Prvky karty:** Tlačítka ukazují.
- **Rozložení:** Klávesnice, V okně, Na kartě.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

Příklady: [vi-alarm-card.yaml](../priklady/vi-alarm-card.yaml).

## Časté otázky

**Chybí režim.**<br>
Ústředna ho neumí, nebo není mezi režimy na kartě (Dovolená a Vlastní jsou ve výchozím stavu vypnuté).

**Je kód v bezpečí?**<br>
Karta ho jen pošle Home Assistantu, který ho ověří. V prohlížeči ani v kartě nic nezůstane.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
