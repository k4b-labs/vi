<a id="english"></a>

# Pool card

**Card type:** `custom:vi-pool-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Everything around the pool in one card: water temperature with the ideal zone, target temperature, water chemistry, and the pump, heater and light as tiles.

<p align="center"><img src="../snimky/navod-pool-en.png" width="380" alt="Pool card"></p>

<p align="center">
  <img src="../snimky/navod-pool-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-pool-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-pool-4-en.jpg" height="300" alt="">
</p>

## Your own pool photo

Besides the plain card and the pipe diagram, the pool can be **your own photo** with the values on it. With a second photo the pool lights up when the pool light is on, and pumps, heating and filtration show their state right where they are.

## What it can do

- **Water measurements** (pH, ORP, chlorine, salt, TDS, filter pressure) on scales with the recommended range.
- **Devices with a second state,** for example Manual / Automatic; the tile shows its text.
- **Quiet hours:** a warning before turning the pump on at night.
- **Three looks:** plain card, a pipe diagram, or a photo with values, with an optional second photo for the lights on.
- Temperature and heating power graph, consumables, service dates and log.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and slider.
- **Minimal** (`layout: minimal`) – a tile.

## In the editor

The pencil on the card → the section → the field:

- **Diagram:** Schematic, Pipes, Picture.
- **Entities:** Water temperature, Main switch (header), Target temperature (slider), Heating power, + Add measurement, + Add device, + Add due date, Service log.
- **Behaviour:** Confirm between times, Tap and hold.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-pool-card
entity: input_boolean.pool_auto          # switch in the header (optional)
water_entity: sensor.pool_water_temperature
slider_entity: input_number.pool_target_temperature
water_range: { min: 15, max: 35, tolerance: 1 }  # water scale, green zone = target ± tolerance
values: [{ entity: sensor.outdoor_temperature }]
sensors:                                         # the kind is recognized from the entity, the range can be overridden
  - sensor.pool_ph
  - { entity: sensor.pool_orp, ideal: [650, 750] }
devices:
  - { entity: switch.pool_filtration, name: Filtration, mode_entity: input_boolean.pool_filtration_manual, kind: pump }
  - { entity: switch.pool_heating, name: Heating, mode_entity: input_boolean.pool_heating_manual, mode_on_text: Manual, mode_off_text: Schedule, kind: heater }
  - { entity: light.pool, name: Light, confirm: false }
confirm: { turn_on: true, turn_off: true }       # confirmation of the main switch
confirm_hours: { from: "22:00", to: "07:00", text: "Quiet hours ({from}-{to}).", chip: true }
status:
  - { kind: custom, entity: switch.pool_filtration, for_hours: 4, name: "Filtration running {hours} h" }
heat_power_entity: sensor.pool_heating_power
mini_graph: { show: true, hours: 24 }
layout: compact                                  # compact = header and slider, minimal = tile
```

**Diagram** (`schema`): `none` (default) = the card above; `pipes` = a pool → pump → filter → heater circuit like on the Heating card;
`image` = a photo with values like on the Energy card. The built-in pool photo is part of the integration (values
pre-placed); for your own photo set `photo: own` + `image`. A second "lit" photo cross-fades according to the light
(`image_on`, `image_on_entity`), `image_background: true` = the photo as the background of the whole card.
Values are placed with `marks`, flowing water with `flows` (points in % of the photo; it runs when `run` is on).
Drag a value past the edge of the photo and the canvas around it grows (`image_area` = where the photo lies: x, y, width, height in %).

```yaml
type: custom:vi-pool-card
schema: image
water_entity: sensor.pool_water_temperature
devices:
  - { entity: switch.pool_filtration, kind: pump }
  - { entity: switch.pool_heat_pump, kind: heater }
  - { entity: light.pool, kind: light }
photo: own
image: /local/pool.jpg
marks:
  - { id: water, own: true, entity: sensor.pool_water_temperature, x: 40, y: 60 }
flows:
  - { id: in, own: true, entity: sensor.pool_pump_power, run: { entity: switch.pool_filtration }, points: [[1, 40], [17, 40]], anim: arrows }
```

Examples: [vi-pool-card.yaml](../priklady/vi-pool-card.yaml).

## Questions and answers

**Can I use my own photo?**<br>
Yes: `schema: image`, `photo: own` and `image`. You place the values and flow paths in the editor.

**The recommended range does not suit my pool.**<br>
Set your own `ideal: [from, to]` for the sensor.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Bazén

