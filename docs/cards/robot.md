<a id="english"></a>

# Robot card

**Card type:** `custom:vi-robot-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A robot vacuum (`vacuum`) or lawn mower (`lawn_mower`). Clean / Pause / Dock, rooms to choose, battery, consumables and a map – the card finds most of it on the robot's device by itself.

<p align="center"><img src="../snimky/navod-robot-en.png" width="380" alt="Robot card"></p>

<p align="center">
  <img src="../snimky/navod-robot-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-robot-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-robot-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Rooms:** choose them and the button changes to “Clean (2)”. They are loaded from the robot; HA areas, segments and own services work.
- **While cleaning** the state shows the room, area and time with a progress bar.
- **Cleaning mode, water and mop,** station buttons (empty the bin, wash the mop) and saved cleanings on one tap.
- **Consumables** (brushes, filter, sensors, mop) with a Reset button.
- **Map** as a chip, on the card or instead of the icon, or your own floor plan.

## Layouts

- **Normal** – everything above, the default.
- **Large picture** (`layout: picture`) – a large icon, photo or map.
- **Compact** (`layout: compact`) – a row with icons.
- **Minimal** (`layout: minimal`) – a tile; tap cleans or pauses.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Robot (vacuum or mower), Battery, Robot error, Map (camera or image), Current room, Cleaned area, + Add part.
- **Presets and values:** + Stop, + Locate, + Spot, + Add room, ↻ Load rooms from the robot, + Add cleaning.
- **Layout:** Large picture, + Cleaning, + Map, + Maintenance, Own floor plan instead of the map.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-robot-card
entity: vacuum.roborock
commands: [start, pause, dock]           # also stop, locate, spot
rooms:
  - area: living_room                    # HA area (the robot supports vacuum.clean_area)
  - { name: Kitchen, segment: 17, icon: mdi:silverware-fork-knife }   # robot segment
  - { name: Bathroom, tap_action: { action: perform-action, perform_action: script.clean_bathroom } }
rooms_service:                           # another brand: a service and data, placeholders {segments}, {repeat}, {entity}
  action: dreame_vacuum.vacuum_clean_segment
  data: { segments: "{segments}" }
rooms_repeat: 1
battery_entity: sensor.roborock_battery  # without it = found on the device
error_entity: sensor.roborock_error
consumables: [sensor.roborock_filter, { entity: sensor.roborock_sensors, max: 30, reset: button.roborock_reset_sensors }]
consumables_show: low                    # low (only worn) / all / hidden
consumables_low: 10                      # worn below (%)
battery_low: 20
map_entity: image.roborock_map           # a camera or an image; without it = found on the device
map_show: chip                           # card (on the card) / chip (as a label, window) / hidden
picture: map                             # in Large picture, the map instead of the icon
info: { room: sensor.r_room, area: sensor.r_area, time: sensor.r_time, progress: sensor.r_progress }  # without it = on the device
selects: [select.roborock_mop_mode, select.roborock_mop_intensity]   # without it = the device's selects
station: [button.roborock_empty_bin]     # without it = the device's station buttons (only when docked)
programs:
  - { name: After lunch, icon: mdi:silverware-fork-knife, rooms: [Kitchen], fan_speed: turbo, options: { select.roborock_mop_mode: deep }, repeat: 2 }
elements: { fan_speed: true }            # fan speed below the buttons
confirm: { turn_on: true }               # turn_on = Clean, turn_off = Home and Stop
robot_rules: { dock: [{ value: error, animation: double }] }
layout: picture                          # picture = large picture, compact = a row with icons, minimal = a tile (tap = clean / pause)
```

Examples: [vi-robot-card.yaml](../priklady/vi-robot-card.yaml).

## Questions and answers

**The rooms do not work.**<br>
Press *Load rooms from the robot*. For brands with their own service use `rooms_service` (see the YAML above).

**Can I hide the consumables until they are worn?**<br>
Yes, that is the default (`consumables_show: low`).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Robot

