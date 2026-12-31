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

- **Agenda** from several calendars by day, in the colours the calendars have in Home Assistant, the same as on its Calendar page.
- **Week strip** with the days that have an event.
- **Add event** right on the card, also a repeating one (day, week on chosen days, 2 weeks, month, year, until a date), for calendars that support it. In the window you choose Event, Task or Birthday.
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
| `delete` | Delete button in the expanded event, only for calendars that support it (default `true`). |
| `event_colors` | Colours of events by title: `[{ match: Bins, color: "#f4511e" }]`; the first match applies. |
| `waste` | Waste collection: a sensor (days, date or text like "tomorrow") or a collection calendar; as an object `{ entity, name, color, icon, match }` (`match` filters calendar events by text, e.g. "plastic"). The kind (plastic, paper, bio, glass, metal, mixed) is recognised from the name. |
| `layout` | `month` (month grid), `compact` (nearest event and collection), `minimal` or `waste` (waste collection only). |
| `upcoming` | Month: upcoming events below the selected day (default `false`); `max_events` (default 3) and `days` apply. |
| `week_numbers`, `legend` | Month: week numbers (default `false`), calendar switches (default `true`). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- With `layout: waste` you get a separate collection card; put it next to the agenda.
- Without `color` a calendar has the colour set for it in Home Assistant (open the calendar entity → settings). `color` changes it on this card only.
- A colour changed in Google later, or a colour of a single event, does not reach Home Assistant, so the card cannot show it. Set it on the card: Entity → Event colours.
- Waste from an ICS calendar of your municipality works through `waste` with `match`.

## Questions and answers

**Task is not offered in the Add event window.**<br>
It needs a to-do list that accepts a date, for example the Google Tasks or Local to-do integration. The task goes to that list, it is not shown on the card.

**Can I choose a reminder or a colour for a new event?**<br>
No, Home Assistant cannot pass them to the calendar. Set them in the calendar app, for example Google Calendar.

**The Add event button is missing.**<br>
The calendar is read-only (for example ICS from the internet).

**The waste tile has the wrong colour.**<br>
Set `color` and `icon` for the item by hand.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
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

- **Agenda** z několika kalendářů po dnech, v barvách, které mají v Home Assistantu, stejně jako na jeho stránce Kalendář.
- **Pás týdne** se dny, kdy něco je.
- **Přidat událost** přímo na kartě, i opakovanou (den, týden ve vybraných dnech, 2 týdny, měsíc, rok, do data), u kalendářů, které to umí. V okně jde vybrat Událost, Úkol nebo Narozeniny.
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
| `delete` | Tlačítko Smazat v rozbalené události, jen u kalendářů, které to umí (výchozí `true`). |
| `event_colors` | Barvy událostí podle názvu: `[{ match: Popelnice, color: "#f4511e" }]`; platí první shoda. |
| `waste` | Svoz odpadu: čidlo (dny, datum nebo text „zítra“) nebo kalendář svozu; jako objekt `{ entity, name, color, icon, match }` (`match` vybere z kalendáře události s textem, např. „plast“). Druh (plast, papír, bio, sklo, kov, směsný) se pozná z názvu. |
| `layout` | `month` (mřížka měsíce), `compact` (nejbližší událost a svoz), `minimal` nebo `waste` (jen svoz odpadu). |
| `upcoming` | Měsíc: nejbližší události pod vybraným dnem (výchozí `false`); platí `max_events` (výchozí 3) a `days`. |
| `week_numbers`, `legend` | Měsíc: čísla týdnů (výchozí `false`), přepínače kalendářů (výchozí `true`). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- S `layout: waste` vznikne samostatná karta svozu; dej ji vedle agendy.
- Bez `color` má kalendář barvu nastavenou v Home Assistantu (otevři entitu kalendáře → nastavení). `color` ji změní jen na této kartě.
- Barvu změněnou později v Googlu ani barvu jednotlivé události Home Assistant nepředává, karta ji proto ukázat neumí. Nastav ji na kartě: Entity → Barvy událostí.
- Svoz z ICS kalendáře obce funguje přes `waste` s `match`.

## Časté otázky

**V okně Přidat událost chybí Úkol.**<br>
Je potřeba seznam úkolů, který umí datum, například integrace Google Úkoly nebo Místní seznam úkolů. Úkol se uloží do toho seznamu, na kartě vidět není.

**Jde u nové události vybrat připomenutí nebo barva?**<br>
Ne, Home Assistant je kalendáři předat neumí. Nastav je v aplikaci kalendáře, třeba v Kalendáři Google.

**Chybí tlačítko Přidat událost.**<br>
Kalendář je jen pro čtení (třeba ICS z internetu).

**Dlaždice svozu má špatnou barvu.**<br>
Nastav u položky `color` a `icon` ručně.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
