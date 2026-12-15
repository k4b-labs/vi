# Karta Zavlažování (`custom:vi-irrigation-card`)

*[English](../irrigation.md) · [Všechny karty](../../../README.cs.md#karty)*

Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Zavlažování, 280 px](../../snimky/zavlazovani-280.png) | ![Karta Zavlažování, 380 px](../../snimky/zavlazovani-380.png) | ![Karta Zavlažování, 640 px](../../snimky/zavlazovani-640.png) |

## Příklad

```yaml
type: custom:vi-irrigation-card
name: Zahrada
zones:
  - entity: valve.travnik
    moisture_entity: sensor.travnik_vlhkost
  - valve.zahon
duration_entity: number.zavlazovani_delka
rain_delay_entity: switch.zavlazovani_pauza
```

Stačí entita ovladače nebo zóny; zóny, délka zálivky, pauza kvůli dešti, další zalévání a vlhkost půdy téhož zařízení se najdou samy (OpenSprinkler, Rachio, `valve.*`). Další příklady: [`../../priklady/vi-irrigation-card.yaml`](../../priklady/vi-irrigation-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Ovladač nebo entita zóny (podle ní se najdou zóny zařízení). |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít zóny a čidla téhož zařízení (výchozí `true`). |
| `zones` | Ručně zvolené zóny: id entit nebo `{ entity, name, icon, moisture_entity, remaining_entity }`. |
| `duration_entity` | Délka zálivky (`number` v minutách), zobrazí se posuvník. |
| `rain_delay_entity` | Pauza kvůli dešti: spínač / `input_boolean`, nebo `number` (dny). |
| `weather_entity` | Předpověď počasí pro štítek „Déšť od…“. |
| `next_run_entity` | Čidlo s časem dalšího zalévání. |
| `presets_layout` | Rozložení tlačítek předvoleb (výchozí v řádku). |
| `layout` | `compact` (záhlaví, Zastavit vše a délka) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Přidej `weather_entity`, ať je vidět, kdy přijde déšť.
- Zóny s `moisture_entity` ukážou vlhkost půdy vedle názvu.
- Tlačítko Zastavit vše je po ruce vždy, když něco běží.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
