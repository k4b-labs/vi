<a id="english"></a>

# Pool card

**Card type:** `custom:vi-pool-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A pool in one card: the water temperature on a scale with a green zone around the target temperature, other temperatures (air, inlet), the target temperature on a slider with a colored track, water measurements (pH, ORP, chlorine, salt, TDS, filter pressure) on scales with a recommended range (outside the range = a red label) and devices as tiles: filtration, heating, light, modes. A device can have a second state entity (`mode_entity`, e.g. a manual mode): a tap toggles it and the tile shows its text (Manual / Automatic by default, custom `mode_on_text` / `mode_off_text`). Vi icons start moving by themselves when the device runs. A confirmation within a time range (`confirm_hours`, e.g. quiet hours) adds a warning when turning on, optionally a label on a running pump. The label "running for more than N h" = a status label with `for_hours`. The switch in the header is any entity (optional). The earlier keys `manual`, `quiet_hours` and `long_run_hours` still work. The mini graph shows the water temperature, and with `heat_power_entity` the heating power too.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Pool card](../snimky/bazen-380.png)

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
(`image_on`, `image_on_entity`), `image_background: true` = the photo as the background of the whole card. Areas on the photo (`areas`)
react to an entity: `light` (the light's RGB color and direction), `water` (a gentle ripple during filtration), `spin` (a fan).

```yaml
type: custom:vi-pool-card
schema: image
water_entity: sensor.pool_water_temperature
devices:
  - { entity: switch.pool_filtration, kind: pump }
  - { entity: switch.pool_heat_pump, kind: heater }
  - { entity: light.pool, kind: light }
areas:                                           # only for your own photo; the built-in one has them pre-set
  - { id: water, effect: light, entity: light.pool, points: [[27, 76], [63, 51], [76, 54], [41, 88]], dir: [[36, 80], [70, 53]] }
```

Examples: `docs/priklady/vi-pool-card.yaml`.

---

<a id="cesky"></a>

# Karta Bazén

**Typ karty:** `custom:vi-pool-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Bazén v jedné kartě: teplota vody na stupnici se zelenou zónou kolem požadované teploty, další teploty (vzduch, přítok), požadovaná teplota posuvníkem s barevnou dráhou, měření vody (pH, ORP, chlor, sůl, TDS, tlak filtru) na stupnicích s doporučeným rozsahem (mimo rozsah = červený štítek) a zařízení jako dlaždice: filtrace, ohřev, světlo, režimy. Zařízení může mít druhou entitu stavu (`mode_entity`, třeba ruční režim): ťuknutí ji přepne a dlaždice ukáže její text (výchozí Ruční / Automatika, vlastní `mode_on_text` / `mode_off_text`). Ikony Vi se samy rozpohybují, když zařízení běží. Potvrzení v čase od–do (`confirm_hours`, třeba noční klid) přidá k zapnutí upozornění, volitelně štítek u běžícího čerpadla. Štítek „běží déle než N h“ = stavový štítek s `for_hours`. Vypínač v záhlaví je libovolná entita (nepovinná). Dřívější klíče `manual`, `quiet_hours` a `long_run_hours` dál fungují. Mini graf ukáže teplotu vody, s `heat_power_entity` i výkon ohřevu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Bazén](../snimky/bazen-380.png)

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
(`image_on`, `image_on_entity`), `image_background: true` = fotka jako pozadí celé karty. Plochy na fotce (`areas`)
reagují na entitu: `light` (barva RGB světla a směr), `water` (jemné vlnění při filtraci), `spin` (ventilátor).

```yaml
type: custom:vi-pool-card
schema: image
water_entity: sensor.teplota_vody_bazen
devices:
  - { entity: switch.bazen_filtrace, kind: pump }
  - { entity: switch.tepelne_cerpadlo_bazen, kind: heater }
  - { entity: light.bazen, kind: light }
areas:                                           # jen u vlastní fotky; vestavěná je má předem
  - { id: voda, effect: light, entity: light.bazen, points: [[27, 76], [63, 51], [76, 54], [41, 88]], dir: [[36, 80], [70, 53]] }
```

Příklady: `docs/priklady/vi-pool-card.yaml`.
