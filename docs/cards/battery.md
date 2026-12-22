<a id="english"></a>

# Batteries

**Card type:** `custom:vi-battery-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Overview of the batteries of your devices (sensors, remotes, phones …): found automatically, the weakest on top, colour by level. Can show only the low ones. A solar home battery has its own Home battery card.

<p align="center"><img src="../snimky/navod-battery-en.png" width="380" alt="Batteries"></p>

<p align="center">
  <img src="../snimky/navod-battery-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-battery-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-battery-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Finds all batteries** in Home Assistant, the weakest on top, coloured by level.
- **Low only** for a quiet main dashboard.
- **Exclusions** by entity or part of a name, and your own list.
- Also understands sensors that report only “low battery”.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – lower rows.
- **Chips** (`layout: chips`) – chips.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Low below (%), Low only, Sort, Max rows, Find batteries automatically, Exclude, + Add battery.
- **Layout:** Row columns (on a wide card).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-battery-card
name: Replace batteries
low: 30
only_low: true
exclude: [phone, tablet, sensor.car_battery]
```

Without any options it lists all batteries; those under 20 % are on top and red. More examples (chips with the weakest five): [`../priklady/vi-battery-card.yaml`](../priklady/vi-battery-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `name`, `icon` | Own title and icon. |
| `auto_find` | Find batteries automatically (default `true`); `false` shows only `entities`. |
| `entities` | Own list of batteries (entity ids or `{ entity, name }`), added to the found ones. |
| `exclude` | Exceptions: entity ids or parts of a name (e.g. `phone`). |
| `low` | Threshold of a low battery in % (default 20). |
| `only_low` | Show only low batteries (default `false`). |
| `sort` | `level` (weakest first, default) or `name`. |
| `max_rows` | Maximum number of rows (default unlimited). |
| `elements` | Show or hide parts of the rows. |
| `layout` | `chips` (compact chips), `compact` or `minimal`. |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Zero configuration is enough; add `exclude` for devices you do not care about.
- Put `only_low: true` on the main dashboard so the card lists only what needs attention.
- `layout: chips` with `max_rows: 5` makes a slim "weakest batteries" strip.

## Questions and answers

**A battery I don't care about keeps showing.**<br>
Add its name or a part of it to `exclude`.

**Can I get a notification?**<br>
Use the Notifications card with an own alert, or an automation in Home Assistant.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Baterie

**Typ karty:** `custom:vi-battery-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Přehled baterií zařízení (čidla, ovladače, telefony …): najdou se samy, nejslabší jsou nahoře, barva podle úrovně. Umí i jen slabé baterie. Domácí úložiště u fotovoltaiky má kartu Domácí baterie.

<p align="center"><img src="../snimky/navod-battery-cs.png" width="380" alt="Karta Baterie"></p>

<p align="center">
  <img src="../snimky/navod-battery-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-battery-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-battery-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Najde všechny baterie** v Home Assistantu, nejslabší nahoře, barva podle úrovně.
- **Jen slabé** pro klidnou hlavní nástěnku.
- **Výjimky** podle entity nebo části názvu a vlastní seznam.
- Rozumí i čidlům, která hlásí jen „slabá baterie“.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – nižší řádky.
- **Čipy** (`layout: chips`) – čipy.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Slabá pod (%), Jen slabé, Řazení, Nejvýš řádků, Najít baterie samy, Výjimky, + Přidat baterii.
- **Rozložení:** Sloupce řádků (na široké kartě).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-battery-card
name: Vyměnit baterie
low: 30
only_low: true
exclude: [telefon, phone, sensor.auto_baterie]
```

Bez voleb vypíše všechny baterie; ty pod 20 % jsou nahoře a červené. Další příklady (čipy s nejslabšími pěti): [`../priklady/vi-battery-card.yaml`](../priklady/vi-battery-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `name`, `icon` | Vlastní název a ikona. |
| `auto_find` | Najít baterie samy (výchozí `true`); `false` ukáže jen `entities`. |
| `entities` | Vlastní seznam baterií (id entit nebo `{ entity, name }`), přidá se k nalezeným. |
| `exclude` | Výjimky: id entit nebo části názvu (např. `telefon`). |
| `low` | Práh slabé baterie v % (výchozí 20). |
| `only_low` | Jen slabé baterie (výchozí `false`). |
| `sort` | `level` (od nejslabší, výchozí) nebo `name`. |
| `max_rows` | Nejvýš tolik řádků (výchozí bez omezení). |
| `elements` | Zobrazení částí řádků. |
| `layout` | `chips` (čipy), `compact` nebo `minimal`. |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Stačí karta bez nastavení; přes `exclude` vynech zařízení, která tě nezajímají.
- `only_low: true` na hlavní nástěnce ukáže jen to, co chce pozornost.
- `layout: chips` s `max_rows: 5` je úzký pás „nejslabší baterie“.

## Časté otázky

**Pořád tam je baterie, která mě nezajímá.**<br>
Přidej její název nebo část názvu do `exclude`.

**Můžu dostat upozornění?**<br>
Použij kartu Upozornění s vlastním upozorněním, nebo automatizaci v Home Assistantu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
