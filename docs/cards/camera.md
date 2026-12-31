<a id="english"></a>

# Camera card

**Card type:** `custom:vi-camera-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A camera image that is gentle on the tablet: a snapshot refreshed only while you see the card, and live video on tap. Below the image there are switches such as the gate and its light.

<p align="center"><img src="../snimky/navod-camera-en.png" width="380" alt="Camera card"></p>

<p align="center">
  <img src="../snimky/navod-camera-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-camera-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-camera-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Live window** on tap, full screen on another tap, optional sound.
- **Live on the card** if you want (WebRTC, otherwise HLS or MJPEG), also in the grid; it stops when scrolled away.
- **Motion** chip, **last detections** and a window that opens on detection, also only at night.
- **Grid of cameras** in one card, also in [your own layout](#your-own-camera-layout).
- **Buttons on hover** over the image: Recordings, Snapshot (saves a JPG), Full screen and, for live video, Sound.
- **PTZ** arrows and zoom with any HA action, **recordings** of UniFi Protect, Frigate and Reolink.
- **Recordings timeline** below the image: events with thumbnails, filter by type and by person, any day, playback on tap. [More below](#timeline).

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a row with a preview.
- **Minimal** (`layout: minimal`) – a tile with a preview.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Camera (camera), Motion or person sensor, + Add camera, + Add sensor.
- **Content:** Image on the card, Refresh snapshot every (s), Aspect ratio, Image, Sound in the window, Recordings (the switch is right in the heading: button or timeline, filters and their order, colour legend).
- **Behaviour:** Camera control (PTZ), Open window on detection.
- **Content → Card elements:** Switches below the image, Buttons on hover (`elements: { hover_bar: false }` turns them off).
- **Layout:** Header, Above image, On image, Grid.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-camera-card
entity: camera.driveway
camera_view: auto                        # auto = snapshot (default), live = live image on the card
refresh: 10                              # snapshot refresh in seconds
aspect_ratio: "16:9"                     # 16:9 / 4:3 / 1:1 / auto (follows the camera)
fit: cover                               # cover = fill, contain = the whole image
motion_entity: binary_sensor.driveway_motion # Motion label and image outline
presets: [{ entity: light.gate, name: Light }, { entity: cover.gate, name: Gate }]
ptz:                                     # HA actions for up, down, left, right, zoom_in, zoom_out, home
  left: { action: perform-action, perform_action: onvif.ptz, target: { entity_id: camera.driveway }, data: { pan: LEFT } }
  right: { action: perform-action, perform_action: onvif.ptz, target: { entity_id: camera.driveway }, data: { pan: RIGHT } }
ptz_show: popup                          # popup (only in the window, default) / card / off
stream: auto                             # auto (HLS, otherwise MJPEG) / mjpeg
layout: compact                          # compact = a row with a preview, minimal = a tile with a preview
texts: { badge: false }                  # hide the Live label / snapshot time
```

More options (off by default):

```yaml
cameras:                                 # camera grid (without entity: the name "Cameras", the state is the count and motion)
  - { entity: camera.driveway, motion_entity: binary_sensor.driveway_motion }
  - camera.garden
grid: auto                               # auto / row / column / 2 / 3 / 4 / custom
grid_tap: expand                         # expand (over the card) / fullscreen / popup
detections: [binary_sensor.driveway_person, binary_sensor.driveway_vehicle]  # Last detections below the image
detections_count: 3
detect_popup: { close_after: 30, from: "22:00", to: "06:00" }        # a window with the live image after a detection
recordings_root: media-source://frigate  # Recordings: empty = automatic (UniFi Protect / Frigate / Reolink)
recordings_view: timeline  # button (default) or timeline below the image; elements.timeline_filter / timeline_legend: false hides filter / legend
timeline_filter_layout: wheel  # event filter as a carousel (default: a row across the card)
timeline_filters: [person, car]  # filters to show: person, car, animal, package, ring, audio, motion in this order (default: all the cameras recognise)
presets_place: overlay                   # switches on the image
presets_width: fill                      # switch width: fill (Auto) / fixed (Fixed) / none = One after another
header_place: overlay                    # header in small type over the image
thumb: wide                              # minimalist: a wide 16:9 preview
sound: false                             # no sound button in the window
elements: { camera_power: true, recordings: false, detections: false }
```

Security: `cameras:` (previews above the modes, a live image in the alarm window; for a camera `sensor:`). Lock: `camera_entity:` (a preview and a window with the live image), `by_entity:` and `texts: { by: false }` (who unlocked it and how). Media: `compact_cover: true` (album cover in the simplified layout).

Examples: [vi-camera-card.yaml](../priklady/vi-camera-card.yaml).

<a id="timeline"></a>

