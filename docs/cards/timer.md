<a id="english"></a>

# Timer

**Card type:** `custom:vi-timer-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Kitchen-style timer for a Home Assistant `timer` helper: a large countdown with a progress bar, Start, Pause, Cancel, duration presets, an "add a minute" button and a Done chip when the time runs out.

<p align="center"><img src="../snimky/navod-timer-en.png" width="380" alt="Timer"></p>

<p align="center">
  <img src="../snimky/navod-timer-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-timer-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-timer-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Large countdown** with a progress bar, readable from across the kitchen.
- **Start, Pause, Cancel** and **+ minute** while it runs.
- **Duration presets** you choose.
- **Done** chip after the time runs out, for as long as you want.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and bar.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Timer.
- **Presets and values:** Durations (minutes), Add minutes, Cancel, Show Done for (s).
- **Content → Card elements:** Countdown and bar, Switch (start / pause).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-timer-card
entity: timer.kitchen
name: Kitchen timer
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

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Create the timer under Settings → Devices & services → Helpers; the card needs nothing else.
- Short custom `durations` (e.g. 1, 3, 5) suit a kitchen tablet.
- Use `compact` to fit several timers into a grid.

## Questions and answers

**Can the timer ring?**<br>
The card only shows and controls it. Make an automation with the trigger “timer finished” that plays a sound or sends a notification.

**Does it keep running when I close the dashboard?**<br>
Yes, the timer runs in Home Assistant.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Časovač

**Typ karty:** `custom:vi-timer-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Minutka pro pomocníka Home Assistantu `timer`: velký odpočet s proužkem průběhu, Spustit, Pozastavit, Zrušit, předvolby délek, tlačítko „přidat minutu“ a štítek Hotovo po doběhnutí.

<p align="center"><img src="../snimky/navod-timer-cs.png" width="380" alt="Karta Časovač"></p>

<p align="center">
  <img src="../snimky/navod-timer-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-timer-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-timer-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Velký odpočet** s proužkem, čitelný přes celou kuchyň.
- **Start, Pauza, Zrušit** a **+ minuta** za běhu.
- **Předvolby délek**, které si zvolíš.
- Štítek **Hotovo** po doběhnutí, na jak dlouho chceš.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a proužek.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Časovač.
- **Předvolby a hodnoty:** Délky (minuty), Přidat minut, Zrušit, Hotovo svítí (s).
- **Obsah → Prvky karty:** Odpočet a proužek, Vypínač (spustit / pozastavit).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-timer-card
entity: timer.kuchyn
name: Minutka
durations: [1, 3, 5, 8, 12, 20]
add_minutes: 2
cancel: false
```

Bez dalších voleb jsou předvolby 5, 10, 15 a 30 minut. Další příklady: [`../priklady/vi-timer-card.yaml`](../priklady/vi-timer-card.yaml).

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

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Časovač založ v Nastavení → Zařízení a služby → Pomocníci; karta nic dalšího nepotřebuje.
- Krátké vlastní `durations` (např. 1, 3, 5) se hodí na kuchyňský tablet.
- Více časovačů vedle sebe v mřížce: `compact`.

## Časté otázky

**Umí časovač zazvonit?**<br>
Karta ho jen ukazuje a ovládá. Udělej automatizaci se spouštěčem „časovač skončil“, která přehraje zvuk nebo pošle upozornění.

**Běží dál, když zavřu nástěnku?**<br>
Ano, časovač běží v Home Assistantu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
