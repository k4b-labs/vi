<a id="english"></a>

# Home battery

**Card type:** `custom:vi-storage-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Home storage and BMS for a solar installation: state of charge with target and reserve, charging or discharging, time estimate, daily statistics, graph, battery cells with balancing, inverter modes, charging from the grid, discharging and target SoC.

<p align="center"><img src="../snimky/navod-storage-en.png" width="380" alt="Home battery"></p>

<p align="center">
  <img src="../snimky/navod-storage-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **State of charge** with marks for the target and the reserve, and an estimate of when it is full or empty.
- **Control:** inverter mode, charging from the grid, discharging, target SoC and reserve.
- **Cells:** voltages as bars, the difference in mV, balancing and a warning.
- **Manual charging up to a level:** one tap starts charging, a *Charge to* slider appears and Vi stops charging when the battery reaches it – even with the card closed or after a restart of Home Assistant.
- **Blocks:** add more blocks of presets and values, each with its own background, and put them in any order.
- **Daily statistics,** temperature, health and cycles, plus a graph. Point at the graph to read the values.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and charge bar.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Battery state of charge (%), Find the device's entities, Power, Invert power sign, Capacity (kWh or entity), Inverter mode, Charge to, Reserve, Grid charge, Discharge, **Manual charging**, Cell voltage sensors, Warn from difference (mV).
- **Content:** label, value and preset name above the slider; **Card elements:** Graph, Graph shows, Cells, Slider, Presets, Values; **Status chips:** Balancing.
- **Presets and values:** two sections, *Presets* and *Values*. Each block (Presets 1, Presets 2, Values 1…) can be hidden as a whole and has its own list and width; block 1 holds what the card found itself. Drag an item with ⠿ into another block of the same kind. + Preset block, + Value block.
- **Layout:** order of the parts and blocks.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-storage-card
entity: sensor.battery_state_of_charge
invert_power: true
capacity: 10.2
graph_source: power
```

The state-of-charge sensor is enough; power, daily energy, temperature, health, cycles, cells, balancing, inverter mode, target SoC and reserve of the same device are found automatically. More examples (hand-picked controls and cells, a script as a preset): [`../priklady/vi-storage-card.yaml`](../priklady/vi-storage-card.yaml).

## Manual charging

Editor → Entities → **Manual charging**. Vi suggests the steps when it knows the inverter; otherwise choose what starts and what stops charging (a select, switch, button or script):

```yaml
manual_charge:
  start:
    - { entity: select.inverter_use_mode, value: Manual Mode }
    - { entity: select.inverter_manual_mode, value: Force Charge }
  stop:
    - { entity: select.inverter_manual_mode, value: Stop Charge and Discharge }
    - { entity: select.inverter_use_mode, value: Self Use Mode }
  delay: 5        # seconds between the stop steps
  target: 80      # default target; empty = the last used one, 100 % the first time
  hold: 60        # minutes to stay at 100 % before stopping (0 = stop at once)
```

The mode button that matches a start step becomes the manual charging button. Tap it again to stop earlier. The slider changes only the target in Vi, nothing is written to the inverter. If the inverter does not confirm the stop, Vi repeats it every minute. If someone switches the inverter to another mode meanwhile, Vi stops watching, keeps the chosen mode and only cancels the waiting charge command. While manual charging is set up, a charge limit found automatically is not shown as a second slider. With the target 100 % charging stays on for another hour (`hold`), so that the battery is really full and balanced; the slider shows until when. A lower target stops at once. Charging also ends after 24 hours at the latest.

Some inverters (SolaX) refuse every command while they are locked; the card then says so. Unlock the inverter, or add its lock (`Unlocked`) as the first start step: Vi waits the `delay` after it and does not mind when the inverter locks itself again.

## Blocks

