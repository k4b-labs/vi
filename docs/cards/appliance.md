<a id="english"></a>

# Appliance

**Card type:** `custom:vi-appliance-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Washer, dryer, dishwasher and similar: program state, program, time left and finish time, progress bar and door. A chip tells you when the cycle is Done, has an error or the door is open. A plain appliance on a smart plug is recognised by its power draw.

<p align="center"><img src="../snimky/navod-appliance-en.png" width="380" alt="Appliance"></p>

<p align="center">
  <img src="../snimky/navod-appliance-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-appliance-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-appliance-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Program, time left and finish time** with a progress bar.
- **Done, error and open door** as chips.
- **Pause, Stop and Start** when the appliance offers them.
- **Works with a plain appliance** on a metering plug: running is recognised by the power draw.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one row with the progress.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Appliance, Kind, Find the device's entities, Program state, Program, Time left / finish time, Progress, Door, Power, Running above (W).
- **Presets and values:** Device buttons.
- **Content → Card elements:** Time left and progress.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-appliance-card
entity: switch.washer_plug
kind: washer
power_entity: sensor.washer_plug_power
power_threshold: 10
```

For smart appliances (Home Connect, SmartThings, LG ThinQ, Miele …) the program sensor alone is enough. More examples: [`../priklady/vi-appliance-card.yaml`](../priklady/vi-appliance-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Program state sensor, or a switch for an appliance on a smart plug. |
| `kind` | `washer`, `dryer`, `dishwasher` or `other` (icon and texts); by default guessed from the entity name. |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find the other sensors and buttons of the same device (default `true`). |
| `status_entity`, `program_entity` | Hand-picked state and program sensors. |
| `remaining_entity` | Time left (minutes, `H:MM:SS`) or finish time (timestamp). |
| `progress_entity` | Progress in %. |
| `door_entity` | Door binary sensor (on = open). |
| `power_entity`, `power_threshold` | Power sensor and the draw in W above which the appliance counts as running (default 5). |
| `device_buttons` | Device buttons (start, pause, stop) as presets (default `true`). |
| `presets_layout` | Layout of the preset buttons (default inline). |
| `elements` | Show or hide parts, e.g. `progress: false`. |
| `layout` | `compact` or `minimal` (small tile). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Give it the program-state sensor and the card finds time left, progress, door and buttons of the same device.
- An appliance without any smart features: put it on a metering plug and set `power_entity` and `power_threshold`.
- Set `kind` when the entity name does not reveal the appliance type.

## Questions and answers

**The plugged-in washer is shown as finished in the middle of a cycle.**<br>
The draw drops during soaking. Lower `power_threshold`.

**The time left is wrong.**<br>
The card shows what the appliance reports; many change the estimate during the program.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Spotřebič

**Typ karty:** `custom:vi-appliance-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Pračka, sušička, myčka a podobně: stav programu, program, zbývající čas a hotovo v, proužek průběhu a dveře. Štítek upozorní na Hotovo, chybu nebo otevřené dveře. Obyčejný spotřebič v chytré zásuvce se pozná podle příkonu.

<p align="center"><img src="../snimky/navod-appliance-cs.png" width="380" alt="Karta Spotřebič"></p>

<p align="center">
  <img src="../snimky/navod-appliance-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-appliance-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-appliance-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Program, zbývající čas a konec** s proužkem průběhu.
- **Hotovo, chyba a otevřená dvířka** jako štítky.
- **Pauza, Stop a Start,** když je spotřebič nabízí.
- **Funguje i obyčejný spotřebič** v měřicí zásuvce: běh se pozná podle příkonu.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – jeden řádek s průběhem.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Spotřebič, Druh, Najít entity zařízení, Stav programu, Program, Zbývá / hotovo v, Průběh, Dveře, Příkon, Běží nad (W).
- **Předvolby a hodnoty:** Tlačítka zařízení.
- **Obsah → Prvky karty:** Zbývá a průběh.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-appliance-card
entity: switch.pracka_zasuvka
kind: washer
power_entity: sensor.pracka_zasuvka_power
power_threshold: 10
```

U chytrých spotřebičů (Home Connect, SmartThings, LG ThinQ, Miele …) stačí čidlo stavu programu. Další příklady: [`../priklady/vi-appliance-card.yaml`](../priklady/vi-appliance-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Čidlo stavu programu, nebo spínač spotřebiče v chytré zásuvce. |
| `kind` | `washer`, `dryer`, `dishwasher` nebo `other` (ikona a texty); bez volby podle názvu entity. |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít další čidla a tlačítka téhož zařízení (výchozí `true`). |
| `status_entity`, `program_entity` | Ručně zvolené čidlo stavu a programu. |
| `remaining_entity` | Zbývající čas (minuty, `H:MM:SS`) nebo čas konce (timestamp). |
| `progress_entity` | Průběh v %. |
| `door_entity` | Binární čidlo dveří (zapnuto = otevřeno). |
| `power_entity`, `power_threshold` | Čidlo příkonu a příkon ve W, nad kterým spotřebič běží (výchozí 5). |
| `device_buttons` | Tlačítka zařízení (start, pauza, stop) jako předvolby (výchozí `true`). |
| `presets_layout` | Rozložení tlačítek předvoleb (výchozí v řádku). |
| `elements` | Zobrazení částí, např. `progress: false`. |
| `layout` | `compact` nebo `minimal` (malá dlaždice). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Zadej čidlo stavu programu; zbývající čas, průběh, dveře i tlačítka téhož zařízení karta najde sama.
- Spotřebič bez chytrých funkcí dej do zásuvky s měřením a nastav `power_entity` a `power_threshold`.
- `kind` nastav, když název entity druh spotřebiče neprozradí.

## Časté otázky

**Pračka v zásuvce se uprostřed praní ukáže jako hotová.**<br>
Při máčení příkon klesne. Sniž `power_threshold`.

**Zbývající čas nesedí.**<br>
Karta ukazuje, co hlásí spotřebič; mnohé odhad během programu mění.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
