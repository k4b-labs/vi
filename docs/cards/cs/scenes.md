# Karta Scény a skripty (`custom:vi-scenes-card`)

*[English](../scenes.md) · [Všechny karty](../../../README.cs.md#karty)*

Mřížka dlaždic, které spouští scény, skripty, tlačítka a automatizace (jiná entita se přepne). Aktivní scéna je zvýrazněná: dokud se její světla nezmění (výchozí; scény s různými světly můžou svítit zároveň, novější scéna se společným světlem starší zruší), naposledy spuštěná z karty, nebo podle pomocníka `input_select` / `select`, který karta při spuštění sama přepne. Běžící skript pulzuje a ťuknutí ho zastaví, po spuštění ikona krátce ukáže ✓. Bez seznamu scén udělá dlaždice z možností pomocníka. Podoby: dlaždice, čipy (`layout: compact`) a jen ikony (`layout: minimal`). Podržení dlaždice otevře podrobnosti. Volitelně: ↶ Vrátit předchozí stav světel (při více scénách s výběrem, kterou vrátit), posuvník jasu aktivní scény, ťuknutí na aktivní scénu vypne její světla, okno s poli skriptu před spuštěním, skupiny po místnostech, stav pod názvem dlaždice a kolotoč (`arrange: wheel`): scény na otáčejícím se kruhu, táhnutím se otáčí, ťuknutí na prostřední spustí, na boční otočí a spustí (nebo jen otočí, `side_tap: rotate`).

![Karta Scény a skripty](../../snimky/sceny-380.png)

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

Další příklady: [docs/priklady/vi-scenes-card.yaml](../../priklady/vi-scenes-card.yaml).

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
