# Karta Baterie (`custom:vi-battery-card`)

*[English](../battery.md) · [Všechny karty](../../../README.cs.md#karty)*

Přehled baterií zařízení (čidla, ovladače, telefony …): najdou se samy, nejslabší jsou nahoře, barva podle úrovně. Umí i jen slabé baterie. Domácí úložiště u fotovoltaiky má kartu Domácí baterie.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Baterie, 280 px](../../snimky/baterie-280.png) | ![Karta Baterie, 380 px](../../snimky/baterie-380.png) | ![Karta Baterie, 640 px](../../snimky/baterie-640.png) |

## Příklad

```yaml
type: custom:vi-battery-card
name: Vyměnit baterie
low: 30
only_low: true
exclude: [telefon, phone, sensor.auto_baterie]
```

Bez voleb vypíše všechny baterie; ty pod 20 % jsou nahoře a červené. Další příklady (čipy s nejslabšími pěti): [`../../priklady/vi-battery-card.yaml`](../../priklady/vi-battery-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít baterie samy (výchozí `true`); `false` ukáže jen `entities`. |
| `entities` | Vlastní seznam baterií (id entit nebo `{ entity, name }`), přidá se k nalezeným. |
| `exclude` | Výjimky: id entit nebo části názvu (např. `telefon`). |
| `low` | Práh slabé baterie v % (výchozí 20). |
| `only_low` | Jen slabé baterie (výchozí `false`). |
| `sort` | `level` (od nejslabší, výchozí) nebo `name`. |
| `max_rows` | Nejvýš tolik řádků (výchozí bez omezení). |
| `elements` | Zobrazení částí řádků. |
| `layout` | `chips` (čipy), `compact` nebo `minimal`. |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Stačí karta bez nastavení; přes `exclude` vynech zařízení, která tě nezajímají.
- `only_low: true` na hlavní nástěnce ukáže jen to, co chce pozornost.
- `layout: chips` s `max_rows: 5` je úzký pás „nejslabší baterie“.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