**Typ karty:** `custom:vi-robot-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Robotický vysavač (`vacuum`) nebo sekačka (`lawn_mower`). Uklidit / Pauza / Domů, výběr místností, baterie, spotřební díly a mapa – většinu najde karta u zařízení robota sama.

<p align="center"><img src="../snimky/navod-robot-cs.png" width="380" alt="Karta Robot"></p>

<p align="center">
  <img src="../snimky/navod-robot-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-robot-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-robot-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Místnosti:** vybereš je a tlačítko se změní na „Uklidit (2)“. Načtou se z robota; fungují oblasti HA, segmenty i vlastní služby.
- **Při úklidu** je ve stavu místnost, plocha a čas s proužkem průběhu.
- **Režim úklidu, voda a mop,** tlačítka stanice (vysypat, umýt mop) a uložené úklidy na jedno ťuknutí.
- **Spotřební díly** (kartáče, filtr, čidla, mop) s tlačítkem Vynulovat.
- **Mapa** jako štítek, na kartě nebo místo ikony, případně vlastní půdorys.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Velký obrázek** (`layout: picture`) – velká ikona, fotka nebo mapa.
- **Zjednodušená** (`layout: compact`) – řádek s ikonami.
- **Minimalistická** (`layout: minimal`) – dlaždice; ťuknutí uklízí nebo pozastaví.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Robot (vysavač nebo sekačka), Baterie, Chyba robota, Mapa (kamera nebo obrázek), Aktuální místnost, Uklizená plocha, + Přidat díl.
- **Předvolby a hodnoty:** + Stop, + Najít, + Bodově, + Přidat místnost, ↻ Načíst místnosti z robota, + Přidat úklid.
- **Rozložení:** Velký obrázek, + Úklid, + Mapa, + Údržba, Vlastní půdorys místo mapy.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-robot-card
entity: vacuum.roborock
commands: [start, pause, dock]           # i stop, locate, spot
rooms:
  - area: obyvak                         # oblast HA (robot umí vacuum.clean_area)
  - { name: Kuchyň, segment: 17, icon: mdi:silverware-fork-knife }   # segment robota
  - { name: Koupelna, tap_action: { action: perform-action, perform_action: script.uklid_koupelny } }
rooms_service:                           # jiná značka: služba a data, zástupci {segments}, {repeat}, {entity}
  action: dreame_vacuum.vacuum_clean_segment
  data: { segments: "{segments}" }
rooms_repeat: 1
battery_entity: sensor.roborock_baterie  # bez volby = najde u zařízení
error_entity: sensor.roborock_chyba
consumables: [sensor.roborock_filtr, { entity: sensor.roborock_cidla, max: 30, reset: button.roborock_reset_cidla }]
consumables_show: low                    # low (jen opotřebené) / all / hidden
consumables_low: 10                      # opotřebený pod (%)
battery_low: 20
map_entity: image.roborock_mapa          # kamera nebo obrázek; bez volby = najde u zařízení
map_show: chip                           # card (na kartě) / chip (štítkem, okno) / hidden
picture: map                             # ve Velkém obrázku mapa místo ikony
info: { room: sensor.r_mistnost, area: sensor.r_plocha, time: sensor.r_doba, progress: sensor.r_prubeh }  # bez volby = u zařízení
selects: [select.roborock_mop_mode, select.roborock_mop_intensity]   # bez volby = výběry zařízení
station: [button.roborock_vysypat]       # bez volby = tlačítka stanice zařízení (jen v doku)
programs:
  - { name: Po obědě, icon: mdi:silverware-fork-knife, rooms: [Kuchyň], fan_speed: turbo, options: { select.roborock_mop_mode: deep }, repeat: 2 }
elements: { fan_speed: true }            # sací výkon pod tlačítky
confirm: { turn_on: true }               # turn_on = Uklidit, turn_off = Domů a Stop
robot_rules: { dock: [{ value: error, animation: double }] }
layout: picture                          # picture = velký obrázek, compact = řádek s ikonami, minimal = dlaždice (ťuknutí = uklidit / pauza)
```

Příklady: [vi-robot-card.yaml](../priklady/vi-robot-card.yaml).

## Časté otázky

**Místnosti nefungují.**<br>
Zmáčkni *Načíst místnosti z robota*. U značek s vlastní službou použij `rooms_service` (viz YAML výše).

**Jde skrýt díly, dokud nejsou opotřebené?**<br>
Ano, tak je to ve výchozím stavu (`consumables_show: low`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
