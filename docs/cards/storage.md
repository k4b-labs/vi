<a id="english"></a>

# Home battery

**Card type:** `custom:vi-storage-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Home storage and BMS for a solar installation: state of charge with target and reserve, charging or discharging, time estimate, daily statistics, graph, battery cells with balancing, inverter modes, charging from the grid, discharging and target SoC.

<p align="center"><img src="../snimky/navod-storage-en.png" width="380" alt="Home battery"></p>

<p align="center">
  <img src="../snimky/navod-storage-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **State of charge** with marks for the target and the reserve, and an estimate of when it is full or empty.
- **Control:** inverter mode, charging from the grid, discharging, target SoC and reserve.
- **Cells:** voltages as bars, the difference in mV, balancing and a warning.
- **Daily statistics,** temperature, health and cycles, plus a graph.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and charge bar.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Battery state of charge (%), Find the device's entities, Power, Invert power sign, Capacity (kWh or entity), Inverter mode, Charge to, Reserve, Grid charge, Discharge, Cell voltage sensors, Warn from difference (mV).
- **Layout:** Graph, Graph shows, Cells, Slider.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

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

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Start with the state-of-charge sensor only and add entities by hand where the automatic search misses something.
- If charging shows as discharging, turn on `invert_power`.
- Fill in `capacity` to get an estimate of the remaining time.

## Questions and answers

**What is the difference from the Batteries card?**<br>
This card is for one home battery with an inverter. The Batteries card lists batteries in sensors, remotes and phones.

**There is no time estimate.**<br>
Fill in `capacity` in kWh; without it the time cannot be computed.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Domácí baterie

**Typ karty:** `custom:vi-storage-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Domácí úložiště a BMS u fotovoltaiky: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, denní statistiky, graf, články s vyvažováním, režimy střídače, nabití ze sítě, vybíjení a cílové SoC.

<p align="center"><img src="../snimky/navod-storage-cs.png" width="380" alt="Karta Domácí baterie"></p>

<p align="center">
  <img src="../snimky/navod-storage-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Úroveň nabití** se značkami cíle a rezervy a odhad, kdy bude plno nebo prázdno.
- **Ovládání:** režim střídače, nabíjení ze sítě, vybíjení, cílové nabití a rezerva.
- **Články:** napětí jako sloupky, rozdíl v mV, balancování a varování.
- **Denní statistika,** teplota, zdraví a cykly, k tomu graf.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a proužek nabití.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Stav nabití baterie (%), Najít entity zařízení, Výkon, Otočit znaménko výkonu, Kapacita (kWh nebo entita), Režim střídače, Nabít do, Rezerva, Nabít ze sítě, Vybíjet, Čidla napětí článků, Varovat od rozdílu (mV).
- **Rozložení:** Graf, Graf ukazuje, Články, Posuvník.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-storage-card
entity: sensor.battery_state_of_charge
invert_power: true
capacity: 10.2
graph_source: power
```

Stačí čidlo stavu nabití; výkon, energie dnes, teplota, zdraví, cykly, články, vyvažování, režim střídače, cílové SoC a rezerva téhož zařízení se najdou samy. Další příklady (ručně zvolené ovládání a články, skript jako předvolba): [`../priklady/vi-storage-card.yaml`](../priklady/vi-storage-card.yaml).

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

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Začni jen čidlem stavu nabití a entity doplň ručně tam, kde je automatické hledání nenašlo.
- Když se nabíjení zobrazuje jako vybíjení, zapni `invert_power`.
- Vyplň `capacity`, ať karta odhadne zbývající čas.

## Časté otázky

**Čím se liší od karty Baterie?**<br>
Tahle je pro jedno domácí úložiště se střídačem. Karta Baterie vypisuje baterie v čidlech, ovladačích a telefonech.

**Chybí odhad času.**<br>
Vyplň `capacity` v kWh; bez ní se čas nedá spočítat.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
