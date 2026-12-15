# Karta Upozornění (`custom:vi-notify-card`)

*[English](../notify.md) · [Všechny karty](../../../README.cs.md#karty)*

Vše, co chce pozornost, na jednom místě: oznámení Home Assistantu (se zavřením), opravy, dostupné aktualizace a vlastní upozornění z entit. Opravy a aktualizace vidí jen správce.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Upozornění, 280 px](../../snimky/upozorneni-280.png) | ![Karta Upozornění, 380 px](../../snimky/upozorneni-380.png) | ![Karta Upozornění, 640 px](../../snimky/upozorneni-640.png) |

## Příklad

```yaml
type: custom:vi-notify-card
hide_empty: true
show:
  updates: false
alerts:
  - entity: binary_sensor.okno_loznice
    message: Okno je otevřené
  - entity: sensor.co2_pracovna
    above: 1200
    name: Vyvětrat pracovnu
    icon: mdi:molecule-co2
```

Bez voleb ukáže oznámení, opravy a aktualizace. Další příklady: [`../../priklady/vi-notify-card.yaml`](../../priklady/vi-notify-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `name`, `icon` | Vlastní název a ikona. |
| `show` | Zdroje zapnuto / vypnuto: `notifications`, `repairs`, `updates`, `alerts` (výchozí všechny). |
| `alerts` | Vlastní upozornění: `entity`, aktivní ve stavu `state` (výchozí `on`) nebo nad / pod hodnotou (`above` / `below`); volitelně `name`, `message`, `icon`. |
| `max_rows` | Nejvýš řádků, zbytek „+N dalších“ (výchozí 6). |
| `hide_empty` | Skrýt kartu, když nic není (výchozí `false`: ukáže „Nic nového“; v editoru je vždy vidět). |
| `dismiss_all` | Tlačítko Zavřít vše u dvou a víc oznámení (výchozí `true`). |
| `layout` | `compact` (počet a první titulek) nebo `minimal`. |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Klepnutí na opravu otevře stránku oprav, klepnutí na upozornění otevře entitu.
- `hide_empty: true` drží nástěnku čistou: karta se objeví, až když se něco děje.
- Vlastní upozornění jsou nejsnazší cesta k „okno otevřené“ nebo „moc CO2“ bez automatizací.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
