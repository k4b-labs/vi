<a id="english"></a>

# Scenes and scripts card

**Card type:** `custom:vi-scenes-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A grid of tiles that run scenes, scripts, buttons and automations; any other entity is toggled. The active scene is highlighted and a running script can be stopped with a tap.

<p align="center"><img src="../snimky/navod-scenes-en.png" width="380" alt="Scenes and scripts card"></p>

<p align="center">
  <img src="../snimky/navod-scenes-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-scenes-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-scenes-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Knows which scene is active:** until its lights change (default), the last one run from the card, or by an `input_select` helper the card switches itself.
- **↶ Restore** returns the lights to what they were before the scene.
- **Brightness of the active scene** on a slider, transition time, tap on the active scene turns its lights off, runs it again or asks: restore the previous state, or turn the lights off (`active_tap: ask`).
- **Scripts with fields:** a window asks for the values before running.
- **Groups by area** or your own, and a rotating **carousel** of scenes.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – chips.
- **Minimal** (`layout: minimal`) – icons only.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Helper with the active scene (optional).
- **Content:** Active scene in header, Tile names, State under the name.
- **Behaviour:** Active scene, Tap on the active scene, ↶ Undo after activation, Tap on a running script, Scene transition (s).
- **Scenes:** + Add scene or script.
- **Content → Card elements:** Brightness slider for the active scene.
- **Layout:** Columns, Button width (chips), Arrangement, Group.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**The scene stops being highlighted right away.**<br>
Its lights were changed by something else, or the light reports a slightly different value. Use `active: last` or a helper.

**Do I have to list the scenes?**<br>
Not when you choose a helper: the tiles are made from its options.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Scény a skripty

**Typ karty:** `custom:vi-scenes-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Mřížka dlaždic, které spouští scény, skripty, tlačítka a automatizace; jiná entita se přepne. Aktivní scéna je zvýrazněná a běžící skript jde ťuknutím zastavit.

<p align="center"><img src="../snimky/navod-scenes-cs.png" width="380" alt="Karta Scény a skripty"></p>

<p align="center">
  <img src="../snimky/navod-scenes-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-scenes-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-scenes-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Pozná aktivní scénu:** dokud se nezmění její světla (výchozí), poslední spuštěnou z karty, nebo podle pomocníka `input_select`, který karta sama přepne.
- **↶ Vrátit** vrátí světla do stavu před scénou.
- **Jas aktivní scény** posuvníkem, délka přechodu, ťuknutí na aktivní scénu zhasne její světla, spustí ji znovu nebo se zeptá: vrátit předchozí stav, nebo světla vypnout (`active_tap: ask`).
- **Skripty s poli:** před spuštěním se okno zeptá na hodnoty.
- **Skupiny podle oblastí** nebo vlastní a otočný **kolotoč** scén.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – čipy.
- **Minimalistická** (`layout: minimal`) – jen ikony.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Pomocník s aktivní scénou (nepovinné).
- **Obsah:** Aktivní scéna v záhlaví, Názvy dlaždic, Stav pod názvem.
- **Chování:** Aktivní scéna, Ťuknutí na aktivní scénu, ↶ Vrátit po spuštění, Ťuknutí na běžící skript, Přechod scén (s).
- **Scény:** + Přidat scénu nebo skript.
- **Obsah → Prvky karty:** Posuvník jasu aktivní scény.
- **Rozložení:** Sloupce, Šířka tlačítek (čipy), Uspořádání, Seskupit.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

## Časté otázky

**Scéna přestane být hned zvýrazněná.**<br>
Její světla změnilo něco jiného, nebo světlo hlásí trochu jinou hodnotu. Použij `active: last` nebo pomocníka.

**Musím scény vypisovat?**<br>
Ne, když vybereš pomocníka: dlaždice vzniknou z jeho možností.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
