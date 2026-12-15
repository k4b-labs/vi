# Karta Domácí baterie (`custom:vi-storage-card`)

*[English](../storage.md) · [Všechny karty](../../../README.cs.md#karty)*

Domácí úložiště a BMS u fotovoltaiky: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, denní statistiky, graf, články s vyvažováním, režimy střídače, nabití ze sítě, vybíjení a cílové SoC.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Domácí baterie, 280 px](../../snimky/domaci-baterie-280.png) | ![Karta Domácí baterie, 380 px](../../snimky/domaci-baterie-380.png) | ![Karta Domácí baterie, 640 px](../../snimky/domaci-baterie-640.png) |

## Příklad

```yaml
type: custom:vi-storage-card
entity: sensor.battery_state_of_charge
invert_power: true
capacity: 10.2
graph_source: power
```

Stačí čidlo stavu nabití; výkon, energie dnes, teplota, zdraví, cykly, články, vyvažování, režim střídače, cílové SoC a rezerva téhož zařízení se najdou samy. Další příklady (ručně zvolené ovládání a články, skript jako předvolba): [`../../priklady/vi-storage-card.yaml`](../../priklady/vi-storage-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Začni jen čidlem stavu nabití a entity doplň ručně tam, kde je automatické hledání nenašlo.
- Když se nabíjení zobrazuje jako vybíjení, zapni `invert_power`.
- Vyplň `capacity`, ať karta odhadne zbývající čas.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
