<a id="english"></a>

# Irrigation

**Card type:** `custom:vi-irrigation-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Irrigation zones: what is running and how much time is left, run duration, rain delay, a rain chip from the forecast, soil moisture, the next run and Stop all.

<p align="center"><img src="../snimky/navod-irrigation-en.png" width="380" alt="Irrigation"></p>

<p align="center">
  <img src="../snimky/navod-irrigation-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-irrigation-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-irrigation-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **What is running and how long is left,** with Stop all at hand.
- **Zones** as buttons, with soil moisture where you have a sensor.
- **Run duration** on a slider and a **rain delay**.
- **Rain chip** from the weather forecast and the time of the next run.
- Zones and controls of the same device are found automatically.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header, Stop all and duration.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Controller or zone, Find the device's entities, + Add zone, Run duration, Rain delay, Next run, Weather forecast.
- **Content → Card elements:** Stop all, Slider.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-irrigation-card
name: Garden
zones:
  - entity: valve.lawn
    moisture_entity: sensor.lawn_moisture
  - valve.flower_bed
duration_entity: number.irrigation_duration
rain_delay_entity: switch.irrigation_rain_delay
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

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Add `weather_entity` to see when rain is coming.
- Zones with a `moisture_entity` show soil moisture next to their name.
- The Stop all button is always at hand while something runs.

## Questions and answers

**I have just a few smart valves, no controller.**<br>
List them in `zones`; each `valve` or `switch` is a zone.

**Does the card skip watering when it rains?**<br>
It only shows the rain. Skipping is done by your controller or an automation.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Zavlažování

**Typ karty:** `custom:vi-irrigation-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše.

<p align="center"><img src="../snimky/navod-irrigation-cs.png" width="380" alt="Karta Zavlažování"></p>

<p align="center">
  <img src="../snimky/navod-irrigation-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-irrigation-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-irrigation-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Co běží a kolik zbývá,** Zastavit vše je vždy po ruce.
- **Zóny** jako tlačítka, s vlhkostí půdy tam, kde máš čidlo.
- **Délka zálivky** posuvníkem a **pauza při dešti**.
- **Štítek deště** z předpovědi a čas dalšího spuštění.
- Zóny a ovládání stejného zařízení se najdou samy.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví, Zastavit vše a délka.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Ovladač nebo zóna, Najít entity zařízení, + Přidat zónu, Délka zálivky, Pauza – déšť, Další zalévání, Předpověď počasí.
- **Obsah → Prvky karty:** Zastavit vše, Posuvník.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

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

Stačí entita ovladače nebo zóny; zóny, délka zálivky, pauza kvůli dešti, další zalévání a vlhkost půdy téhož zařízení se najdou samy (OpenSprinkler, Rachio, `valve.*`). Další příklady: [`../priklady/vi-irrigation-card.yaml`](../priklady/vi-irrigation-card.yaml).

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

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Přidej `weather_entity`, ať je vidět, kdy přijde déšť.
- Zóny s `moisture_entity` ukážou vlhkost půdy vedle názvu.
- Tlačítko Zastavit vše je po ruce vždy, když něco běží.

## Časté otázky

**Mám jen pár chytrých ventilů bez ovládací jednotky.**<br>
Vypiš je v `zones`; každý `valve` nebo `switch` je zóna.

**Vynechá karta zálivku, když prší?**<br>
Déšť jen ukáže. Vynechání zařídí tvoje jednotka nebo automatizace.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
