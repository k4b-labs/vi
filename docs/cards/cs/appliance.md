# Karta Spotřebič (`custom:vi-appliance-card`)

*[English](../appliance.md) · [Všechny karty](../../../README.cs.md#karty)*

Pračka, sušička, myčka a podobně: stav programu, program, zbývající čas a hotovo v, proužek průběhu a dveře. Štítek upozorní na Hotovo, chybu nebo otevřené dveře. Obyčejný spotřebič v chytré zásuvce se pozná podle příkonu.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Spotřebič, 280 px](../../snimky/spotrebic-280.png) | ![Karta Spotřebič, 380 px](../../snimky/spotrebic-380.png) | ![Karta Spotřebič, 640 px](../../snimky/spotrebic-640.png) |

## Příklad

```yaml
type: custom:vi-appliance-card
entity: switch.pracka_zasuvka
kind: washer
power_entity: sensor.pracka_zasuvka_power
power_threshold: 10
```

U chytrých spotřebičů (Home Connect, SmartThings, LG ThinQ, Miele …) stačí čidlo stavu programu. Další příklady: [`../../priklady/vi-appliance-card.yaml`](../../priklady/vi-appliance-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Zadej čidlo stavu programu; zbývající čas, průběh, dveře i tlačítka téhož zařízení karta najde sama.
- Spotřebič bez chytrých funkcí dej do zásuvky s měřením a nastav `power_entity` a `power_threshold`.
- `kind` nastav, když název entity druh spotřebiče neprozradí.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
