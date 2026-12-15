<a id="english"></a>

# Universal

**Card type:** `custom:vi-template-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Your own card from Home Assistant templates: primary and secondary text, icon, icon colour and highlight come from a template, plus values, presets and a slider like on every Vi card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Universal card, 280 px](../snimky/univerzalni-280.png) | ![Universal card, 380 px](../snimky/univerzalni-380.png) | ![Universal card, 640 px](../snimky/univerzalni-640.png) |

## Example

```yaml
type: custom:vi-template-card
entity: binary_sensor.garazova_vrata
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
| `layout` | `compact` or `minimal` (small tile). |

Layout options shared with all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- It also works without an entity: a greeting, a clock, a weather summary.
- Combine with `tap_action` to turn the card into a button for any service or page.
- Keep templates short; an error in a template shows an empty text instead of breaking the card.

---

<a id="cesky"></a>

# Karta Univerzální

**Typ karty:** `custom:vi-template-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vlastní karta ze šablon Home Assistantu: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník jako u každé karty Vi.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Univerzální, 280 px](../snimky/univerzalni-280.png) | ![Karta Univerzální, 380 px](../snimky/univerzalni-380.png) | ![Karta Univerzální, 640 px](../snimky/univerzalni-640.png) |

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

V šablonách jsou proměnné `entity` (id entity) a `user` (přihlášený uživatel). Další příklady (uvítání bez entity, pračka s hodnotami): [`../../priklady/vi-template-card.yaml`](../priklady/vi-template-card.yaml).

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
| `layout` | `compact` nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Funguje i bez entity: uvítání, hodiny, shrnutí počasí.
- S `tap_action` z ní uděláš tlačítko pro libovolnou službu nebo stránku.
- Šablony drž krátké; chyba v šabloně ukáže prázdný text, kartu nerozbije.
