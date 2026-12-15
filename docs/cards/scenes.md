<a id="english"></a>

# Scenes and scripts card

**Card type:** `custom:vi-scenes-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A grid of tiles that run scenes, scripts, buttons and automations (any other entity is toggled). The active scene is highlighted: until its lights change (the default; scenes with different lights can be active at the same time, and a newer scene sharing a light cancels the older one), the one last run from the card, or based on an `input_select` / `select` helper that the card switches itself when running. A running script pulses and a tap stops it; after running, the icon briefly shows ✓. Without a list of scenes, it makes tiles from the helper's options. Layouts: tiles, chips (`layout: compact`) and icons only (`layout: minimal`). Holding a tile opens the details. Optional: ↶ Restore the previous state of the lights (with several scenes, a choice of which one to restore), a brightness slider for the active scene, tapping the active scene turns off its lights, a window with the script's fields before running, groups by room, a state under the tile name, and a carousel (`arrange: wheel`): scenes on a rotating ring, dragging rotates it, tapping the middle one runs it, tapping a side one rotates and runs it (or only rotates, `side_tap: rotate`).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Scenes and scripts card](../snimky/sceny-380.png)

```yaml
type: custom:vi-scenes-card
name: Living room
active_entity: input_select.mode   # optional: active scene based on a helper
active: until_change                # until_change (until the lights change) / last / entity / none
active_minutes: 0                   # the last one run stays active only for N minutes (0 = always)
transition: 2                       # scene transition in seconds
running_tap: stop                   # running script: stop / restart
active_tap: restart                 # active scene: restart (run again) / off (turn off its lights)
undo: 30                            # ↶ Restore: how many seconds after running (0 = no)
group_by: area                      # groups: area (by area) / custom (group on the tile)
arrange: wheel                      # grid (grid, default) / wheel (carousel; the earlier chips_scroll: true = carousel of chips)
side_tap: run                       # carousel, tapping a side scene: run (rotate and run) / rotate (rotate only)
elements: { brightness: true }      # brightness slider for the active scene
columns: 3                          # without it, follows the card width
texts: { item_state: true }         # state under the tile name: Active / Running / On / when it last ran
scenes:
  - scene.cinema
  - { entity: scene.evening, color: "#ba68c8", option: Evening }
  - { entity: script.good_night, data: { brightness: 30 }, confirm: { change: "Run Good night?" } }
  - { entity: script.heat_up, ask_fields: true, group: Living room }   # window with the script's fields (without it: when there is no data)
```

Run feedback (✓, a running script pulses and a tap stops it) is optionally available on the Entities and Button cards too: `run_feedback: true`.

More examples: [docs/priklady/vi-scenes-card.yaml](../priklady/vi-scenes-card.yaml).

---

<a id="cesky"></a>

# Karta Scény a skripty

**Typ karty:** `custom:vi-scenes-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Mřížka dlaždic, které spouští scény, skripty, tlačítka a automatizace (jiná entita se přepne). Aktivní scéna je zvýrazněná: dokud se její světla nezmění (výchozí; scény s různými světly můžou svítit zároveň, novější scéna se společným světlem starší zruší), naposledy spuštěná z karty, nebo podle pomocníka `input_select` / `select`, který karta při spuštění sama přepne. Běžící skript pulzuje a ťuknutí ho zastaví, po spuštění ikona krátce ukáže ✓. Bez seznamu scén udělá dlaždice z možností pomocníka. Podoby: dlaždice, čipy (`layout: compact`) a jen ikony (`layout: minimal`). Podržení dlaždice otevře podrobnosti. Volitelně: ↶ Vrátit předchozí stav světel (při více scénách s výběrem, kterou vrátit), posuvník jasu aktivní scény, ťuknutí na aktivní scénu vypne její světla, okno s poli skriptu před spuštěním, skupiny po místnostech, stav pod názvem dlaždice a kolotoč (`arrange: wheel`): scény na otáčejícím se kruhu, táhnutím se otáčí, ťuknutí na prostřední spustí, na boční otočí a spustí (nebo jen otočí, `side_tap: rotate`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Scény a skripty](../snimky/sceny-380.png)

```yaml
type: custom:vi-scenes-card
name: Obývák
active_entity: input_select.rezim   # nepovinné: aktivní scéna podle pomocníka
active: until_change                # until_change (dokud se světla nezmění) / last / entity / none
active_minutes: 0                   # naposledy spuštěná je aktivní jen N minut (0 = stále)
transition: 2                       # přechod scén v sekundách
running_tap: stop                   # běžící skript: stop / restart
active_tap: restart                 # aktivní scéna: restart (spustit znovu) / off (vypnout její světla)
undo: 30                            # ↶ Vrátit: kolik sekund po spuštění (0 = ne)
group_by: area                      # skupiny: area (podle oblasti) / custom (group u dlaždice)
arrange: wheel                      # grid (mřížka, výchozí) / wheel (kolotoč; dřívější chips_scroll: true = kolotoč čipů)
side_tap: run                       # kolotoč, ťuknutí na boční scénu: run (otočit a spustit) / rotate (jen otočit)
elements: { brightness: true }      # posuvník jasu aktivní scény
columns: 3                          # bez = podle šířky karty
texts: { item_state: true }         # pod názvem dlaždice stav: Aktivní / Běží / Zapnuto / kdy naposledy běžela
scenes:
  - scene.kino
  - { entity: scene.vecer, color: "#ba68c8", option: Večer }
  - { entity: script.dobrou_noc, data: { jas: 30 }, confirm: { change: "Spustit Dobrou noc?" } }
  - { entity: script.topit, ask_fields: true, group: Obývák }   # okno s poli skriptu (bez = když nejsou data)
```

Odezvu spuštění (✓, běžící skript pulzuje a ťuknutí ho zastaví) mají volitelně i karty Entity a Tlačítko: `run_feedback: true`.

Další příklady: [docs/priklady/vi-scenes-card.yaml](../priklady/vi-scenes-card.yaml).