```yaml
blocks:
  - { id: b1, kind: values, items: [{ entity: sensor.battery_charged_today }, { entity: sensor.battery_discharged_today }] }
  - { id: b2, kind: presets, width: fill, items: [{ entity: input_boolean.winter_mode, action: toggle }] }
order: [charge, 'block:b1', graph, presets, 'block:b2']
```

## Options

| Option | Description |
| --- | --- |
| `entity` | State of charge sensor (%). |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find the other entities of the same device (default `true`). |
| `power_entity`, `invert_power` | Battery power (positive = charging); `invert_power` for integrations that report charging as negative. |
| `charge_today_entity`, `discharge_today_entity` | Energy charged and discharged today. |
| `temperature_entity`, `soh_entity`, `cycles_entity` | Temperature, state of health and cycle count. |
| `mode_entity` | Inverter mode (a `select`: charge from grid, discharge, self-consumption, backup …). |
| `target_entity`, `reserve_entity` | Target SoC (slider and marker) and reserve (minimum SoC). |
| `force_charge_entity`, `discharge_entity` | Switch or button for "charge from grid" and "discharge" when the inverter has no mode. |
| `balancing_entity` | Binary sensor of cell balancing. |
| `cells`, `cell_warn` | List of cell voltage sensors (otherwise found automatically) and the difference in mV that triggers a warning (default 50). |
| `capacity` | Capacity in kWh (a number or an entity) for the time estimate. |
| `graph_source` | Mini graph of `soc` (default) or `power`. |
| `manual_charge` | Manual charging up to a level, see above. |
| `presets` | Own presets, e.g. a script for a service without an entity. |
| `values`, `values_auto` | Own values; `values_auto: false` = only this list, without the values found automatically. |
| `attribute: last_full` | In a value: when the battery was last charged to 100% (99% or more, from the statistics of the last year). |
| `name_off`, `icon_off` | In a preset: name and icon when its entity is off (*Winter mode* / *Summer mode*). |
| `blocks` | More blocks of presets (`kind: presets`) and values (`kind: values`); `show: false` hides a block. |
| `values_width` | `rows`, `fixed`, `inline`, `custom`; also `width` of a value block. |
| `presets_rows`, `values_rows` | With width `custom`: items per row, e.g. `"1, 3, 2"`; in a block `rows`. |
| `values_edges` | With width `custom`: spread each row over the card width (first value left, last right). |
| `mini_graph` | `show`, `hours` (1, 6, 24, 168), `x_axis: time`, `y_axis: minmax` or `grid`, `color`, `kind`, `smooth`, `gradient`, `min`, `max`, `height`. |
| `chips` | `balancing: false` hides the Balancing chip. |
| `elements` | Show or hide parts, e.g. `cells: false`. |
| `layout` | `compact` (header and charge bar) or `minimal` (small tile). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Start with the state-of-charge sensor only and add entities by hand where the automatic search misses something.
- If charging shows as discharging, turn on `invert_power`.
- Fill in `capacity` to get an estimate of the remaining time.

## Questions and answers

**What is the difference from the Batteries card?**<br>
This card is for one home battery with an inverter. The Batteries card lists batteries in sensors, remotes and phones.

**There is no time estimate.**<br>
Fill in `capacity` in kWh; without it the time cannot be computed.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Domácí baterie

