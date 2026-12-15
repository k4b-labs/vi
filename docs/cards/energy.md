# Energy card (`custom:vi-energy-card`)

*[Česky](cs/energy.md) · [All cards](../../README.md#cards)*

The flow of energy in the house: photovoltaics (also by string), inverter, grid, battery, house and appliances (car, pool, heat pump...). It is built on the Heating card: the same tiles, layouts, status labels, buttons and editor. Energy flows only where there is power; the direction follows the sign (grid import / export, battery charging / discharging, `invert: true` reverses it). Flows have colors by group (panels, grid, battery, consumption - `energy_colors`). Two diagrams: **Simplified** (the tiles lay themselves out and connect by themselves, the routes can be edited) and **Custom** (an image of the house with flows and markers drawn with a finger; without your own image the card uses a built-in house photo with the flows already placed). In the editor, ✎ **Edit diagram** opens full-screen editing: moving tiles, ⚙ settings for a flow and a tile, Connect to node, junction points on branches (drag, hold = Disconnect), zooming with two fingers or the wheel, ↶ ↷. Below the diagram, optionally a power graph (`energy_graph`). Other layouts: Rows, Simplified (summary or tiles) and Minimalist (a pill or a circle). The **Now / Today** switch in the header shows the energy since midnight instead of the power (kWh: from the `energy:` entity of a part, otherwise computed from the power history; `energy_today: { toggle: false, default: today }`). The **Self-sufficiency** label (`status: [{ kind: autarky }]`) is computed by the card itself, without a template. The battery has an icon with five segments of 20 % each (red at the bottom, green at the top) and a value colored by charge level (`temp_color`).

![Energy card](../snimky/energie-640.png)

The full sample is in [docs/priklady/vi-energy-card.yaml](../priklady/vi-energy-card.yaml). In short:

```yaml
type: custom:vi-energy-card
parts:
  - { id: pv, type: pv, value: { entity: sensor.pv_power } }
  - { id: grid, type: grid, value: { entity: sensor.grid_power }, power: { entity: sensor.grid_power, invert: true } }
  - { id: bat, type: battery, value: { entity: sensor.battery_soc }, power: { entity: sensor.battery_power } }
  - { id: home, type: home, value: { entity: sensor.house_power } }
  - { id: ev, type: load, name: Car, icon: "vi:ev-charger", value: { entity: sensor.wallbox_power } }
energy_graph: { show: true, period: today }
view: schema        # schema / list / compact / minimal
```

Without any configuration, the card finds the usual power entities by itself (PV, grid, battery, house).

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
