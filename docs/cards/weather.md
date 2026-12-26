<a id="english"></a>

# Weather card

**Card type:** `custom:vi-weather-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

The current temperature, an hourly forecast with precipitation, a daily forecast with temperature bars and a chip that tells when it will rain.

<p align="center"><img src="../snimky/navod-weather-en.png" width="380" alt="Weather card"></p>

<p align="center">
  <img src="../snimky/navod-weather-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-weather-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-weather-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Hours and days** as columns, rows or a graph; tapping a day shows its hours.
- **Own thermometer** instead of the temperature from the forecast.
- **Radar** as an image and **minute-by-minute rain** for the next hour.
- **Values** such as feels like, wind, UV, sunrise and sunset.
- Animated Vi weather icons or your own icon set.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – the temperature and four days.
- **Minimal** (`layout: minimal`) – an icon and the temperature.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Weather, Own outdoor thermometer, Rain radar (image), Minute-by-minute rain (source).
- **Content:** Hours and days, Number of hours, Show hours as, Number of days, Show days as, Rain as, Temperature decimals.
- **Content → Card elements:** Chip with next rain, Precipitation in forecast, Details after tapping an hour, Sunrise and sunset in hours.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-weather-card
entity: weather.home
temperature_entity: sensor.outdoor_temperature   # your own thermometer (optional)
radar_entity: camera.radar                 # radar as an image (optional)
forecast_view: both                        # both | switch (a Hourly / Daily switch)
forecast_first: hourly                     # hourly | daily: left in the switch and shown first
hours: 12
hours_style: columns                       # columns | rows | graph
hours_carousel: true                       # false = columns wrap into rows (also days_carousel)
days: 5                                    # up to 16, depending on the weather source
days_style: rows                           # rows | columns | graph
skip_today: false                          # true = days from tomorrow only
header_clock: false                        # true = clock and date instead of the name
minutes_entity: sensor.minute_precipitation  # rain in the next hour (OpenWeatherMap or a sensor with a list)
animated_icon: false                       # the header icon moves even when icon animations are off
icon_folder: /local/weather                # custom icons: rainy.svg, sunny.png... Vi draws the missing ones
hour_detail: rain                          # rain | wind
rain_value: auto                           # auto | amount | chance
decimals: 0
elements:
  hourly: true                             # false = days only
  daily: true                              # false = hours only
  sun: true                                # sunrise and sunset among the hours
  hour_tap: true                           # tapping an hour shows its details
  rain_note: true                          # a label for when it will rain
status:                                    # warnings as labels
  - kind: custom
    entity: binary_sensor.warning
    name: Strong wind
```

The rain label from the forecast can also be added to other cards: on **Blinds** and **Security**, `status: [{ kind: rain, entity: weather.home }]` (on Security only with a window open). Sunrise and sunset are also available in More values (`{ entity: sun.sun, attribute: next_setting }`), and the Photo frame can draw weather icons (`weather_icons: vi`).

The simplified layout (`layout: compact`) shows the temperature and four days, the minimalist one (`layout: minimal`) an icon and the temperature. The values under the header (feels like, wind, humidity, UV...) are changed in Presets and values → More values.

## Questions and answers

**The hours are missing.**<br>
Your weather source offers only a daily forecast. Try another integration; the built-in Met.no has hours.

**Can other cards warn about rain?**<br>
Yes, add `status: [{ kind: rain, entity: weather.home }]` to Blinds or Security.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Počasí

**Typ karty:** `custom:vi-weather-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Aktuální teplota, hodinová předpověď se srážkami, denní předpověď s proužky teplot a štítek, který řekne, kdy bude pršet.

<p align="center"><img src="../snimky/navod-weather-cs.png" width="380" alt="Karta Počasí"></p>

<p align="center">
  <img src="../snimky/navod-weather-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-weather-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-weather-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Hodiny a dny** jako sloupce, řádky nebo graf; ťuknutí na den ukáže jeho hodiny.
- **Vlastní teploměr** místo teploty z předpovědi.
- **Radar** jako obrázek a **déšť po minutách** na další hodinu.
- **Hodnoty** jako pocitová teplota, vítr, UV, východ a západ slunce.
- Animované ikony počasí Vi nebo vlastní sada ikon.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – teplota a čtyři dny.
- **Minimalistická** (`layout: minimal`) – ikona a teplota.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Počasí, Vlastní teploměr venku, Radar srážek (obrázek), Déšť po minutách (zdroj).
- **Obsah:** Hodiny a dny, Počet hodin, Hodiny zobrazit, Počet dní, Dny zobrazit, Srážky jako, Desetinná místa teploty.
- **Obsah → Prvky karty:** Štítek, kdy bude pršet, Srážky v předpovědi, Podrobnosti po ťuknutí na hodinu, Východ a západ slunce v hodinách.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-weather-card
entity: weather.domov
temperature_entity: sensor.teplota_venku   # vlastní teploměr (volitelné)
radar_entity: camera.radar                 # radar jako obrázek (volitelné)
forecast_view: both                        # both | switch (přepínač Hodiny / Dny)
forecast_first: hourly                     # hourly | daily: v přepínači vlevo a zobrazené první
hours: 12
hours_style: columns                       # columns | rows (po řádcích) | graph (graf)
hours_carousel: true                       # false = sloupce se zalomí do řádků (i days_carousel)
days: 5                                    # až 16, podle zdroje počasí
days_style: rows                           # rows | columns | graph
skip_today: false                          # true = dny až od zítřka
header_clock: false                        # true = hodiny a datum místo názvu
minutes_entity: sensor.srazky_po_minutach  # déšť v příští hodině (OpenWeatherMap nebo senzor se seznamem)
animated_icon: false                       # ikona v záhlaví se hýbe, i když jsou animace ikon vypnuté
icon_folder: /local/pocasi                 # vlastní ikony: rainy.svg, sunny.png… chybějící nakreslí Vi
hour_detail: rain                          # rain | wind
rain_value: auto                           # auto | amount | chance
decimals: 0
elements:
  hourly: true                             # false = jen dny
  daily: true                              # false = jen hodiny
  sun: true                                # východ a západ slunce v hodinách
  hour_tap: true                           # ťuknutí na hodinu ukáže její podrobnosti
  rain_note: true                          # štítek, kdy bude pršet
status:                                    # výstrahy jako štítky
  - kind: custom
    entity: binary_sensor.vystraha
    name: Silný vítr
```

Štítek deště z předpovědi jde přidat i na jiné karty: u **Rolet** a **Zabezpečení** `status: [{ kind: rain, entity: weather.domov }]` (u Zabezpečení jen s otevřeným oknem). Východ a západ slunce jsou i v Dalších hodnotách (`{ entity: sun.sun, attribute: next_setting }`) a Fotorámeček umí kreslené ikony počasí (`weather_icons: vi`).

Zjednodušená (`layout: compact`) ukáže teplotu a čtyři dny, minimalistická (`layout: minimal`) ikonu a teplotu. Údaje pod záhlavím (pocitově, vítr, vlhkost, UV…) se mění v Předvolby a hodnoty → Další hodnoty.

## Časté otázky

**Chybí hodiny.**<br>
Tvůj zdroj počasí nabízí jen denní předpověď. Zkus jinou integraci; vestavěné Met.no hodiny má.

**Umí na déšť upozornit i jiné karty?**<br>
Ano, přidej `status: [{ kind: rain, entity: weather.home }]` k Roletám nebo Zabezpečení.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
