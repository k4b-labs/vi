<a id="english"></a>

# Irrigation

**Card type:** `custom:vi-irrigation-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Irrigation zones: what is running and how much time is left, run duration, rain delay, a rain chip from the forecast, soil moisture, the next run and Stop all.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Irrigation card, 280 px](../snimky/zavlazovani-280.png) | ![Irrigation card, 380 px](../snimky/zavlazovani-380.png) | ![Irrigation card, 640 px](../snimky/zavlazovani-640.png) |

## Example

```yaml
type: custom:vi-irrigation-card
name: Garden
zones:
  - entity: valve.travnik
    moisture_entity: sensor.travnik_vlhkost
  - valve.zahon
duration_entity: number.zavlazovani_delka
rain_delay_entity: switch.zavlazovani_pauza
```

Pick just the controller or a zone and the zones, run duration, rain delay, next run and moisture of the same device are found automatically (OpenSprinkler, Rachio, `valve.*`). More examples: [`../priklady/vi-irrigation-card.yaml`](../priklady/vi-irrigation-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Controller or a zone entity (the zones of the device are found from it). |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find zones and sensors of the same device (default `true`). |
| `zones` | Hand-picked zones: entity ids or `{ entity, name, icon, moisture_entity, remaining_entity }`. |
| `duration_entity` | Run duration (`number` in minutes), shown as a slider. |
| `rain_delay_entity` | Rain delay: a switch / `input_boolean`, or a `number` (days). |
| `weather_entity` | Weather forecast for the "Rain from ..." chip. |
| `next_run_entity` | Sensor with the time of the next run. |
| `presets_layout` | Layout of the preset buttons (default inline). |
| `layout` | `compact` (header, Stop all and duration) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Add `weather_entity` to see when rain is coming.
- Zones with a `moisture_entity` show soil moisture next to their name.
- The Stop all button is always at hand while something runs.

---

<a id="cesky"></a>

# Karta Zavlažování

**Typ karty:** `custom:vi-irrigation-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Zavlažování, 280 px](../snimky/zavlazovani-280.png) | ![Karta Zavlažování, 380 px](../snimky/zavlazovani-380.png) | ![Karta Zavlažování, 640 px](../snimky/zavlazovani-640.png) |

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

Stačí entita ovladače nebo zóny; zóny, délka zálivky, pauza kvůli dešti, další zalévání a vlhkost půdy téhož zařízení se najdou samy (OpenSprinkler, Rachio, `valve.*`). Další příklady: [`../../priklady/vi-irrigation-card.yaml`](../priklady/vi-irrigation-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Přidej `weather_entity`, ať je vidět, kdy přijde déšť.
- Zóny s `moisture_entity` ukážou vlhkost půdy vedle názvu.
- Tlačítko Zastavit vše je po ruce vždy, když něco běží.
