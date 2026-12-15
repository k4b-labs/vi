# Calendar (`custom:vi-calendar-card`)

*[Česky](cs/calendar.md) · [All cards](../../README.md#cards)*

Agenda from several calendars grouped by day, a week strip, an Add event button and waste collection shown as tiles such as "tomorrow" or "in 5 days".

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

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