## Your own camera layout

Editor: **Layout → Grid → Custom** (with several cameras in Entities → Cameras).

- **Ready-made layouts:** small pictures above the drawing – two and a large one, a large one with small ones beside it…
- **Draw:** grab a camera to move it; on another camera they swap places, in a free spot it shrinks to fit. Drag an edge or a corner to resize. On a phone, tap the camera first. Keyboard: arrows move, Shift + arrows resize.
- **Sizes:** the width of the card has 12 parts, the smallest camera takes 1/6 (up to 6 in a row). On a normal dashboard, 1/3 and more reads well; 1/6 suits a full-width card.
- **Phone:** when small cameras would be unreadable, they line up two in a row and large ones stay full width.

```yaml
type: custom:vi-camera-card
grid: custom
cameras:                                 # x, y = position, w, h = size (w = h gives the picture's own shape)
  - { entity: camera.driveway, cell: { x: 0, y: 0, w: 6, h: 6 } }
  - { entity: camera.garden, cell: { x: 6, y: 0, w: 6, h: 6 } }
  - { entity: camera.gate, cell: { x: 0, y: 6, w: 12, h: 12 } }
```

## Recordings timeline

Turn it on in the editor: **Content → Recordings → Show as: Timeline**.

- **Move:** drag the timeline, also to other days; the mouse wheel or two fingers zoom. **Now** returns to the present.
- **Play:** tap a thumbnail for the event, tap elsewhere for the recording from that time.
- **Filter:** tap Person, Car, Animal… Which buttons you see and their order: Content → Recordings → Filters to show.
- **One person:** hold the **Person** button and pick a name in the carousel below; All hides it again. The carousel always starts at Anyone. The names come from UniFi Protect or Frigate, from people you have named there. Vi looks through the last 7 days.

What each system offers:

| System | Events and types | Thumbnails | Playing an event | Continuous recording | Names |
|---|---|---|---|---|---|
| UniFi Protect | yes | yes | yes | yes | yes, faces named in Protect |
| Frigate (its Home Assistant integration) | yes | yes | yes | yes | yes, names from face recognition |
| Reolink | yes | yes | the whole file | the file at that time | no |
| Other cameras | from their sensors | icon | no, opens the sensor | no | no |

For other cameras the timeline uses the motion and sound sensors of the same device, the *Motion or person sensor* and *Last detections* of the card. It reaches as far back as the Home Assistant history (10 days by default).

Frigate needs only its integration signed in to Home Assistant. The browser needs HLS support to play Reolink recordings.

**UniFi Protect** plays recordings through its Home Assistant integration. For the whole day of events and people’s names, Vi needs its own login: **Settings → Devices & services → Vi → + Add: UniFi login**. The Network map and Port Manager use the same login. Use a local account of the console that may view the cameras (Protect), best a separate view-only one, without two-factor sign-in. The password stays in Home Assistant. Without the login the events come from Home Assistant Media: on a busy day the evening ones may be missing and there are no names.

### What Home Assistant can read from UniFi Protect

- **Cameras:** live image, recordings and events, motion, person, vehicle, animal, package and sound detections (barking, glass, alarm, siren…).
- **Doorbell:** ringing, fingerprint and NFC card, text on the display.
- **Vehicles:** licence plate and vehicle details, as the *Vehicle* event of the camera.
- **Settings and state:** recording mode, infrared, privacy, microphone, status light, disk and recording capacity.
- **Other devices:** lights, sensors, chimes and locks connected to Protect.

