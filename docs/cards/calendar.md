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

- **Agenda** from several calendars by day, in the colours the calendars have in their account (such as Google), otherwise as on the Calendar page in Home Assistant.
- **Week strip** with the days that have an event.
- **Add event** right on the card, also a repeating one (day, week on chosen days, 2 weeks, month, year, until a date), for calendars that support it. In the window you choose Event, Task or Birthday; Google calendars also get a reminder and an event colour (by default the colour of the chosen calendar).
- **Delete event**: tap it → Delete. For a repeating event choose only this one, or this and all following.
- **Waste collection** as tiles “tomorrow”, “in 5 days”, with the kind recognised from the name.

## Layouts

- **Normal** – everything above, the default.
- **Month** (`layout: month`) – a month grid with events, browsing (arrows or a swipe to the side), the selected day and calendar switches; dots instead of names on a narrow card. `week_numbers: true` adds week numbers.
- **Compact** (`layout: compact`) – the nearest event and collection.
- **Minimal** (`layout: minimal`) – a small tile.
- **Waste only** (`layout: waste`) – waste collection only.

## In the editor

The pencil on the card → the section → the field:

- **Entities → Choose calendars:** switches for all calendars, grouped by account (Google, local…).
- **Entities:** + Add calendar, + Add collection. *Show as* puts a name day or holiday calendar next to the date instead of among the events.
- **Content → Card elements (Month):** Week numbers, Calendar switches.
- **Content:** Days ahead, Max events.
- **Content → Card elements:** Own event colours, Week, Add event, Delete event.
- **Layout:** Waste only.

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
| `entities` | Calendars: entity ids or `{ entity, name, color, show }`; `show: name` / `holiday` = next to the date. |
| `days` | How many days ahead (default 7). |
| `max_events` | Maximum events in the agenda, the rest becomes "+N more" (default 8). |
| `week` | Week strip above the agenda (default `true`). |
| `add` | Add event button, only for calendars that support it (default `true`). |
| `event_colors` | An event with its own colour in Google keeps it (default `true`). |
| `delete` | Delete button in the expanded event, only for calendars that support it (default `true`). |
| `waste` | Waste collection: a sensor (days, date or text like "tomorrow") or a collection calendar; as an object `{ entity, name, color, icon, match }` (`match` filters calendar events by text, e.g. "plastic"). The kind (plastic, paper, bio, glass, metal, mixed) is recognised from the name. |
| `layout` | `month` (month grid), `compact` (nearest event and collection), `minimal` or `waste` (waste collection only). |
| `week_numbers`, `legend` | Month: week numbers (default `false`), calendar switches (default `true`). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- With `layout: waste` you get a separate collection card; put it next to the agenda.
- Without `color` a calendar has the colour from its account (such as Google); a named colour picked for the entity in Home Assistant comes first. `color` changes it on this card only.
- A colour changed in Google shows up by itself within about 15 minutes, or a minute later when you refresh the page. No restart needed.
- Waste from an ICS calendar of your municipality works through `waste` with `match`.

## Questions and answers

**Task is not offered in the Add event window.**<br>
It needs a to-do list that accepts a date, for example the Google Tasks or Local to-do integration. The task goes to that list, it is not shown on the card.

**Where do reminders appear?**<br>
In the Google Calendar app of the account connected to Home Assistant. Vi itself sends no notification.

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

- **Agenda** z několika kalendářů po dnech, v barvách, které mají ve svém účtu (třeba v Googlu), jinak jako na stránce Kalendář v Home Assistantu.
- **Pás týdne** se dny, kdy něco je.
- **Přidat událost** přímo na kartě, i opakovanou (den, týden ve vybraných dnech, 2 týdny, měsíc, rok, do data), u kalendářů, které to umí. V okně jde vybrat Událost, Úkol nebo Narozeniny; u kalendářů Google i připomenutí a barva události (výchozí je barva zvoleného kalendáře).
- **Smazat událost**: ťukni na ni → Smazat. U opakované vybereš jen tuto, nebo tuto a všechny další.
- **Svoz odpadu** jako dlaždice „zítra“, „za 5 dní“, druh se pozná podle názvu.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Měsíc** (`layout: month`) – mřížka měsíce s událostmi, listování (šipkami nebo přetažením do strany), vybraný den a přepínače kalendářů; na úzké kartě tečky místo názvů. `week_numbers: true` přidá čísla týdnů.
- **Zjednodušená** (`layout: compact`) – nejbližší událost a svoz.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.
- **Jen svoz odpadu** (`layout: waste`) – jen svoz odpadu.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity → Vybrat kalendáře:** přepínače všech kalendářů podle účtu (Google, místní…).
- **Entity:** + Přidat kalendář, + Přidat svoz. *Ukázat jako* dá kalendář jmen nebo svátků k datu místo mezi události.
- **Obsah → Prvky karty (Měsíc):** Čísla týdnů, Přepínače kalendářů.
- **Obsah:** Dní dopředu, Nejvýš událostí.
- **Obsah → Prvky karty:** Vlastní barvy událostí, Týden, Přidat událost, Smazat událost.
- **Rozložení:** Jen svoz.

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
| `entities` | Kalendáře: id entit nebo `{ entity, name, color, show }`; `show: name` / `holiday` = u data. |
| `days` | Kolik dní dopředu (výchozí 7). |
| `max_events` | Nejvýš událostí v agendě, zbytek „+N dalších“ (výchozí 8). |
| `week` | Týdenní pás nad agendou (výchozí `true`). |
| `add` | Tlačítko Přidat událost, jen u kalendářů, které to umí (výchozí `true`). |
| `event_colors` | Událost s vlastní barvou v Googlu ji má i na kartě (výchozí `true`). |
| `delete` | Tlačítko Smazat v rozbalené události, jen u kalendářů, které to umí (výchozí `true`). |
| `waste` | Svoz odpadu: čidlo (dny, datum nebo text „zítra“) nebo kalendář svozu; jako objekt `{ entity, name, color, icon, match }` (`match` vybere z kalendáře události s textem, např. „plast“). Druh (plast, papír, bio, sklo, kov, směsný) se pozná z názvu. |
| `layout` | `month` (mřížka měsíce), `compact` (nejbližší událost a svoz), `minimal` nebo `waste` (jen svoz odpadu). |
| `week_numbers`, `legend` | Měsíc: čísla týdnů (výchozí `false`), přepínače kalendářů (výchozí `true`). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- S `layout: waste` vznikne samostatná karta svozu; dej ji vedle agendy.
- Bez `color` má kalendář barvu ze svého účtu (třeba z Googlu); barva vybraná ze seznamu u entity v Home Assistantu má přednost. `color` ji změní jen na této kartě.
- Barva změněná v Googlu se ukáže sama asi do 15 minut, po obnovení stránky do minuty. Restart není potřeba.
- Svoz z ICS kalendáře obce funguje přes `waste` s `match`.

## Časté otázky

**V okně Přidat událost chybí Úkol.**<br>
Je potřeba seznam úkolů, který umí datum, například integrace Google Úkoly nebo Místní seznam úkolů. Úkol se uloží do toho seznamu, na kartě vidět není.

**Kde se připomenutí ukáže?**<br>
V aplikaci Kalendář Google u účtu připojeného k Home Assistantu. Vi samo oznámení neposílá.

**Chybí tlačítko Přidat událost.**<br>
Kalendář je jen pro čtení (třeba ICS z internetu).

**Dlaždice svozu má špatnou barvu.**<br>
Nastav u položky `color` a `icon` ručně.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
