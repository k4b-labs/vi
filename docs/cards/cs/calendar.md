# Karta Kalendář (`custom:vi-calendar-card`)

*[English](../calendar.md) · [Všechny karty](../../../README.cs.md#karty)*

Agenda z více kalendářů po dnech, týdenní pás, tlačítko Přidat událost a svoz odpadu jako dlaždice „zítra“, „za 5 dní“.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Kalendář, 280 px](../../snimky/kalendar-280.png) | ![Karta Kalendář, 380 px](../../snimky/kalendar-380.png) | ![Karta Kalendář, 640 px](../../snimky/kalendar-640.png) |

## Příklad

```yaml
type: custom:vi-calendar-card
entities:
  - calendar.rodina
  - entity: calendar.prace
    color: "#4f8ff7"
waste:
  - sensor.svoz_plast
  - sensor.svoz_papir
```

Další příklady (jen svoz odpadu, dva týdny dopředu bez týdenního pásu): [`../../priklady/vi-calendar-card.yaml`](../../priklady/vi-calendar-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `name`, `icon` | Vlastní název a ikona. |
| `entities` | Kalendáře: id entit nebo `{ entity, name, color }`. |
| `days` | Kolik dní dopředu (výchozí 7). |
| `max_events` | Nejvýš událostí v agendě, zbytek „+N dalších“ (výchozí 8). |
| `week` | Týdenní pás nad agendou (výchozí `true`). |
| `add` | Tlačítko Přidat událost, jen u kalendářů, které to umí (výchozí `true`). |
| `waste` | Svoz odpadu: čidlo (dny, datum nebo text „zítra“) nebo kalendář svozu; jako objekt `{ entity, name, color, icon, match }` (`match` vybere z kalendáře události s textem, např. „plast“). Druh (plast, papír, bio, sklo, kov, směsný) se pozná z názvu. |
| `layout` | `compact` (nejbližší událost a svoz), `minimal` nebo `waste` (jen svoz odpadu). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- S `layout: waste` vznikne samostatná karta svozu; dej ji vedle agendy.
- Každému kalendáři dej vlastní `color`, ať se zdroje rozliší.
- Svoz z ICS kalendáře obce funguje přes `waste` s `match`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
