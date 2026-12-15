# Batteries (`custom:vi-battery-card`)

*[Česky](cs/battery.md) · [All cards](../../README.md#cards)*

Overview of the batteries of your devices (sensors, remotes, phones …): found automatically, the weakest on top, colour by level. Can show only the low ones. A solar home battery has its own Home battery card.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Batteries card, 280 px](../snimky/baterie-280.png) | ![Batteries card, 380 px](../snimky/baterie-380.png) | ![Batteries card, 640 px](../snimky/baterie-640.png) |

## Example

```yaml
type: custom:vi-battery-card
name: Replace batteries
low: 30
only_low: true
exclude: [telefon, phone, sensor.auto_baterie]
```

Without any options it lists all batteries; those under 20 % are on top and red. More examples (chips with the weakest five): [`../priklady/vi-battery-card.yaml`](../priklady/vi-battery-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find batteries automatically (default `true`); `false` shows only `entities`. |
| `entities` | Own list of batteries (entity ids or `{ entity, name }`), added to the found ones. |
| `exclude` | Exceptions: entity ids or parts of a name (e.g. `phone`). |
| `low` | Threshold of a low battery in % (default 20). |
| `only_low` | Show only low batteries (default `false`). |
| `sort` | `level` (weakest first, default) or `name`. |
| `max_rows` | Maximum number of rows (default unlimited). |
| `elements` | Show or hide parts of the rows. |
| `layout` | `chips` (compact chips), `compact` or `minimal`. |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Zero configuration is enough; add `exclude` for devices you do not care about.
- Put `only_low: true` on the main dashboard so the card lists only what needs attention.
- `layout: chips` with `max_rows: 5` makes a slim "weakest batteries" strip.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
