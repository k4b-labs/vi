<a id="english"></a>

# Media card

**Card type:** `custom:vi-media-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A receiver, speaker, soundbar or TV (`media_player`). Volume is on the round dial, sources are presets and the album cover with playback is below. A TV gets a remote with arrows or a touchpad.

<p align="center"><img src="../snimky/navod-media-en.png" width="380" alt="Media card"></p>

<p align="center">
  <img src="../snimky/navod-media-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-media-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-media-4-en.jpg" height="300" alt="">
  <img src="../snimky/navod-media-5-en.jpg" height="300" alt="">
</p>

## What it can do

- **Safe volume:** a maximum, a step for − / + and volume presets.
- **Sources and sound modes** can be sorted, hidden and renamed.
- **Zones** (Main / Zone 2 / Both) and **speaker groups.**
- **TV remote:** arrows or touchpad, buttons and apps for Android TV, Samsung, LG webOS, Apple TV, Roku and Philips.
- **Equalizer,** favourites, sleep timer, shuffle and repeat, music visualizer.

## Layouts

- **Normal** – everything above, the default.
- **Player** (`layout: player`) – a large cover on any side.
- **Compact** (`layout: compact`) – header and volume.
- **Minimal** (`layout: minimal`) – a tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Player (media_player), Add player (TV, Kodi, console…), Add zone (another player).
- **Behaviour:** Highest volume (%), − / + step (%), Add volume preset, Sleep timer.
- **Presets and values:** Show sources, Sources display, Sources to show.
- **Playback:** Show playback, Album art, Track progress, Next track from queue, + Add item.
- **Layout:** Player, Round slider, Classic slider, Sources, Sound modes, Playback.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

## Questions and answers

**There is no volume dial, only − / +.**<br>
The player does not report its volume level, only steps.

**The TV buttons do nothing.**<br>
Choose the remote entity (`tv: { remote: … }`) and the platform by hand instead of *auto*.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Média

**Typ karty:** `custom:vi-media-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Receiver, reproduktor, soundbar nebo televize (`media_player`). Hlasitost je na kruhovém ovladači, zdroje jsou předvolby a pod nimi obal alba s přehráváním. Televize dostane ovladač se šipkami nebo touchpadem.

<p align="center"><img src="../snimky/navod-media-cs.png" width="380" alt="Karta Média"></p>

<p align="center">
  <img src="../snimky/navod-media-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-media-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-media-4-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-media-5-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Bezpečná hlasitost:** maximum, krok − / + a předvolby hlasitosti.
- **Zdroje a zvukové režimy** jde řadit, skrýt a přejmenovat.
- **Zóny** (Hlavní / Zóna 2 / Obě) a **skupiny reproduktorů.**
- **Ovladač televize:** šipky nebo touchpad, tlačítka a aplikace pro Android TV, Samsung, LG webOS, Apple TV, Roku a Philips.
- **Ekvalizér,** oblíbené, časovač vypnutí, náhodně a opakovat, vizualizace hudby.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Přehrávač** (`layout: player`) – velký obal na kterékoli straně.
- **Zjednodušená** (`layout: compact`) – záhlaví a hlasitost.
- **Minimalistická** (`layout: minimal`) – dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Přehrávač (media_player), Přidat přehrávač (TV, Kodi, konzole…), Přidat zónu (další přehrávač).
- **Chování:** Nejvyšší hlasitost (%), Krok − / + (%), Přidat předvolbu hlasitosti, Časovač vypnutí.
- **Předvolby a hodnoty:** Zobrazit zdroje, Zobrazení zdrojů, Kolik zdrojů ukázat.
- **Přehrávání:** Přehrávání ukázat, Obal alba, Průběh skladby, Další skladba z fronty, + Přidat položku.
- **Rozložení:** Přehrávač, Kruhový posuvník, Klasický posuvník, Zdroje, Zvukové režimy, Přehrávání.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

## Časté otázky

**Chybí ovladač hlasitosti, jen − / +.**<br>
Přehrávač nehlásí úroveň hlasitosti, umí jen kroky.

**Tlačítka televize nic nedělají.**<br>
Vyber entitu ovladače (`tv: { remote: … }`) a platformu ručně místo *auto*.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
