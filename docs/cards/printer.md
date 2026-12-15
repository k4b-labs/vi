<a id="english"></a>

# 3D printer

**Card type:** `custom:vi-printer-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

One card for Bambu Lab, OctoPrint, Moonraker / Klipper and PrusaLink printers: pick the print status sensor and the card finds the rest of the device by itself. It shows the time left and finish time, progress, nozzle, bed and chamber temperatures with targets while heating, layers, the print name, a picture of the model or a camera snapshot, and Pause, Resume and Stop.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![3D printer card, 280 px](../snimky/tiskarna-280.png) | ![3D printer card, 380 px](../snimky/tiskarna-380.png) | ![3D printer card, 640 px](../snimky/tiskarna-640.png) |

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

---

<a id="cesky"></a>

# 3D tiskárna

**Typ karty:** `custom:vi-printer-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Jedna karta pro tiskárny Bambu Lab, OctoPrint, Moonraker / Klipper a PrusaLink: vyberte čidlo stavu tisku a zbytek zařízení si karta najde sama. Ukazuje zbývající čas a kdy bude hotovo, průběh, teploty trysky, podložky a komory (při nahřívání i cíl), vrstvy, název výtisku, obrázek modelu nebo snímek z kamery a tlačítka Pauza, Pokračovat a Stop.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta 3D tiskárna, 280 px](../snimky/tiskarna-280.png) | ![Karta 3D tiskárna, 380 px](../snimky/tiskarna-380.png) | ![Karta 3D tiskárna, 640 px](../snimky/tiskarna-640.png) |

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
