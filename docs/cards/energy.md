<a id="english"></a>

# Energy card

**Card type:** `custom:vi-energy-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

The energy flow in the house: solar, inverter, grid, battery, the house and appliances such as a car or a heat pump. The lines move in the direction the energy flows and only where there is power.

<p align="center"><img src="../snimky/navod-energy-en.png" width="640" alt="Energy card"></p>

<p align="center">
  <img src="../snimky/navod-energy-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-energy-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-energy-4-en.jpg" height="300" alt="">
  <img src="../snimky/navod-energy-5-en.jpg" height="300" alt="">
</p>

## Your own house as the diagram

Draw the energy flow right on a photo of **your** house. In the editor choose *Diagram → Custom (image)*, upload the photo straight from your phone or computer (or keep the built-in one) and tap **✎ Edit schema**: tap where each line goes – from the panels on the roof to the inverter, the battery, the car, the heat pump and the pool – and place the values next to the devices. The lines then move in the direction the energy flows and only while it flows, coloured by source. Points snap to each other and can be nudged with the arrow keys.

## What it can do

- **Two diagrams:** *Simplified* arranges and connects the tiles itself; *Custom* draws the flows on a photo of the house (one is built in, or use yours).
- **Now / Today** switch between power and energy since midnight.
- **Self-sufficiency** computed by the card, without templates.
- **Battery** with a level icon and colours; **colours of flows** by source.
- Power graph, status chips (low tariff, outage), buttons such as Charge from the grid.
- **Finds the usual entities by itself** when you add it.

## Layouts

- **Normal** – everything above, the default.
- **Rows** – rows (`view: list`).
- **Compact** – a summary or tiles (`view: compact`).
- **Minimal** – a pill or a circle (`view: minimal`).

## In the editor

The pencil on the card → the section → the field:

- **Diagram:** Simplified, Custom (image), Flow animation, Animation speed, Flow width, ✎ Edit schema, Power entity, A positive value means.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

The full sample is in [docs/priklady/vi-energy-card.yaml](../priklady/vi-energy-card.yaml). In short:

```yaml
type: custom:vi-energy-card
parts:
  - { id: pv, type: pv, value: { entity: sensor.pv_power } }
  - { id: grid, type: grid, value: { entity: sensor.grid_power }, power: { entity: sensor.grid_power, invert: true } }
  - { id: bat, type: battery, value: { entity: sensor.battery_soc }, power: { entity: sensor.battery_power } }
  - { id: home, type: home, value: { entity: sensor.house_power } }
  - { id: ev, type: load, name: Car, icon: "vi:ev-charger", value: { entity: sensor.wallbox_power } }
energy_graph: { show: true, period: today }
view: schema        # schema / list / compact / minimal
```

Without any configuration, the card finds the usual power entities by itself (PV, grid, battery, house).

## Questions and answers

**The flow goes the wrong way.**<br>
Your sensor has the opposite sign. Change *A positive value means* for that device (`invert: true` in YAML).

**Today shows a different number than my inverter.**<br>
Without an energy entity the card computes it from the power history. Add the daily kWh sensor to the part (`energy`).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Energie

**Typ karty:** `custom:vi-energy-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Tok energie v domě: fotovoltaika, střídač, síť, baterie, dům a spotřebiče jako auto nebo tepelné čerpadlo. Čáry se hýbou směrem, kterým energie teče, a jen tam, kde nějaký výkon je.

<p align="center"><img src="../snimky/navod-energy-cs.png" width="640" alt="Karta Energie"></p>

<p align="center">
  <img src="../snimky/navod-energy-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-energy-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-energy-4-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-energy-5-cs.jpg" height="300" alt="">
</p>

## Váš dům jako schéma

Tok energie nakreslíte přímo na fotku **svého** domu. V editoru zvolte *Schéma → Vlastní (obrázek)*, nahrajte fotku rovnou z telefonu nebo počítače (nebo nechte vestavěnou) a klepněte na **✎ Upravit schéma**: klepáním vedete každou čáru – od panelů na střeše přes střídač a baterii k autu, tepelnému čerpadlu a bazénu – a hodnoty položíte k zařízením. Čáry se pak pohybují ve směru toku a jen když teče, v barvě zdroje. Body se k sobě přichytávají a šipkami je doladíte.

## Co umí

- **Dvě schémata:** *Zjednodušené* si dlaždice samo rozmístí a propojí; *Vlastní* kreslí toky na fotku domu (jedna je vestavěná, nebo dáš svou).
- Přepínač **Teď / Dnes** mezi výkonem a energií od půlnoci.
- **Soběstačnost** spočítaná kartou, bez šablon.
- **Baterie** s ikonou úrovně a barvami; **barvy toků** podle zdroje.
- Graf výkonu, stavové štítky (nízký tarif, výpadek), tlačítka jako Nabíjet ze sítě.
- **Obvyklé entity najde sama** po vložení.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Řádky** – řádky (`view: list`).
- **Zjednodušená** – souhrn nebo dlaždice (`view: compact`).
- **Minimalistická** – pilulka nebo kruh (`view: minimal`).

## V editoru

Tužka na kartě → sekce → pole:

- **Schéma:** Zjednodušená, Vlastní (obrázek), Animace toku, Rychlost animace, Tloušťka toku, ✎ Upravit schéma, Entita výkonu, Kladná hodnota znamená.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

Celá ukázka je v [docs/priklady/vi-energy-card.yaml](../priklady/vi-energy-card.yaml). Zkráceně:

```yaml
type: custom:vi-energy-card
parts:
  - { id: pv, type: pv, value: { entity: sensor.fve_vykon } }
  - { id: grid, type: grid, value: { entity: sensor.sit_vykon }, power: { entity: sensor.sit_vykon, invert: true } }
  - { id: bat, type: battery, value: { entity: sensor.baterie_soc }, power: { entity: sensor.baterie_vykon } }
  - { id: home, type: home, value: { entity: sensor.dum_vykon } }
  - { id: ev, type: load, name: Auto, icon: "vi:ev-charger", value: { entity: sensor.wallbox_vykon } }
energy_graph: { show: true, period: today }
view: schema        # schema / list / compact / minimal
```

Bez nastavení karta sama najde obvyklé entity výkonu (FVE, síť, baterie, dům).

## Časté otázky

**Tok jde obráceně.**<br>
Tvoje čidlo má opačné znaménko. U zařízení změň, co znamená kladná hodnota (v YAML `invert: true`).

**Dnes ukazuje jiné číslo než střídač.**<br>
Bez entity energie ho karta počítá z historie výkonu. Doplň k části denní čidlo v kWh (`energy`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
