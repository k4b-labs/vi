<a id="english"></a>

# Zigbee topology

**Card type:** `custom:vi-zigbee-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A map of your Zigbee network: which device connects through which router, how strong the links are, what has a low battery and what is unavailable.

<p align="center"><img src="../snimky/navod-zigbee-en.png" width="640" alt="Zigbee topology"></p>

<p align="center">
  <img src="../snimky/navod-zigbee-2-en.jpg" height="180" alt="">
  <img src="../snimky/navod-zigbee-3-en.jpg" height="120" alt="">
</p>

## What you need

**Zigbee2MQTT** connected to Home Assistant over **MQTT** with discovery turned on (the usual setup). The card finds it by itself. ZHA is not supported.

## Loading the map

Zigbee2MQTT sends the list of devices by itself, but it has to collect the map of links from all the routers. That takes a few minutes and Zigbee may respond more slowly meanwhile. That is why:

- the map is loaded when an **administrator taps Load map** and confirms it, or **automatically** at the time you choose in the editor (*Content → Load the map automatically*: every day or one day of the week). It is off by default,
- Vi remembers the last map, even after a restart; its age is below the map,
- a map you load in Zigbee2MQTT (type *raw*) or with an automation is used as well.

Availability, batteries and names are always current, they come from Home Assistant.

## What it can do

- **Tree** or **Fan** from the coordinator through the routers to the end devices.
- **Colour of a line** by link quality (LQI): green good, orange fair, red weak. Dashed = the connection was not found (for example a device added after the map was loaded).
- **Tap a device** for its details: router or end device, what it is connected through, link quality, battery, when it was last seen, model and address, and the list of devices it hears. The other links in the mesh are drawn too. **Hold** it for the Home Assistant window.
- **Filters:** routers, end devices, weak link, low battery, unavailable. The path to the coordinator stays visible.
- **Unavailable devices** are red and in the header. When Zigbee2MQTT itself is not running, the card says so once.
- **Search** by name, model or address, renaming on the card, zoom, collapsing branches and **full screen**.

## Layouts

- **Normal** – filters and the map.
- **Compact** (`layout: compact`) – only what needs attention: unavailable devices, low batteries and weak links.
- **Minimal** (`layout: minimal`) – a small tile with the number of devices.

## In the editor

The pencil on the card → the section → the field:

- **Entities → Devices:** name, kind, icon, picture, *Connected to*, *Do not report when unavailable* and hiding for each device.
- **Content:** the day and time of automatic loading (administrators only; stored in Vi for the whole Zigbee network, not in the card), limits for a weak link and a low battery.
- **Content → Card elements:** other links in the mesh, filter buttons, search, the button to load the map.
- **Layout:** Tree or Fan, wrapping into rows, height, full screen, compact and minimal layout.

The other sections (Appearance, Layout, Tap and hold, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-zigbee-card
view: fan
grid_options:
  columns: full
```

