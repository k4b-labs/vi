<a id="english"></a>

# Camera card

**Card type:** `custom:vi-camera-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A camera image that is gentle on the tablet: a snapshot refreshed only while you see the card, and live video on tap. Below the image there are switches such as the gate and its light.

<p align="center"><img src="../snimky/navod-camera-en.png" width="380" alt="Camera card"></p>

## What it can do

- **Live window** on tap, full screen on another tap, optional sound.
- **Live on the card** if you want (HLS, otherwise MJPEG); it stops when scrolled away.
- **Motion** chip, **last detections** and a window that opens on detection, also only at night.
- **Grid of cameras** in one card.
- **PTZ** arrows and zoom with any HA action, **recordings** of UniFi Protect, Frigate and Reolink.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a row with a preview.
- **Minimal** (`layout: minimal`) – a tile with a preview.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Camera (camera), Motion or person sensor, + Add camera, + Add sensor.
- **Content:** Image on the card, Refresh snapshot every (s), Aspect ratio, Image, Sound in the window.
- **Behaviour:** Camera control (PTZ), Open window on detection.
- **Layout:** Header, Above image, On image, Switches below the image, Recordings.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-camera-card
entity: camera.driveway
camera_view: auto                        # auto = snapshot (default), live = live image on the card
refresh: 10                              # snapshot refresh in seconds
aspect_ratio: "16:9"                     # 16:9 / 4:3 / 1:1 / auto (follows the camera)
fit: cover                               # cover = fill, contain = the whole image
motion_entity: binary_sensor.driveway_motion # Motion label and image outline
presets: [{ entity: light.gate, name: Light }, { entity: cover.gate, name: Gate }]
ptz:                                     # HA actions for up, down, left, right, zoom_in, zoom_out, home
  left: { action: perform-action, perform_action: onvif.ptz, target: { entity_id: camera.driveway }, data: { pan: LEFT } }
  right: { action: perform-action, perform_action: onvif.ptz, target: { entity_id: camera.driveway }, data: { pan: RIGHT } }
ptz_show: popup                          # popup (only in the window, default) / card / off
stream: auto                             # auto (HLS, otherwise MJPEG) / mjpeg
layout: compact                          # compact = a row with a preview, minimal = a tile with a preview
texts: { badge: false }                  # hide the Live label / snapshot time
```

More options (off by default):

```yaml
cameras:                                 # camera grid (without entity: the name "Cameras", the state is the count and motion)
  - { entity: camera.driveway, motion_entity: binary_sensor.driveway_motion }
  - camera.garden
grid: auto                               # auto / row / column / 2 / 3 / 4
grid_tap: expand                         # expand (over the card) / fullscreen / popup
detections: [binary_sensor.driveway_person, binary_sensor.driveway_vehicle]  # Last detections below the image
detections_count: 3
detect_popup: { close_after: 30, from: "22:00", to: "06:00" }        # a window with the live image after a detection
recordings_root: media-source://frigate  # Recordings: empty = automatic (UniFi Protect / Frigate / Reolink)
presets_place: overlay                   # switches on the image
presets_width: fill                      # switch width: fill (Auto) / fixed (Fixed) / none = One after another
header_place: overlay                    # header in small type over the image
thumb: wide                              # minimalist: a wide 16:9 preview
sound: false                             # no sound button in the window
elements: { camera_power: true, recordings: false, detections: false }
```

Security: `cameras:` (previews above the modes, a live image in the alarm window; for a camera `sensor:`). Lock: `camera_entity:` (a preview and a window with the live image), `by_entity:` and `texts: { by: false }` (who unlocked it and how). Media: `compact_cover: true` (album cover in the simplified layout).

Examples: [vi-camera-card.yaml](../priklady/vi-camera-card.yaml).

## Questions and answers

**The live image does not start.**<br>
The browser may not support the format of the camera. Set `stream: mjpeg`.

**The dashboard with many cameras is slow.**<br>
Keep snapshots (the default) and lengthen `refresh`; live video belongs in the window.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Kamera

