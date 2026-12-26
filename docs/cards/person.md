<a id="english"></a>

# Person

**Card type:** `custom:vi-person-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Where people are: photo, home, away or zone name, since when and the phone battery. One person or the whole household.

<p align="center"><img src="../snimky/navod-person-en.png" width="380" alt="Person"></p>

<p align="center">
  <img src="../snimky/navod-person-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-person-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-person-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Photo, place and since when;** a zone shows its name.
- **Phone battery,** red when low.
- **The whole household** in one card, or one person.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – photos in a row, a green ring means home.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** + Add person, Phone battery, Low battery below (%), Since when.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-person-card
entities:
  - entity: person.one
    battery_entity: sensor.phone_one_battery
  - person.two
show_since: false
```

The phone battery is found at the location source of each person. More examples (whole household, photos only): [`../priklady/vi-person-card.yaml`](../priklady/vi-person-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entities` | People: `person` entity ids or `{ entity, name, battery_entity, place_entity }`. |
| `place_entity` | Address sensor of the phone (*Geocoded location* in the HA app); shown below the person while away. |
| `look` | `large` = large photos with the name and place below (Layout → People view). |
| `people_rows` | People per row, e.g. `"2, 3"` = two, three below (Layout → People per row → Custom). |
| `name`, `icon` | Own title and icon. |
| `show_battery` | Show the phone battery (default `true`). |
| `show_since` | Show since when the person is in the current place (default `true`). |
| `low` | Low phone battery threshold in % (default 20). |
| `layout` | `compact` (photos in a row, green ring = home) or `minimal`. |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- A photo comes from the person's picture in Home Assistant.
- Set `battery_entity` when the battery sensor is not found automatically.
- `compact` with several people gives a slim "who is home" strip.

## Questions and answers

**A person is always away.**<br>
Assign a device tracker to the person in Settings → People.

**The battery is missing.**<br>
Pick the battery sensor of the phone in `battery_entity`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Osoba

**Typ karty:** `custom:vi-person-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost.

<p align="center"><img src="../snimky/navod-person-cs.png" width="380" alt="Karta Osoba"></p>

<p align="center">
  <img src="../snimky/navod-person-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-person-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-person-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Fotka, místo a odkdy;** u zóny je její název.
- **Baterie telefonu,** slabá červeně.
- **Celá domácnost** v jedné kartě, nebo jeden člověk.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – fotky v řadě, zelený kroužek znamená doma.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** + Přidat osobu, Baterie telefonu, Slabá baterie pod (%), Od kdy.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-person-card
entities:
  - entity: person.one
    battery_entity: sensor.phone_one_battery
  - person.two
show_since: false
```

Baterie telefonu se najde u zdroje polohy každé osoby. Další příklady (celá domácnost, jen fotky): [`../priklady/vi-person-card.yaml`](../priklady/vi-person-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entities` | Osoby: id entit `person` nebo `{ entity, name, battery_entity, place_entity }`. |
| `place_entity` | Senzor adresy z telefonu (*Geocoded location* v aplikaci HA); ukáže se u osoby, která je pryč. |
| `look` | `large` = velké fotky, pod nimi jméno a místo (Rozložení → Zobrazení osob). |
| `people_rows` | Osoby v řadách, např. `"2, 3"` = dvě a pod nimi tři (Rozložení → Osoby v řadách → Vlastní). |
| `name`, `icon` | Vlastní název a ikona. |
| `show_battery` | Ukázat baterii telefonu (výchozí `true`). |
| `show_since` | Ukázat, od kdy je osoba na místě (výchozí `true`). |
| `low` | Práh slabé baterie telefonu v % (výchozí 20). |
| `layout` | `compact` (fotky v řadě, zelený kroužek = doma) nebo `minimal`. |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Fotka se bere z obrázku osoby v Home Assistantu.
- `battery_entity` nastav, když se čidlo baterie samo nenajde.
- `compact` s více lidmi dá úzký pás „kdo je doma“.

## Časté otázky

**Člověk je pořád pryč.**<br>
Přiřaď mu sledované zařízení v Nastavení → Lidé.

**Chybí baterie.**<br>
Vyber čidlo baterie telefonu v `battery_entity`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
