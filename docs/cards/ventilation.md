<a id="english"></a>

# Ventilation card

**Card type:** `custom:vi-ventilation-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A heat recovery ventilation unit with a `fan` entity: the level on a slider, the unit's presets, four air temperatures with the efficiency, CO₂ and humidity, and a diagram with the rooms.

<p align="center"><img src="../snimky/navod-ventilation-en.png" width="380" alt="Ventilation card"></p>

<p align="center">
  <img src="../snimky/navod-ventilation-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-ventilation-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-ventilation-4-en.jpg" height="300" alt="">
</p>

## Your own house in the diagram

The unit diagram shows the ducts to the rooms – and can use **a picture of your own house** (*Diagram → Own house picture*). With **✎ Edit schema** you place the rooms and air paths where they really are.

## What it can do

- **Efficiency** computed from the temperatures or from a sensor.
- **Timed Boost** with a countdown; the Vi integration restores the previous level, even after a restart of HA.
- **Filter** by a sensor or by date, **bypass** and **fault** chips, service deadlines and a service book.
- **CO₂ and humidity scales** with the healthy zone.
- **Diagram** with ducts to the rooms or a picture, and a graph of air temperatures.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header and slider.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Diagram:** Ducts, Picture, House in the diagram, Own house picture, ✎ Edit schema.
- **Content → Card elements:** Unit diagram, Temperatures, Slider, Air temperature graph.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

**Timed Boost** (`boost_minutes`, default 30, `boost_durations`): a tap starts Boost, another stops it, a hold offers durations; the button counts down. When time is up, the Vi integration restores the previous level (it runs in HA and survives a restart). If the unit reports the remaining time, `boost_remaining_entity` is enough. **CO₂ and humidity scales** with zones (`scales: none | co2 | humidity | both`, limits `co2_range`, `humidity_range`). **Temperature graph** (`graph: schema | details`, `graph_period: 24h | 7d`). **Filter by date** (`filter_months` from pressing Reset or from a "filter" entry in the service book), `services` deadlines and a **service book** (`service_book: true`).

```yaml
type: custom:vi-ventilation-card
entity: fan.heat_recovery
```

More samples: [docs/priklady/vi-ventilation-card.yaml](../priklady/vi-ventilation-card.yaml). Screenshots: `docs/snimky/rekuperace-*.png`.

## Questions and answers

**Do I need a special integration?**<br>
No. Any unit with a `fan` entity works; sensors of the same device are found automatically and others can be picked by hand.

**Boost did not end.**<br>
Timed Boost needs the Vi integration running; check Settings → Devices & services → Vi.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Rekuperace

**Typ karty:** `custom:vi-ventilation-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Rekuperační jednotka s entitou `fan`: výkon na posuvníku, předvolby jednotky, čtyři teploty vzduchu s účinností, CO₂ a vlhkost a schéma s místnostmi.

<p align="center"><img src="../snimky/navod-ventilation-cs.png" width="380" alt="Karta Rekuperace"></p>

<p align="center">
  <img src="../snimky/navod-ventilation-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-ventilation-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-ventilation-4-cs.jpg" height="300" alt="">
</p>

## Váš dům ve schématu

Schéma jednotky ukazuje rozvody vzduchu do místností – a může použít **obrázek vašeho domu** (*Schéma → Vlastní obrázek domu*). Přes **✎ Upravit schéma** rozmístíte místnosti a cesty vzduchu tam, kde opravdu jsou.

## Co umí

- **Účinnost** spočítaná z teplot nebo z čidla.
- **Boost na čas** s odpočtem; předchozí výkon vrátí integrace Vi, i po restartu HA.
- **Filtr** podle čidla nebo data, štítky **bypass** a **porucha**, termíny servisu a servisní knížka.
- **Stupnice CO₂ a vlhkosti** se zdravým pásmem.
- **Schéma** s rozvody do místností nebo obrázek a graf teplot vzduchu.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví a posuvník.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Schéma:** Potrubí, Obrázek, Dům ve schématu, Vlastní obrázek domu, ✎ Upravit schéma.
- **Obsah → Prvky karty:** Schéma jednotky, Teploty, Posuvník, Graf teplot vzduchu.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

**Boost na čas** (`boost_minutes`, výchozí 30, `boost_durations`): ťuknutí spustí Boost, další ho zastaví, podržení nabídne délky; tlačítko odpočítává. Po uplynutí vrátí předchozí stupeň integrace Vi (běží v HA, přežije restart). Hlásí-li zbývající čas jednotka, stačí `boost_remaining_entity`. **Stupnice CO₂ a vlhkosti** se zónami (`scales: none | co2 | humidity | both`, meze `co2_range`, `humidity_range`). **Graf teplot** (`graph: schema | details`, `graph_period: 24h | 7d`). **Filtr podle data** (`filter_months` od stisku Vynulovat nebo zápisu „filtr“ v servisní knize), termíny `services` a **servisní kniha** (`service_book: true`).

```yaml
type: custom:vi-ventilation-card
entity: fan.rekuperace
```

Další ukázky: [docs/priklady/vi-ventilation-card.yaml](../priklady/vi-ventilation-card.yaml). Snímky: `docs/snimky/rekuperace-*.png`.

## Časté otázky

**Potřebuju zvláštní integraci?**<br>
Ne. Stačí jednotka s entitou `fan`; čidla stejného zařízení se najdou sama, ostatní vybereš ručně.

**Boost neskončil.**<br>
Boost na čas hlídá integrace Vi; zkontroluj Nastavení → Zařízení a služby → Vi.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
