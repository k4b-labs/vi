<a id="english"></a>

# Notifications

**Card type:** `custom:vi-notify-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Everything that wants your attention in one place: Home Assistant notifications (with a dismiss button), repairs, available updates and your own alerts built from entities. Repairs and updates are shown to administrators only.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Notifications card, 280 px](../snimky/upozorneni-280.png) | ![Notifications card, 380 px](../snimky/upozorneni-380.png) | ![Notifications card, 640 px](../snimky/upozorneni-640.png) |

## Example

```yaml
type: custom:vi-notify-card
hide_empty: true
show:
  updates: false
alerts:
  - entity: binary_sensor.okno_loznice
    message: Window is open
  - entity: sensor.co2_pracovna
    above: 1200
    name: Air out the office
    icon: mdi:molecule-co2
```

Without options the card shows notifications, repairs and updates. More examples: [`../priklady/vi-notify-card.yaml`](../priklady/vi-notify-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `name`, `icon` | Own title and icon. |
| `show` | Sources on or off: `notifications`, `repairs`, `updates`, `alerts` (default all). |
| `alerts` | Own alerts: `entity`, active at `state` (default `on`) or `above` / `below` a value; optional `name`, `message`, `icon`. |
| `max_rows` | Maximum rows, the rest becomes "+N more" (default 6). |
| `hide_empty` | Hide the card when there is nothing (default `false`: shows "Nothing new"; always visible in the editor). |
| `dismiss_all` | Dismiss all button with two or more notifications (default `true`). |
| `layout` | `compact` (count and the first title) or `minimal`. |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Tapping a repair opens the repairs page; tapping an alert opens the entity.
- `hide_empty: true` keeps a dashboard clean: the card appears only when something happens.
- Own alerts are the easiest way to show "window open" or "CO2 too high" without automations.

---

<a id="cesky"></a>

# Karta Upozornění

**Typ karty:** `custom:vi-notify-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vše, co chce pozornost, na jednom místě: oznámení Home Assistantu (se zavřením), opravy, dostupné aktualizace a vlastní upozornění z entit. Opravy a aktualizace vidí jen správce.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Upozornění, 280 px](../snimky/upozorneni-280.png) | ![Karta Upozornění, 380 px](../snimky/upozorneni-380.png) | ![Karta Upozornění, 640 px](../snimky/upozorneni-640.png) |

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

Bez voleb ukáže oznámení, opravy a aktualizace. Další příklady: [`../../priklady/vi-notify-card.yaml`](../priklady/vi-notify-card.yaml).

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

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Klepnutí na opravu otevře stránku oprav, klepnutí na upozornění otevře entitu.
- `hide_empty: true` drží nástěnku čistou: karta se objeví, až když se něco děje.
- Vlastní upozornění jsou nejsnazší cesta k „okno otevřené“ nebo „moc CO2“ bez automatizací.
