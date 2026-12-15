<a id="english"></a>

# EV charger

**Card type:** `custom:vi-charger-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Wallbox for an electric car: state (charging, waiting, error), power and energy of the session, Start / Stop, charging current, charging modes and, optionally, the car battery with its charge limit.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

<a id="cesky"></a>

# Karta Nabíječka

**Typ karty:** `custom:vi-charger-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Wallbox pro elektromobil: stav (nabíjí, čeká, chyba), výkon a energie relace, Start / Stop, proud nabíjení, režimy a volitelně baterie auta s limitem nabití.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Nabíječka, 280 px](../snimky/nabijecka-280.png) | ![Karta Nabíječka, 380 px](../snimky/nabijecka-380.png) | ![Karta Nabíječka, 640 px](../snimky/nabijecka-640.png) |

## Příklad

```yaml
type: custom:vi-charger-card
entity: switch.wallbox_charging
name: Garáž
car_battery_entity: sensor.auto_baterie
car_limit_entity: number.auto_limit_nabiti
```

Výkon, energie relace, proud a režim téhož zařízení se najdou samy. Další příklady: [`../../priklady/vi-charger-card.yaml`](../priklady/vi-charger-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Spínač nabíjení, nebo čidlo stavu nabíječky. |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít další entity téhož zařízení (výchozí `true`). |
| `switch_entity` | Spínač nabíjení (Start / Stop), když hlavní entita není spínač. |
| `status_entity` | Čidlo stavu nabíječky. |
| `power_entity`, `energy_entity` | Výkon nabíjení a energie nabitá v této relaci. |
| `current_entity` | Proud nabíjení (`number` v A) pro posuvník. |
| `mode_entity` | Režim nabíjení (`select`). |
| `car_battery_entity`, `car_limit_entity` | Baterie auta v % a limit nabití (`number` v %). |
| `confirm` | Potvrzení akce (viz karta Režim). |
| `presets_layout` | Rozložení tlačítek předvoleb (výchozí v řádku). |
| `layout` | `compact` (záhlaví s výkonem a posuvník proudu) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Baterie auta a limit obvykle dodá integrace auta; stejné entity funguje i karta Auto.
- `compact` se hodí pro rychlý Start / Stop a proud na nástěnce s mnoha kartami.
