<a id="english"></a>

# Heating curve card

**Card type:** `custom:vi-heating-curve-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Three ways to define it: two points + correction (`mode: two_point`), slope and shift (`mode: slope`, entities `slope` and `shift`, `room`), points (`mode: points`, `points: [{ out: -15, water: 42 }, ...]`). With two points: the upper and lower water temperature at the lower and upper outdoor temperature, flat outside the limits; the correction as a dashed line, a green "now" dot. Arrows next to each limit change the number by a step, or send a custom action; the graph redraws immediately. It can also go below the diagram of the Heating card (`curve: { show: true, ... }`) or into a Popup.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

<img src="../snimky/krivka-380.png" width="380" alt="">

```yaml
type: custom:vi-heating-curve-card
outdoor_entity: sensor.outdoor_temperature
computed_entity: sensor.curve_water_computed      # optional, otherwise the card computes it
water_high: number.curve_water_high
water_low: number.curve_water_low
outdoor_low: number.curve_outdoor_low
outdoor_high: number.curve_outdoor_high
correction: number.curve_correction
steps:
  correction: { up_action: { action: perform-action, perform_action: mqtt.publish, data: { topic: heating/step/curve_correction/up, payload: "1" } } }
```

---

<a id="cesky"></a>

# Karta Ekvitermní křivka

**Typ karty:** `custom:vi-heating-curve-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Tři způsoby: dva body + korekce (`mode: two_point`), sklon a posun (`mode: slope`, entity `slope` a `shift`, `room`), body (`mode: points`, `points: [{ out: -15, water: 42 }, …]`). U dvou bodů: horní a spodní teplota vody při spodní a horní venkovní teplotě, mimo meze rovně; korekce jako přerušovaná čára, zelený bod „teď“. Šipky u každé meze mění číslo o krok, nebo pošlou vlastní akci; graf se překreslí hned. Jde i pod schéma karty Topení (`curve: { show: true, … }`) nebo do Popupu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

<img src="../snimky/krivka-380.png" width="380" alt="">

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
