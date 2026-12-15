<a id="english"></a>

# Timer

**Card type:** `custom:vi-timer-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Kitchen-style timer for a Home Assistant `timer` helper: a large countdown with a progress bar, Start, Pause, Cancel, duration presets, an "add a minute" button and a Done chip when the time runs out.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Timer card, 280 px](../snimky/casovac-280.png) | ![Timer card, 380 px](../snimky/casovac-380.png) | ![Timer card, 640 px](../snimky/casovac-640.png) |

## Example

```yaml
type: custom:vi-timer-card
entity: timer.kuchyn
name: Minutka
durations: [1, 3, 5, 8, 12, 20]
add_minutes: 2
cancel: false
```

Without further options the presets are 5, 10, 15 and 30 minutes. More examples: [`../priklady/vi-timer-card.yaml`](../priklady/vi-timer-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | A `timer` helper. |
| `name`, `icon` | Own title and icon. |
| `durations` | Preset lengths in minutes (default 5, 10, 15, 30). |
| `add_minutes` | Minutes added by the + button; 0 hides it (default 1). |
| `cancel` | Show Cancel while the timer runs (default `true`). |
| `done_seconds` | How long the Done chip stays after the timer ends, in seconds (default 120, 0 = never). |
| `presets_layout` | How the duration presets are laid out (default inline). |
| `elements` | Show or hide parts, e.g. `progress: false` hides the progress bar. |
| `layout` | `compact` (header and bar) or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Create the timer under Settings → Devices & services → Helpers; the card needs nothing else.
- Short custom `durations` (e.g. 1, 3, 5) suit a kitchen tablet.
- Use `compact` to fit several timers into a grid.

---

<a id="cesky"></a>

# Karta Časovač

**Typ karty:** `custom:vi-timer-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Minutka pro pomocníka Home Assistantu `timer`: velký odpočet s proužkem průběhu, Spustit, Pozastavit, Zrušit, předvolby délek, tlačítko „přidat minutu“ a štítek Hotovo po doběhnutí.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Časovač, 280 px](../snimky/casovac-280.png) | ![Karta Časovač, 380 px](../snimky/casovac-380.png) | ![Karta Časovač, 640 px](../snimky/casovac-640.png) |

## Příklad

```yaml
type: custom:vi-timer-card
entity: timer.kuchyn
name: Minutka
durations: [1, 3, 5, 8, 12, 20]
add_minutes: 2
cancel: false
```

Bez dalších voleb jsou předvolby 5, 10, 15 a 30 minut. Další příklady: [`../../priklady/vi-timer-card.yaml`](../priklady/vi-timer-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Pomocník `timer`. |
| `name`, `icon` | Vlastní název a ikona. |
| `durations` | Předvolby délek v minutách (výchozí 5, 10, 15, 30). |
| `add_minutes` | Kolik minut přidá tlačítko +; 0 ho skryje (výchozí 1). |
| `cancel` | Tlačítko Zrušit u běžícího časovače (výchozí `true`). |
| `done_seconds` | Jak dlouho po doběhnutí svítí štítek Hotovo, v sekundách (výchozí 120, 0 = vůbec). |
| `presets_layout` | Rozložení předvoleb délek (výchozí v řádku). |
| `elements` | Zobrazení částí, např. `progress: false` skryje proužek. |
| `layout` | `compact` (záhlaví a proužek) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Časovač založ v Nastavení → Zařízení a služby → Pomocníci; karta nic dalšího nepotřebuje.
- Krátké vlastní `durations` (např. 1, 3, 5) se hodí na kuchyňský tablet.
- Více časovačů vedle sebe v mřížce: `compact`.
