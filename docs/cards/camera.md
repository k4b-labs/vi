<a id="english"></a>

# Camera card

**Card type:** `custom:vi-camera-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A camera image (`camera` entity). The card shows a **snapshot refreshed every 10 s**, only while the card is visible (saves the tablet and the battery); the snapshot time is in the top left. **Tapping the image** opens a window with a large live image, and in the window a tap = full screen; a hold = HA details. Optionally a live image right on the card (HLS when both the camera and the browser support it, otherwise MJPEG through HA; it stops when the card scrolls out of view). Below the image are **switches** (a gate light, a gate - presets with any entity) and More values. **PTZ**: arrows and zoom over the image, each one is an HA action. **Motion sensor**: a Motion label and an outline around the image. The simplified layout = a row with a preview instead of an icon, the minimalist one = a tile with a preview.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Camera card](../snimky/kamera-380.png)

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

Proposal 39 (options, the default look is unchanged):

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

Examples: `docs/priklady/vi-camera-card.yaml`.

---

<a id="cesky"></a>

# Karta Kamera

**Typ karty:** `custom:vi-camera-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Obraz kamery (entita `camera`). Na kartě je **snímek obnovovaný po 10 s**, jen když je karta vidět (šetří tablet i baterii); vlevo nahoře čas snímku. **Ťuknutí na obraz** otevře okno s velkým živým obrazem, v okně ťuknutí = celá obrazovka; podržení = podrobnosti HA. Volitelně živý obraz přímo na kartě (HLS, když ho kamera i prohlížeč umí, jinak MJPEG přes HA; zastaví se, když karta zmizí z obrazovky). Pod obrazem **přepínače** (světlo u brány, brána – předvolby s libovolnou entitou) a Další hodnoty. **PTZ**: šipky a přiblížení přes obraz, každá je akce HA. **Čidlo pohybu**: štítek Pohyb a obrys obrazu. Zjednodušená podoba = řádek s náhledem místo ikony, minimalistická = dlaždice s náhledem.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Kamera](../snimky/kamera-380.png)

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

Návrh 39 (volby, výchozí vzhled beze změny):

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

Příklady: `docs/priklady/vi-camera-card.yaml`.
