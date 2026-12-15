# Notifications (`custom:vi-notify-card`)

*[Česky](cs/notify.md) · [All cards](../../README.md#cards)*

Everything that wants your attention in one place: Home Assistant notifications (with a dismiss button), repairs, available updates and your own alerts built from entities. Repairs and updates are shown to administrators only.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Notifications card, 280 px](../snimky/upozorneni-280.png) | ![Notifications card, 380 px](../snimky/upozorneni-380.png) | ![Notifications card, 640 px](../snimky/upozorneni-640.png) |

## Example

```yaml
type: custom:vi-notify-card
hide_empty: true
show:
  updates: false
alerts:
  - entity: binary_sensor.okno_loznice
    message: Window is open
  - entity: sensor.co2_pracovna
    above: 1200
    name: Air out the office
    icon: mdi:molecule-co2
```

Without options the card shows notifications, repairs and updates. More examples: [`../priklady/vi-notify-card.yaml`](../priklady/vi-notify-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `name`, `icon` | Own title and icon. |
| `show` | Sources on or off: `notifications`, `repairs`, `updates`, `alerts` (default all). |
| `alerts` | Own alerts: `entity`, active at `state` (default `on`) or `above` / `below` a value; optional `name`, `message`, `icon`. |
| `max_rows` | Maximum rows, the rest becomes "+N more" (default 6). |
| `hide_empty` | Hide the card when there is nothing (default `false`: shows "Nothing new"; always visible in the editor). |
| `dismiss_all` | Dismiss all button with two or more notifications (default `true`). |
| `layout` | `compact` (count and the first title) or `minimal`. |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Tapping a repair opens the repairs page; tapping an alert opens the entity.
- `hide_empty: true` keeps a dashboard clean: the card appears only when something happens.
- Own alerts are the easiest way to show "window open" or "CO2 too high" without automations.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
