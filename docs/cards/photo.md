# Photo frame card (`custom:vi-photo-card`)

*[Česky](cs/photo.md) · [All cards](../../README.md#cards)*

Photos from folders in **HA Media** (including subfolders), from URLs and from `image`, `camera` and `person` entities. The card shows only the photo. **Dragging** = next / previous, **holding** = pause, **tapping** = full screen (there another tap closes it, a hold shows the buttons). The **screensaver** shows photos with a clock across the whole screen after inactivity. Optionally a clock and a caption over the photo, buttons, a header, switches (below or over the photo), weather and More values (also over the photo). **Date and place from the photo** (EXIF, the place as an HA zone, nothing is sent to the internet), **memories** (this week in past years), choosing individual photos from Media in the editor. The screensaver supports a **motion sensor** and a **night mode**. The simplified and minimalist layouts show the current photo instead of an icon.

![Photo frame card](../snimky/foto-380.png)

```yaml
type: custom:vi-photo-card
folder: media-source://media_source/local/photos   # a list of folders works too
subfolders: true                 # default
photos:                          # additionally URLs or entities
  - /local/picture.jpg
  - camera.garden
interval: 20                     # seconds
sort: random                     # random | name | reverse | list (order in photos)
transition: fade                 # fade | slide | zoom | mix (random) | none
fit: auto                        # auto | cover | contain
aspect_ratio: '4:3'              # 4:3 | 16:9 | 1:1 | 3:4
clock: datetime                  # off | time | datetime
caption: folder_date             # none | folder | date | folder_date | name (date from the file name)
header_place: off                # off | above | overlay
screensaver: 5                   # minutes without touch, 0 = off
elements:
  controls: true                 # buttons on the photo
presets_place: overlay           # below | overlay (switches on the photo)
weather_entity: weather.home
values_place: overlay            # the first two More values on the photo
exif_date: true                  # date from the photo, otherwise from the name
show_place: true                 # HA zone in the caption
memories: first                  # off | first | only
motion_entity: binary_sensor.hallway
motion_mode: hide                # hide (motion hides the screensaver) | show (photos only with people)
night: clock                     # off | dim | clock
night_from: '22:00'
night_to: '06:00'
# night_entity: input_boolean.night
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
