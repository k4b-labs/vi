# Timer (`custom:vi-timer-card`)

*[Česky](cs/timer.md) · [All cards](../../README.md#cards)*

Kitchen-style timer for a Home Assistant `timer` helper: a large countdown with a progress bar, Start, Pause, Cancel, duration presets, an "add a minute" button and a Done chip when the time runs out.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Timer card, 280 px](../snimky/casovac-280.png) | ![Timer card, 380 px](../snimky/casovac-380.png) | ![Timer card, 640 px](../snimky/casovac-640.png) |

## Example

```yaml
type: custom:vi-timer-card
entity: timer.kuchyn
name: Minutka
durations: [1, 3, 5, 8, 12, 20]
add_minutes: 2
cancel: false
```

Without further options the presets are 5, 10, 15 and 30 minutes. More examples: [`../priklady/vi-timer-card.yaml`](../priklady/vi-timer-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | A `timer` helper. |
| `name`, `icon` | Own title and icon. |
| `durations` | Preset lengths in minutes (default 5, 10, 15, 30). |
| `add_minutes` | Minutes added by the + button; 0 hides it (default 1). |
| `cancel` | Show Cancel while the timer runs (default `true`). |
| `done_seconds` | How long the Done chip stays after the timer ends, in seconds (default 120, 0 = never). |
| `presets_layout` | How the duration presets are laid out (default inline). |
| `elements` | Show or hide parts, e.g. `progress: false` hides the progress bar. |
| `layout` | `compact` (header and bar) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Create the timer under Settings → Devices & services → Helpers; the card needs nothing else.
- Short custom `durations` (e.g. 1, 3, 5) suit a kitchen tablet.
- Use `compact` to fit several timers into a grid.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
