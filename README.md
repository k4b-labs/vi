<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/vi-logo-dark.png">
    <img src="docs/brand/vi-logo-light.png" alt="Vi" width="320">
  </picture>
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/marketplace_repository/?owner=k4b-labs&repository=vi&category=integration"><img src="https://my.home-assistant.io/badges/marketplace_repository.svg" alt="Open in Home Assistant Marketplace"></a>
  <a href="https://github.com/k4b-labs/vi/releases"><img src="https://img.shields.io/github/v/release/k4b-labs/vi" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/k4b-labs/vi" alt="License"></a>
</p>

# Vi – glass design system for Home Assistant

**Vi** turns Home Assistant into one consistent, dark glass interface: 42 cards for lights, climate, energy, security, media and more, a **Vi Settings** page that styles the whole of Home Assistant, and a visual editor for every card. It is a single integration from the Home Assistant Marketplace – no card-mod, no extra resources, nothing loaded from the internet.

*[Česky ↓](#cesky)*

<p align="center">
  Do you like my work? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#cards">Cards</a> · <a href="#installation">Installation</a> · <a href="#first-steps">First steps</a> · <a href="#vi-settings">Vi Settings</a> · <a href="#common-questions">Questions</a> · <a href="#support">Support</a></b></p>

<p align="center">
  <a href="docs/cards/energy.md"><img src="docs/snimky/navod-energy-en.png" width="48%" alt="Energy"></a>
  <a href="docs/cards/heating.md"><img src="docs/snimky/navod-heating-en.png" width="48%" alt="Heating"></a>
</p>

<p align="center">
  <a href="docs/cards/light.md"><img src="docs/snimky/navod-light-en.png" width="23%" alt="Light"></a>
  <a href="docs/cards/media.md"><img src="docs/snimky/navod-media-en.png" width="23%" alt="Media"></a>
  <a href="docs/cards/car.md"><img src="docs/snimky/navod-car-en.png" width="23%" alt="Car"></a>
  <a href="docs/cards/graph.md"><img src="docs/snimky/navod-graph-en.png" width="23%" alt="Graph"></a>
</p>

## What Vi is

Vi replaces a collection of separate cards, themes and card-mod code with one thing that fits together:

- **42 cards**, each with a visual editor. From a small button to a live diagram of your heating or solar system.
- **Vi Settings** – one page where you choose the look of everything: colours, glass, shape, font, controls and effects. A change shows on all cards at once.
- **One integration.** It registers the cards by itself, so there are no resources to add and nothing to copy into `www`.

### What makes it different

- **One look everywhere.** Colours, radius, font, shadows and effects are design tokens (`--vi-*`) set once and used by every card. 92 ready palettes are included.
- **Three levels of look.** An admin sets the *default look* for everyone, every user can adjust *my look* (it follows them to all their devices), and any card can have its own.
- **It finds things by itself.** Pick a robot, a car, a wallbox or an area and the card finds the battery, sensors and buttons of the same device.
- **Most cards in several sizes:** normal, compact and minimal. Cards adapt to their own width, so the same card works on a phone, a tablet and a wall panel.
- **Every state is handled:** on, off, unavailable and a missing entity. A card never breaks the dashboard.
- **Safe to touch.** 44 px touch targets, sliders that do not move while you scroll the page, confirmation for locks and gates, ↶ Undo for lights and blinds.
- **Offline and on old tablets.** Nothing is loaded from the internet; Chrome / Android WebView 119 is enough.
- **12 languages,** following the language set in Home Assistant.

## Cards

Click a name for the guide: what the card can do, its layouts, the editor, YAML and answers to common questions. What all cards share – tap and hold, look, status chips, animations – is in [Common to all cards](docs/cards/common.md).

<!-- cards:start -->
### Lights and controls

- **[Light](docs/cards/light.md)** – Brightness on a dial, white temperature or colour, presets; also two lights in one fixture.
- **[Mode](docs/cards/mode.md)** – Switch, dial, slider and presets (party mode, ventilation, pool).
- **[Switch](docs/cards/switch.md)** – Plug, switch, automation, fan: a big toggle, power and more values.
- **[Button](docs/cards/button.md)** – A small card with just an icon or a state; tap toggles.
- **[Scenes and scripts](docs/cards/scenes.md)** – Grid of tiles: scenes, scripts, buttons. Active scene highlighted, running script can be stopped.
- **[Covers and pergola](docs/cards/cover.md)** – Blinds, shutters, awnings, pergolas, gates: position, tilt, presets.
- **[Fan](docs/cards/fan.md)** – Fan, air purifier and humidifier: speed, presets, oscillation, target humidity, air quality, filter and water.
- **[Timer](docs/cards/timer.md)** – Timer: large countdown with a progress bar, start, pause, cancel, duration presets, add a minute and Done.

### Climate and water

- **[Thermostat](docs/cards/thermostat.md)** – Thermostat, air conditioner, TRV: target temperature on the dial, − / +, presets and modes.
- **[Heating](docs/cards/heating.md)** – Heating system diagram: heat pump, boilers, hot water, buffer, house, circulation, pipes by flow.
- **[Heating curve](docs/cards/heating-curve.md)** – Weather compensation curve with two points, correction and arrows.
- **[Ventilation](docs/cards/ventilation.md)** – Heat recovery ventilation unit: fan level, presets (Auto, Boost), four temperatures with efficiency, filter, bypass, CO₂ and humidity.
- **[Pool](docs/cards/pool.md)** – Pool: water temperature with ideal zone, water measurements, devices with a second state entity.
- **[Irrigation](docs/cards/irrigation.md)** – Irrigation zones: what is running and how long is left, run duration, rain delay, rain chip from the forecast, soil moisture, next run and Stop all.

### Energy and devices

- **[Energy](docs/cards/energy.md)** – Solar, battery, grid and appliances: energy flow in a diagram or on a photo of your house.
- **[Home battery](docs/cards/storage.md)** – Home storage and BMS: state of charge with target and reserve, charging / discharging, time estimate, statistics, graph, cells with balancing, inverter modes, grid charge, discharge and target SoC.
- **[EV charger](docs/cards/charger.md)** – EV charger (wallbox): state, power and session energy, start and stop, current, modes and the car battery with its limit.
- **[Car](docs/cards/car.md)** – Car: range, battery or fuel, charging, locking, climate, doors and windows, tyres.
- **[Batteries](docs/cards/battery.md)** – Device batteries at a glance: found automatically, low ones on top, colour by level, low only, exclusions. For a solar home battery use the Home battery card.
- **[Appliance](docs/cards/appliance.md)** – Washer, dryer, dishwasher: program state, program, time left and finish time, progress, door; a plugged-in appliance by power.
- **[Robot](docs/cards/robot.md)** – Vacuum and mower: clean, pause, dock, rooms, battery, consumables, map.

### Security

- **[Lock, gate and garage](docs/cards/lock.md)** – Door locks, garage doors and gates: lock, unlock, open, code, door sensor.
- **[Security](docs/cards/alarm.md)** – Alarm: arm home, away, night, disarm, big keypad, open windows.
- **[Camera](docs/cards/camera.md)** – Camera image, live view window, switches below the image, PTZ, motion.

### Media and pictures

- **[Media](docs/cards/media.md)** – Receiver, speaker, soundbar, TV: volume on the dial, mute, sources, sound modes, playback and zones.
- **[Photo frame](docs/cards/photo.md)** – Photos from media folders, transitions, clock, screensaver.
- **[Picture](docs/cards/picture.md)** – Room picture with values, buttons and state layers.
- **[Weather](docs/cards/weather.md)** – Now, hourly and daily forecast, rain and radar.

### Information

- **[Sensor](docs/cards/sensor.md)** – Temperature, humidity, power, doors: value, trend, graph and colours by value.
- **[Graph](docs/cards/graph.md)** – History, daily bars, progress bars and rings: several entities, cursor, periods, comparison.
- **[Entities](docs/cards/entities.md)** – A list of rows: switches, lights, sensors, covers, scenes. Headings, chips, switch-all.
- **[Calendar](docs/cards/calendar.md)** – Agenda from several calendars by day, week strip, add event and waste collection as tiles “tomorrow”, “in 5 days”.
- **[Notifications](docs/cards/notify.md)** – Home Assistant notifications with dismiss, repairs, available updates and own alerts from entities in one place.
- **[Person](docs/cards/person.md)** – Where people are: photo, home, away or zone, since when and phone battery. One person or the whole household.
- **[Room](docs/cards/room.md)** – An area as a tile: temperature and humidity, values, presence, open windows and doors, what is playing and quick light switches. Area entities are found automatically.

### Building blocks

- **[Settings window](docs/cards/settings.md)** – Settings rows: switches, values, selects, modes, schedules and a graph.
- **[Universal](docs/cards/template.md)** – Your own card from HA templates: primary and secondary text, icon, icon colour and highlight from a template, plus values, presets and a slider.
- **[Clock](docs/cards/clock.md)** – Wall-tablet header: big time, date, greeting with your name and the weather; second clock in another time zone.
- **[3D printer](docs/cards/printer.md)** – Bambu Lab, OctoPrint, Klipper and PrusaLink: time left, progress, temperatures, layers, model picture or camera, pause and stop.
- **[Vertical / Horizontal](docs/cards/stacks.md)** – One glass card with cards side by side (Vi or any).
- **[Popup](docs/cards/popup.md)** – A pop-up window with cards (Vi and others). Opens with a “Navigate” action to its address, e.g. #kitchen.
<!-- cards:end -->

More YAML examples are in [docs/priklady](docs/priklady).

## Installation

**Requirements:** Home Assistant 2026.11 or newer. The cards run in any current browser and in the Home Assistant app; the oldest supported is Chrome / Android WebView 119.

1. Click the **Open in Home Assistant Marketplace** button at the top (or open **Marketplace** in Home Assistant and search for **Vi**) and download it.
2. Restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration** and choose **Vi**.
4. Refresh the browser page (Ctrl + F5).

**Vi** now appears in the sidebar (Vi Settings, admins only) and in the card picker of every dashboard.

<details>
<summary><b>Installing by hand, updating, removing</b></summary>

- **By hand:** download `vi.zip` from the [latest release](https://github.com/k4b-labs/vi/releases/latest), unpack it into `config/custom_components/vi` and continue with step 2.
- **Update:** Marketplace offers the new version. Download it, restart Home Assistant and refresh the page. What changed is in the [changelog](CHANGELOG.md).
- **Remove:** delete the integration in Settings → Devices & services, then remove Vi in Marketplace and restart. Vi cards on your dashboards stay in the configuration, so delete them first.

</details>

## First steps

1. **Choose a look.** Sidebar → **Vi** → Appearance → pick a palette → **Save**.
2. **Add a card.** Edit a dashboard → **Add card** → **Vi**. Search works without accents. Vi fills in a suitable entity and opens the editor.
3. **Make a room.** Add a [Room](docs/cards/room.md) card and choose an area; temperature, lights and windows are found by themselves.
4. **Open details in a window.** Put cards into a [Popup](docs/cards/popup.md) with the address `#kitchen` and open it with a tap on the room.

A card in YAML looks like this; every guide has more:

```yaml
type: custom:vi-light-card
entity: light.living_room
presets:
  - { type: light, name: Reading, brightness: 90, kelvin: 4000 }
  - { type: light, name: Cinema, brightness: 15, color: "#3a5bff" }
```

## Vi Settings

Sidebar → **Vi** (address `/vi`). On the left are the settings groups, on the right a live preview of sample cards in three sizes (phone, tablet, PC). Changes show in the preview right away and everywhere else after **Save**.

| Tab | What you set |
| --- | --- |
| Appearance | palettes and colours, accent gradient, glass (blur, transparency), background |
| Shape & font | corner radius, spacing, font and sizes |
| Controls | dials, sliders, switches and buttons |
| Effects | glow, shadow, animations |
| Behavior | confirmation of sensitive actions (unlock, gate, garage), haptic feedback |
| Device | profiles for a phone, tablet or wall panel |
| Manage | backup to a file and back, restore the built-in look, level of card editors |

**Who changes what.** The *default look* is set by an admin and applies to everyone. *My look* belongs to one user and follows them to all their devices. A *device profile* can, for example, enlarge the font on the wall tablet. A card follows this order:

own look of the card → device profile → my look → default look → built-in value

*Use default look* removes your own changes and returns to the shared look.

## The card editor

The pencil on a card opens the editor with a live preview. Every card has the same sections in the same order – **Entities, Content, Behaviour, Presets and values, Appearance, Layout, Advanced** – and only those it uses. Three levels (Essential, Basic, Advanced) decide how many options you see.

- **Order** of rows, presets and parts changes by dragging the ⠿ handle.
- **Tap and hold** can be set for each part of the card: details, navigation, a popup or any action.
- **Status chips and animations by state** draw attention to a fault, an open window or a running pump.

Everything is described in [Common to all cards](docs/cards/common.md).

## Customization

- **In the editor:** Appearance → turn off *Use default look* and change Colours, Shape, Font or Effects of that card.
- **Tokens in YAML:** `style:` (or the per-part `*_tokens`) sets any `--vi-*` token for one card, without the prefix, e.g. `radius-card: 18px`.
- **Own CSS:** `css:` adds CSS inside the card (Shadow DOM), without card-mod.

## Common questions

**Do I have to give up my current cards?** No. Vi cards work next to any others, and other cards can be placed into Vi stacks and popups.

**Does it work in sections and in older dashboard views?** Yes. In sections a card takes the width its content needs, or the one you set.

**Will it be fast on an old tablet?** It is tested on a Galaxy Tab S2 from 2015. The *Solid* surface instead of *Glass* in Vi Settings and the minimal layouts are the lightest.

**Does Vi send any data?** No. There is no tracking and the cards request nothing from the internet.

**A card is missing or the page looks old after an update.** Refresh with Ctrl + F5; in the phone app clear the frontend cache. More in [When something does not work](docs/cards/common.md#when-something-does-not-work).

## Languages

Vi follows the language set in Home Assistant: English and Czech (complete), plus German, French, Spanish, Italian, Polish, Dutch, Portuguese, Ukrainian, Slovak and Japanese. Missing texts fall back to English. Translations live in [frontend/src/i18n](frontend/src/i18n); fixes from native speakers are welcome.

## Support

Vi is free and open source. If you like my work and it saves you time, I'll be glad for your support via GitHub Sponsors – one-time or monthly, GitHub takes no fee from donations by individuals. Vi shows a short reminder in Home Assistant once a month; you can turn it off in the integration options (**Configure**).

<p align="center"><a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a></p>

Found a bug or have an idea? Open an [issue](https://github.com/k4b-labs/vi/issues).

## License

[MIT](LICENSE) © K4B Labs

---

<a id="cesky"></a>

# Vi – skleněný designový systém pro Home Assistant

**Vi** dá Home Assistantu jednotný vzhled tmavého skla: 42 karet pro světla, klima, energii, zabezpečení, média a další, stránku **Nastavení Vi**, která mění styl celého Home Assistantu, a vizuální editor u každé karty. Je to jedna integrace z Home Assistant Marketplace – bez card-mod, bez dalších zdrojů a bez načítání čehokoli z internetu.

*[English ↑](#readme)*

<p align="center">
  Líbí se vám moje práce? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#karty">Karty</a> · <a href="#instalace">Instalace</a> · <a href="#první-kroky">První kroky</a> · <a href="#nastavení-vi">Nastavení Vi</a> · <a href="#časté-otázky">Otázky</a> · <a href="#podpora-projektu">Podpora</a></b></p>

<p align="center">
  <a href="docs/cards/energy.md#cesky"><img src="docs/snimky/navod-energy-cs.png" width="48%" alt="Energie"></a>
  <a href="docs/cards/heating.md#cesky"><img src="docs/snimky/navod-heating-cs.png" width="48%" alt="Topení"></a>
</p>

<p align="center">
  <a href="docs/cards/light.md#cesky"><img src="docs/snimky/navod-light-cs.png" width="23%" alt="Světlo"></a>
  <a href="docs/cards/media.md#cesky"><img src="docs/snimky/navod-media-cs.png" width="23%" alt="Média"></a>
  <a href="docs/cards/car.md#cesky"><img src="docs/snimky/navod-car-cs.png" width="23%" alt="Auto"></a>
  <a href="docs/cards/graph.md#cesky"><img src="docs/snimky/navod-graph-cs.png" width="23%" alt="Graf"></a>
</p>

## Co je Vi

Vi nahradí sbírku různých karet, témat a úprav přes card-mod jednou věcí, která k sobě patří:

- **42 karet**, každá s vizuálním editorem. Od malého tlačítka po živé schéma topení nebo fotovoltaiky.
- **Nastavení Vi** – jedna stránka, kde zvolíte vzhled všeho: barvy, sklo, tvar, písmo, ovládací prvky a efekty. Změna se projeví na všech kartách najednou.
- **Jedna integrace.** Karty zaregistruje sama, takže se nepřidávají žádné zdroje a nic se nekopíruje do `www`.

### Čím se liší

- **Jeden vzhled všude.** Barvy, zaoblení, písmo, stíny a efekty jsou tokeny (`--vi-*`), nastavené jednou a použité všemi kartami. Na výběr je 92 hotových palet.
- **Tři úrovně vzhledu.** Správce nastaví *výchozí vzhled* pro všechny, každý uživatel si upraví *můj vzhled* (platí na všech jeho zařízeních) a každá karta může mít vlastní.
- **Najde si věci sama.** Vyberete robota, auto, nabíječku nebo oblast a karta najde baterii, čidla a tlačítka stejného zařízení.
- **Většina karet v několika velikostech:** normální, zjednodušená a minimalistická. Karta se přizpůsobí své šířce, takže stejná funguje na telefonu, tabletu i nástěnném panelu.
- **Ošetřené všechny stavy:** zapnuto, vypnuto, nedostupné i chybějící entita. Karta nikdy nerozbije nástěnku.
- **Bezpečné na dotyk.** Dotykové plochy 44 px, posuvníky se nepohnou při rolování stránky, potvrzení u zámků a bran, ↶ Vrátit u světel a rolet.
- **Bez internetu i na starých tabletech.** Z internetu se nic nenačítá; stačí Chrome / Android WebView 119.
- **12 jazyků** podle jazyka nastaveného v Home Assistantu.

## Karty

Ťuknutím na název otevřete návod: co karta umí, její podoby, editor, YAML a odpovědi na časté otázky. Co mají karty společné – ťuknutí a podržení, vzhled, stavové štítky, animace – popisuje [Společné všem kartám](docs/cards/common.md#cesky).

<!-- cards:start -->
### Světla a ovládání

- **[Světlo](docs/cards/light.md#cesky)** – Jas na kruhovém ovladači, teplota bílé nebo barva, předvolby; i dvě světla v jednom svítidle.
- **[Režim](docs/cards/mode.md#cesky)** – Vypínač, kruhový ovladač, posuvník a předvolby (párty mód, větrání, bazén).
- **[Přepínač](docs/cards/switch.md#cesky)** – Zásuvka, vypínač, automatizace, ventilátor: velký přepínač, příkon a další hodnoty.
- **[Tlačítko](docs/cards/button.md#cesky)** – Malá karta jen s ikonou nebo stavem; ťuknutí zapne / vypne.
- **[Scény a skripty](docs/cards/scenes.md#cesky)** – Mřížka dlaždic: scény, skripty, tlačítka. Aktivní scéna zvýrazněná, běžící skript jde zastavit.
- **[Rolety a pergola](docs/cards/cover.md#cesky)** – Rolety, žaluzie, markýzy, pergoly, vrata: poloha, lamely, předvolby.
- **[Ventilátor](docs/cards/fan.md#cesky)** – Ventilátor, čistička vzduchu a zvlhčovač: rychlost, předvolby, kmitání, cílová vlhkost, kvalita vzduchu, filtr a voda.
- **[Časovač](docs/cards/timer.md#cesky)** – Časovač (minutka): velký odpočet s proužkem, spustit, pozastavit, zrušit, předvolby délek, přidat minutu a Hotovo.

### Klima a voda

- **[Termostat](docs/cards/thermostat.md#cesky)** – Termostat, klimatizace, termohlavice: cílová teplota na ovladači, − / +, předvolby a režimy.
- **[Topení](docs/cards/heating.md#cesky)** – Schéma topné soustavy: čerpadlo, kotle, TUV, akumulace, dům, cirkulace, potrubí podle běhu.
- **[Ekvitermní křivka](docs/cards/heating-curve.md#cesky)** – Ekvitermní křivka se dvěma body, korekcí a šipkami.
- **[Rekuperace](docs/cards/ventilation.md#cesky)** – Větrací jednotka s rekuperací: stupeň větrání, předvolby (Auto, Boost), čtyři teploty s účinností, filtr, bypass, CO₂ a vlhkost.
- **[Bazén](docs/cards/pool.md#cesky)** – Bazén: teplota vody s ideální zónou, měření vody, zařízení s druhou entitou stavu.
- **[Zavlažování](docs/cards/irrigation.md#cesky)** – Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše.

### Energie a zařízení

- **[Energie](docs/cards/energy.md#cesky)** – Fotovoltaika, baterie, síť a spotřebiče: tok energie ve schématu nebo na fotce domu.
- **[Domácí baterie](docs/cards/storage.md#cesky)** – Domácí úložiště a BMS: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, statistiky, graf, články s vyvažováním, režimy střídače, nabít ze sítě, vybíjet a cílové SoC.
- **[Nabíječka](docs/cards/charger.md#cesky)** – Nabíječka auta (wallbox): stav, výkon a energie relace, start a stop, proud, režimy a baterie auta s limitem.
- **[Auto](docs/cards/car.md#cesky)** – Auto: dojezd, baterie nebo palivo, nabíjení, zamykání, klimatizace, dveře a okna, pneumatiky.
- **[Baterie](docs/cards/battery.md#cesky)** – Přehled baterií zařízení: najdou se samy, slabé nahoře, barva podle úrovně, jen slabé, výjimky. Domácí úložiště u fotovoltaiky má kartu Domácí baterie.
- **[Spotřebič](docs/cards/appliance.md#cesky)** – Pračka, sušička, myčka: stav programu, program, zbývá a hotovo v, průběh, dveře; spotřebič v zásuvce podle příkonu.
- **[Robot](docs/cards/robot.md#cesky)** – Vysavač a sekačka: uklidit, pauza, domů, místnosti, baterie, spotřební díly, mapa.

### Zabezpečení

- **[Zámek, brána a garáž](docs/cards/lock.md#cesky)** – Zámky dveří, garážová vrata a brány: zamknout, odemknout, otevřít, kód, čidlo dveří.
- **[Zabezpečení](docs/cards/alarm.md#cesky)** – Alarm: zajistit doma, pryč, v noci, odjistit, velká klávesnice, otevřená okna.
- **[Kamera](docs/cards/camera.md#cesky)** – Obraz kamery, okno s živým obrazem, přepínače pod obrazem, PTZ, pohyb.

### Média a obrázky

- **[Média](docs/cards/media.md#cesky)** – Receiver, reproduktor, soundbar, televize: hlasitost na ovladači, ztlumení, zdroje, zvukové režimy, přehrávání a zóny.
- **[Fotorámeček](docs/cards/photo.md#cesky)** – Fotky ze složek v Médiích, přechody, hodiny, spořič.
- **[Obrázek](docs/cards/picture.md#cesky)** – Obrázek místnosti s hodnotami, tlačítky a vrstvami podle stavu.
- **[Počasí](docs/cards/weather.md#cesky)** – Teď, po hodinách a po dnech, srážky a radar.

### Přehledy

- **[Senzor](docs/cards/sensor.md#cesky)** – Teplota, vlhkost, příkon, dveře: hodnota, trend, graf a barvy podle hodnoty.
- **[Graf](docs/cards/graph.md#cesky)** – Historie, sloupce po dnech, pruhy a kruhy: více entit, kurzor, období, porovnání.
- **[Entity](docs/cards/entities.md#cesky)** – Seznam řádků: přepínače, světla, senzory, rolety, scény. Nadpisy, čipy, přepínač všeho.
- **[Kalendář](docs/cards/calendar.md#cesky)** – Agenda z více kalendářů po dnech, týdenní pás, přidání události a svoz odpadu jako dlaždice „zítra“, „za 5 dní“.
- **[Upozornění](docs/cards/notify.md#cesky)** – Oznámení Home Assistantu se zavřením, opravy, dostupné aktualizace a vlastní upozornění z entit na jednom místě.
- **[Osoba](docs/cards/person.md#cesky)** – Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost.
- **[Místnost](docs/cards/room.md#cesky)** – Oblast jako dlaždice: teplota a vlhkost, hodnoty, přítomnost, otevřená okna a dveře, co hraje a rychlé přepínače světel. Entity oblasti se najdou samy.

### Stavební díly

- **[Okno nastavení](docs/cards/settings.md#cesky)** – Řádky nastavení: vypínače, hodnoty, výběry, režimy, rozvrhy a graf.
- **[Univerzální](docs/cards/template.md#cesky)** – Vlastní karta ze šablon HA: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník.
- **[Hodiny](docs/cards/clock.md#cesky)** – Hlavička nástěnného tabletu: velký čas, datum, pozdrav se jménem a počasí; druhé hodiny v jiném pásmu.
- **[3D tiskárna](docs/cards/printer.md#cesky)** – Bambu Lab, OctoPrint, Klipper a PrusaLink: zbývající čas, průběh, teploty, vrstvy, obrázek modelu nebo kamera, pauza a stop.
- **[Vertical / Horizontal](docs/cards/stacks.md#cesky)** – Jedna skleněná karta, uvnitř karty vedle sebe (Vi i jiné).
- **[Popup](docs/cards/popup.md#cesky)** – Vyskakovací okno s kartami (Vi i jinými). Otevře se akcí „Přejít na“ s jeho adresou, např. #kuchyn.
<!-- cards:end -->

Další příklady YAML jsou v [docs/priklady](docs/priklady).

## Instalace

**Požadavky:** Home Assistant 2026.11 nebo novější. Karty běží v každém současném prohlížeči i v aplikaci Home Assistant; nejstarší podporovaný je Chrome / Android WebView 119.

1. Klikněte na tlačítko **Otevřít v Home Assistant Marketplace** nahoře (nebo v Home Assistantu otevřete **Marketplace** a vyhledejte **Vi**) a stáhněte ho.
2. Restartujte Home Assistant.
3. Otevřete **Nastavení → Zařízení a služby → Přidat integraci** a vyberte **Vi**.
4. Obnovte stránku prohlížeče (Ctrl + F5).

V postranním menu se objeví **Vi** (Nastavení Vi, jen pro správce) a ve výběru karet každé nástěnky položka **Vi**.

<details>
<summary><b>Ruční instalace, aktualizace, odebrání</b></summary>

- **Ručně:** stáhněte `vi.zip` z [posledního vydání](https://github.com/k4b-labs/vi/releases/latest), rozbalte ho do `config/custom_components/vi` a pokračujte krokem 2.
- **Aktualizace:** Marketplace nabídne novou verzi. Stáhněte ji, restartujte Home Assistant a obnovte stránku. Co se změnilo, najdete v [seznamu změn](CHANGELOG.md).
- **Odebrání:** smažte integraci v Nastavení → Zařízení a služby, pak odeberte Vi v Marketplace a restartujte. Karty Vi na nástěnkách v konfiguraci zůstanou, proto je smažte předem.

</details>

## První kroky

1. **Zvolte vzhled.** Postranní menu → **Vi** → Vzhled → vyberte paletu → **Uložit**.
2. **Přidejte kartu.** Upravit nástěnku → **Přidat kartu** → **Vi**. Hledání funguje i bez diakritiky. Vi doplní vhodnou entitu a otevře editor.
3. **Udělejte místnost.** Přidejte kartu [Místnost](docs/cards/room.md#cesky) a vyberte oblast; teplota, světla a okna se najdou samy.
4. **Podrobnosti v okně.** Dejte karty do [Popupu](docs/cards/popup.md#cesky) s adresou `#kuchyn` a otevřete ho ťuknutím na místnost.

Takhle vypadá karta v YAML; v každém návodu je víc příkladů:

```yaml
type: custom:vi-light-card
entity: light.obyvak
presets:
  - { type: light, name: Čtení, brightness: 90, kelvin: 4000 }
  - { type: light, name: Kino, brightness: 15, color: "#3a5bff" }
```

## Nastavení Vi

Postranní menu → **Vi** (adresa `/vi`). Vlevo jsou skupiny nastavení, vpravo živý náhled ukázkových karet ve třech velikostech (telefon, tablet, PC). Změna se v náhledu ukáže hned, jinde po **Uložit**.

| Záložka | Co se nastavuje |
| --- | --- |
| Vzhled | palety a barvy, akcentový přechod, sklo (rozmazání, průhlednost), pozadí |
| Tvar a písmo | zaoblení, mezery, písmo a velikosti |
| Ovládací prvky | kruhové ovladače, posuvníky, vypínače a tlačítka |
| Efekty | záře, stín, animace |
| Chování | potvrzení citlivých akcí (odemknout, brána, garáž), hmatová odezva |
| Zařízení | profily pro telefon, tablet nebo nástěnný panel |
| Správa | záloha do souboru a zpět, obnovení vestavěného vzhledu, úroveň editorů karet |

**Kdo co mění.** *Výchozí vzhled* nastavuje správce a platí pro všechny. *Můj vzhled* patří jednomu uživateli a platí na všech jeho zařízeních. *Profil zařízení* může třeba zvětšit písmo na tabletu na zdi. Karta se řídí tímto pořadím:

vlastní vzhled karty → profil zařízení → můj vzhled → výchozí vzhled → vestavěná hodnota

*Převzít výchozí vzhled* smaže vlastní úpravy a vrátí se ke společnému vzhledu.

## Editor karty

Tužka na kartě otevře editor s živým náhledem. Každá karta má stejné sekce ve stejném pořadí – **Entity, Obsah, Chování, Předvolby a hodnoty, Vzhled, Rozložení, Pokročilé** – a jen ty, které využije. Tři úrovně (Nezbytné, Základní, Pokročilé) určují, kolik voleb vidíte.

- **Pořadí** řádků, předvoleb a částí se mění tažením úchytu ⠿.
- **Ťuknutí a podržení** jde nastavit u každé části karty: podrobnosti, přechod na stránku, popup nebo jakákoli akce.
- **Stavové štítky a animace podle stavu** upozorní na poruchu, otevřené okno nebo běžící čerpadlo.

Vše popisuje návod [Společné všem kartám](docs/cards/common.md#cesky).

## Přizpůsobení

- **V editoru:** Vzhled → vypněte *Převzít výchozí vzhled* a změňte Barvy, Tvar, Písmo nebo Efekty té karty.
- **Tokeny v YAML:** `style:` (nebo `*_tokens` pro jednotlivé části) nastaví libovolný token `--vi-*` pro jednu kartu, bez předpony, třeba `radius-card: 18px`.
- **Vlastní CSS:** `css:` přidá CSS dovnitř karty (Shadow DOM), bez card-mod.

## Časté otázky

**Musím se vzdát svých současných karet?** Ne. Karty Vi fungují vedle jakýchkoli jiných a jiné karty jde dát do skupin a popupů Vi.

**Funguje to v sekcích i ve starších zobrazeních?** Ano. V sekcích karta zabere šířku, kterou potřebuje její obsah, nebo tu, kterou nastavíte.

**Bude to rychlé na starém tabletu?** Zkouší se na Galaxy Tab S2 z roku 2015. Nejlehčí je povrch *Plný* místo *Sklo* v Nastavení Vi a minimalistické podoby.

**Odesílá Vi nějaká data?** Ne. Nic nesleduje a karty nic nežádají z internetu.

**Po aktualizaci karta chybí nebo stránka vypadá postaru.** Obnovte stránku přes Ctrl + F5; v aplikaci v telefonu smažte mezipaměť frontendu. Víc v části [Když něco nefunguje](docs/cards/common.md#když-něco-nefunguje).

## Jazyky

Vi mluví jazykem nastaveným v Home Assistantu: čeština a angličtina (úplné), dále němčina, francouzština, španělština, italština, polština, nizozemština, portugalština, ukrajinština, slovenština a japonština. Co v jazyce chybí, ukáže se anglicky. Překlady jsou ve [frontend/src/i18n](frontend/src/i18n); opravy od rodilých mluvčích jsou vítané.

## Podpora projektu

Vi je zdarma a s otevřeným kódem. Pokud se vám moje práce líbí a šetří vám čas, budu rád za podporu přes GitHub Sponsors – jednorázově i měsíčně, GitHub si z darů od jednotlivců nebere žádný poplatek. Vi jednou za měsíc připomene podporu krátkým upozorněním v Home Assistantu; vypnete ho v nastavení integrace (**Nastavit**).

<p align="center"><a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a></p>

Našli jste chybu nebo máte nápad? Založte [issue](https://github.com/k4b-labs/vi/issues).

## Licence

[MIT](LICENSE) © K4B Labs
