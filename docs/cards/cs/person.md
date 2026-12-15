# Karta Osoba (`custom:vi-person-card`)

*[English](../person.md) · [Všechny karty](../../../README.cs.md#karty)*

Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Osoba, 280 px](../../snimky/osoba-280.png) | ![Karta Osoba, 380 px](../../snimky/osoba-380.png) | ![Karta Osoba, 640 px](../../snimky/osoba-640.png) |

## Příklad

```yaml
type: custom:vi-person-card
entities:
  - entity: person.one
    battery_entity: sensor.phone_one_battery
  - person.two
show_since: false
```

Baterie telefonu se najde u zdroje polohy každé osoby. Další příklady (celá domácnost, jen fotky): [`../../priklady/vi-person-card.yaml`](../../priklady/vi-person-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entities` | Osoby: id entit `person` nebo `{ entity, name, battery_entity }`. |
| `name`, `icon` | Vlastní název a ikona. |
| `show_battery` | Ukázat baterii telefonu (výchozí `true`). |
| `show_since` | Ukázat, od kdy je osoba na místě (výchozí `true`). |
| `low` | Práh slabé baterie telefonu v % (výchozí 20). |
| `layout` | `compact` (fotky v řadě, zelený kroužek = doma) nebo `minimal`. |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Fotka se bere z obrázku osoby v Home Assistantu.
- `battery_entity` nastav, když se čidlo baterie samo nenajde.
- `compact` s více lidmi dá úzký pás „kdo je doma“.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
