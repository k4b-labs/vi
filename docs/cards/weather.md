# Weather card (`custom:vi-weather-card`)

*[Česky](cs/weather.md) · [All cards](../../README.md#cards)*

The current temperature, an hourly forecast with precipitation and a daily forecast with a temperature bar, a "Rain from 5:00 PM" label and a radar. Tapping a day shows its hours (if the forecast has no hours, its summary). The horizontal strips do not move on their own while you scroll the page.

![Weather card](../snimky/pocasi-380.png)

```yaml
type: custom:vi-weather-card
entity: weather.home
temperature_entity: sensor.outdoor_temperature   # your own thermometer (optional)
radar_entity: camera.radar                 # radar as an image (optional)
forecast_view: both                        # both | switch (a Hourly / Daily switch)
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

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
