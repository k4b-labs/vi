# Karta Okno nastavení (`custom:vi-settings-card`)

*[English](../settings.md) · [Všechny karty](../../../README.cs.md#karty)*

Okno poskládané z řádků ve skupinách (každou skupinu jde vypnout): vypínač (potvrzení ZAPNOUT / VYPNOUT), hodnota − / +, výběr ◀ ▶ (čas, volba), režimy, text s barvou podle stavu, tlačítko, rozvrh (řádky od–do se šipkami a tlačítka dnů s vlastní entitou) a graf. Šipky i tlačítka umí vlastní akci (např. `mqtt.publish`). Jde na plochu, do Popupu, nebo jako okno karty Topení (`windows`).

<img src="../../snimky/okno-380.png" width="380" alt="">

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
