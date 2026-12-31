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

- **Diagram:** Simplified, Custom (image), Flows (animation; speed by power, summed where flows join, or constant; speed multiplier; width), ✎ Edit schema, Power entity, A positive value means.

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
value_gap: 12       # extra px between icon and value (0–40); one tile: tile: { value_gap: 12 }
schema_marks:       # value pills in the schema
  - id: s1
    x: 260
    y: 90
    size: 200       # 20–600 %
    own: true
    entity: sensor.pv_power
    rows:           # more rows below the first one
      - { own: true, entity: sensor.house_power }
  - { id: s2, x: 260, y: 640, part: bat, free: true, battery: time }   # when the battery is full / how long it lasts
```

**Battery time in a pill** (*Edit schema* → Pills → Value from: a device → Battery → *Show: Time to full and empty*): while charging it shows the time when the battery will be full, while discharging how long until the reserve. It needs the battery's power entity and its capacity (`capacity: 11.6` in the battery part, kWh or an entity); `battery_reserve` is a number or an entity.

**Battery tile with power on top:** choose the power as *Value* and the charge in percent as *Line 1*. The icon segments, colour and time keep following the charge. If no line is in percent, pick *State of charge* in *What to show* (`soc: sensor.battery_soc`). The next segment blinks while charging; *Runs when* can set your own condition.

**Whole numbers** are shown without decimals (0 W, 5 kW); other numbers use the decimals you set (2.50 kW).

Without any configuration, the card finds the usual power entities by itself (PV, grid, battery, house).

## Questions and answers

**The flow goes the wrong way.**<br>
Your sensor has the opposite sign. Change *A positive value means* for that device (`invert: true` in YAML).

**One appliance has several meters (two heating elements and a pump, three phases).**<br>
In *Edit schema → the device → Power* choose the first entity and then *Add another entity*. The powers are added up on the tile, in the flows, in Today and in the graph; leave the value entity empty so the tile shows the sum. In YAML: `power: { entity: sensor.heater_1, add: [sensor.heater_2, sensor.pump] }`. *Energy today* works the same way.

**A clamp meter shows the wrong power (half or negative).**<br>
It measures a wire on a different phase than the one it is powered from. For a heating element use its *Apparent power* entity (VA) instead of *Power*: for a pure heater the two are practically the same, and it does not depend on the phase.

**Today shows a different number than my inverter.**<br>
Without an energy entity the card computes it from the power history. Add the daily kWh sensor to the part (`energy`).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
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

- **Schéma:** Zjednodušená, Vlastní (obrázek), Toky (animace; rychlost podle výkonu, ve spojených tocích podle součtu, nebo stálá; násobek; tloušťka), ✎ Upravit schéma, Entita výkonu, Kladná hodnota znamená.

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
value_gap: 12       # px navíc mezi ikonou a hodnotou (0–40); jedna dlaždice: tile: { value_gap: 12 }
schema_marks:       # pilulky s hodnotou ve schématu
  - id: s1
    x: 260
    y: 90
    size: 200       # 20–600 %
    own: true
    entity: sensor.pv_power
    rows:           # další řádky pod prvním
      - { own: true, entity: sensor.house_power }
  - { id: s2, x: 260, y: 640, part: bat, free: true, battery: time }   # kdy bude baterie nabitá / na jak dlouho vystačí
```

**Čas baterie v pilulce** (*Upravit schéma* → Pilulky → Hodnota ze: zařízení → Baterie → *Ukázat: Čas nabití a vybití*): při nabíjení ukáže, v kolik bude nabito, při vybíjení, za jak dlouho klesne na rezervu. Potřebuje entitu výkonu baterie a kapacitu (`capacity: 11.6` u části baterie, kWh nebo entita); `battery_reserve` je číslo nebo entita.

**Baterie s výkonem nahoře:** jako *Hodnotu* zvol výkon a do *Řádku 1* nabití v procentech. Dílky ikony, barva a čas se dál řídí nabitím. Když žádný řádek v procentech není, vyber v *Co zobrazit* *Nabití baterie* (`soc: sensor.baterie_soc`). Další dílek bliká při nabíjení; vlastní podmínku nastaví *Běží, když*.

**Celá čísla** se ukazují bez desetinných míst (0 W, 5 kW), ostatní s nastaveným počtem (2,50 kW).

Bez nastavení karta sama najde obvyklé entity výkonu (FVE, síť, baterie, dům).

## Časté otázky

**Tok jde obráceně.**<br>
Tvoje čidlo má opačné znaménko. U zařízení změň, co znamená kladná hodnota (v YAML `invert: true`).

**Jeden spotřebič má víc měřičů (dvě topné spirály a čerpadlo, tři fáze).**<br>
V *Upravit schéma → zařízení → Výkon* vyber první entitu a pak *Přidat další entitu*. Výkony se sečtou na dlaždici, v tocích, v zobrazení Dnes i v grafu; entitu hodnoty nech prázdnou, ať dlaždice ukazuje součet. V YAML: `power: { entity: sensor.spirala_1, add: [sensor.spirala_2, sensor.cerpadlo] }`. *Energie dnes* funguje stejně.

**Měřicí cívka ukazuje špatný výkon (polovinu nebo záporný).**<br>
Měří vodič na jiné fázi, než ze které je měřič napájený. U topné spirály vyber místo *Výkon* entitu *Zdánlivý výkon* (VA): u čistého topení je prakticky stejný a na fázi nezávisí.

**Dnes ukazuje jiné číslo než střídač.**<br>
Bez entity energie ho karta počítá z historie výkonu. Doplň k části denní čidlo v kWh (`energy`).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
