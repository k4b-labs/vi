# Karta Počasí (`custom:vi-weather-card`)

*[English](../weather.md) · [Všechny karty](../../../README.cs.md#karty)*

Teplota teď, předpověď po hodinách se srážkami a po dnech s pruhem teplot, štítek „Déšť od 17:00“ a radar. Ťuknutí na den ukáže jeho hodiny (bez hodin v předpovědi jeho souhrn). Vodorovné pásy se při rolování stránky samy neposunou.

![Karta Počasí](../../snimky/pocasi-380.png)

```yaml
type: custom:vi-weather-card
entity: weather.domov
temperature_entity: sensor.teplota_venku   # vlastní teploměr (volitelné)
radar_entity: camera.radar                 # radar jako obrázek (volitelné)
forecast_view: both                        # both | switch (přepínač Hodiny / Dny)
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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
