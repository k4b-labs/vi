# EV charger (`custom:vi-charger-card`)

*[Česky](cs/charger.md) · [All cards](../../README.md#cards)*

Wallbox for an electric car: state (charging, waiting, error), power and energy of the session, Start / Stop, charging current, charging modes and, optionally, the car battery with its charge limit.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![EV charger card, 280 px](../snimky/nabijecka-280.png) | ![EV charger card, 380 px](../snimky/nabijecka-380.png) | ![EV charger card, 640 px](../snimky/nabijecka-640.png) |

## Example

```yaml
type: custom:vi-charger-card
entity: switch.wallbox_charging
name: Garage
car_battery_entity: sensor.auto_baterie
car_limit_entity: number.auto_limit_nabiti
```

Power, session energy, current and mode of the same device are found automatically. More examples: [`../priklady/vi-charger-card.yaml`](../priklady/vi-charger-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Charging switch, or the state sensor of the charger. |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find the other entities of the same device (default `true`). |
| `switch_entity` | Charging switch (Start / Stop) when the main entity is not a switch. |
| `status_entity` | State sensor of the charger. |
| `power_entity`, `energy_entity` | Charging power and energy of the current session. |
| `current_entity` | Charging current (a `number` in A) for the slider. |
| `mode_entity` | Charging mode (a `select`). |
| `car_battery_entity`, `car_limit_entity` | Car battery in % and the charge limit (a `number` in %). |
| `confirm` | Ask before an action (see the Mode card doc). |
| `presets_layout` | Layout of the preset buttons (default inline). |
| `layout` | `compact` (header with power and the current slider) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Car battery and limit usually come from the car integration; the same entities work on the Car card.
- Use `compact` for a quick Start / Stop and current on a dashboard with many cards.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
