<a id="english"></a>

# Notifications

**Card type:** `custom:vi-notify-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Everything that wants your attention in one place: Home Assistant notifications (with a dismiss button), repairs, available updates and your own alerts built from entities. Repairs and updates are shown to administrators only.

<p align="center"><img src="../snimky/navod-notify-en.png" width="380" alt="Notifications"></p>

<p align="center">
  <img src="../snimky/navod-notify-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-notify-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-notify-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Home Assistant notifications** with a dismiss button for one or all.
- **Repairs and updates,** shown only to administrators.
- **Own alerts** from any entity: a window left open, CO₂ above 1200.
- **Hides itself** when there is nothing.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – the count and the first title.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Notifications, Repairs, Updates, + Add alert.
- **Layout:** Max rows, Hide when empty, Dismiss all.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-notify-card
hide_empty: true
show:
  updates: false
alerts:
  - entity: binary_sensor.bedroom_window
    message: Window is open
  - entity: sensor.office_co2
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

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Tapping a repair opens the repairs page; tapping an alert opens the entity.
- `hide_empty: true` keeps a dashboard clean: the card appears only when something happens.
- Own alerts are the easiest way to show "window open" or "CO2 too high" without automations.

## Questions and answers

**Why don't the others see the updates?**<br>
Repairs and updates are shown to administrators only.

**The card disappeared.**<br>
`hide_empty` is on and there is nothing to show. In the editor it is always visible.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Upozornění

**Typ karty:** `custom:vi-notify-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vše, co chce pozornost, na jednom místě: oznámení Home Assistantu (se zavřením), opravy, dostupné aktualizace a vlastní upozornění z entit. Opravy a aktualizace vidí jen správce.

<p align="center"><img src="../snimky/navod-notify-cs.png" width="380" alt="Karta Upozornění"></p>

<p align="center">
  <img src="../snimky/navod-notify-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-notify-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-notify-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Oznámení Home Assistantu** s tlačítkem zavřít jedno nebo všechna.
- **Opravy a aktualizace,** jen pro správce.
- **Vlastní upozornění** z jakékoli entity: otevřené okno, CO₂ nad 1200.
- Když nic není, **sama se skryje.**

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – počet a první nadpis.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Oznámení, Opravy, Aktualizace, + Přidat upozornění.
- **Rozložení:** Nejvýš řádků, Skrýt, když nic není, Zavřít vše.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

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

Bez voleb ukáže oznámení, opravy a aktualizace. Další příklady: [`../priklady/vi-notify-card.yaml`](../priklady/vi-notify-card.yaml).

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

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Klepnutí na opravu otevře stránku oprav, klepnutí na upozornění otevře entitu.
- `hide_empty: true` drží nástěnku čistou: karta se objeví, až když se něco děje.
- Vlastní upozornění jsou nejsnazší cesta k „okno otevřené“ nebo „moc CO2“ bez automatizací.

## Časté otázky

**Proč ostatní nevidí aktualizace?**<br>
Opravy a aktualizace vidí jen správci.

**Karta zmizela.**<br>
Je zapnuté `hide_empty` a není co ukázat. V editoru je vidět vždy.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