**Typ karty:** `custom:vi-camera-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Obraz z kamery, který šetří tablet: snímek se obnovuje, jen když kartu vidíš, a živý obraz je po ťuknutí. Pod obrazem jsou přepínače, třeba brána a její světlo.

<p align="center"><img src="../snimky/navod-camera-cs.png" width="380" alt="Karta Kamera"></p>

## Co umí

- **Živé okno** po ťuknutí, dalším ťuknutím celá obrazovka, volitelně zvuk.
- **Živě i na kartě,** když chceš (HLS, jinak MJPEG); po odrolování se zastaví.
- Štítek **pohybu,** **poslední detekce** a okno, které se při detekci otevře, i jen v noci.
- **Mřížka kamer** v jedné kartě.
- Šipky a zoom **PTZ** s libovolnou akcí HA, **záznamy** z UniFi Protect, Frigate a Reolink.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – řádek s náhledem.
- **Minimalistická** (`layout: minimal`) – dlaždice s náhledem.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Kamera (camera), Čidlo pohybu nebo osoby, + Přidat kameru, + Přidat čidlo.
- **Obsah:** Obraz na kartě, Obnovit snímek po (s), Poměr stran, Obraz, Zvuk v okně.
- **Chování:** Ovládání kamery (PTZ), Při detekci otevřít okno.
- **Rozložení:** Záhlaví, Nad obrazem, Na obraze, Přepínače pod obrazem, Záznamy.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-camera-card
entity: camera.vjezd
camera_view: auto                        # auto = snímek (výchozí), live = živý obraz na kartě
refresh: 10                              # obnovení snímku v sekundách
aspect_ratio: "16:9"                     # 16:9 / 4:3 / 1:1 / auto (podle kamery)
fit: cover                               # cover = vyplnit, contain = celý obraz
motion_entity: binary_sensor.pohyb_vjezd # štítek Pohyb a obrys obrazu
presets: [{ entity: light.brana, name: Světlo }, { entity: cover.brana, name: Brána }]
ptz:                                     # akce HA pro up, down, left, right, zoom_in, zoom_out, home
  left: { action: perform-action, perform_action: onvif.ptz, target: { entity_id: camera.vjezd }, data: { pan: LEFT } }
  right: { action: perform-action, perform_action: onvif.ptz, target: { entity_id: camera.vjezd }, data: { pan: RIGHT } }
ptz_show: popup                          # popup (jen v okně, výchozí) / card / off
stream: auto                             # auto (HLS, jinak MJPEG) / mjpeg
layout: compact                          # compact = řádek s náhledem, minimal = dlaždice s náhledem
texts: { badge: false }                  # skrýt štítek Živě / čas snímku
```

Další volby (ve výchozím stavu vypnuté):

```yaml
cameras:                                 # mřížka kamer (bez entity: název „Kamery“, stav počet a pohyb)
  - { entity: camera.vjezd, motion_entity: binary_sensor.pohyb_vjezd }
  - camera.zahrada
grid: auto                               # auto / row / column / 2 / 3 / 4
grid_tap: expand                         # expand (přes kartu) / fullscreen / popup
detections: [binary_sensor.vjezd_person, binary_sensor.vjezd_vehicle]  # Poslední detekce pod obrazem
detections_count: 3
detect_popup: { close_after: 30, from: "22:00", to: "06:00" }        # okno s živým obrazem po detekci
recordings_root: media-source://frigate  # Záznamy: prázdné = automaticky (UniFi Protect / Frigate / Reolink)
presets_place: overlay                   # přepínače na obraze
presets_width: fill                      # šířka přepínačů: fill (Auto) / fixed (Pevná) / bez = Za sebou
header_place: overlay                    # záhlaví malým písmem přes obraz
thumb: wide                              # minimalistická: široký náhled 16 : 9
sound: false                             # bez tlačítka zvuku v okně
elements: { camera_power: true, recordings: false, detections: false }
```

Zabezpečení: `cameras:` (náhledy nad režimy, živý obraz v okně poplachu; u kamery `sensor:`). Zámek: `camera_entity:` (náhled a okno s živým obrazem), `by_entity:` a `texts: { by: false }` (kdo a čím odemkl). Audio: `compact_cover: true` (obal alba ve zjednodušené podobě).

Příklady: [vi-camera-card.yaml](../priklady/vi-camera-card.yaml).

## Časté otázky

**Živý obraz se nespustí.**<br>
Prohlížeč možná neumí formát kamery. Nastav `stream: mjpeg`.

**Nástěnka s mnoha kamerami je pomalá.**<br>
Nech snímky (výchozí) a prodluž `refresh`; živý obraz patří do okna.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