**Typ karty:** `custom:vi-storage-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Domácí úložiště a BMS u fotovoltaiky: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, denní statistiky, graf, články s vyvažováním, režimy střídače, nabití ze sítě, vybíjení a cílové SoC.

<p align="center"><img src="../snimky/navod-storage-cs.png" width="380" alt="Karta Domácí baterie"></p>

<p align="center">
  <img src="../snimky/navod-storage-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-storage-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Úroveň nabití** se značkami cíle a rezervy a odhad, kdy bude plno nebo prázdno.
- **Ovládání:** režim střídače, nabíjení ze sítě, vybíjení, cílové nabití a rezerva.
- **Články:** napětí jako sloupky, rozdíl v mV, balancování a varování.
- **Ruční nabíjení do zvolené úrovně:** ťuknutím se nabíjení spustí, objeví se posuvník *Nabít do* a Vi ho po dosažení cíle samo vypne – i se zavřenou kartou a po restartu Home Assistantu.
- **Bloky:** další bloky předvoleb a hodnot, každý s vlastním pozadím a v libovolném pořadí.
- **Denní statistika,** teplota, zdraví a cykly, k tomu graf. Najetím na graf se ukážou hodnoty.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a proužek nabití.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Stav nabití baterie (%), Najít entity zařízení, Výkon, Otočit znaménko výkonu, Kapacita (kWh nebo entita), Režim střídače, Nabít do, Rezerva, Nabít ze sítě, Vybíjet, **Ruční nabíjení**, Čidla napětí článků, Varovat od rozdílu (mV).
- **Obsah:** popisek, hodnota a název předvolby u posuvníku; **Prvky karty:** Graf, Graf ukazuje, Články, Posuvník, Předvolby, Další hodnoty; **Stavové štítky:** Vyvažuje.
- **Předvolby a hodnoty:** dvě sekce, *Předvolby* a *Hodnoty*. Každý blok (Předvolby 1, Předvolby 2, Hodnoty 1…) jde celý vypnout a má svůj seznam a šířku; blok 1 je to, co karta našla sama. Položku přetáhneš za ⠿ i do jiného bloku stejného druhu. + Blok předvoleb, + Blok hodnot.
- **Rozložení:** pořadí částí a bloků.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-storage-card
entity: sensor.battery_state_of_charge
invert_power: true
capacity: 10.2
graph_source: power
```

Stačí čidlo stavu nabití; výkon, energie dnes, teplota, zdraví, cykly, články, vyvažování, režim střídače, cílové SoC a rezerva téhož zařízení se najdou samy. Další příklady (ručně zvolené ovládání a články, skript jako předvolba): [`../priklady/vi-storage-card.yaml`](../priklady/vi-storage-card.yaml).

## Ruční nabíjení

Editor → Entity → **Ruční nabíjení**. Když Vi střídač zná, kroky navrhne; jinak vyber, co nabíjení zapne a co vypne (výběr, přepínač, tlačítko nebo skript):

```yaml
manual_charge:
  start:
    - { entity: select.inverter_use_mode, value: Manual Mode }
    - { entity: select.inverter_manual_mode, value: Force Charge }
  stop:
    - { entity: select.inverter_manual_mode, value: Stop Charge and Discharge }
    - { entity: select.inverter_use_mode, value: Self Use Mode }
  delay: 5        # sekundy mezi kroky vypnutí
  target: 80      # výchozí cíl; prázdné = naposledy použitý, poprvé 100 %
  hold: 60        # kolik minut držet 100 %, než se nabíjení vypne (0 = hned)
```

Tlačítko režimu, které odpovídá některému kroku zapnutí, se změní na ruční nabíjení. Druhým ťuknutím ho vypneš dřív. Posuvník mění jen cíl ve Vi, do střídače se nic nezapisuje. Když střídač vypnutí nepotvrdí, Vi ho každou minutu zopakuje. Když mezitím někdo přepne střídač do jiného režimu, Vi hlídání ukončí, zvolený režim nechá být a jen zruší čekající povel k nabíjení. S nastaveným ručním nabíjením se automaticky nalezený limit nabíjení neukazuje jako druhý posuvník. S cílem 100 % nabíjení běží ještě hodinu (`hold`), ať je baterie opravdu plná a vyrovnaná; posuvník ukáže, dokdy. Nižší cíl se vypne hned. Nabíjení skončí nejpozději po 24 hodinách.

Některé střídače (SolaX) odmítnou každý příkaz, dokud jsou uzamčené; karta to pak napíše. Střídač odemkni, nebo přidej jeho zámek (`Unlocked`) jako první krok zapnutí: Vi po něm počká `delay` a nevadí mu, když se střídač zase sám zamkne.

