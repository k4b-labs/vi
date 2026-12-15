# Karta Místnost (`custom:vi-room-card`)

*[English](../room.md) · [Všechny karty](../../../README.cs.md#karty)*

Oblast jako dlaždice: teplota a vlhkost, hodnoty, přítomnost, otevřená okna a dveře, co hraje a rychlé přepínače světel. Entity oblasti se najdou samy.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Místnost, 280 px](../../snimky/mistnost-280.png) | ![Karta Místnost, 380 px](../../snimky/mistnost-380.png) | ![Karta Místnost, 640 px](../../snimky/mistnost-640.png) |

## Příklad

```yaml
type: custom:vi-room-card
area: Kuchyně
controls: [light.kuchyn_linka, switch.kavovar]
exclude: [noční]
tap_action:
  action: navigate
  navigation_path: /dashboard-dum/kuchyne
```

Stačí i samotná oblast: `area: obyvak`. Další příklady: [`../../priklady/vi-room-card.yaml`](../../priklady/vi-room-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `area` | Oblast Home Assistantu (id nebo název). |
| `entity` | Volitelná hlavní entita dlaždice. |
| `name`, `icon` | Vlastní název a ikona. |
| `temperature_entity`, `humidity_entity` | Ručně zvolená čidla místo automatických. |
| `controls` | Přepínače na kartě (výchozí světla a spínače oblasti, nejvýš 6). |
| `exclude` | Entity nebo části id, které se nehledají. |
| `chips` | Štítky zapnuto / vypnuto: `presence`, `windows`, `doors`, `lights`, `media` (výchozí všechny). |
| `layout` | `compact` (záhlaví a štítky) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)). Klepnutí na dlaždici nastavuje `tap_action`, např. přechod na stránku místnosti.

## Tipy

- Dej entity v Home Assistantu do správné oblasti a karta si vystačí s `area`.
- `exclude` odstraní nechtěná světla nebo čidla (třeba noční světlo).
- `layout: compact` se hodí do mřížky místností.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
