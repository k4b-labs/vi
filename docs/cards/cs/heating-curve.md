# Karta Ekvitermní křivka (`custom:vi-heating-curve-card`)

*[English](../heating-curve.md) · [Všechny karty](../../../README.cs.md#karty)*

Tři způsoby: dva body + korekce (`mode: two_point`), sklon a posun (`mode: slope`, entity `slope` a `shift`, `room`), body (`mode: points`, `points: [{ out: -15, water: 42 }, …]`). U dvou bodů: horní a spodní teplota vody při spodní a horní venkovní teplotě, mimo meze rovně; korekce jako přerušovaná čára, zelený bod „teď“. Šipky u každé meze mění číslo o krok, nebo pošlou vlastní akci; graf se překreslí hned. Jde i pod schéma karty Topení (`curve: { show: true, … }`) nebo do Popupu.

<img src="../../snimky/krivka-380.png" width="380" alt="">

```yaml
type: custom:vi-heating-curve-card
outdoor_entity: sensor.venkovni_teplota
computed_entity: sensor.ekv_voda_vypocet      # nepovinné, jinak spočítá karta
water_high: number.ekv_voda_horni
water_low: number.ekv_voda_spodni
outdoor_low: number.ekv_venkovni_spodni
outdoor_high: number.ekv_venkovni_horni
correction: number.ekv_korekce
steps:
  correction: { up_action: { action: perform-action, perform_action: mqtt.publish, data: { topic: tecomat/tc/step/ekv_korekce/up, payload: "1" } } }
```

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
