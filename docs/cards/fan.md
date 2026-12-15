<a id="english"></a>

# Fan

**Card type:** `custom:vi-fan-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Fan, air purifier or humidifier in one card: speed (dial or slider), presets, oscillation and direction, target humidity, and the air quality, humidity, temperature, filter and water tank sensors of the same device. The icon spins faster with higher speed, and chips such as "Refill water" or "Replace filter" appear when needed.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Fan card, 280 px](../snimky/ventilator-280.png) | ![Fan card, 380 px](../snimky/ventilator-380.png) | ![Fan card, 640 px](../snimky/ventilator-640.png) |

## Example

```yaml
type: custom:vi-fan-card
entity: fan.obyvak
```

Presets, oscillation and direction show up when the fan supports them; the sensors of the same device are found automatically. More examples (purifier with hand-picked sensors, humidifier, compact form): [`../priklady/vi-fan-card.yaml`](../priklady/vi-fan-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | A `fan` or `humidifier` entity. |
| `name`, `icon`, `icon_off` | Own title and icons (the off icon is used when the device is off). |
| `auto_find` | Find the sensors of the same device automatically (default `true`). |
| `humidity_entity`, `temperature_entity`, `pm25_entity` | Hand-picked sensors shown as values (humidity and PM2.5 also get a scale of the ideal zone). |
| `filter_entity`, `filter_days`, `filter_reset` | Filter sensor (remaining %, time, or a binary "replace" sensor), filter life in days for time sensors (default 180), and a button entity that resets the filter. |
| `water_entity` | Water tank: binary sensor "empty" or a level in %. |
| `oscillate`, `direction` | Show the Oscillation and Direction items (default on when the fan supports them). |
| `spin_speed` | The icon spins faster with higher speed (default `true`). |
| `scales` | Ideal-zone scales under the values (default `true`). |
| `consumables`, `consumables_show`, `consumables_low` | Consumable parts list: own list, which to show (`low` / `all` / `hidden`) and the wear threshold in % (default 10). |
| `layout` | `compact` (one row with the dial replaced by a slider) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `values`, `elements`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Pick just the fan entity first; sensors, presets and filter are usually found on their own.
- A humidifier gets a dial for the target humidity and its modes; a "Refill water" chip appears when the tank is empty.
- Use `layout: compact` in a grid, `minimal` for a small tile.

---

<a id="cesky"></a>

# Karta Ventilátor

**Typ karty:** `custom:vi-fan-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Ventilátor, čistička vzduchu nebo zvlhčovač v jedné kartě: rychlost (ovladač nebo posuvník), předvolby, kmitání a směr, cílová vlhkost a čidla téhož zařízení (kvalita vzduchu, vlhkost, teplota, filtr, nádržka na vodu). Ikona se točí rychleji s vyššími otáčkami; podle potřeby naskočí štítek „Doplnit vodu“ nebo „Vyměnit filtr“.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Ventilátor, 280 px](../snimky/ventilator-280.png) | ![Karta Ventilátor, 380 px](../snimky/ventilator-380.png) | ![Karta Ventilátor, 640 px](../snimky/ventilator-640.png) |

## Příklad

```yaml
type: custom:vi-fan-card
entity: fan.obyvak
```

Předvolby, kmitání a směr se ukážou, když je ventilátor umí; čidla téhož zařízení se najdou sama. Další příklady (čistička s ručně zvolenými čidly, zvlhčovač, zjednodušená podoba): [`../../priklady/vi-fan-card.yaml`](../priklady/vi-fan-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Entita `fan` nebo `humidifier`. |
| `name`, `icon`, `icon_off` | Vlastní název a ikony (ikona při vypnutí). |
| `auto_find` | Najít čidla téhož zařízení (výchozí `true`). |
| `humidity_entity`, `temperature_entity`, `pm25_entity` | Ručně zvolená čidla (vlhkost a PM2.5 mají i stupnici ideální zóny). |
| `filter_entity`, `filter_days`, `filter_reset` | Čidlo filtru (zbývá %, čas nebo binární „vyměnit“), životnost ve dnech u časových čidel (výchozí 180) a tlačítko na vynulování filtru. |
| `water_entity` | Nádržka: binární čidlo „prázdná“ nebo hladina v %. |
| `oscillate`, `direction` | Položky Kmitání a Směr (výchozí zapnuto, když je ventilátor umí). |
| `spin_speed` | Točení ikony podle rychlosti (výchozí `true`). |
| `scales` | Stupnice ideální zóny pod hodnotami (výchozí `true`). |
| `consumables`, `consumables_show`, `consumables_low` | Spotřební díly: vlastní seznam, co ukázat (`low` / `all` / `hidden`) a práh opotřebení v % (výchozí 10). |
| `layout` | `compact` (jeden řádek, posuvník místo ovladače) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `values`, `elements`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Stačí zadat entitu ventilátoru; čidla, předvolby i filtr se většinou najdou sama.
- Zvlhčovač dostane ovladač cílové vlhkosti a režimy; při prázdné nádržce naskočí štítek Doplnit vodu.
- V mřížce použij `layout: compact`, pro malou dlaždici `minimal`.
