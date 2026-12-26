<a id="english"></a>

# Room

**Card type:** `custom:vi-room-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

An area as a tile: temperature and humidity, values, presence, open windows and doors, what is playing and quick switches for the lights. The entities of the area are found automatically.

<p align="center"><img src="../snimky/navod-room-en.png" width="380" alt="Room"></p>

<p align="center">
  <img src="../snimky/navod-room-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-room-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-room-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Only the area is needed:** temperature, humidity, lights and windows are found by themselves.
- **Chips** for presence, open windows and doors, lights and what is playing.
- **Quick switches** for the lights and sockets.
- **Tap opens the room:** a dashboard page or a Vi popup.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and chips.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Area, Temperature, Humidity, + Add switch, Exclude.
- **Content → Card elements:** Occupied, Open windows, Open doors, Lights on (compact), Playing.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-room-card
area: Kitchen
controls: [light.kitchen_counter, switch.coffee_maker]
exclude: [night]
tap_action:
  action: navigate
  navigation_path: /dashboard-home/kitchen
```

The area alone is enough: `area: living_room`. More examples: [`../priklady/vi-room-card.yaml`](../priklady/vi-room-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `area` | Home Assistant area (id or name). |
| `entity` | Optional main entity of the tile. |
| `name`, `icon` | Own title and icon. |
| `temperature_entity`, `humidity_entity` | Hand-picked sensors instead of the automatic ones. |
| `controls` | Switches on the card (default: lights and switches of the area, at most 6). |
| `exclude` | Entities or parts of ids that are not searched. |
| `chips` | Turn the chips on or off: `presence`, `windows`, `doors`, `lights`, `media` (default all). |
| `layout` | `compact` (header and chips) or `minimal` (small tile). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Put the entities into the right area in Home Assistant and the card needs only `area`.
- `exclude` removes unwanted lights or sensors (a night light, say).
- `layout: compact` suits a grid of rooms.

## Questions and answers

**Something from the room is missing.**<br>
Assign the device to the area in Home Assistant, or pick the entity by hand.

**How do I make a home page from rooms?**<br>
One card per room in the `compact` layout, each with `tap_action` to its page or popup.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Místnost

**Typ karty:** `custom:vi-room-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Oblast jako dlaždice: teplota a vlhkost, hodnoty, přítomnost, otevřená okna a dveře, co hraje a rychlé přepínače světel. Entity oblasti se najdou samy.

<p align="center"><img src="../snimky/navod-room-cs.png" width="380" alt="Karta Místnost"></p>

<p align="center">
  <img src="../snimky/navod-room-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-room-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-room-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Stačí oblast:** teplota, vlhkost, světla a okna se najdou samy.
- **Štítky** přítomnosti, otevřených oken a dveří, světel a co hraje.
- **Rychlé vypínače** světel a zásuvek.
- **Ťuknutí otevře místnost:** stránku nástěnky nebo popup Vi.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a štítky.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Oblast, Teplota, Vlhkost, + Přidat přepínač, Výjimky.
- **Obsah → Prvky karty:** Obsazeno, Otevřená okna, Otevřené dveře, Svítí (zjednodušená), Hraje.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-room-card
area: Kuchyně
controls: [light.kuchyn_linka, switch.kavovar]
exclude: [noční]
tap_action:
  action: navigate
  navigation_path: /dashboard-dum/kuchyne
```

Stačí i samotná oblast: `area: obyvak`. Další příklady: [`../priklady/vi-room-card.yaml`](../priklady/vi-room-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `area` | Oblast Home Assistantu (id nebo název). |
| `entity` | Volitelná hlavní entita dlaždice. |
| `name`, `icon` | Vlastní název a ikona. |
| `temperature_entity`, `humidity_entity` | Ručně zvolená čidla místo automatických. |
| `controls` | Přepínače na kartě (výchozí světla a spínače oblasti, nejvýš 6). |
| `exclude` | Entity nebo části id, které se nehledají. |
| `chips` | Štítky zapnuto / vypnuto: `presence`, `windows`, `doors`, `lights`, `media` (výchozí všechny). |
| `layout` | `compact` (záhlaví a štítky) nebo `minimal` (malá dlaždice). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Dej entity v Home Assistantu do správné oblasti a karta si vystačí s `area`.
- `exclude` odstraní nechtěná světla nebo čidla (třeba noční světlo).
- `layout: compact` se hodí do mřížky místností.

## Časté otázky

**Něco z místnosti chybí.**<br>
Přiřaď zařízení k oblasti v Home Assistantu, nebo entitu vyber ručně.

**Jak udělat úvodní stránku z místností?**<br>
Pro každou místnost karta v podobě `compact` s `tap_action` na její stránku nebo popup.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
