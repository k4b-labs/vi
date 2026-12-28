<a id="english"></a>

# Universal

**Card type:** `custom:vi-template-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Your own card from Home Assistant templates: primary and secondary text, icon, icon colour and highlight come from a template, plus values, presets and a slider like on every Vi card.

<p align="center"><img src="../snimky/navod-template-en.png" width="380" alt="Universal"></p>

<p align="center">
  <img src="../snimky/navod-template-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-template-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-template-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Texts, icon, colour and highlight from templates,** evaluated by Home Assistant and updated live.
- **Variables** `entity` and `user`.
- **Values, presets, a slider and chips** like on every Vi card.
- **Turn off in** (`off_timer`): a row with ready lengths, a custom length and a countdown.
- Works without an entity too.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one row.
- **Minimal** (`layout: minimal`) – a small tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Entity (optional), Slider (number, brightness, position…), Turn off in.
- **Content:** Primary text, Secondary text, Icon colour, Highlight when.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-template-card
entity: binary_sensor.garage_door
primary: "{{ 'Door open' if is_state(entity, 'on') else 'Door closed' }}"
secondary: "Since {{ relative_time(states[entity].last_changed) }}"
icon: "{{ 'mdi:garage-open' if is_state(entity, 'on') else 'mdi:garage' }}"
icon_color: "{{ 'orange' if is_state(entity, 'on') else '' }}"
active: "{{ is_state(entity, 'on') }}"
```

In templates the variables `entity` (the entity id) and `user` (the signed-in user) are available. More examples (greeting without an entity, a washer with values): [`../priklady/vi-template-card.yaml`](../priklady/vi-template-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Optional entity; it feeds the templates and the default highlight. |
| `primary` | Main text (title), a template. |
| `secondary` | Secondary text (state), a template. |
| `icon` | Icon, text or template (e.g. `mdi:door-open`). |
| `icon_color` | Icon colour: `#hex`, `rgb()`, a colour name or a template. |
| `active` | Template that makes the card "glow" (`true` / `on` / `1`); without it the state of the entity decides. |
| `name` | Own title when `primary` is not set. |
| `values` | Additional values row (shared block). |
| `elements` | Show or hide parts, e.g. `power_button: true` adds a switch for the entity. |
| `off_timer` | Row *Turn off in*, only with an `entity` that can be turned on: `end` (`input_datetime` with date and time, required), `minutes` (`input_number`), `times` (lengths, default 30, 60, 90, 120), `name`, `confirm: false` (cancel without asking). `cancel`: what cancelling the countdown does – `off` turns the entity off (default), `keep` keeps it on (the card moves `end` to the year 2099, so an automation that compares the current time with `end` does not turn it off). The card sets the length and the end and turns the entity on; **your automation has to turn it off at the end**. |
| `layout` | `compact` or `minimal` (small tile). |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- The name of a preset button can be a template too: `presets: [{ name: "On: {{ states('sensor.lights_on') }}", tap_action: … }]`.
- It also works without an entity: a greeting, a clock, a weather summary.
- Combine with `tap_action` to turn the card into a button for any service or page.
- Keep templates short; an error in a template shows an empty text instead of breaking the card.

## Questions and answers

**Where do I try a template?**<br>
Home Assistant → Developer tools → Template.

**The text is empty.**<br>
There is an error in the template, or the entity does not exist.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Univerzální

**Typ karty:** `custom:vi-template-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vlastní karta ze šablon Home Assistantu: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník jako u každé karty Vi.

<p align="center"><img src="../snimky/navod-template-cs.png" width="380" alt="Karta Univerzální"></p>

<p align="center">
  <img src="../snimky/navod-template-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-template-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-template-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Texty, ikona, barva a zvýraznění ze šablon,** které počítá Home Assistant a hned se mění.
- **Proměnné** `entity` a `user`.
- **Hodnoty, předvolby, posuvník a štítky** jako u každé karty Vi.
- **Vypnout za** (`off_timer`): řádek s hotovými délkami, vlastní délkou a odpočtem.
- Funguje i bez entity.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – jeden řádek.
- **Minimalistická** (`layout: minimal`) – malá dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Entita (nepovinná), Posuvník (číslo, jas, poloha…), Vypnout za.
- **Obsah:** Hlavní text, Vedlejší text, Barva ikony, Zvýraznit, když.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-template-card
entity: binary_sensor.garazova_vrata
primary: "{{ 'Vrata otevřená' if is_state(entity, 'on') else 'Vrata zavřená' }}"
secondary: "Od {{ relative_time(states[entity].last_changed) }}"
icon: "{{ 'mdi:garage-open' if is_state(entity, 'on') else 'mdi:garage' }}"
icon_color: "{{ 'orange' if is_state(entity, 'on') else '' }}"
active: "{{ is_state(entity, 'on') }}"
```

V šablonách jsou proměnné `entity` (id entity) a `user` (přihlášený uživatel). Další příklady (uvítání bez entity, pračka s hodnotami): [`../priklady/vi-template-card.yaml`](../priklady/vi-template-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Volitelná entita; vstupuje do šablon a výchozího zvýraznění. |
| `primary` | Hlavní text (název), šablona. |
| `secondary` | Vedlejší text (stav), šablona. |
| `icon` | Ikona, text nebo šablona (např. `mdi:door-open`). |
| `icon_color` | Barva ikony: `#hex`, `rgb()`, název barvy nebo šablona. |
| `active` | Šablona, podle které karta „svítí“ (`true` / `on` / `1`); bez ní rozhoduje stav entity. |
| `name` | Vlastní název, když není `primary`. |
| `values` | Řádek Další hodnoty (sdílený blok). |
| `elements` | Zobrazení částí, např. `power_button: true` přidá vypínač entity. |
| `off_timer` | Řádek *Vypnout za*, jen s `entity`, která jde zapnout: `end` (`input_datetime` s datem i časem, povinné), `minutes` (`input_number`), `times` (délky, výchozí 30, 60, 90, 120), `name`, `confirm: false` (zrušit bez ptaní). `cancel`: co udělá zrušení odpočtu – `off` entitu vypne (výchozí), `keep` ji nechá zapnutou (karta posune `end` do roku 2099, takže ji automatizace porovnávající čas s `end` nevypne). Karta zapíše délku a konec a entitu zapne; **po konci ji musí vypnout vaše automatizace**. |
| `layout` | `compact` nebo `minimal` (malá dlaždice). |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Šablona funguje i v názvu tlačítka předvolby: `presets: [{ name: "Svítí {{ states('sensor.pocet_svetel') }}", tap_action: … }]`.
- Funguje i bez entity: uvítání, hodiny, shrnutí počasí.
- S `tap_action` z ní uděláš tlačítko pro libovolnou službu nebo stránku.
- Šablony drž krátké; chyba v šabloně ukáže prázdný text, kartu nerozbije.

## Časté otázky

**Kde si šablonu vyzkouším?**<br>
Home Assistant → Nástroje pro vývojáře → Šablona.

**Text je prázdný.**<br>
V šabloně je chyba, nebo entita neexistuje.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
