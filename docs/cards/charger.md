<a id="english"></a>

# EV charger

**Card type:** `custom:vi-charger-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Wallbox for an electric car: state (charging, waiting, error), power and energy of the session, Start / Stop, charging current, charging modes and, optionally, the car battery with its charge limit.

<p align="center"><img src="../snimky/navod-charger-en.png" width="380" alt="EV charger"></p>

<p align="center">
  <img src="../snimky/navod-charger-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-charger-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-charger-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Start / Stop** and the state: charging, waiting, error.
- **Charging current** on a slider and **charging modes** of the wallbox.
- **Power and energy** of the session.
- **Car battery** with its charge limit, when you add the entities of the car.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header with power and the current slider.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Charger, Find the device's entities, Charging switch (start / stop), Power, Charged, Current, Charging mode, Car battery (%), Charge limit (%).
- **Content → Card elements:** Slider.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-charger-card
entity: switch.wallbox_charging
name: Garage
car_battery_entity: sensor.car_battery
car_limit_entity: number.car_charge_limit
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
| `confirm` | Ask before an action (see [Common to all cards](common.md)). |
| `presets_layout` | Layout of the preset buttons (default inline). |
| `layout` | `compact` (header with power and the current slider) or `minimal` (small tile). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Car battery and limit usually come from the car integration; the same entities work on the Car card.
- Use `compact` for a quick Start / Stop and current on a dashboard with many cards.

## Questions and answers

**Can it charge only from solar surplus?**<br>
If the charger or your integration (for example evcc) has such a mode, it appears among the modes. The card does not regulate by itself.

**Start / Stop is missing.**<br>
Pick the charging switch in `switch_entity`; the main entity is probably only a state sensor.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Nabíječka

**Typ karty:** `custom:vi-charger-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Wallbox pro elektromobil: stav (nabíjí, čeká, chyba), výkon a energie relace, Start / Stop, proud nabíjení, režimy a volitelně baterie auta s limitem nabití.

<p align="center"><img src="../snimky/navod-charger-cs.png" width="380" alt="Karta Nabíječka"></p>

<p align="center">
  <img src="../snimky/navod-charger-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-charger-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-charger-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Start / Stop** a stav: nabíjí, čeká, chyba.
- **Nabíjecí proud** posuvníkem a **režimy** nabíječky.
- **Výkon a energie** aktuálního nabíjení.
- **Baterie auta** s limitem nabití, když doplníš entity auta.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví s výkonem a posuvník proudu.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Nabíječka, Najít entity zařízení, Spínač nabíjení (start / stop), Výkon, Nabito, Proud, Režim nabíjení, Baterie auta (%), Limit nabití (%).
- **Obsah → Prvky karty:** Posuvník.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-charger-card
entity: switch.wallbox_charging
name: Garáž
car_battery_entity: sensor.auto_baterie
car_limit_entity: number.auto_limit_nabiti
```

Výkon, energie relace, proud a režim téhož zařízení se najdou samy. Další příklady: [`../priklady/vi-charger-card.yaml`](../priklady/vi-charger-card.yaml).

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

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Baterie auta a limit obvykle dodá integrace auta; stejné entity funguje i karta Auto.
- `compact` se hodí pro rychlý Start / Stop a proud na nástěnce s mnoha kartami.

## Časté otázky

**Umí nabíjet jen z přebytků?**<br>
Když takový režim má nabíječka nebo tvoje integrace (třeba evcc), objeví se mezi režimy. Karta sama nereguluje.

**Chybí Start / Stop.**<br>
Vyber vypínač nabíjení v `switch_entity`; hlavní entita je nejspíš jen čidlo stavu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
