# Room (`custom:vi-room-card`)

*[Česky](cs/room.md) · [All cards](../../README.md#cards)*

An area as a tile: temperature and humidity, values, presence, open windows and doors, what is playing and quick switches for the lights. The entities of the area are found automatically.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Room card, 280 px](../snimky/mistnost-280.png) | ![Room card, 380 px](../snimky/mistnost-380.png) | ![Room card, 640 px](../snimky/mistnost-640.png) |

## Example

```yaml
type: custom:vi-room-card
area: Kuchyně
controls: [light.kuchyn_linka, switch.kavovar]
exclude: [noční]
tap_action:
  action: navigate
  navigation_path: /dashboard-dum/kuchyne
```

The area alone is enough: `area: obyvak`. More examples: [`../priklady/vi-room-card.yaml`](../priklady/vi-room-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `area` | Home Assistant area (id or name). |
| `entity` | Optional main entity of the tile. |
| `name`, `icon` | Own title and icon. |
| `temperature_entity`, `humidity_entity` | Hand-picked sensors instead of the automatic ones. |
| `controls` | Switches on the card (default: lights and switches of the area, at most 6). |
| `exclude` | Entities or parts of ids that are not searched. |
| `chips` | Turn the chips on or off: `presence`, `windows`, `doors`, `lights`, `media` (default all). |
| `layout` | `compact` (header and chips) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)). The tap on the tile is set by `tap_action`, e.g. navigation to the room page.

## Tips

- Put the entities into the right area in Home Assistant and the card needs only `area`.
- `exclude` removes unwanted lights or sensors (a night light, say).
- `layout: compact` suits a grid of rooms.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