## Bloky

```yaml
blocks:
  - { id: b1, kind: values, items: [{ entity: sensor.baterie_dnes_nabito }, { entity: sensor.baterie_dnes_vybito }] }
  - { id: b2, kind: presets, width: fill, items: [{ entity: input_boolean.zimni_rezim, action: toggle }] }
order: [charge, 'block:b1', graph, presets, 'block:b2']
```

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Čidlo stavu nabití (%). |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít další entity téhož zařízení (výchozí `true`). |
| `power_entity`, `invert_power` | Výkon baterie (kladný = nabíjí); `invert_power` pro integrace, které nabíjení hlásí záporně. |
| `charge_today_entity`, `discharge_today_entity` | Energie nabitá a vybitá dnes. |
| `temperature_entity`, `soh_entity`, `cycles_entity` | Teplota, zdraví a počet cyklů. |
| `mode_entity` | Režim střídače (`select`: nabít ze sítě, vybíjet, vlastní spotřeba, záloha …). |
| `target_entity`, `reserve_entity` | Cílové SoC (posuvník a značka) a rezerva (minimální SoC). |
| `force_charge_entity`, `discharge_entity` | Spínač nebo tlačítko „nabít ze sítě“ a „vybíjet“, když střídač nemá režim. |
| `balancing_entity` | Binární čidlo vyvažování článků. |
| `cells`, `cell_warn` | Seznam čidel napětí článků (jinak se najdou samy) a rozdíl v mV, od kterého se varuje (výchozí 50). |
| `capacity` | Kapacita v kWh (číslo nebo entita) pro odhad času. |
| `graph_source` | Mini graf `soc` (výchozí) nebo `power`. |
| `manual_charge` | Ruční nabíjení do zvolené úrovně, viz výše. |
| `presets` | Vlastní předvolby, např. skript pro službu bez entity. |
| `values`, `values_auto` | Vlastní hodnoty; `values_auto: false` = jen tento seznam, bez automaticky nalezených. |
| `attribute: last_full` | V hodnotě: kdy byla baterie naposledy nabitá na 100 % (99 % a víc, ze statistik za poslední rok). |
| `name_off`, `icon_off` | V předvolbě: název a ikona, když je její entita vypnutá (*Zimní režim* / *Letní režim*). |
| `blocks` | Další bloky předvoleb (`kind: presets`) a hodnot (`kind: values`); `show: false` blok skryje. |
| `values_width` | `rows`, `fixed`, `inline`, `custom`; u bloku hodnot `width`. |
| `presets_rows`, `values_rows` | Se šířkou `custom`: počet v řadách, např. `"1, 3, 2"`; v bloku `rows`. |
| `values_edges` | Se šířkou `custom`: řada přes celou šířku karty (první hodnota vlevo, poslední vpravo). |
| `mini_graph` | `show`, `hours` (1, 6, 24, 168), `x_axis: time`, `y_axis: minmax` nebo `grid`, `color`, `kind`, `smooth`, `gradient`, `min`, `max`, `height`. |
| `chips` | `balancing: false` skryje štítek Vyvažuje. |
| `elements` | Zobrazení částí, např. `cells: false`. |
| `layout` | `compact` (záhlaví a proužek nabití) nebo `minimal` (malá dlaždice). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Začni jen čidlem stavu nabití a entity doplň ručně tam, kde je automatické hledání nenašlo.
- Když se nabíjení zobrazuje jako vybíjení, zapni `invert_power`.
- Vyplň `capacity`, ať karta odhadne zbývající čas.

## Časté otázky

**Čím se liší od karty Baterie?**<br>
Tahle je pro jedno domácí úložiště se střídačem. Karta Baterie vypisuje baterie v čidlech, ovladačích a telefonech.

**Chybí odhad času.**<br>
Vyplň `capacity` v kWh; bez ní se čas nedá spočítat.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
