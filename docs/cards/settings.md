<a id="english"></a>

# Settings window card

**Card type:** `custom:vi-settings-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A settings window built from rows in groups: switches, values with − / +, pickers, modes, schedules and a graph. Put it on a dashboard, into a popup, or open it from the Heating card.

<p align="center"><img src="../snimky/navod-settings-en.png" width="380" alt="Settings window card"></p>

<p align="center">
  <img src="../snimky/navod-settings-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-settings-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-settings-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Schedule:** rows from – to with arrows and buttons of days, each with its own entity.
- **Own actions** for arrows and buttons, for example `mqtt.publish`.
- **Confirmation** for switches, text coloured by state, rows shown only when an entity is on.
- Whole groups can be turned off and reordered.
- **Expandable group** (`collapsible: true`): the card first shows only its title, a tap shows the rows.

## In the editor

The pencil on the card → the section → the field:

- **Rows:** Group title, Show group, Expandable, Row type, Second line, Confirmation, “Active now” by entity, Show only when (entity on), Add row, + Add group.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

<img src="../snimky/okno-380.png" width="380" alt="">

```yaml
type: custom:vi-settings-card
title: Comfort and eco
sections:
  - rows:
      - { type: value, entity: number.hp_heating_comfort_temperature, name: Comfort, icon: mdi:sofa,
          up_action: { action: perform-action, perform_action: mqtt.publish, data: { topic: heating/step/heating_comfort_temperature/up, payload: "1" } } }
  - title: Comfort schedule
    rows:
      - type: schedule
        lines:
          - start: { entity: select.hp_comfort_1_start }
            end: { entity: select.hp_comfort_1_end }
            days: [{ entity: switch.hp_comfort_1_mon_fri, name: Mon–Fri }, { entity: switch.hp_comfort_1_sat_sun, name: Sat–Sun }]
```

## Questions and answers

**How do I open it in a window?**<br>
Put it into a [Popup](popup.md) and open the popup with a tap on any card.

**What does the schedule need?**<br>
Two entities for the times (`select` or `input_datetime`) and optionally a switch for each group of days.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Okno nastavení

**Typ karty:** `custom:vi-settings-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Okno s nastavením poskládané z řádků ve skupinách: přepínače, hodnoty s − / +, výběry, režimy, rozvrhy a graf. Dáš ho na nástěnku, do popupu, nebo ho otevřeš z karty Topení.

<p align="center"><img src="../snimky/navod-settings-cs.png" width="380" alt="Karta Okno nastavení"></p>

<p align="center">
  <img src="../snimky/navod-settings-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-settings-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-settings-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Rozvrh:** řádky od – do se šipkami a tlačítky dnů, každé s vlastní entitou.
- **Vlastní akce** šipek a tlačítek, třeba `mqtt.publish`.
- **Potvrzení** u přepínačů, text barevný podle stavu, řádky viditelné jen při zapnuté entitě.
- Celé skupiny jde vypnout a přeřadit.
- **Rozklikávací skupina** (`collapsible: true`): na kartě je zpočátku jen nadpis, řádky se ukážou po klepnutí.

## V editoru

Tužka na kartě → sekce → pole:

- **Řádky:** Nadpis skupiny, Zobrazit skupinu, Rozklikávací, Druh řádku, Druhý řádek, Potvrzení, „Platí teď“ podle entity, Zobrazit jen když (entita zapnutá), Přidat řádek, + Přidat skupinu.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

<img src="../snimky/okno-380.png" width="380" alt="">

```yaml
type: custom:vi-settings-card
title: Komfort a úspora
sections:
  - rows:
      - { type: value, entity: number.tc_topeni_komfort_teplota, name: Komfort, icon: mdi:sofa,
          up_action: { action: perform-action, perform_action: mqtt.publish, data: { topic: tecomat/tc/step/topeni_komfort_teplota/up, payload: "1" } } }
  - title: Rozvrh komfortu
    rows:
      - type: schedule
        lines:
          - start: { entity: select.tc_komfort_1_start }
            end: { entity: select.tc_komfort_1_konec }
            days: [{ entity: switch.tc_komfort_1_po_pa, name: Po–Pá }, { entity: switch.tc_komfort_1_so_ne, name: So–Ne }]
```

## Časté otázky

**Jak ji otevřít v okně?**<br>
Dej ji do karty [Popup](popup.md) a popup otevři ťuknutím na kteroukoli kartu.

**Co potřebuje rozvrh?**<br>
Dvě entity s časy (`select` nebo `input_datetime`) a případně vypínač pro každou skupinu dnů.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
