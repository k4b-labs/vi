<a id="english"></a>

# Heating curve card

**Card type:** `custom:vi-heating-curve-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

The weather compensation curve of a heat pump or boiler: how warm the water is at which outdoor temperature. You see the curve, the point where the system is now, and change it with arrows.

<p align="center"><img src="../snimky/navod-heating-curve-en.png" width="380" alt="Heating curve card"></p>

<p align="center">
  <img src="../snimky/navod-heating-curve-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-curve-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-curve-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Three ways to define it:** two points and a correction, slope and shift, or a list of points.
- **Arrows by each limit** change the number by a step or send your own action (for example MQTT); the graph redraws at once.
- **Correction** as a dashed line and a green **now** point.
- Measured points and the real water temperature in the graph.
- Works alone, under the diagram of the Heating card or in a popup.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a low card with the current value.

## In the editor

The pencil on the card → the section → the field:

- **Heating curve:** Outdoor temperature, Computed water temperature (from device), Method, Correction, Upper water temperature, Lower water temperature, Lower outdoor temperature, Upper outdoor temperature.
- **Content:** Show name, Outdoor temperature, Measured points, Actual water temperature.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**Where does the water temperature come from?**<br>
From `computed_entity` when the device reports it; otherwise the card computes it from the points.

**The numbers cannot be changed.**<br>
The limits must be `number` or `input_number` entities, or give the arrows your own action in `steps`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Ekvitermní křivka

**Typ karty:** `custom:vi-heating-curve-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Ekvitermní křivka tepelného čerpadla nebo kotle: jak teplá je voda při jaké venkovní teplotě. Vidíš křivku, bod, kde je soustava právě teď, a šipkami ji měníš.

<p align="center"><img src="../snimky/navod-heating-curve-cs.png" width="380" alt="Karta Ekvitermní křivka"></p>

<p align="center">
  <img src="../snimky/navod-heating-curve-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-curve-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-curve-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Tři způsoby zadání:** dva body a korekce, sklon a posun, nebo seznam bodů.
- **Šipky u každé meze** změní číslo o krok nebo pošlou vlastní akci (třeba MQTT); graf se hned překreslí.
- **Korekce** čárkovaně a zelený bod **nyní**.
- Změřené body a skutečná teplota vody v grafu.
- Funguje samostatně, pod schématem karty Topení i v popupu.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – nízká karta s aktuální hodnotou.

## V editoru

Tužka na kartě → sekce → pole:

- **Ekvitermní křivka:** Venkovní teplota, Vypočtená teplota vody (ze zařízení), Způsob, Korekce, Horní teplota vody, Spodní teplota vody, Spodní venkovní teplota, Horní venkovní teplota.
- **Obsah:** Zobrazit název, Venkovní teplota, Naměřené body, Skutečná teplota vody.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

## Časté otázky

**Odkud se bere teplota vody?**<br>
Z `computed_entity`, když ji zařízení hlásí; jinak ji karta spočítá z bodů.

**Čísla nejdou měnit.**<br>
Meze musí být entity `number` nebo `input_number`, případně dej šipkám vlastní akci v `steps`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
