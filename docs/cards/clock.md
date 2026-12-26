<a id="english"></a>

# Clock

**Card type:** `custom:vi-clock-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A header for a wall tablet: a big clock, the date and a greeting by time of day with the signed-in user's first name, plus the weather icon, temperature and condition from a weather entity. Like every Vi card it can also show values (indoor temperature, alarm), chips and buttons (scenes).

<p align="center"><img src="../snimky/navod-clock-en.png" width="560" alt="Clock"></p>

<p align="center">
  <img src="../snimky/navod-clock-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-clock-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-clock-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Large clock and date,** readable across the room.
- **Greeting** by time of day with the name of the signed-in user.
- **Weather** next to the time.
- **Another time zone** for a second clock.
- Values and scene buttons, so it can be the header of the whole page.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – time and date in the header only.
- **Minimal** (`layout: minimal`) – time and temperature.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Weather (optional).
- **Content:** Greeting by time of day, With the user's name, Custom title, Date, Time format, Seconds, Time zone.
- **Content → Card elements:** Big time.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-clock-card
weather_entity: weather.home
values:
  - entity: sensor.living_room_temperature
presets:
  - entity: scene.morning
  - entity: scene.night
```

A second clock for another city: `name: London`, `time_zone: Europe/London`. More examples: [`../priklady/vi-clock-card.yaml`](../priklady/vi-clock-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `weather_entity` | Optional weather entity: icon in the header, temperature and condition next to the time. |
| `greeting` | Greeting by time of day as the title (default `true`); `false` = the date as the title. |
| `greeting_name` | Add the user's first name to the greeting (default `true`). |
| `name` | Own title instead of the greeting. |
| `date` | `long` (default), `short` or `none`. |
| `hour_format` | `auto` (default, from the user's HA profile), `12` or `24`. |
| `seconds` | Show seconds (default `false`). |
| `time_zone` | IANA time zone, e.g. `Europe/London`; empty = device time. |
| `layout` | `normal`, `compact` (time and date in the header only) or `minimal` (time and temperature). |
| `elements.clock`, `elements.weather` | Hide the big time or the temperature next to it. |
| `values`, `presets`, `status`, `actions`, `order` | Like on the other Vi cards. |

The time redraws exactly at the start of each minute (or second), in the browser, without a server template.

## Questions and answers

**The greeting shows the wrong name.**<br>
It uses the name of the user signed in on that device. Set your own `name`, or `greeting_name: false`.

**Can the clock be larger?**<br>
Yes: Appearance → Font → big time, or a wider card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Hodiny

**Typ karty:** `custom:vi-clock-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Hlavička nástěnného tabletu: velký čas, datum a pozdrav podle denní doby s křestním jménem přihlášeného uživatele, k tomu ikona počasí, teplota a stav z entity počasí. Jako každá karta Vi umí i hodnoty (teplota doma, zabezpečení), štítky a tlačítka (scény).

<p align="center"><img src="../snimky/navod-clock-cs.png" width="560" alt="Hodiny"></p>

<p align="center">
  <img src="../snimky/navod-clock-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-clock-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-clock-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Velké hodiny a datum,** čitelné přes celou místnost.
- **Pozdrav** podle denní doby se jménem přihlášeného.
- **Počasí** vedle času.
- **Jiné časové pásmo** pro druhé hodiny.
- Hodnoty a tlačítka scén, takže může být záhlavím celé stránky.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – čas a datum jen v záhlaví.
- **Minimalistická** (`layout: minimal`) – čas a teplota.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Počasí (nepovinné).
- **Obsah:** Pozdrav podle denní doby, Se jménem uživatele, Vlastní název, Datum, Formát času, Sekundy, Časové pásmo.
- **Obsah → Prvky karty:** Velký čas.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-clock-card
weather_entity: weather.domov
values:
  - entity: sensor.teplota_obyvak
presets:
  - entity: scene.rano
  - entity: scene.noc
```

Druhé hodiny pro jiné město: `name: Londýn`, `time_zone: Europe/London`. Další příklady: [`../priklady/vi-clock-card.yaml`](../priklady/vi-clock-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `weather_entity` | Nepovinná entita počasí: ikona v záhlaví, teplota a stav vedle času. |
| `greeting` | Pozdrav podle denní doby jako název (výchozí `true`); `false` = jako název datum. |
| `greeting_name` | V pozdravu křestní jméno uživatele (výchozí `true`). |
| `name` | Vlastní název místo pozdravu. |
| `date` | `long` (výchozí), `short` nebo `none`. |
| `hour_format` | `auto` (výchozí, podle profilu uživatele v HA), `12` nebo `24`. |
| `seconds` | Zobrazit sekundy (výchozí `false`). |
| `time_zone` | Časové pásmo IANA, např. `Europe/London`; prázdné = čas zařízení. |
| `layout` | `normal`, `compact` (jen záhlaví s časem a datem) nebo `minimal` (čas a teplota). |
| `elements.clock`, `elements.weather` | Skrýt velký čas nebo teplotu vedle něj. |
| `values`, `presets`, `status`, `actions`, `order` | Jako u ostatních karet Vi. |

Čas se překreslí přesně na začátku každé minuty (nebo sekundy), v prohlížeči, bez šablony na serveru.

## Časté otázky

**Pozdrav má špatné jméno.**<br>
Bere jméno uživatele přihlášeného na zařízení. Nastav vlastní `name`, nebo `greeting_name: false`.

**Jdou hodiny zvětšit?**<br>
Ano: Vzhled → Písmo → velký čas, nebo širší karta.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
