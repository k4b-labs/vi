# Karta Nabíječka (`custom:vi-charger-card`)

*[English](../charger.md) · [Všechny karty](../../../README.cs.md#karty)*

Wallbox pro elektromobil: stav (nabíjí, čeká, chyba), výkon a energie relace, Start / Stop, proud nabíjení, režimy a volitelně baterie auta s limitem nabití.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Nabíječka, 280 px](../../snimky/nabijecka-280.png) | ![Karta Nabíječka, 380 px](../../snimky/nabijecka-380.png) | ![Karta Nabíječka, 640 px](../../snimky/nabijecka-640.png) |

## Příklad

```yaml
type: custom:vi-charger-card
entity: switch.wallbox_charging
name: Garáž
car_battery_entity: sensor.auto_baterie
car_limit_entity: number.auto_limit_nabiti
```

Výkon, energie relace, proud a režim téhož zařízení se najdou samy. Další příklady: [`../../priklady/vi-charger-card.yaml`](../../priklady/vi-charger-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Baterie auta a limit obvykle dodá integrace auta; stejné entity funguje i karta Auto.
- `compact` se hodí pro rychlý Start / Stop a proud na nástěnce s mnoha kartami.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
