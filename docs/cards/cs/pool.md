# Karta Bazén (`custom:vi-pool-card`)

*[English](../pool.md) · [Všechny karty](../../../README.cs.md#karty)*

Bazén v jedné kartě: teplota vody na stupnici se zelenou zónou kolem požadované teploty, další teploty (vzduch, přítok), požadovaná teplota posuvníkem s barevnou dráhou, měření vody (pH, ORP, chlor, sůl, TDS, tlak filtru) na stupnicích s doporučeným rozsahem (mimo rozsah = červený štítek) a zařízení jako dlaždice: filtrace, ohřev, světlo, režimy. Zařízení může mít druhou entitu stavu (`mode_entity`, třeba ruční režim): ťuknutí ji přepne a dlaždice ukáže její text (výchozí Ruční / Automatika, vlastní `mode_on_text` / `mode_off_text`). Ikony Vi se samy rozpohybují, když zařízení běží. Potvrzení v čase od–do (`confirm_hours`, třeba noční klid) přidá k zapnutí upozornění, volitelně štítek u běžícího čerpadla. Štítek „běží déle než N h“ = stavový štítek s `for_hours`. Vypínač v záhlaví je libovolná entita (nepovinná). Dřívější klíče `manual`, `quiet_hours` a `long_run_hours` dál fungují. Mini graf ukáže teplotu vody, s `heat_power_entity` i výkon ohřevu.

![Karta Bazén](../../snimky/bazen-380.png)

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
