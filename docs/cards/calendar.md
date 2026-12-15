<a id="english"></a>

# Calendar

**Card type:** `custom:vi-calendar-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Agenda from several calendars grouped by day, a week strip, an Add event button and waste collection shown as tiles such as "tomorrow" or "in 5 days".

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Calendar card, 280 px](../snimky/kalendar-280.png) | ![Calendar card, 380 px](../snimky/kalendar-380.png) | ![Calendar card, 640 px](../snimky/kalendar-640.png) |

## Example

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

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- With `layout: waste` you get a separate collection card; put it next to the agenda.
- Give each calendar its own `color` to tell the sources apart.
- Waste from an ICS calendar of your municipality works through `waste` with `match`.

---

<a id="cesky"></a>

# Karta Kalendář

**Typ karty:** `custom:vi-calendar-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Agenda z více kalendářů po dnech, týdenní pás, tlačítko Přidat událost a svoz odpadu jako dlaždice „zítra“, „za 5 dní“.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Kalendář, 280 px](../snimky/kalendar-280.png) | ![Karta Kalendář, 380 px](../snimky/kalendar-380.png) | ![Karta Kalendář, 640 px](../snimky/kalendar-640.png) |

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

Další příklady (jen svoz odpadu, dva týdny dopředu bez týdenního pásu): [`../../priklady/vi-calendar-card.yaml`](../priklady/vi-calendar-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- S `layout: waste` vznikne samostatná karta svozu; dej ji vedle agendy.
- Každému kalendáři dej vlastní `color`, ať se zdroje rozliší.
- Svoz z ICS kalendáře obce funguje přes `waste` s `match`.
