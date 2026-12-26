<a id="english"></a>

# Switch card

**Card type:** `custom:vi-switch-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A socket, switch, automation, siren, script or a fan without speeds. The card shows an icon, the name, the state or the power draw, and one big toggle in the style you choose.

<p align="center"><img src="../snimky/navod-switch-en.png" width="380" alt="Switch card"></p>

<p align="center">
  <img src="../snimky/navod-switch-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-switch-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-switch-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Power draw** instead of the state or next to it (`power_entity`).
- **More values:** today's consumption, voltage, when it was turned on.
- **Own icon when off** and icon animations while the device runs.
- **Confirmation** before turning on or off, also only between given hours.
- Large picture layout with your own photo, size of the toggle, status chips.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one row.
- **Minimal** (`layout: minimal`) – a small tile.
- **Large picture** (`layout: picture`) – a large icon or photo with the toggle below.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Power (optional), Second state entity (optional).
- **Content:** When the state changed.
- **Behaviour:** Confirm between times, Tap and hold.
- **Content → Card elements:** Switch.
- **Layout:** Large picture.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-switch-card
entity: switch.washing_machine
power_entity: sensor.washing_machine_power   # power draw instead of the state (state_show: power / state / both)
icon_off: mdi:power-socket-eu-off    # icon when off (every Vi card supports it)
texts: { changed: true }             # "2 h ago" after the state
values:                              # More values (shared block)
  - { entity: sensor.washing_machine_today, name: Today, decimals: 1 }
  - { attribute: voltage, name: Voltage, unit: V, decimals: 0 }
  - { attribute: last_changed, name: Turned on }
style:
  switch-scale: "1.35"               # switch size (0.8 / 1 / 1.35 / 1.7)
layout: compact                      # compact = one row, minimal = small tile
```

## Questions and answers

**Can the card show when the device was last used?**<br>
Yes, `texts: { changed: true }` adds “2 h ago” after the state.

**How do I stop the kids from turning off the fridge?**<br>
Turn on the confirmation (`confirm: { turn_off: true }`), or set the tap to open details only.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Přepínač

**Typ karty:** `custom:vi-switch-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Zásuvka, vypínač, automatizace, siréna, skript nebo ventilátor bez rychlostí. Karta ukáže ikonu, název, stav nebo příkon a jeden velký přepínač ve stylu, který si vybereš.

<p align="center"><img src="../snimky/navod-switch-cs.png" width="380" alt="Karta Přepínač"></p>

<p align="center">
  <img src="../snimky/navod-switch-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-switch-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-switch-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Příkon** místo stavu nebo vedle něj (`power_entity`).
- **Další hodnoty:** dnešní spotřeba, napětí, kdy se zapnulo.
- **Jiná ikona při vypnutí** a animace ikony, když zařízení běží.
- **Potvrzení** před zapnutím nebo vypnutím, i jen v zadaných hodinách.
- Podoba Velký obrázek s vlastní fotkou, velikost přepínače, stavové štítky.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – jeden řádek.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.
- **Velký obrázek** (`layout: picture`) – velká ikona nebo fotka a přepínač pod ní.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Příkon (nepovinné), Druhá entita stavu (nepovinné).
- **Obsah:** Kdy se změnil stav.
- **Chování:** Potvrzení v čase od–do, Ťuknutí a podržení.
- **Obsah → Prvky karty:** Přepínač.
- **Rozložení:** Velký obrázek.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-switch-card
entity: switch.pracka
power_entity: sensor.pracka_prikon   # příkon místo stavu (state_show: power / state / both)
icon_off: mdi:power-socket-eu-off    # ikona při vypnutí (umí každá karta Vi)
texts: { changed: true }             # za stavem „před 2 h“
values:                              # Další hodnoty (sdílený blok)
  - { entity: sensor.pracka_dnes, name: Dnes, decimals: 1 }
  - { attribute: voltage, name: Napětí, unit: V, decimals: 0 }
  - { attribute: last_changed, name: Zapnuto }
style:
  switch-scale: "1.35"               # velikost přepínače (0,8 / 1 / 1,35 / 1,7)
layout: compact                      # compact = jeden řádek, minimal = malá dlaždice
```

## Časté otázky

**Ukáže karta, kdy se zařízení naposledy použilo?**<br>
Ano, `texts: { changed: true }` přidá za stav „před 2 h“.

**Jak zabránit tomu, aby někdo omylem vypnul lednici?**<br>
Zapni potvrzení (`confirm: { turn_off: true }`), nebo nech ťuknutí jen otevřít podrobnosti.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