What your system offers depends on the camera model. See all of it in **Settings → Devices & services → UniFi Protect → your camera**; entities marked as disabled can be enabled there. The full list is in the [Home Assistant documentation](https://www.home-assistant.io/integrations/unifiprotect/). For other brands look at the same place under the integration of that brand.

Names of people are not entities in Home Assistant; Vi reads them from the events.

## Questions and answers

**The timeline shows no names.**<br>
The camera must support face recognition and the people have to be named in UniFi Protect or Frigate. UniFi Protect also needs the login in Vi (see above).

**The live image does not start.**<br>
The browser may not support the format of the camera. Set `stream: mjpeg`.

**The dashboard with many cameras is slow.**<br>
Keep snapshots (the default) and lengthen `refresh`; live video belongs in the window.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Kamera

**Typ karty:** `custom:vi-camera-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Obraz z kamery, který šetří tablet: snímek se obnovuje, jen když kartu vidíš, a živý obraz je po ťuknutí. Pod obrazem jsou přepínače, třeba brána a její světlo.

<p align="center"><img src="../snimky/navod-camera-cs.png" width="380" alt="Karta Kamera"></p>

<p align="center">
  <img src="../snimky/navod-camera-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-camera-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-camera-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Živé okno** po ťuknutí, dalším ťuknutím celá obrazovka, volitelně zvuk.
- **Živě i na kartě,** když chceš (WebRTC, jinak HLS nebo MJPEG), i v mřížce; po odrolování se zastaví.
- Štítek **pohybu,** **poslední detekce** a okno, které se při detekci otevře, i jen v noci.
- **Mřížka kamer** v jedné kartě, i ve [vlastním rozmístění](#vlastní-rozmístění-kamer).
- **Tlačítka po najetí myší** přes obraz: Záznamy, Snímek (uloží JPG), Celá obrazovka a u živého obrazu Zvuk.
- Šipky a zoom **PTZ** s libovolnou akcí HA, **záznamy** z UniFi Protect, Frigate a Reolink.
- **Časová osa záznamů** pod obrazem: události s náhledy, filtr podle druhu i podle osoby, libovolný den, přehrání ťuknutím. [Víc níže](#osa).

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – řádek s náhledem.
- **Minimalistická** (`layout: minimal`) – dlaždice s náhledem.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Kamera (camera), Čidlo pohybu nebo osoby, + Přidat kameru, + Přidat čidlo.
- **Obsah:** Obraz na kartě, Obnovit snímek po (s), Poměr stran, Obraz, Zvuk v okně, Záznamy (přepínač přímo v nadpisu: tlačítko nebo časová osa, filtry a jejich pořadí, legenda barev).
- **Chování:** Ovládání kamery (PTZ), Při detekci otevřít okno.
- **Obsah → Prvky karty:** Přepínače pod obrazem, Tlačítka po najetí myší (vypne je `elements: { hover_bar: false }`).
- **Rozložení:** Záhlaví, Nad obrazem, Na obraze, Mřížka.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

Další volby (ve výchozím stavu vypnuté):

```yaml
cameras:                                 # mřížka kamer (bez entity: název „Kamery“, stav počet a pohyb)
  - { entity: camera.vjezd, motion_entity: binary_sensor.pohyb_vjezd }
  - camera.zahrada
grid: auto                               # auto / row / column / 2 / 3 / 4 / custom
grid_tap: expand                         # expand (přes kartu) / fullscreen / popup
detections: [binary_sensor.vjezd_person, binary_sensor.vjezd_vehicle]  # Poslední detekce pod obrazem
detections_count: 3
detect_popup: { close_after: 30, from: "22:00", to: "06:00" }        # okno s živým obrazem po detekci
recordings_root: media-source://frigate  # Záznamy: prázdné = automaticky (UniFi Protect / Frigate / Reolink)
recordings_view: timeline  # button (výchozí) nebo timeline = časová osa pod obrazem; elements.timeline_filter / timeline_legend: false skryje filtr / legendu
timeline_filter_layout: wheel  # filtr událostí jako kolotoč (výchozí: řada přes celou kartu)
timeline_filters: [person, car]  # které filtry ukázat: person, car, animal, package, ring, audio, motion v tomto pořadí (výchozí: vše, co kamery umí)
presets_place: overlay                   # přepínače na obraze
presets_width: fill                      # šířka přepínačů: fill (Auto) / fixed (Pevná) / bez = Za sebou
header_place: overlay                    # záhlaví malým písmem přes obraz
thumb: wide                              # minimalistická: široký náhled 16 : 9
sound: false                             # bez tlačítka zvuku v okně
elements: { camera_power: true, recordings: false, detections: false }
```

Zabezpečení: `cameras:` (náhledy nad režimy, živý obraz v okně poplachu; u kamery `sensor:`). Zámek: `camera_entity:` (náhled a okno s živým obrazem), `by_entity:` a `texts: { by: false }` (kdo a čím odemkl). Audio: `compact_cover: true` (obal alba ve zjednodušené podobě).

Příklady: [vi-camera-card.yaml](../priklady/vi-camera-card.yaml).

<a id="osa"></a>

## Vlastní rozmístění kamer

Editor: **Rozložení → Mřížka → Vlastní** (když je víc kamer v Entity → Kamery).

- **Hotová rozmístění:** malé obrázky nad schématem – dvě a pod nimi velká, velká a vedle ní malé…
- **Kreslení:** kameru chyť a přesuň; na jiné kameře si vymění místo, do volného místa se zmenší. Tažením za okraj nebo roh změníš velikost. Na telefonu na kameru nejdřív ťukni. Klávesnice: šipky přesunou, Shift + šipky mění velikost.
- **Velikosti:** šířka karty má 12 dílů, nejmenší kamera zabere 1/6 (až 6 vedle sebe). Na běžném dashboardu je dobře vidět 1/3 a víc, 1/6 se hodí na kartu přes celou obrazovku.
- **Telefon:** když by malé kamery nebyly čitelné, seřadí se po dvou a velké zůstanou přes celou šířku.

```yaml
type: custom:vi-camera-card
grid: custom
cameras:                                 # x, y = poloha, w, h = velikost (w = h dá tvar obrazu)
  - { entity: camera.vjezd, cell: { x: 0, y: 0, w: 6, h: 6 } }
  - { entity: camera.zahrada, cell: { x: 6, y: 0, w: 6, h: 6 } }
  - { entity: camera.brana, cell: { x: 0, y: 6, w: 12, h: 12 } }
```

## Časová osa záznamů

Zapneš ji v editoru: **Obsah → Záznamy → Zobrazit jako: Časová osa**.

- **Posun:** osu táhni, i do jiných dnů; kolečko myši nebo dva prsty přiblíží. **Teď** tě vrátí do přítomnosti.
- **Přehrání:** ťuknutí na náhled přehraje událost, ťuknutí jinam záznam od toho času.
- **Filtr:** ťukni na Osoba, Auto, Zvíře… Která tlačítka vidíš a v jakém pořadí: Obsah → Záznamy → Které filtry ukázat.
- **Jedna osoba:** podrž tlačítko **Osoba** a vyber jméno v kolotoči pod filtrem; Vše ho zase schová. Kolotoč vždy začíná na Kdokoli. Jména jsou z UniFi Protect nebo Frigate, od lidí, které tam máš pojmenované. Vi projde posledních 7 dní.

Co nabídne který systém:

| Systém | Události a druhy | Náhledy | Přehrání události | Souvislý záznam | Jména |
|---|---|---|---|---|---|
| UniFi Protect | ano | ano | ano | ano | ano, obličeje pojmenované v Protect |
| Frigate (jeho integrace v HA) | ano | ano | ano | ano | ano, jména z rozpoznání obličejů |
| Reolink | ano | ano | celý soubor | soubor z toho času | ne |
| Ostatní kamery | z jejich čidel | ikona | ne, otevře čidlo | ne | ne |

U ostatních kamer osa bere čidla pohybu a zvuku na stejném zařízení, *Čidlo pohybu nebo osoby* a *Poslední detekce* z karty. Sahá tak daleko jako historie Home Assistantu (výchozí je 10 dní).

Frigate potřebuje jen přihlášenou integraci v Home Assistantu. Záznamy Reolink přehraje prohlížeč, který umí HLS.

**UniFi Protect** přehrává záznamy přes svou integraci v Home Assistantu. Na události celého dne a jména osob potřebuje Vi vlastní přihlášení: **Nastavení → Zařízení a služby → Vi → + Přidat: Přihlášení k UniFi**. Stejné přihlášení používá i Mapa sítě a Port Manager. Použij místní účet konzole s právem prohlížet kamery (Protect), nejlépe samostatný jen pro čtení, bez dvoufázového ověření. Heslo zůstává v Home Assistantu. Bez přihlášení jsou události z Médií Home Assistantu: v rušný den mohou chybět ty večerní a jména nejsou.

### Co jde v Home Assistantu číst z UniFi Protect

- **Kamery:** živý obraz, záznamy a události, detekce pohybu, osoby, vozidla, zvířete, balíku a zvuku (štěkot, sklo, alarm, siréna…).
- **Zvonek:** zazvonění, otisk prstu a karta NFC, text na displeji.
- **Vozidla:** SPZ a údaje o vozidle, jako událost *Vozidlo* u kamery.
- **Nastavení a stav:** režim nahrávání, infračervené světlo, soukromí, mikrofon, kontrolka, disk a kapacita záznamu.
- **Další zařízení:** světla, čidla, zvonkohry a zámky připojené k Protect.

Co z toho máš, záleží na modelu kamery. Vše najdeš v **Nastavení → Zařízení a služby → UniFi Protect → tvoje kamera**; vypnuté entity tam jde zapnout. Celý seznam je v [dokumentaci Home Assistantu](https://www.home-assistant.io/integrations/unifiprotect/) (anglicky). U jiných značek se dívej na stejné místo k jejich integraci.

Jména osob v Home Assistantu žádnou entitu nemají, Vi je čte přímo z událostí.

## Časté otázky

**Osa neukazuje žádná jména.**<br>
Kamera musí umět rozpoznat obličej a lidé musí být v UniFi Protect nebo Frigate pojmenovaní. U UniFi Protect je potřeba i přihlášení ve Vi (viz výše).

**Živý obraz se nespustí.**<br>
Prohlížeč možná neumí formát kamery. Nastav `stream: mjpeg`.

**Nástěnka s mnoha kamerami je pomalá.**<br>
Nech snímky (výchozí) a prodluž `refresh`; živý obraz patří do okna.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
