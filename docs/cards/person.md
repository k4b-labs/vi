<a id="english"></a>

# Person

**Card type:** `custom:vi-person-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Where people are: photo, home, away or zone name, since when and the phone battery. One person or the whole household.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Person card, 280 px](../snimky/osoba-280.png) | ![Person card, 380 px](../snimky/osoba-380.png) | ![Person card, 640 px](../snimky/osoba-640.png) |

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
| `entities` | People: `person` entity ids or `{ entity, name, battery_entity }`. |
| `name`, `icon` | Own title and icon. |
| `show_battery` | Show the phone battery (default `true`). |
| `show_since` | Show since when the person is in the current place (default `true`). |
| `low` | Low phone battery threshold in % (default 20). |
| `layout` | `compact` (photos in a row, green ring = home) or `minimal`. |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- A photo comes from the person's picture in Home Assistant.
- Set `battery_entity` when the battery sensor is not found automatically.
- `compact` with several people gives a slim "who is home" strip.

---

<a id="cesky"></a>

# Karta Osoba

**Typ karty:** `custom:vi-person-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Osoba, 280 px](../snimky/osoba-280.png) | ![Karta Osoba, 380 px](../snimky/osoba-380.png) | ![Karta Osoba, 640 px](../snimky/osoba-640.png) |

## Příklad

```yaml
type: custom:vi-person-card
entities:
  - entity: person.one
    battery_entity: sensor.phone_one_battery
  - person.two
show_since: false
```

Baterie telefonu se najde u zdroje polohy každé osoby. Další příklady (celá domácnost, jen fotky): [`../../priklady/vi-person-card.yaml`](../priklady/vi-person-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entities` | Osoby: id entit `person` nebo `{ entity, name, battery_entity }`. |
| `name`, `icon` | Vlastní název a ikona. |
| `show_battery` | Ukázat baterii telefonu (výchozí `true`). |
| `show_since` | Ukázat, od kdy je osoba na místě (výchozí `true`). |
| `low` | Práh slabé baterie telefonu v % (výchozí 20). |
| `layout` | `compact` (fotky v řadě, zelený kroužek = doma) nebo `minimal`. |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Fotka se bere z obrázku osoby v Home Assistantu.
- `battery_entity` nastav, když se čidlo baterie samo nenajde.
- `compact` s více lidmi dá úzký pás „kdo je doma“.
