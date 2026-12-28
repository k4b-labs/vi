<a id="english"></a>

# Lock, gate and garage card

**Card type:** `custom:vi-lock-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Door locks (`lock`), garage doors and gates (`cover`). Unlocking asks first, a jammed lock is red and the card warns when the door is locked but open.

<p align="center"><img src="../snimky/navod-lock-en.png" width="380" alt="Lock, gate and garage card"></p>

<p align="center">
  <img src="../snimky/navod-lock-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-lock-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-lock-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Unlock / Lock / Open;** Open only for locks with a latch. A button whose state already applies shows the state (*Locked*).
- **Code entry** for locks that need it; the code is not stored anywhere.
- **Door sensor,** battery and problem chips, who unlocked it and how.
- **List of locks:** the main buttons then lock or unlock all of them.
- **Gates and garages** work like blinds, with Pedestrian and Venting presets.
- Camera preview at the door (`camera_entity`).

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a row with buttons.
- **Minimal** (`layout: minimal`) – a tile with one button. A gate or garage door can use a slider instead, also with *Height → Low* (`minimal: { control: slider, height: low }`).
- **Large picture** (`layout: picture`) – a large picture of the door or lock.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Lock (lock), garage door or gate (cover), Door or garage sensor (optional).
- **Content → Card elements:** Buttons show, Button width.
- **Layout:** Controls.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-lock-card
entity: lock.front_door
door_entity: binary_sensor.front_door_contact   # on = open: state "door open", a label when locked + open
confirm: { turn_on: true }               # turn_on = unlock and open, turn_off = lock
locks: [lock.back_door, { entity: lock.gate, name: Gate }]   # list of locks; without entity: a "Locks" card
values: [{ entity: sensor.front_door_battery }]
buttons_show: icon                       # both / icon / text
elements: { open_button: false }
lock_rules: { unlock: [{ value: unlocked, animation: pulse }] }  # button animations by state
layout: compact                          # compact = a row with buttons, minimal = a tile with one button
```

Garage door with one relay (the same pulse opens and closes): the button is active only in the state where the pulse does what it says, and nothing can be pressed while the door moves or the sensor is offline.

```yaml
type: custom:vi-lock-card
entity: cover.garage
glow_when: "off"                          # the card glows when closed / locked (default: open / unlocked)
state_entity: input_select.garage_state   # closed / open / opening / closing, anything else = sensor offline
single_button: true
```

Examples: [vi-lock-card.yaml](../priklady/vi-lock-card.yaml).

## Questions and answers

**How do I turn off the question before unlocking?**<br>
Behaviour → confirmation, or `confirm: { turn_on: false }`. Vi Settings → Behaviour can also require it for all sensitive actions.

**Can I unlock by holding instead of tapping?**<br>
Yes, set the tap and hold of the buttons or the icon in Behaviour.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Zámek, brána a garáž

**Typ karty:** `custom:vi-lock-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Dveřní zámky (`lock`), garážová vrata a brány (`cover`). Odemknutí se nejdřív zeptá, zaseknutý zámek je červený a karta upozorní, když je zamčeno, ale dveře jsou otevřené.

<p align="center"><img src="../snimky/navod-lock-cs.png" width="380" alt="Karta Zámek, brána a garáž"></p>

<p align="center">
  <img src="../snimky/navod-lock-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-lock-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-lock-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Odemknout / Zamknout / Otevřít;** Otevřít jen u zámků se střelkou. Tlačítko, jehož stav už platí, ukazuje stav (*Zamknuto*).
- **Zadání kódu** u zámků, které ho chtějí; kód se nikam neukládá.
- **Čidlo dveří,** štítky baterie a poruchy, kdo a jak odemkl.
- **Seznam zámků:** hlavní tlačítka pak zamknou nebo odemknou všechny.
- **Brány a garáže** fungují jako rolety, s předvolbami Pěší a Větrání.
- Náhled kamery u dveří (`camera_entity`).

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – řádek s tlačítky.
- **Minimalistická** (`layout: minimal`) – dlaždice s jedním tlačítkem. Brána nebo garáž může mít místo něj posuvník, i s volbou *Výška → Nízká* (`minimal: { control: slider, height: low }`).
- **Velký obrázek** (`layout: picture`) – velký obrázek dveří nebo zámku.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Zámek (lock), vrata nebo brána (cover), Čidlo dveří nebo vrat (nepovinné).
- **Obsah → Prvky karty:** Tlačítka ukazují, Šířka tlačítek.
- **Rozložení:** Ovládání.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-lock-card
entity: lock.vchod
door_entity: binary_sensor.vchod_dvere   # zapnuto = otevřeno: stav „dveře otevřené“, štítek při zamčeno + otevřeno
confirm: { turn_on: true }               # turn_on = odemknout a otevřít, turn_off = zamknout
locks: [lock.zadni, { entity: lock.branka, name: Branka }]   # seznam zámků; bez entity: karta „Zámky“
values: [{ entity: sensor.vchod_baterie }]
buttons_show: icon                       # both / icon / text
elements: { open_button: false }
lock_rules: { unlock: [{ value: unlocked, animation: pulse }] }  # animace tlačítek podle stavu
layout: compact                          # compact = řádek s tlačítky, minimal = dlaždice s jedním tlačítkem
```

Garážová vrata na jedno relé (stejný impulz otevírá i zavírá): jde stisknout jen tlačítko, které v daném stavu udělá, co má v názvu; při jízdě vrat a výpadku senzoru nejde stisknout nic.

```yaml
type: custom:vi-lock-card
entity: cover.garaz
glow_when: "off"                          # karta svítí, když je zavřeno / zamknuto (výchozí: otevřeno / odemknuto)
state_entity: input_select.garaz_stav     # closed / open / opening / closing, cokoli jiného = senzor offline
single_button: true
```

Příklady: [vi-lock-card.yaml](../priklady/vi-lock-card.yaml).

## Časté otázky

**Jak vypnout dotaz před odemknutím?**<br>
Chování → potvrzení, nebo `confirm: { turn_on: false }`. Pro všechny citlivé akce ho může vyžadovat i Nastavení Vi → Chování.

**Jde odemykat podržením místo ťuknutí?**<br>
Ano, ťuknutí a podržení nastavíš v Chování.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
