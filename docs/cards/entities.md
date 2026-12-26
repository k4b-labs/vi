<a id="english"></a>

# Entities card

**Card type:** `custom:vi-entities-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A list of entities in one card. Every row gets a control by its type: a switch, a slider, a value, arrows of a blind or Run.

<p align="center"><img src="../snimky/navod-entities-en.png" width="380" alt="Entities card"></p>

<p align="center">
  <img src="../snimky/navod-entities-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-entities-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-entities-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Headings and dividers** keep longer lists tidy.
- **Second line:** state, when it changed, an attribute or another entity.
- **Switch for everything** in the header.
- **Hide a row by state,** for example an unavailable device.
- Each row has its own icon, tap, hold, confirmation and more values.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – no second line.
- **Chips** (`layout: chips`) – chips.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Header entity (optional).
- **Rows:** + Row, + Heading, + Divider.
- **Behaviour:** Run feedback (✓), Light transition (s), Confirm switch-all, Switch all.
- **Content → Card elements:** Header, Switch all.
- **Layout:** Chips, Row columns (on a wide card).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-entities-card
name: Living room
rows:
  - { type: section, title: Lights }
  - { entity: light.ceiling, control: slider }     # auto / toggle / slider / value / run / none
  - { entity: light.lamp, secondary: changed }  # state / changed / attribute / entity / none
  - { type: divider }
  - { entity: switch.tv, secondary: entity, secondary_entity: sensor.tv_power, hide_if: unavailable }
  - scene.cinema
layout: chips      # compact = no second line, chips = chips
columns: 2         # two columns on a wide card
```

## Questions and answers

**How do I change the order?**<br>
Drag the row by the ⠿ handle on the left.

**Can a light have a slider in the row?**<br>
Yes, `control: slider`. A blind has `cover_control: slider` or `arrows`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Entity

**Typ karty:** `custom:vi-entities-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Seznam entit v jedné kartě. Každý řádek dostane ovládání podle druhu: přepínač, posuvník, hodnotu, šipky rolety nebo Spustit.

<p align="center"><img src="../snimky/navod-entities-cs.png" width="380" alt="Karta Entity"></p>

<p align="center">
  <img src="../snimky/navod-entities-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-entities-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-entities-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Nadpisy a oddělovače** udrží delší seznam přehledný.
- **Druhý řádek:** stav, kdy se změnil, atribut nebo jiná entita.
- **Vypínač všeho** v záhlaví.
- **Skrytí řádku podle stavu,** třeba nedostupného zařízení.
- Každý řádek má vlastní ikonu, ťuknutí, podržení, potvrzení a další hodnoty.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – bez druhého řádku.
- **Čipy** (`layout: chips`) – čipy.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Entita záhlaví (nepovinné).
- **Řádky:** + Řádek, + Nadpis, + Oddělovač.
- **Chování:** Odezva spuštění (✓), Přechod světel (s), Potvrzení přepínače všeho, Přepínač všeho.
- **Obsah → Prvky karty:** Záhlaví, Přepínač všeho.
- **Rozložení:** Čipy, Sloupce řádků (na široké kartě).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-entities-card
name: Obývák
rows:
  - { type: section, title: Světla }
  - { entity: light.strop, control: slider }     # auto / toggle / slider / value / run / none
  - { entity: light.lampa, secondary: changed }  # state / changed / attribute / entity / none
  - { type: divider }
  - { entity: switch.tv, secondary: entity, secondary_entity: sensor.tv_prikon, hide_if: unavailable }
  - scene.kino
layout: chips      # compact = bez druhého řádku, chips = čipy
columns: 2         # dva sloupce na široké kartě
```

## Časté otázky

**Jak změnit pořadí?**<br>
Přetáhni řádek za úchyt ⠿ vlevo.

**Může mít světlo v řádku posuvník?**<br>
Ano, `control: slider`. Roleta má `cover_control: slider` nebo `arrows`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
