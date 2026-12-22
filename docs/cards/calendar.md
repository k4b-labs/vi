<a id="english"></a>

# Calendar

**Card type:** `custom:vi-calendar-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Agenda from several calendars grouped by day, a week strip, an Add event button and waste collection shown as tiles such as "tomorrow" or "in 5 days".

<p align="center"><img src="../snimky/navod-calendar-en.png" width="380" alt="Calendar"></p>

<p align="center">
  <img src="../snimky/navod-calendar-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-calendar-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-calendar-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Agenda** from several calendars by day, each in its own colour.
- **Week strip** with the days that have an event.
- **Add event** right on the card, for calendars that support it.
- **Waste collection** as tiles “tomorrow”, “in 5 days”, with the kind recognised from the name.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – the nearest event and collection.
- **Minimal** (`layout: minimal`) – a small tile.
- **Waste only** (`layout: waste`) – waste collection only.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** + Add calendar, + Add collection.
- **Content:** Days ahead, Max events.
- **Layout:** Waste only, Week, Add event.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-calendar-card
entities:
  - calendar.family
  - entity: calendar.work
    color: "#4f8ff7"
waste:
  - sensor.waste_plastic
  - sensor.waste_paper
```

More examples (waste only, two weeks ahead without the week strip): [`../priklady/vi-calendar-card.yaml`](../priklady/vi-calendar-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `name`, `icon` | Own title and icon. |
| `entities` | Calendars: entity ids or `{ entity, name, color }`. |
| `days` | How many days ahead (default 7). |
| `max_events` | Maximum events in the agenda, the rest becomes "+N more" (default 8). |
| `week` | Week strip above the agenda (default `true`). |
| `add` | Add event button, only for calendars that support it (default `true`). |
| `waste` | Waste collection: a sensor (days, date or text like "tomorrow") or a collection calendar; as an object `{ entity, name, color, icon, match }` (`match` filters calendar events by text, e.g. "plastic"). The kind (plastic, paper, bio, glass, metal, mixed) is recognised from the name. |
| `layout` | `compact` (nearest event and collection), `minimal` or `waste` (waste collection only). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- With `layout: waste` you get a separate collection card; put it next to the agenda.
- Give each calendar its own `color` to tell the sources apart.
- Waste from an ICS calendar of your municipality works through `waste` with `match`.

## Questions and answers

**The Add event button is missing.**<br>
The calendar is read-only (for example ICS from the internet).

**The waste tile has the wrong colour.**<br>
Set `color` and `icon` for the item by hand.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Kalendář

**Typ karty:** `custom:vi-calendar-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Agenda z více kalendářů po dnech, týdenní pás, tlačítko Přidat událost a svoz odpadu jako dlaždice „zítra“, „za 5 dní“.

<p align="center"><img src="../snimky/navod-calendar-cs.png" width="380" alt="Karta Kalendář"></p>

<p align="center">
  <img src="../snimky/navod-calendar-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-calendar-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-calendar-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Agenda** z několika kalendářů po dnech, každý svou barvou.
- **Pás týdne** se dny, kdy něco je.
- **Přidat událost** přímo na kartě, u kalendářů, které to umí.
- **Svoz odpadu** jako dlaždice „zítra“, „za 5 dní“, druh se pozná podle názvu.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – nejbližší událost a svoz.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.
- **Jen svoz odpadu** (`layout: waste`) – jen svoz odpadu.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** + Přidat kalendář, + Přidat svoz.
- **Obsah:** Dní dopředu, Nejvýš událostí.
- **Rozložení:** Jen svoz, Týden, Přidat událost.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-calendar-card
entities:
  - calendar.rodina
  - entity: calendar.prace
    color: "#4f8ff7"
waste:
  - sensor.svoz_plast
  - sensor.svoz_papir
```

Další příklady (jen svoz odpadu, dva týdny dopředu bez týdenního pásu): [`../priklady/vi-calendar-card.yaml`](../priklady/vi-calendar-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `name`, `icon` | Vlastní název a ikona. |
| `entities` | Kalendáře: id entit nebo `{ entity, name, color }`. |
| `days` | Kolik dní dopředu (výchozí 7). |
| `max_events` | Nejvýš událostí v agendě, zbytek „+N dalších“ (výchozí 8). |
| `week` | Týdenní pás nad agendou (výchozí `true`). |
| `add` | Tlačítko Přidat událost, jen u kalendářů, které to umí (výchozí `true`). |
| `waste` | Svoz odpadu: čidlo (dny, datum nebo text „zítra“) nebo kalendář svozu; jako objekt `{ entity, name, color, icon, match }` (`match` vybere z kalendáře události s textem, např. „plast“). Druh (plast, papír, bio, sklo, kov, směsný) se pozná z názvu. |
| `layout` | `compact` (nejbližší událost a svoz), `minimal` nebo `waste` (jen svoz odpadu). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- S `layout: waste` vznikne samostatná karta svozu; dej ji vedle agendy.
- Každému kalendáři dej vlastní `color`, ať se zdroje rozliší.
- Svoz z ICS kalendáře obce funguje přes `waste` s `match`.

## Časté otázky

**Chybí tlačítko Přidat událost.**<br>
Kalendář je jen pro čtení (třeba ICS z internetu).

**Dlaždice svozu má špatnou barvu.**<br>
Nastav u položky `color` a `icon` ručně.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
