# Karta Kamera (`custom:vi-camera-card`)

*[English](../camera.md) · [Všechny karty](../../../README.cs.md#karty)*

Obraz kamery (entita `camera`). Na kartě je **snímek obnovovaný po 10 s**, jen když je karta vidět (šetří tablet i baterii); vlevo nahoře čas snímku. **Ťuknutí na obraz** otevře okno s velkým živým obrazem, v okně ťuknutí = celá obrazovka; podržení = podrobnosti HA. Volitelně živý obraz přímo na kartě (HLS, když ho kamera i prohlížeč umí, jinak MJPEG přes HA; zastaví se, když karta zmizí z obrazovky). Pod obrazem **přepínače** (světlo u brány, brána – předvolby s libovolnou entitou) a Další hodnoty. **PTZ**: šipky a přiblížení přes obraz, každá je akce HA. **Čidlo pohybu**: štítek Pohyb a obrys obrazu. Zjednodušená podoba = řádek s náhledem místo ikony, minimalistická = dlaždice s náhledem.

![Karta Kamera](../../snimky/kamera-380.png)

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
