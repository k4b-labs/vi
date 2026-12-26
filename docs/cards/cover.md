<a id="english"></a>

# Blinds and pergola card

**Card type:** `custom:vi-cover-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Roller blinds, venetian blinds, awnings, louvered pergolas, curtains, garage doors and gates (`cover` entities). The card offers only what the device can do: a garage door without a position has just the buttons, a pergola just the slats.

<p align="center"><img src="../snimky/navod-cover-en.png" width="380" alt="Blinds and pergola card"></p>

<p align="center">
  <img src="../snimky/navod-cover-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-cover-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-cover-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Open / Stop / Close** with the direction of movement highlighted and a status such as “Closing · 40 %”.
- **Position and slats** on sliders or a round dial, also a vertical slider that looks like a window.
- **Presets** Open / Shade / Closed or your own, also position and slats together.
- **Lock:** strong wind or rain blocks opening, closing or both and shows why.
- **List of blinds** of a room or a group, an automation switch, position limits and ↶ Restore.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one row with arrows.
- **Minimal** (`layout: minimal`) – a tile with arrows or a slider. With the slider and *Height → Low* (`minimal: { height: low }`) the name and value share one line and the slider sits below next to a smaller icon.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Cover, blind, gate (cover), + Add cover, Automation (automation, input_boolean, switch), Window sensor.
- **Behaviour:** ↶ Undo previous position, + Add condition.
- **Presets and values:** Show presets, + Add preset.
- **Content → Card elements:** Buttons show, Button width.
- **Layout:** Controls.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

More options:

```yaml
covers: [cover.kitchen, { entity: cover.bedroom, name: Bedroom, control: vertical }]  # list of blinds (a group shows up by itself); without entity: the card is just a list
captions: [{ id: "1", text: All screens, font: { size: 18 } }]   # own labels; place them with order: [covers, "label:1", modes, slider, presets]
fonts: { member_name: { size: 18 } }   # names in the list; one blind: covers: [{ entity: …, fonts: { name: { size: 20 } } }]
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

Examples: [vi-cover-card.yaml](../priklady/vi-cover-card.yaml).

## Questions and answers

**My blind or louvres do not report a position (e.g. Somfy RTS via Overkiz).**<br>
Pick the blind, turn on *Calculate position by time* right below it and enter the full opening and closing time (for louvres also the angle when fully open) – nothing else. Vi keeps the position in its own entity `cover.vi_…` in the background, also across restarts; turning the switch off removes that entity again. Moving the blind with a remote or an app outside Home Assistant is not seen – a full open or close puts the position right again.

**The slider works the other way round.**<br>
Turn on `invert: true`; 100 % then means closed.

**Why can't I open the awning?**<br>
A condition in `lock` applies; the chip on the card says which one.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Rolety a pergola

**Typ karty:** `custom:vi-cover-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Rolety, žaluzie, markýzy, pergoly s lamelami, závěsy, garážová vrata a brány (entity `cover`). Karta nabídne jen to, co zařízení umí: vrata bez polohy mají jen tlačítka, pergola jen lamely.

<p align="center"><img src="../snimky/navod-cover-cs.png" width="380" alt="Karta Rolety a pergola"></p>

<p align="center">
  <img src="../snimky/navod-cover-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-cover-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-cover-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Otevřít / Stop / Zavřít** se zvýrazněným směrem pohybu a stavem „Zavírá se · 40 %“.
- **Poloha a lamely** na posuvnících nebo kruhovém ovladači, i svislý posuvník, který vypadá jako okno.
- **Předvolby** Otevřeno / Stín / Zavřeno nebo vlastní, i poloha a lamely najednou.
- **Zámek:** silný vítr nebo déšť zablokuje otevření, zavření nebo obojí a ukáže proč.
- **Seznam rolet** místnosti nebo skupiny, vypínač automatizace, omezení polohy a ↶ Vrátit.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – jeden řádek se šipkami.
- **Minimalistická** (`layout: minimal`) – dlaždice se šipkami nebo posuvníkem. S posuvníkem a volbou *Výška → Nízká* (`minimal: { height: low }`) je název a hodnota v jednom řádku a pod ním posuvník vedle menší ikony.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Roleta, žaluzie, vrata (cover), + Přidat roletu, Automatika (automatizace, input_boolean, switch), Čidlo okna.
- **Chování:** ↶ Vrátit předchozí polohu, + Přidat podmínku.
- **Předvolby a hodnoty:** Zobrazit předvolby, + Přidat předvolbu.
- **Obsah → Prvky karty:** Tlačítka ukazují, Šířka tlačítek.
- **Rozložení:** Ovládání.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

Další volby:

```yaml
covers: [cover.kuchyne, { entity: cover.loznice, name: Ložnice, control: vertical }]  # seznam rolet (skupina se ukáže sama); bez entity: karta je jen seznam
captions: [{ id: "1", text: Všechny screeny, font: { size: 18 } }]   # vlastní popisky; místo určuje order: [covers, "label:1", modes, slider, presets]
fonts: { member_name: { size: 18 } }   # názvy v seznamu; jedna roleta: covers: [{ entity: …, fonts: { name: { size: 20 } } }]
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

Příklady: [vi-cover-card.yaml](../priklady/vi-cover-card.yaml).

## Časté otázky

**Roleta nebo lamely nehlásí polohu (např. Somfy RTS přes Overkiz).**<br>
Vyber roletu, hned pod ní zapni *Počítat polohu podle času* a zadej dobu úplného otevření a zavření (u lamel i úhel při úplném otevření) – nic víc. Vi si polohu drží na pozadí ve vlastní entitě `cover.vi_…`, i po restartu; vypnutím přepínače se tato entita zase smaže. Pohyb dálkovým ovladačem nebo aplikací mimo HA Vi nevidí – úplné otevření nebo zavření polohu srovná.

**Posuvník funguje obráceně.**<br>
Zapni `invert: true`; 100 % pak znamená zavřeno.

**Proč nejde otevřít markýza?**<br>
Platí některá podmínka v `lock`; štítek na kartě řekne která.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
