<a id="english"></a>

# Home battery

**Card type:** `custom:vi-storage-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Home storage and BMS for a solar installation: state of charge with target and reserve, charging or discharging, time estimate, daily statistics, graph, battery cells with balancing, inverter modes, charging from the grid, discharging and target SoC.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Home battery card, 280 px](../snimky/domaci-baterie-280.png) | ![Home battery card, 380 px](../snimky/domaci-baterie-380.png) | ![Home battery card, 640 px](../snimky/domaci-baterie-640.png) |

## Example

```yaml
type: custom:vi-storage-card
entity: sensor.battery_state_of_charge
invert_power: true
capacity: 10.2
graph_source: power
```

The state-of-charge sensor is enough; power, daily energy, temperature, health, cycles, cells, balancing, inverter mode, target SoC and reserve of the same device are found automatically. More examples (hand-picked controls and cells, a script as a preset): [`../priklady/vi-storage-card.yaml`](../priklady/vi-storage-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | State of charge sensor (%). |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find the other entities of the same device (default `true`). |
| `power_entity`, `invert_power` | Battery power (positive = charging); `invert_power` for integrations that report charging as negative. |
| `charge_today_entity`, `discharge_today_entity` | Energy charged and discharged today. |
| `temperature_entity`, `soh_entity`, `cycles_entity` | Temperature, state of health and cycle count. |
| `mode_entity` | Inverter mode (a `select`: charge from grid, discharge, self-consumption, backup …). |
| `target_entity`, `reserve_entity` | Target SoC (slider and marker) and reserve (minimum SoC). |
| `force_charge_entity`, `discharge_entity` | Switch or button for "charge from grid" and "discharge" when the inverter has no mode. |
| `balancing_entity` | Binary sensor of cell balancing. |
| `cells`, `cell_warn` | List of cell voltage sensors (otherwise found automatically) and the difference in mV that triggers a warning (default 50). |
| `capacity` | Capacity in kWh (a number or an entity) for the time estimate. |
| `graph_source` | Mini graph of `soc` (default) or `power`. |
| `presets` | Own presets, e.g. a script for a service without an entity. |
| `elements` | Show or hide parts, e.g. `cells: false`. |
| `layout` | `compact` (header and charge bar) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Start with the state-of-charge sensor only and add entities by hand where the automatic search misses something.
- If charging shows as discharging, turn on `invert_power`.
- Fill in `capacity` to get an estimate of the remaining time.

---

<a id="cesky"></a>

# Karta Domácí baterie

**Typ karty:** `custom:vi-storage-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Domácí úložiště a BMS u fotovoltaiky: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, denní statistiky, graf, články s vyvažováním, režimy střídače, nabití ze sítě, vybíjení a cílové SoC.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Domácí baterie, 280 px](../snimky/domaci-baterie-280.png) | ![Karta Domácí baterie, 380 px](../snimky/domaci-baterie-380.png) | ![Karta Domácí baterie, 640 px](../snimky/domaci-baterie-640.png) |

## Příklad

```yaml
type: custom:vi-storage-card
entity: sensor.battery_state_of_charge
invert_power: true
capacity: 10.2
graph_source: power
```

Stačí čidlo stavu nabití; výkon, energie dnes, teplota, zdraví, cykly, články, vyvažování, režim střídače, cílové SoC a rezerva téhož zařízení se najdou samy. Další příklady (ručně zvolené ovládání a články, skript jako předvolba): [`../../priklady/vi-storage-card.yaml`](../priklady/vi-storage-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Čidlo stavu nabití (%). |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít další entity téhož zařízení (výchozí `true`). |
| `power_entity`, `invert_power` | Výkon baterie (kladný = nabíjí); `invert_power` pro integrace, které nabíjení hlásí záporně. |
| `charge_today_entity`, `discharge_today_entity` | Energie nabitá a vybitá dnes. |
| `temperature_entity`, `soh_entity`, `cycles_entity` | Teplota, zdraví a počet cyklů. |
| `mode_entity` | Režim střídače (`select`: nabít ze sítě, vybíjet, vlastní spotřeba, záloha …). |
| `target_entity`, `reserve_entity` | Cílové SoC (posuvník a značka) a rezerva (minimální SoC). |
| `force_charge_entity`, `discharge_entity` | Spínač nebo tlačítko „nabít ze sítě“ a „vybíjet“, když střídač nemá režim. |
| `balancing_entity` | Binární čidlo vyvažování článků. |
| `cells`, `cell_warn` | Seznam čidel napětí článků (jinak se najdou samy) a rozdíl v mV, od kterého se varuje (výchozí 50). |
| `capacity` | Kapacita v kWh (číslo nebo entita) pro odhad času. |
| `graph_source` | Mini graf `soc` (výchozí) nebo `power`. |
| `presets` | Vlastní předvolby, např. skript pro službu bez entity. |
| `elements` | Zobrazení částí, např. `cells: false`. |
| `layout` | `compact` (záhlaví a proužek nabití) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Začni jen čidlem stavu nabití a entity doplň ručně tam, kde je automatické hledání nenašlo.
- Když se nabíjení zobrazuje jako vybíjení, zapni `invert_power`.
- Vyplň `capacity`, ať karta odhadne zbývající čas.
