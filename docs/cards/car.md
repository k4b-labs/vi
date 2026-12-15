# Car card (`custom:vi-car-card`)

*[Česky](cs/car.md) · [All cards](../../README.md#cards)*

An electric car, a hybrid or a combustion car. Just pick one car entity (ideally the lock or the location) and the card finds the rest on the same device; each one can be overridden in the editor.

- the default Vi car image (with a cable while charging; it can be replaced with your own from the `www` folder or from an entity), and with doors open a top-down view with blinking parts,
- range, a battery / fuel bar with a limit marker,
- charging: power, time to full, a limit slider (by default only with the cable plugged in),
- Lock / Unlock (confirmation, code), switches for Climate, Charging, Flash lights, Honk,
- open doors and windows, low tire pressure, labels for low battery, fuel and service,
- layouts: normal, **Overview** (only the image, range and bars), **Statistics**, simplified and minimalist.

Everything else is optional: a top-down view, a wide bar, effects and a different image by state, elements and drawing on the image, tiles and custom buttons, a map, a panel and charging modes, a departure schedule, limit and climate presets, tabs and statistics (consumption, refueling, refueling log, charging, battery, trips). The graphs need sensors with HA long-term statistics; the refueling log is stored by the Vi integration (restart HA after updating).

```yaml
type: custom:vi-car-card
entity: lock.my_car
car_image: /local/car.png
confirm:
  turn_on: true
```

More samples: [docs/priklady/vi-car-card.yaml](../priklady/vi-car-card.yaml). Screenshots: `docs/snimky/auto-*.png`.

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
