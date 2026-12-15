# Karta Média (`custom:vi-media-card`)

*[English](../media.md) · [Všechny karty](../../../README.cs.md#karty)*

Receiver, reproduktor, soundbar a televize (media_player). Televize má ovladač se šipkami nebo touchpadem (zamčený touchpad nechá rolovat stránkou a nic nepošle, ťuknutí ho odemkne), tlačítka a aplikace; příkazy podle integrace TV. Kruhový ovladač (všechny styly) nastavuje hlasitost, pod ním − / ztlumení / +; přehrávač bez nastavení hlasitosti dostane jen − / +. Zdroje jsou předvolby (vybraný bílý, při mnoha zdrojích „Další zdroje“ v plovoucím seznamu), zvukové režimy řada tlačítek, oboje jde seřadit, skrýt a přejmenovat. Zóny (Hlavní | Zóna 2 | Obě), přehrávání (obal, název, ⏮ ⏯ ⏭, posuvník skladby), druhý oblouk (průběh skladby, Zóna 2, entita). Podoby: normální, zjednodušená, minimalistická a Přehrávač (obal vlevo / vpravo / nahoře / dole, roste do šířky i výšky).

![Karta Média](../../snimky/audio-380.png)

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