More examples: [`../priklady/vi-zigbee-card.yaml`](../priklady/vi-zigbee-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Connection state of the Zigbee2MQTT bridge; only needed with several networks. |
| `view` | `tree` (default) or `fan`. |
| `wrap` | Tree in several rows (default `true`). |
| `mesh` | Other links: `selected` (of the tapped device, default), `all` or `none`. |
| `weak_lqi` | Links below this LQI are weak (default `50`), up to twice the value fair. |
| `battery_low` | Low battery from this percentage down (default `20`). |
| `filters`, `filter_mode` | Filter buttons (default `true`); `dim` (default) or `hide` the others. |
| `search` | Search (default `true`). |
| `scan_button` | Button to load the map, only for administrators (default `true`). |
| `pictures` | Own device pictures (default `true`). |
| `map_height` | Height of the map in px. |
| `devices` | Changes per device: `{ id, name, kind, icon, image, parent, entity, mute, hidden }`; `id` is the Zigbee address, `mute: true` does not report it as unavailable. |
| `auto_fullscreen` | Phone in landscape: the card fills the screen by itself (default `false`). |
| `elements.fullscreen` | Full screen button (default `true`). |
| `layout` | `compact` or `minimal`. |

Options shared by all Vi cards are described in [Common to all cards](common.md).

## Questions and answers

**A light I turn off at the wall is reported as unavailable.**<br>
Turn on *Do not report when unavailable* for it (*Entities → Devices*). It will only be grey.

**The path differs from the map in Zigbee2MQTT.**<br>
A Zigbee device hears many neighbours. The card takes the path from the routing tables, otherwise the strongest one. Zigbee changes the paths by itself, so the map shows the moment it was loaded.

**A device has "Connection not found".**<br>
No router mentioned it when the map was loaded. The device may still work: battery devices sleep and some routers do not answer. Load the map again later.

**The map could not be loaded.**<br>
Zigbee2MQTT did not finish within 20 minutes or reported an error; its log says more. The previous map stays.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Topologie Zigbee

**Typ karty:** `custom:vi-zigbee-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Mapa sítě Zigbee: které zařízení je připojené přes který router, jak silné jsou spoje, co má slabou baterii a co je nedostupné.

<p align="center"><img src="../snimky/navod-zigbee-cs.png" width="640" alt="Karta Topologie Zigbee"></p>

<p align="center">
  <img src="../snimky/navod-zigbee-2-cs.jpg" height="180" alt="">
  <img src="../snimky/navod-zigbee-3-cs.jpg" height="120" alt="">
</p>

## Co je potřeba

**Zigbee2MQTT** připojené k Home Assistantu přes **MQTT** se zapnutým objevováním zařízení (běžné nastavení). Karta ho najde sama. ZHA podporované není.

## Načtení mapy

Seznam zařízení posílá Zigbee2MQTT samo, mapu spojů ale musí posbírat od všech routerů. Trvá to několik minut a Zigbee může mezitím reagovat pomaleji. Proto:

- mapa se načte, když **správce ťukne na Načíst mapu** a potvrdí to, nebo **automaticky** v čase, který si vybereš v editoru (*Obsah → Načítat mapu automaticky*: každý den, nebo jeden den v týdnu). Výchozí je vypnuto,
- poslední mapu si Vi pamatuje i po restartu; její stáří je pod mapou,
- použije se i mapa, kterou načteš přímo v Zigbee2MQTT (typ *raw*) nebo automatizací.

Dostupnost, baterie a názvy jsou vždy aktuální, berou se z Home Assistantu.

## Co umí

- **Strom** nebo **Vějíř** od koordinátoru přes routery ke koncovým zařízením.
- **Barva čáry** podle síly spoje (LQI): zelená dobrý, oranžová střední, červená slabý. Čárkovaně = spojení se nezjistilo (třeba zařízení přidané až po načtení mapy).
- **Ťuknutí na zařízení** ukáže podrobnosti: router nebo koncové zařízení, přes co je připojené, sílu spoje, baterii, kdy bylo naposledy vidět, model a adresu a seznam zařízení, se kterými se slyší. Dokreslí i ostatní spoje mřížky. **Podržení** otevře okno Home Assistantu.
- **Filtry:** routery, koncová zařízení, slabý spoj, slabá baterie, nedostupná. Cesta ke koordinátoru zůstane vidět.
- **Nedostupná zařízení** jsou červeně a v záhlaví. Když neběží samotné Zigbee2MQTT, karta to řekne jednou.
- **Hledání** podle názvu, modelu nebo adresy, přejmenování na kartě, přiblížení, sbalení větví a **celá obrazovka**.

## Podoby

- **Běžná** – filtry a mapa.
- **Zjednodušená** (`layout: compact`) – jen to, co potřebuje pozornost: nedostupná zařízení, slabé baterie a slabé spoje.
- **Minimalistická** (`layout: minimal`) – malá dlaždice s počtem zařízení.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity → Zařízení:** u každého název, druh, ikona, obrázek, *Připojeno k*, *Nehlásit nedostupnost* a skrytí.
- **Obsah:** den a čas automatického načítání (jen správce; ukládá se ve Vi pro celou síť Zigbee, ne v kartě), meze slabého spoje a slabé baterie.
- **Obsah → Prvky karty:** ostatní spoje mřížky, tlačítka filtrů, hledání, tlačítko pro načtení mapy.
- **Rozložení:** Strom nebo Vějíř, skládání do řad, výška, celá obrazovka, zjednodušená a minimalistická podoba.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-zigbee-card
view: fan
grid_options:
  columns: full
```

Další příklady: [`../priklady/vi-zigbee-card.yaml`](../priklady/vi-zigbee-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Stav spojení mostu Zigbee2MQTT; jen když máš sítí víc. |
| `view` | `tree` (strom, výchozí) nebo `fan` (vějíř). |
| `wrap` | Strom do více řad (výchozí `true`). |
| `mesh` | Ostatní spoje: `selected` (u vybraného zařízení, výchozí), `all` (všechny) nebo `none` (žádné). |
| `weak_lqi` | Pod tímto LQI je spoj slabý (výchozí `50`), do dvojnásobku střední. |
| `battery_low` | Od kolika procent níž je baterie slabá (výchozí `20`). |
| `filters`, `filter_mode` | Tlačítka filtrů (výchozí `true`); ostatní zařízení `dim` ztlumit (výchozí), nebo `hide` skrýt. |
| `search` | Hledání (výchozí `true`). |
| `scan_button` | Tlačítko pro načtení mapy, jen pro správce (výchozí `true`). |
| `pictures` | Vlastní obrázky zařízení (výchozí `true`). |
| `map_height` | Výška mapy v px. |
| `devices` | Úpravy zařízení: `{ id, name, kind, icon, image, parent, entity, mute, hidden }`; `id` je adresa Zigbee, `mute: true` nehlásí nedostupnost. |
| `auto_fullscreen` | Telefon na šířku: karta se sama otevře přes celou obrazovku (výchozí `false`). |
| `elements.fullscreen` | Tlačítko Celá obrazovka (výchozí `true`). |
| `layout` | `compact` nebo `minimal`. |

Volby společné všem kartám Vi popisuje návod [Společné všem kartám](common.md#cesky).

## Časté otázky

**Světlo, které vypínám na zdi, se hlásí jako nedostupné.**<br>
Zapni u něj *Nehlásit nedostupnost* (*Entity → Zařízení*). Bude jen šedé.

**Cesta je jiná než na mapě v Zigbee2MQTT.**<br>
Zařízení Zigbee slyší hodně sousedů. Karta bere cestu ze směrovacích tabulek, jinak tu nejsilnější. Zigbee cesty samo mění, mapa proto ukazuje okamžik, kdy se načetla.

**Zařízení má „Spojení nezjištěno“.**<br>
Při načítání ho nezmínil žádný router. Fungovat přesto může: zařízení na baterie spí a některé routery neodpovídají. Zkus mapu načíst později znovu.

**Mapu se nepodařilo načíst.**<br>
Zigbee2MQTT to do 20 minut nestihlo nebo ohlásilo chybu; víc je v jeho protokolu. Předchozí mapa zůstane.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
