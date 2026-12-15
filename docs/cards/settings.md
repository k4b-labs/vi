<a id="english"></a>

# Settings window card

**Card type:** `custom:vi-settings-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A window built from rows in groups (each group can be turned off): a switch (ON / OFF confirmation), a value with - / +, a picker with ◀ ▶ (time, choice), modes, text colored by state, a button, a schedule (from-to rows with arrows and day buttons with their own entity) and a graph. The arrows and buttons support a custom action (e.g. `mqtt.publish`). It can go on the dashboard, into a Popup, or serve as a window of the Heating card (`windows`).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

---

<a id="cesky"></a>

# Karta Okno nastavení

**Typ karty:** `custom:vi-settings-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Okno poskládané z řádků ve skupinách (každou skupinu jde vypnout): vypínač (potvrzení ZAPNOUT / VYPNOUT), hodnota − / +, výběr ◀ ▶ (čas, volba), režimy, text s barvou podle stavu, tlačítko, rozvrh (řádky od–do se šipkami a tlačítka dnů s vlastní entitou) a graf. Šipky i tlačítka umí vlastní akci (např. `mqtt.publish`). Jde na plochu, do Popupu, nebo jako okno karty Topení (`windows`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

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
