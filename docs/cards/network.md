<a id="english"></a>

# Network map

**Card type:** `custom:vi-network-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A live map of your home network: router, switches, access points and every device behind them, with traffic, outages and the last 24 hours.

<p align="center"><img src="../snimky/navod-network-en.png" width="640" alt="Network map"></p>

<p align="center">
  <img src="../snimky/navod-network-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-network-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-network-4-en.jpg" height="300" alt="">
</p>

## What you need

One of these two sources; the card finds it by itself:

- **Vi's own login to UniFi:** *Settings → Devices & services → Vi → + Add: UniFi login*. The same login serves the camera timeline. Use a local account of the console that may view the network (Network), best a separate view-only one, without two-factor sign-in. You get traffic without any sensors, all ports, the exact networks of each access point, channel width and STP. The password stays in Home Assistant.
- The integration **UniFi Network Map** (on the Marketplace as *UniFi Network Maps*). For traffic, also turn on the bandwidth sensors of the official **UniFi Network** integration (*Configure → Bandwidth sensors for network clients*).

With both, Vi's own login is used, and the integration steps in when the console does not answer. Controls always go through the official **UniFi Network** integration.

## What it can do

- **Tree** as in the UniFi console, or a **Fan** with access points on the left and wired devices on the right.
- **Traffic:** movement along the lines in use and ↓ ↑ below the name. The more data flows, the faster it moves; devices without a sensor move at a standard speed. The router, switches and access points show the sum of their devices.
- **Labels** as in UniFi: Wi-Fi name (SSID), signal, channel, Wi-Fi generation, port and cable speed. Switch them with the button above the map.
- **Rename** a device: tap it, then the pencil. The name is stored in Vi, applies to all cards and users, and nothing changes in UniFi (administrators only).
- **Outages** in red together with everything behind the device that failed; the header sums it up.
- **Network buttons** (VLAN and Wi-Fi) leave only the chosen devices lit. Both kinds can be combined.
- **Tap** a device for details (address, port, signal, power over the cable…), **hold** it for the Home Assistant window.
- **Access point:** its Wi-Fi networks and who is connected to each. **Switch and router:** a map of ports with cable speed and power; tap a port to see what is in it.
- **Internet:** latency and the real traffic of the line.
- **Graph** of the last 24 hours in the details of a device with a traffic sensor.
- **Find a device** by name, IP or MAC: the magnifying glass above the map.
- **Busiest devices** as a list below the map (off by default).
- **Controls** in the details (off by default, tap to expand): restart the device, reconnect any Wi-Fi device, turn a Wi-Fi network on and off, block a device, power-cycle its port and turn the port or its power off and on (also after tapping a port of a switch). They always ask first.
- **Move and zoom:** the + and − buttons on a computer, drag with the mouse; the mouse wheel scrolls the page, with Ctrl it zooms; pinch on a phone and a tablet, then move with one finger. The ⛶ button next to + shows the whole network again. **−** folds a branch. **Full screen** button, on a phone also by turning it (*Layout → Auto fullscreen*).
- **History** plays back the last 24 hours: who was online and how fast. The layout of the network is always the current one.
- **Vi icons** drawn for each kind of device, or your own pictures.

## Layouts

- **Tree** (`view: tree`) – the default. `wrap: true` puts the devices into more rows so that the whole network fits the width.
- **Fan** (`view: fan`).
- **Compact** (`layout: compact`) – router, switches and access points as tiles.
- **Minimal** (`layout: minimal`) – a small tile with the number of devices.

On a narrow card and on a phone the Tree turns into a vertical list with branches; the Fan stays a fan, one below another for the switch and each access point.

## In the editor

The pencil on the card → the section → the field:

- **Entities → Only chosen networks:** the card shows just these.
- **Entities → Devices:** name, kind, icon, picture, what it is connected to, hide, watch for outages.
- **Entities → Vi's own connection:** whether it is in use, or a button to sign in (administrators only).
- **Content → Internet:** name and logo of your provider, sensors of latency and traffic.
- **Content → Labels:** which labels are on, and the button above the map.
- **Content → Traffic:** traffic, its animation (dots, light along the line, dashes, pulse or none), swap ↓ and ↑.
- **Content → Replay the day:** history of the last 24 hours.
- **Content → Card elements:** device pictures, network buttons, search, list of the busiest devices.
- **Behaviour → Controls in details:** which controls are offered, and *Only selected people can control it*.
- **Layout:** Tree or Fan, more rows, map height, full screen button, auto fullscreen after turning the phone.

The other sections (Appearance, Layout, Tap and hold, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-network-card
view: tree
internet:
  name: My provider
```

