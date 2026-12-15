<a id="english"></a>

# Media card

**Card type:** `custom:vi-media-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A receiver, speaker, soundbar and TV (media_player). A TV has a remote with arrows or a touchpad (a locked touchpad lets you scroll the page and sends nothing, a tap unlocks it), buttons and apps; the commands depend on the TV integration. The round dial (all styles) sets the volume, with - / mute / + below it; a player without volume control gets only - / +. Sources are presets (the selected one is white; with many sources, "More sources" in a floating list), sound modes are a row of buttons, and both can be sorted, hidden and renamed. Zones (Main | Zone 2 | Both), playback (cover, title, ⏮ ⏯ ⏭, track slider), a second arc (track progress, Zone 2, an entity). Layouts: normal, simplified, minimalist and Player (cover on the left / right / top / bottom, grows in both width and height).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Media card](../snimky/audio-380.png)

```yaml
type: custom:vi-media-card
entity: media_player.receiver
volume: { max: 70, step: 2 }                  # maximum volume and the - / + step
sources: { list: [TV, Spotify, "NET RADIO"], names: { "NET RADIO": Radio }, max: 6 }
sound_modes: { list: [STEREO, MOVIE, MUSIC], names: { MOVIE: Movie } }
zones: [{ entity: media_player.receiver_zone_2, name: Terrace }]
second: progress                              # none / progress / zone / entity
playback: { show: playing }                   # playing / always / never
layout: player                                # compact / minimal / player
player: { cover: top }                        # left / right / top / bottom; volume: dial = with a round dial
eq:                                           # equalizer
  preset_entity: select.receiver_sound_preset
  bands: [{ entity: number.receiver_bass, name: Bass }, { entity: number.receiver_treble, name: Treble }]
  loudness_entity: switch.receiver_loudness
  display: popup                              # card / expand / popup / list
viz: { kind: bars, entity: sensor.microphone_db } # bars / wave / ring / bg
device_image: /local/receiver.png             # device image instead of the dial
tv:                                           # TV
  image_entity: camera.living_room_tv
  remote: remote.tv
  control: pad                                # arrows = arrows / pad = touchpad
  lock: tap                                   # tap = locked, tap to unlock (scrolling the page sends nothing) / always
  platform: auto                              # auto / androidtv_remote / androidtv / samsungtv / webostv / apple_tv / roku / philips_js / generic
  buttons: [back, home, menu, vol_down, mute, vol_up, { command: KEY_SOURCE, name: Input, icon: mdi:import }]
  apps: [{ name: Netflix, icon: mdi:netflix, activity: com.netflix.ninja }, { name: YouTube, source: YouTube }]
  commands: { select: KEY_ENTER }             # custom command names
group: { show: true }                         # speaker group
volume: { presets: [{ name: Night, value: 20 }] }
sleep: true                                   # sleep timer
```

---

<a id="cesky"></a>

# Karta Média

**Typ karty:** `custom:vi-media-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Receiver, reproduktor, soundbar a televize (media_player). Televize má ovladač se šipkami nebo touchpadem (zamčený touchpad nechá rolovat stránkou a nic nepošle, ťuknutí ho odemkne), tlačítka a aplikace; příkazy podle integrace TV. Kruhový ovladač (všechny styly) nastavuje hlasitost, pod ním − / ztlumení / +; přehrávač bez nastavení hlasitosti dostane jen − / +. Zdroje jsou předvolby (vybraný bílý, při mnoha zdrojích „Další zdroje“ v plovoucím seznamu), zvukové režimy řada tlačítek, oboje jde seřadit, skrýt a přejmenovat. Zóny (Hlavní | Zóna 2 | Obě), přehrávání (obal, název, ⏮ ⏯ ⏭, posuvník skladby), druhý oblouk (průběh skladby, Zóna 2, entita). Podoby: normální, zjednodušená, minimalistická a Přehrávač (obal vlevo / vpravo / nahoře / dole, roste do šířky i výšky).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Média](../snimky/audio-380.png)

```yaml
type: custom:vi-media-card
entity: media_player.receiver
volume: { max: 70, step: 2 }                  # nejvyšší hlasitost a krok − / +
sources: { list: [TV, Spotify, "NET RADIO"], names: { "NET RADIO": Rádio }, max: 6 }
sound_modes: { list: [STEREO, MOVIE, MUSIC], names: { MOVIE: Film } }
zones: [{ entity: media_player.receiver_zone_2, name: Terasa }]
second: progress                              # none / progress / zone / entity
playback: { show: playing }                   # playing / always / never
layout: player                                # compact / minimal / player
player: { cover: top }                        # left / right / top / bottom; volume: dial = s kruhovým ovladačem
eq:                                           # ekvalizér
  preset_entity: select.receiver_sound_preset
  bands: [{ entity: number.receiver_bass, name: Basy }, { entity: number.receiver_treble, name: Výšky }]
  loudness_entity: switch.receiver_loudness
  display: popup                              # card / expand / popup / list
viz: { kind: bars, entity: sensor.mikrofon_db } # bars / wave / ring / bg
device_image: /local/receiver.png             # obrázek zařízení místo ovladače
tv:                                           # televize
  image_entity: camera.obyvak_tv
  remote: remote.tv
  control: pad                                # arrows = šipky / pad = touchpad
  lock: tap                                   # tap = zamčený, ťuknutím odemknout (rolování stránky nic nepošle) / always
  platform: auto                              # auto / androidtv_remote / androidtv / samsungtv / webostv / apple_tv / roku / philips_js / generic
  buttons: [back, home, menu, vol_down, mute, vol_up, { command: KEY_SOURCE, name: Vstup, icon: mdi:import }]
  apps: [{ name: Netflix, icon: mdi:netflix, activity: com.netflix.ninja }, { name: YouTube, source: YouTube }]
  commands: { select: KEY_ENTER }             # vlastní názvy příkazů
group: { show: true }                         # skupina reproduktorů
volume: { presets: [{ name: Noc, value: 20 }] }
sleep: true                                   # časovač vypnutí
```
