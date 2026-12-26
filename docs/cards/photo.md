<a id="english"></a>

# Photo frame card

**Card type:** `custom:vi-photo-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A digital photo frame from your own pictures in Home Assistant Media, with a screensaver for a wall tablet. Nothing is sent to the internet.

<p align="center"><img src="../snimky/navod-photo-en.png" width="380" alt="Photo frame card"></p>

<p align="center">
  <img src="../snimky/navod-photo-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-photo-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-photo-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Photos** from folders including subfolders, from addresses and from `image`, `camera` and `person` entities.
- **Gestures:** drag for next / previous, hold to pause, tap for full screen.
- **Screensaver** with a clock after inactivity, a motion sensor and a night mode.
- **Date and place** from the photo (the place as a zone in HA) and **memories** – this week in past years.
- Clock, weather, values and switches over the photo.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a row with the current photo instead of the icon.
- **Minimal** (`layout: minimal`) – a tile with the current photo.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** + Pick a folder, + Pick photos from Media, + Add picture.
- **Content:** Next photo after (s), Order, Transition, Fit, Aspect ratio, Clock on the photo, Photo caption, Weather on the photo.
- **Behaviour:** Memories, Screensaver after (min).
- **Content → Card elements:** Buttons on the photo.
- **Layout:** Header, Title on photo.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**Where do I upload the photos?**<br>
Home Assistant → Media → My media, or copy them to the `media` folder.

**The screensaver does not start.**<br>
Set the minutes in Behaviour and keep the dashboard with the card open; the screensaver belongs to this card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Fotorámeček

**Typ karty:** `custom:vi-photo-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Digitální fotorámeček z tvých obrázků v Médiích Home Assistantu, se spořičem pro tablet na zdi. Nic se neposílá na internet.

<p align="center"><img src="../snimky/navod-photo-cs.png" width="380" alt="Karta Fotorámeček"></p>

<p align="center">
  <img src="../snimky/navod-photo-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-photo-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-photo-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Fotky** ze složek i podsložek, z adres a z entit `image`, `camera` a `person`.
- **Gesta:** tažení další / předchozí, podržení pauza, ťuknutí celá obrazovka.
- **Spořič** s hodinami po nečinnosti, čidlo pohybu a noční režim.
- **Datum a místo** z fotky (místo jako zóna v HA) a **vzpomínky** – tento týden v minulých letech.
- Hodiny, počasí, hodnoty a přepínače přes fotku.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – řádek s aktuální fotkou místo ikony.
- **Minimalistická** (`layout: minimal`) – dlaždice s aktuální fotkou.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** + Vybrat složku, + Vybrat fotky z Médií, + Přidat obrázek.
- **Obsah:** Další fotka po (s), Pořadí, Přechod, Výplň, Poměr stran, Hodiny na fotce, Popisek fotky, Počasí na fotce.
- **Chování:** Vzpomínky, Spořič po nečinnosti (min).
- **Obsah → Prvky karty:** Tlačítka na fotce.
- **Rozložení:** Záhlaví, Název na fotce.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

## Časté otázky

**Kam fotky nahraju?**<br>
Home Assistant → Média → Moje média, nebo je zkopíruj do složky `media`.

**Spořič se nespustí.**<br>
Nastav minuty v Chování a nech otevřenou nástěnku s kartou; spořič patří k této kartě.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