More examples: [`../priklady/vi-network-card.yaml`](../priklady/vi-network-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Status sensor of UniFi Network Map; only needed with several networks. |
| `view` | `tree` (default) or `fan`. |
| `wrap` | Tree: devices in more rows (default `false`). |
| `map_height` | Height of the map in px (default by content). |
| `traffic`, `swap_traffic` | Traffic (default `true` when there are sensors), swap download and upload. |
| `traffic_anim` | Traffic animation: `dots` (default for Tree), `glide` (light along the line, default for Fan), `dash`, `pulse`, `none`. |
| `labels` | Labels that are on: `ssid`, `signal`, `channel`, `wifi`, `wired` (default none). |
| `labels_button` | Labels button above the map (default `true`). |
| `pictures` | Own device pictures (default `true`); `false` = icons only. |
| `filters`, `filter_mode` | Network buttons (default `true`); others `dim` (default) or `hide`. |
| `vlans`, `ssids` | Show only these networks (numbers) and Wi-Fi (names). |
| `internet` | `{ name, icon, image, latency_entity, down_entity, up_entity }` of the provider; Vi finds the latency sensor by itself. |
| `search` | Magnifying glass above the map (default `true`). |
| `top` | List of the busiest devices: how many (default none). |
| `controls` | `{ show, restart, reconnect, poe, port, wifi, block }`; `show: true` turns the controls on, the others are then on by default. |
| `devices` | Changes per device: `{ id, name, kind, icon, image, hidden, watch, parent, entity, down_entity, up_entity }`; `id` is the MAC address. |
| `auto_fullscreen` | Phone in landscape: the card fills the screen by itself and closes when you turn the phone back (default `false`). |
| `elements.fullscreen` | Full screen button (default `true`). |
| `replay` | `{ show, style }`; `show: false` hides the history, `style` is `collapse` or `dim`. |
| `layout` | `compact` or `minimal`. |

Options shared by all Vi cards are described in [Common to all cards](common.md).

## Questions and answers

**The card says the network was not found.**<br>
Add the UniFi Network Map integration and wait until its status sensor appears.

**There are no speeds.**<br>
Turn on the bandwidth sensors in the official UniFi Network integration. Devices without a sensor stay without a speed.

**A control button is missing.**<br>
It appears only when the official UniFi Network integration has an entity or action for it. A device can be blocked only when you choose it in the settings of that integration. While you watch the history, nothing can be controlled.

**The internet has no latency or traffic.**<br>
In the UniFi Network integration these sensors are disabled at first: enable *latency* on the router and RX and TX of the port leading to the internet. With Vi's own login they are not needed.

**Some ports are missing on the switch.**<br>
UniFi Network Map sends only ports in use, so Vi fills in the free ones up to the highest number. Vi's own login knows them all.

**The Wi-Fi generation is missing.**<br>
It comes from the device trackers of the official UniFi Network integration; they have to be on for the device.

**The pencil for renaming is missing.**<br>
Only an administrator can rename. If the name is set in the editor of the card, change it there.

**Download and upload are the other way round.**<br>
Turn on *Swap ↓ and ↑*.

**A device is off and not red.**<br>
Phones and laptops leave the network all the time, so only the router, switches and access points are reported. Turn on *Watch for outages* for a device you want to guard.

**The history is empty.**<br>
Home Assistant keeps it only for entities stored by the Recorder.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Mapa sítě

**Typ karty:** `custom:vi-network-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Živá mapa domácí sítě: router, switche, vysílače a všechna zařízení za nimi, s rychlostí provozu, výpadky a posledními 24 hodinami.

<p align="center"><img src="../snimky/navod-network-cs.png" width="640" alt="Karta Mapa sítě"></p>

<p align="center">
  <img src="../snimky/navod-network-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-network-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-network-4-cs.jpg" height="300" alt="">
</p>

## Co je potřeba

Jeden z těchto dvou zdrojů; karta ho najde sama:

- **Vlastní přihlášení Vi k UniFi:** *Nastavení → Zařízení a služby → Vi → + Přidat: Přihlášení k UniFi*. Stejné přihlášení slouží i časové ose kamer. Použij místní účet konzole s právem prohlížet síť (Network), nejlépe samostatný jen pro čtení, bez dvoufázového ověření. Dostaneš provoz bez senzorů, všechny porty, přesné sítě každého vysílače, šířku kanálu a STP. Heslo zůstává v Home Assistantu.
- Integrace **UniFi Network Map** (v Marketplace *UniFi Network Maps*). Pro rychlosti zapni ještě senzory šířky pásma v oficiální integraci **UniFi Network** (*Konfigurovat → senzory šířky pásma pro síťové klienty*).

Když máš obojí, použije se vlastní přihlášení a integrace zaskočí, když konzole neodpovídá. Ovládání jde vždy přes oficiální integraci **UniFi Network**.

## Co umí

- **Strom** jako v konzoli UniFi, nebo **Vějíř** s vysílači vlevo a zařízeními na kabelu vpravo.
- **Provoz:** pohyb po používaných čarách a ↓ ↑ pod názvem. Čím víc dat teče, tím je rychlejší; zařízení bez senzoru má běžnou rychlost. Router, switche a vysílače ukazují součet svých zařízení.
- **Štítky** jako v UniFi: název Wi-Fi (SSID), signál, kanál, generace Wi-Fi, port a rychlost kabelu. Přepínají se tlačítkem nad mapou.
- **Přejmenování** zařízení: ťukni na něj a pak na tužku. Název se uloží ve Vi, platí pro všechny karty a uživatele a v UniFi se nic nezmění (jen správce).
- **Výpadky** červeně i se vším, co je za porouchaným zařízením; souhrn je v záhlaví.
- **Tlačítka sítí** (VLAN a Wi-Fi) nechají svítit jen vybraná zařízení. Oba druhy jde kombinovat.
- **Ťuknutí** na zařízení ukáže podrobnosti (adresa, port, signál, napájení po kabelu…), **podržení** okno Home Assistantu.
- **Vysílač:** jeho Wi-Fi sítě a kdo je na které připojený. **Switch a router:** mapa portů s rychlostí kabelu a napájením; ťuknutí na port ukáže, co je v něm.
- **Internet:** odezva a skutečný provoz linky.
- **Graf** posledních 24 hodin v podrobnostech zařízení se senzorem provozu.
- **Hledání zařízení** podle názvu, IP nebo MAC: lupa nad mapou.
- **Nejvytíženější zařízení** jako seznam pod mapou (výchozí vypnuto).
- **Ovládání** v podrobnostech (výchozí vypnuto, rozbalí se ťuknutím): restartovat zařízení, znovu připojit kterékoli zařízení na Wi-Fi, zapnout a vypnout Wi-Fi síť, zablokovat zařízení, restart napájení jeho portu a vypnutí nebo zapnutí portu i napájení (také po ťuknutí na port switche). Vždy se zeptá.
- **Posun a přiblížení:** na počítači tlačítky + a − a tažením myší; kolečko myši roluje stránku, s Ctrl přibližuje; na telefonu a tabletu dvěma prsty a pak posun jedním. Tlačítko ⛶ vedle + ukáže zase celou síť. **−** sbalí větev. Tlačítko **Celá obrazovka**, na telefonu i otočením (*Rozložení → Auto fullscreen*).
- **Historie** přehraje posledních 24 hodin: kdo byl online a jakou měl rychlost. Zapojení sítě je vždy to současné.
- **Kreslené ikony Vi** pro každý druh zařízení, nebo vlastní obrázky.

## Podoby

- **Strom** (`view: tree`) – výchozí. `wrap: true` dá zařízení do více řad, ať se celá síť vejde na šířku.
- **Vějíř** (`view: fan`).
- **Zjednodušená** (`layout: compact`) – router, switche a vysílače jako dlaždice.
- **Minimalistická** (`layout: minimal`) – malá dlaždice s počtem zařízení.

Na úzké kartě a v telefonu se Strom složí do svislého seznamu s větvemi; Vějíř zůstane vějířem, pod sebou pro switch a každý vysílač.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity → Jen vybrané sítě:** karta ukáže jen je.
- **Entity → Zařízení:** název, druh, ikona, obrázek, k čemu je připojené, skrýt, hlídat výpadek.
- **Entity → Vlastní připojení Vi:** jestli se používá, nebo tlačítko k přihlášení (jen správce).
- **Obsah → Internet:** název a logo poskytovatele, senzory odezvy a provozu.
- **Obsah → Štítky:** které jsou zapnuté a tlačítko nad mapou.
- **Obsah → Provoz:** Rychlost provozu, Animace provozu (tečky, světlo po čáře, čárky, pulz, bez animace), Prohodit ↓ a ↑.
- **Obsah → Přehrát den:** historie posledních 24 hodin.
- **Obsah → Prvky karty:** Obrázky zařízení, Tlačítka sítí nad mapou, Hledání, Seznam nejvytíženějších zařízení.
- **Chování → Ovládání v podrobnostech:** co se nabídne, a *Ovládat smí jen vybraní*.
- **Rozložení:** Podoba mapy (Strom, Vějíř), Zařízení do více řad, Výška mapy, Tlačítko Celá obrazovka, Auto fullscreen po otočení telefonu.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-network-card
view: tree
internet:
  name: Můj poskytovatel
```

Další příklady: [`../priklady/vi-network-card.yaml`](../priklady/vi-network-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Stavový senzor UniFi Network Map; jen když máš sítí víc. |
| `view` | `tree` (výchozí) nebo `fan`. |
| `wrap` | Strom: zařízení do více řad (výchozí `false`). |
| `map_height` | Výška mapy v px (výchozí podle obsahu). |
| `traffic`, `swap_traffic` | Rychlost provozu (výchozí `true`, když jsou senzory), prohodit stahování a odesílání. |
| `labels` | Zapnuté štítky: `ssid`, `signal`, `channel`, `wifi`, `wired` (výchozí žádné). |
| `labels_button` | Tlačítko Štítky nad mapou (výchozí `true`). |
| `traffic_anim` | Animace provozu: `dots` (tečky, výchozí u Stromu), `glide` (světlo po čáře, výchozí u Vějíře), `dash` (čárky), `pulse` (pulz), `none` (bez animace). |
| `pictures` | Vlastní obrázky zařízení (výchozí `true`); `false` = jen ikony. |
| `filters`, `filter_mode` | Tlačítka sítí (výchozí `true`); ostatní `dim` (ztlumit, výchozí) nebo `hide` (skrýt). |
| `vlans`, `ssids` | Ukázat jen tyto sítě (čísla) a Wi-Fi (názvy). |
| `internet` | `{ name, icon, image, latency_entity, down_entity, up_entity }` poskytovatele; senzor odezvy si Vi najde samo. |
| `search` | Lupa nad mapou (výchozí `true`). |
| `top` | Seznam nejvytíženějších zařízení: kolik (výchozí žádný). |
| `controls` | `{ show, restart, reconnect, poe, port, wifi, block }`; `show: true` ovládání zapne, ostatní jsou pak zapnuté. |
| `devices` | Úpravy zařízení: `{ id, name, kind, icon, image, hidden, watch, parent, entity, down_entity, up_entity }`; `id` je adresa MAC. |
| `auto_fullscreen` | Telefon na šířku: karta se sama otevře přes celou obrazovku a po otočení zpět se zavře (výchozí `false`). |
| `elements.fullscreen` | Tlačítko Celá obrazovka (výchozí `true`). |
| `replay` | `{ show, style }`; `show: false` historii skryje, `style` je `collapse` nebo `dim`. |
| `layout` | `compact` nebo `minimal`. |

Volby společné všem kartám Vi popisuje návod [Společné všem kartám](common.md#cesky).

## Časté otázky

**Karta píše Síť nenalezena.**<br>
Přidej integraci UniFi Network Map a počkej, až se objeví její stavový senzor.

**Chybí rychlosti.**<br>
Zapni senzory šířky pásma v oficiální integraci UniFi Network. Zařízení bez senzoru zůstane bez rychlosti.

**Chybí tlačítko pro ovládání.**<br>
Ukáže se, jen když pro něj má oficiální integrace UniFi Network entitu nebo akci. Zablokovat jde jen zařízení, které vybereš v nastavení té integrace. Při prohlížení historie se neovládá.

**U internetu není odezva nebo provoz.**<br>
V integraci UniFi Network jsou tyto senzory zpočátku vypnuté: u routeru zapni *latency* a RX a TX portu, do kterého vede internet. S vlastním přihlášením Vi nejsou potřeba.

**U switche chybí porty.**<br>
UniFi Network Map posílá jen obsazené porty, volné proto Vi doplní do nejvyššího čísla. Vlastní přihlášení Vi zná všechny.

**Chybí generace Wi-Fi.**<br>
Bere se ze sledování zařízení (device_tracker) oficiální integrace UniFi Network; u zařízení musí být zapnuté.

**Chybí tužka na přejmenování.**<br>
Přejmenovat může jen správce. Když je název zadaný v editoru karty, změň ho tam.

**Stahování a odesílání je obráceně.**<br>
Zapni *Prohodit ↓ a ↑*.

**Zařízení je vypnuté a není červené.**<br>
Telefony a notebooky se odpojují pořád, proto se hlásí jen router, switche a vysílače. U zařízení, které chceš hlídat, zapni hlídání výpadku.

**Historie je prázdná.**<br>
Home Assistant ji má jen u entit, které ukládá Záznamník (Recorder).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
