# Karta Ventilátor (`custom:vi-fan-card`)

*[English](../fan.md) · [Všechny karty](../../../README.cs.md#karty)*

Ventilátor, čistička vzduchu nebo zvlhčovač v jedné kartě: rychlost (ovladač nebo posuvník), předvolby, kmitání a směr, cílová vlhkost a čidla téhož zařízení (kvalita vzduchu, vlhkost, teplota, filtr, nádržka na vodu). Ikona se točí rychleji s vyššími otáčkami; podle potřeby naskočí štítek „Doplnit vodu“ nebo „Vyměnit filtr“.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Ventilátor, 280 px](../../snimky/ventilator-280.png) | ![Karta Ventilátor, 380 px](../../snimky/ventilator-380.png) | ![Karta Ventilátor, 640 px](../../snimky/ventilator-640.png) |

## Příklad

```yaml
type: custom:vi-fan-card
entity: fan.obyvak
```

Předvolby, kmitání a směr se ukážou, když je ventilátor umí; čidla téhož zařízení se najdou sama. Další příklady (čistička s ručně zvolenými čidly, zvlhčovač, zjednodušená podoba): [`../../priklady/vi-fan-card.yaml`](../../priklady/vi-fan-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `values`, `elements`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Stačí zadat entitu ventilátoru; čidla, předvolby i filtr se většinou najdou sama.
- Zvlhčovač dostane ovladač cílové vlhkosti a režimy; při prázdné nádržce naskočí štítek Doplnit vodu.
- V mřížce použij `layout: compact`, pro malou dlaždici `minimal`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
