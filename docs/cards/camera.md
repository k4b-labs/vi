# Camera card (`custom:vi-camera-card`)

*[Česky](cs/camera.md) · [All cards](../../README.md#cards)*

A camera image (`camera` entity). The card shows a **snapshot refreshed every 10 s**, only while the card is visible (saves the tablet and the battery); the snapshot time is in the top left. **Tapping the image** opens a window with a large live image, and in the window a tap = full screen; a hold = HA details. Optionally a live image right on the card (HLS when both the camera and the browser support it, otherwise MJPEG through HA; it stops when the card scrolls out of view). Below the image are **switches** (a gate light, a gate - presets with any entity) and More values. **PTZ**: arrows and zoom over the image, each one is an HA action. **Motion sensor**: a Motion label and an outline around the image. The simplified layout = a row with a preview instead of an icon, the minimalist one = a tile with a preview.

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

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
