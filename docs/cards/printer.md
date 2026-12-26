<a id="english"></a>

# 3D printer

**Card type:** `custom:vi-printer-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

One card for Bambu Lab, OctoPrint, Moonraker / Klipper and PrusaLink printers: pick the print status sensor and the card finds the rest of the device by itself. It shows the time left and finish time, progress, nozzle, bed and chamber temperatures with targets while heating, layers, the print name, a picture of the model or a camera snapshot, and Pause, Resume and Stop.

<p align="center"><img src="../snimky/navod-printer-en.png" width="380" alt="3D printer"></p>

<p align="center">
  <img src="../snimky/navod-printer-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-printer-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-printer-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Time left, finish time and progress,** layers and the name of the print.
- **Nozzle, bed and chamber** temperatures, with the target while heating.
- **Picture of the model** while printing, or a camera snapshot.
- **Pause, Resume and Stop;** Stop always asks first.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and progress.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Printer, Picture, Find the device's entities, Print status, Time left / finish time, Nozzle, Bed, Chamber, Camera, Door.
- **Presets and values:** Device buttons.
- **Content → Card elements:** Time left and progress, Picture on the card.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-printer-card
entity: sensor.x1c_print_status
```

More examples (camera, own sensors, compact): [`../priklady/vi-printer-card.yaml`](../priklady/vi-printer-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Print status sensor (or any entity of the printer). |
| `auto_find` | Find the other entities of the same device (default `true`). |
| `view` | `auto` (default: model picture while printing), `model`, `camera` (a snapshot every 10 s) or `none`. |
| `status_entity`, `program_entity`, `remaining_entity`, `progress_entity` | Own status, print name, time left (minutes or finish time) and progress in %. |
| `nozzle_entity`, `bed_entity`, `chamber_entity` | Own temperature sensors. |
| `layer_entity`, `total_layers_entity` | Current layer and number of layers. |
| `image_entity`, `camera_entity` | Model picture (image or camera) and camera. |
| `door_entity`, `power_entity` | Door sensor (chip) and power in W. |
| `device_buttons` | Pause / Resume and Stop of the printer while printing (default `true`). Stop always asks first. |
| `layout` | `normal`, `compact` or `minimal`. |
| `values`, `presets`, `status`, `actions`, `order` | Like on the other Vi cards. |

Emergency stop and restart buttons are never added by themselves. Live video is in the [Camera](camera.md) card.

## Questions and answers

**My printer is not found.**<br>
Pick the status, progress and time sensors by hand; any integration with such sensors works.

**Why is there no emergency stop?**<br>
On purpose: it is too easy to press by accident. You can add it yourself as a preset with a confirmation.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# 3D tiskárna

**Typ karty:** `custom:vi-printer-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Jedna karta pro tiskárny Bambu Lab, OctoPrint, Moonraker / Klipper a PrusaLink: vyberte čidlo stavu tisku a zbytek zařízení si karta najde sama. Ukazuje zbývající čas a kdy bude hotovo, průběh, teploty trysky, podložky a komory (při nahřívání i cíl), vrstvy, název výtisku, obrázek modelu nebo snímek z kamery a tlačítka Pauza, Pokračovat a Stop.

<p align="center"><img src="../snimky/navod-printer-cs.png" width="380" alt="3D tiskárna"></p>

<p align="center">
  <img src="../snimky/navod-printer-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-printer-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-printer-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Zbývající čas, konec a průběh,** vrstvy a název tisku.
- Teploty **trysky, podložky a komory,** při nahřívání i s cílem.
- **Obrázek modelu** při tisku, nebo snímek z kamery.
- **Pauza, Pokračovat a Stop;** Stop se vždy nejdřív zeptá.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a průběh.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Tiskárna, Obrázek, Najít entity zařízení, Stav tisku, Zbývá / hotovo v, Tryska, Podložka, Komora, Kamera, Dveře.
- **Předvolby a hodnoty:** Tlačítka zařízení.
- **Obsah → Prvky karty:** Zbývá a průběh, Obrázek na kartě.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-printer-card
entity: sensor.x1c_print_status
```

Další příklady (kamera, vlastní čidla, zjednodušená): [`../priklady/vi-printer-card.yaml`](../priklady/vi-printer-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Čidlo stavu tisku (nebo jiná entita tiskárny). |
| `auto_find` | Najít ostatní entity téhož zařízení (výchozí `true`). |
| `view` | `auto` (výchozí: obrázek modelu při tisku), `model`, `camera` (snímek každých 10 s) nebo `none`. |
| `status_entity`, `program_entity`, `remaining_entity`, `progress_entity` | Vlastní stav, název výtisku, zbývající čas (minuty nebo čas konce) a průběh v %. |
| `nozzle_entity`, `bed_entity`, `chamber_entity` | Vlastní čidla teplot. |
| `layer_entity`, `total_layers_entity` | Aktuální vrstva a počet vrstev. |
| `image_entity`, `camera_entity` | Obrázek modelu (image nebo camera) a kamera. |
| `door_entity`, `power_entity` | Čidlo dveří (štítek) a příkon ve W. |
| `device_buttons` | Při tisku tlačítka tiskárny Pauza / Pokračovat a Stop (výchozí `true`). Stop se vždy nejdřív zeptá. |
| `layout` | `normal`, `compact` nebo `minimal`. |
| `values`, `presets`, `status`, `actions`, `order` | Jako u ostatních karet Vi. |

Nouzové zastavení a restart karta sama nikdy nepřidá. Živé video je v kartě [Kamera](camera.md#cesky).

## Časté otázky

**Moji tiskárnu karta nenajde.**<br>
Vyber stav, průběh a čas ručně; funguje každá integrace, která taková čidla má.

**Proč chybí nouzové zastavení?**<br>
Schválně: snadno se zmáčkne omylem. Můžeš ho přidat jako předvolbu s potvrzením.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
