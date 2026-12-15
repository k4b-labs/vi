# Karta Fotorámeček (`custom:vi-photo-card`)

*[English](../photo.md) · [Všechny karty](../../../README.cs.md#karty)*

Fotky ze složek v **Médiích HA** (i s podsložkami), z adres a z entit `image`, `camera`, `person`. Na kartě je jen fotka. **Táhnutí** = další / předchozí, **podržení** = pozastavit, **ťuknutí** = celá obrazovka (tam další ťuknutí zavře, podržení ukáže tlačítka). **Spořič** ukáže po nečinnosti fotky s hodinami přes celou obrazovku. Volitelně hodiny a popisek přes fotku, tlačítka, záhlaví, přepínače (pod fotkou nebo na ní), počasí a Další hodnoty (i přes fotku). **Datum a místo z fotky** (EXIF, místo jako zóna HA, nic se neposílá na internet), **vzpomínky** (tento týden v minulých letech), výběr jednotlivých fotek z Médií v editoru. Spořič umí **čidlo pohybu** a **noční režim**. Zjednodušená a minimalistická podoba mají místo ikony aktuální fotku.

![Karta Fotorámeček](../../snimky/foto-380.png)

```yaml
type: custom:vi-photo-card
folder: media-source://media_source/local/fotky   # i seznam složek
subfolders: true                 # výchozí
photos:                          # navíc adresy nebo entity
  - /local/obrazek.jpg
  - camera.zahrada
interval: 20                     # sekundy
sort: random                     # random | name | reverse | list (pořadí v photos)
transition: fade                 # fade | slide | zoom | mix (náhodně) | none
fit: auto                        # auto | cover | contain
aspect_ratio: '4:3'              # 4:3 | 16:9 | 1:1 | 3:4
clock: datetime                  # off | time | datetime
caption: folder_date             # none | folder | date | folder_date | name (datum z názvu souboru)
header_place: off                # off | above | overlay
screensaver: 5                   # minuty bez dotyku, 0 = vypnuto
elements:
  controls: true                 # tlačítka na fotce
presets_place: overlay           # below | overlay (přepínače na fotce)
weather_entity: weather.doma
values_place: overlay            # první dvě Další hodnoty na fotce
exif_date: true                  # datum z fotky, jinak z názvu
show_place: true                 # zóna HA v popisku
memories: first                  # off | first | only
motion_entity: binary_sensor.chodba
motion_mode: hide                # hide (pohyb spořič schová) | show (fotky jen s lidmi)
night: clock                     # off | dim | clock
night_from: '22:00'
night_to: '06:00'
# night_entity: input_boolean.noc
```

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