**Typ karty:** `custom:vi-pool-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vše kolem bazénu v jedné kartě: teplota vody s ideálním pásmem, požadovaná teplota, chemie vody a filtrace, ohřev a světlo jako dlaždice.

<p align="center"><img src="../snimky/navod-pool-cs.png" width="380" alt="Karta Bazén"></p>

<p align="center">
  <img src="../snimky/navod-pool-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-pool-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-pool-4-cs.jpg" height="300" alt="">
</p>

## Vlastní fotka bazénu

Kromě obyčejné karty a schématu potrubí může být bazén **vaše vlastní fotka** s hodnotami. S druhou fotkou se bazén rozsvítí, když je zapnuté světlo, a čerpadla, ohřev a filtrace ukazují stav přímo tam, kde jsou.

## Co umí

- **Měření vody** (pH, ORP, chlor, sůl, TDS, tlak filtru) na stupnicích s doporučeným rozsahem.
- **Zařízení s druhým stavem,** třeba Ručně / Automaticky; dlaždice ukáže jeho text.
- **Noční klid:** upozornění před zapnutím čerpadla v noci.
- **Tři podoby:** běžná karta, schéma s potrubím, nebo fotka s hodnotami, volitelně s druhou fotkou „rozsvíceno“.
- Graf teploty a výkonu ohřevu, spotřební díly, termíny servisu a deník.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a posuvník.
- **Minimalistická** (`layout: minimal`) – dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Schéma:** Schéma, Potrubí, Obrázek.
- **Entity:** Teplota vody, Hlavní vypínač (záhlaví), Požadovaná teplota (posuvník), Výkon ohřevu, + Přidat měření, + Přidat zařízení, + Přidat termín, Servisní kniha.
- **Chování:** Potvrzení v čase od–do, Ťuknutí a podržení.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-pool-card
entity: input_boolean.bazen_automatika          # vypínač v záhlaví (nepovinné)
water_entity: sensor.bazen_teplota_vody
slider_entity: input_number.bazen_pozadovana_teplota
water_range: { min: 15, max: 35, tolerance: 1 }  # stupnice vody, zelená zóna = cíl ± tolerance
values: [{ entity: sensor.venkovni_teplota }]
sensors:                                         # druh se pozná z entity, rozsah jde přepsat
  - sensor.bazen_ph
  - { entity: sensor.bazen_orp, ideal: [650, 750] }
devices:
  - { entity: switch.bazen_filtrace, name: Filtrace, mode_entity: input_boolean.bazen_filtrace_rucne, kind: pump }
  - { entity: switch.bazen_ohrev, name: Ohřev, mode_entity: input_boolean.bazen_ohrev_rucne, mode_on_text: Ručně, mode_off_text: Plán, kind: heater }
  - { entity: light.bazen, name: Světlo, confirm: false }
confirm: { turn_on: true, turn_off: true }       # potvrzení hlavního vypínače
confirm_hours: { from: "22:00", to: "07:00", text: "Je noční klid ({from}–{to}).", chip: true }
status:
  - { kind: custom, entity: switch.bazen_filtrace, for_hours: 4, name: "Filtrace běží {hours} h" }
heat_power_entity: sensor.vykon_ohrevu_bazenu
mini_graph: { show: true, hours: 24 }
layout: compact                                  # compact = záhlaví a posuvník, minimal = dlaždice
```

**Schéma** (`schema`): `none` (výchozí) = karta výše; `pipes` = okruh bazén → čerpadlo → filtr → ohřev jako u karty Topení;
`image` = fotka s hodnotami jako u karty Energie. Vestavěná fotka bazénu je součástí integrace (hodnoty předem
rozmístěné), vlastní fotku zadáš `photo: own` + `image`. Druhá fotka „rozsvíceno“ se prolne podle světla
(`image_on`, `image_on_entity`), `image_background: true` = fotka jako pozadí celé karty.
Hodnoty se umístí přes `marks`, proudící voda přes `flows` (body v % fotky; teče, když je `run` zapnuté).
Přetáhni hodnotu za okraj fotky a plátno kolem ní se zvětší (`image_area` = kde fotka leží: x, y, šířka, výška v %).

```yaml
type: custom:vi-pool-card
schema: image
water_entity: sensor.teplota_vody_bazen
devices:
  - { entity: switch.bazen_filtrace, kind: pump }
  - { entity: switch.tepelne_cerpadlo_bazen, kind: heater }
  - { entity: light.bazen, kind: light }
photo: own
image: /local/pool.jpg
marks:
  - { id: water, own: true, entity: sensor.teplota_vody_bazen, x: 40, y: 60 }
flows:
  - { id: in, own: true, entity: sensor.bazen_filtrace_vykon, run: { entity: switch.bazen_filtrace }, points: [[1, 40], [17, 40]], anim: arrows }
```

Příklady: [vi-pool-card.yaml](../priklady/vi-pool-card.yaml).

## Časté otázky

**Můžu použít vlastní fotku?**<br>
Ano: `schema: image`, `photo: own` a `image`. Hodnoty a cesty proudění rozmístíš v editoru.

**Doporučený rozsah mi nesedí.**<br>
Nastav u čidla vlastní `ideal: [od, do]`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
