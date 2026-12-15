<a id="english"></a>

# Appliance

**Card type:** `custom:vi-appliance-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Washer, dryer, dishwasher and similar: program state, program, time left and finish time, progress bar and door. A chip tells you when the cycle is Done, has an error or the door is open. A plain appliance on a smart plug is recognised by its power draw.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Appliance card, 280 px](../snimky/spotrebic-280.png) | ![Appliance card, 380 px](../snimky/spotrebic-380.png) | ![Appliance card, 640 px](../snimky/spotrebic-640.png) |

## Example

```yaml
type: custom:vi-appliance-card
entity: switch.pracka_zasuvka
kind: washer
power_entity: sensor.pracka_zasuvka_power
power_threshold: 10
```

For smart appliances (Home Connect, SmartThings, LG ThinQ, Miele …) the program sensor alone is enough. More examples: [`../priklady/vi-appliance-card.yaml`](../priklady/vi-appliance-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Program state sensor, or a switch for an appliance on a smart plug. |
| `kind` | `washer`, `dryer`, `dishwasher` or `other` (icon and texts); by default guessed from the entity name. |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find the other sensors and buttons of the same device (default `true`). |
| `status_entity`, `program_entity` | Hand-picked state and program sensors. |
| `remaining_entity` | Time left (minutes, `H:MM:SS`) or finish time (timestamp). |
| `progress_entity` | Progress in %. |
| `door_entity` | Door binary sensor (on = open). |
| `power_entity`, `power_threshold` | Power sensor and the draw in W above which the appliance counts as running (default 5). |
| `device_buttons` | Device buttons (start, pause, stop) as presets (default `true`). |
| `presets_layout` | Layout of the preset buttons (default inline). |
| `elements` | Show or hide parts, e.g. `progress: false`. |
| `layout` | `compact` or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Give it the program-state sensor and the card finds time left, progress, door and buttons of the same device.
- An appliance without any smart features: put it on a metering plug and set `power_entity` and `power_threshold`.
- Set `kind` when the entity name does not reveal the appliance type.

---

<a id="cesky"></a>

# Karta Spotřebič

**Typ karty:** `custom:vi-appliance-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Pračka, sušička, myčka a podobně: stav programu, program, zbývající čas a hotovo v, proužek průběhu a dveře. Štítek upozorní na Hotovo, chybu nebo otevřené dveře. Obyčejný spotřebič v chytré zásuvce se pozná podle příkonu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Spotřebič, 280 px](../snimky/spotrebic-280.png) | ![Karta Spotřebič, 380 px](../snimky/spotrebic-380.png) | ![Karta Spotřebič, 640 px](../snimky/spotrebic-640.png) |

## Příklad

```yaml
type: custom:vi-appliance-card
entity: switch.pracka_zasuvka
kind: washer
power_entity: sensor.pracka_zasuvka_power
power_threshold: 10
```

U chytrých spotřebičů (Home Connect, SmartThings, LG ThinQ, Miele …) stačí čidlo stavu programu. Další příklady: [`../../priklady/vi-appliance-card.yaml`](../priklady/vi-appliance-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Čidlo stavu programu, nebo spínač spotřebiče v chytré zásuvce. |
| `kind` | `washer`, `dryer`, `dishwasher` nebo `other` (ikona a texty); bez volby podle názvu entity. |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít další čidla a tlačítka téhož zařízení (výchozí `true`). |
| `status_entity`, `program_entity` | Ručně zvolené čidlo stavu a programu. |
| `remaining_entity` | Zbývající čas (minuty, `H:MM:SS`) nebo čas konce (timestamp). |
| `progress_entity` | Průběh v %. |
| `door_entity` | Binární čidlo dveří (zapnuto = otevřeno). |
| `power_entity`, `power_threshold` | Čidlo příkonu a příkon ve W, nad kterým spotřebič běží (výchozí 5). |
| `device_buttons` | Tlačítka zařízení (start, pauza, stop) jako předvolby (výchozí `true`). |
| `presets_layout` | Rozložení tlačítek předvoleb (výchozí v řádku). |
| `elements` | Zobrazení částí, např. `progress: false`. |
| `layout` | `compact` nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Zadej čidlo stavu programu; zbývající čas, průběh, dveře i tlačítka téhož zařízení karta najde sama.
- Spotřebič bez chytrých funkcí dej do zásuvky s měřením a nastav `power_entity` a `power_threshold`.
- `kind` nastav, když název entity druh spotřebiče neprozradí.
